"""Fetch jobs for every user's target roles, save them to Firestore, score them with Gemini.

Setup:  pip install -r requirements.txt
Env:    GEMINI_API_KEY          (free key from aistudio.google.com)
        GOOGLE_APPLICATION_CREDENTIALS=path/to/serviceAccount.json  (Firebase > Project settings > Service accounts)
Run:    python aggregate.py
"""
import hashlib
import json
import os
import sys
from datetime import datetime, timezone

import firebase_admin
from firebase_admin import firestore
from google import genai
from jobspy import scrape_jobs

SITES = ["linkedin", "indeed", "naukri"]  # Unstop is not supported by python-jobspy
RESULTS_PER_ROLE = 15
HOURS_OLD = 72
MODEL = os.environ.get("GEMINI_MODEL", "gemini-2.5-flash")
BATCH = 15          # jobs scored per Gemini call (keeps free-tier usage low)
MAX_JOBS_PER_USER = 45
PORTAL = {"linkedin": "LinkedIn", "indeed": "Indeed", "naukri": "Naukri"}

firebase_admin.initialize_app()
db = firestore.client()


def job_id(site: str, url: str) -> str:
    return hashlib.sha1(f"{site}|{url}".encode()).hexdigest()[:20]


def clean(value):
    return "" if value is None or str(value) == "nan" else str(value).strip()


def fetch(role: str):
    try:
        df = scrape_jobs(site_name=SITES, search_term=role, location="India", country_indeed="India",
                         results_wanted=RESULTS_PER_ROLE, hours_old=HOURS_OLD)
    except Exception as err:  # one failing site or role must not stop the run
        print(f"  fetch failed for '{role}': {err}", file=sys.stderr)
        return []
    jobs = []
    for _, r in df.iterrows():
        url = clean(r.get("job_url"))
        if not url.startswith("http"):
            continue
        site = clean(r.get("site")).lower()
        salary = " ".join(filter(None, [clean(r.get("min_amount")), "-", clean(r.get("max_amount")), clean(r.get("currency"))])) \
            if clean(r.get("min_amount")) else ""
        jobs.append({
            "id": job_id(site, url), "title": clean(r.get("title")), "company": clean(r.get("company")),
            "portal": PORTAL.get(site, site.title()), "location": clean(r.get("location")), "salary": salary,
            "url": url, "description": clean(r.get("description"))[:3000], "role": role,
        })
    return jobs


def score(client, resume: str, jobs: list[dict]) -> dict[str, int]:
    listing = [{"id": j["id"], "title": j["title"], "company": j["company"], "description": j["description"][:1200]} for j in jobs]
    prompt = (
        "You rate how well a candidate fits each job, from 0 to 100, using only their resume and the job text. "
        "Be strict: 90+ only for a near-perfect fit. Reply with JSON only: a list of {\"id\": string, \"score\": integer}.\n\n"
        f"RESUME:\n{resume[:6000]}\n\nJOBS:\n{json.dumps(listing)}"
    )
    resp = client.models.generate_content(model=MODEL, contents=prompt,
                                          config={"response_mime_type": "application/json"})
    out = {}
    for item in json.loads(resp.text):
        if item.get("id") in {j["id"] for j in jobs} and isinstance(item.get("score"), (int, float)):
            out[item["id"]] = max(0, min(100, int(item["score"])))
    return out


def main():
    users = [(d.id, d.to_dict()) for d in db.collection("users").stream()]
    roles = sorted({r.strip() for _, u in users for r in u.get("targetRoles", []) if r.strip()}, key=str.lower)
    if not roles:
        return print("No target roles found. Save a profile in the dashboard first.")
    print(f"{len(users)} users, {len(roles)} unique roles")

    jobs_by_role: dict[str, dict[str, dict]] = {}
    now = datetime.now(timezone.utc)
    for role in roles:
        found = {j["id"]: j for j in fetch(role)}
        jobs_by_role[role.lower()] = found
        print(f"  {role}: {len(found)} jobs")
    # Deduplicated shared collection: the same job found by two roles is written once.
    unique = {jid: j for found in jobs_by_role.values() for jid, j in found.items()}
    batch = db.batch()
    for n, (jid, j) in enumerate(unique.items(), 1):
        doc = {k: v for k, v in j.items() if k not in ("id", "description")}
        batch.set(db.collection("jobs").document(jid), {**doc, "fetchedAt": now}, merge=True)
        if n % 400 == 0:
            batch.commit(); batch = db.batch()
    batch.commit()
    print(f"Saved {len(unique)} unique jobs")

    key = os.environ.get("GEMINI_API_KEY")
    if not key:
        return print("GEMINI_API_KEY not set: skipped scoring.")
    client = genai.Client(api_key=key)
    for uid, u in users:
        resume = u.get("resumeText") or ""
        if not resume.strip():
            print(f"  {uid}: no resume text, skipped"); continue
        mine = {}
        for role in u.get("targetRoles", []):
            mine.update(jobs_by_role.get(role.strip().lower(), {}))
        done = {d.id for d in db.collection("users").document(uid).collection("matches").stream()}
        todo = [j for jid, j in mine.items() if jid not in done][:MAX_JOBS_PER_USER]
        for i in range(0, len(todo), BATCH):
            chunk = todo[i:i + BATCH]
            try:
                scores = score(client, resume, chunk)
            except Exception as err:
                print(f"  scoring failed for {uid}: {err}", file=sys.stderr); break
            for jid, s in scores.items():
                db.collection("users").document(uid).collection("matches").document(jid).set({"score": s, "scoredAt": now})
        print(f"  {uid}: scored {len(todo)} jobs")


if __name__ == "__main__":
    main()
