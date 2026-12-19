importScripts("config.js");

const API = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents`;
const MASK = ["stage", "updatedAt", "appliedAt", "syncToken"];

async function docId(portal, url) {
  const bytes = new TextEncoder().encode(`${portal}|${url}`);
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 20);
}

const str = (v) => ({ stringValue: String(v ?? "").slice(0, 300) });
const time = () => ({ timestampValue: new Date().toISOString() });

/** Writes one application. The Firestore rules accept it only if syncToken belongs to ownerUid. */
async function logApplication({ job, stage }) {
  const { token, profile } = await chrome.storage.local.get(["token", "profile"]);
  if (!token || !profile?.ownerUid) throw new Error("Connect the extension first (paste your sync token).");
  if (!job?.title || !job?.company) throw new Error("Job title and company are needed.");
  if (!/^https?:\/\//.test(job.url || "")) throw new Error("This page has no usable link.");
  if (!["saved", "applied"].includes(stage)) throw new Error("Unknown stage.");

  const id = await docId(job.portal, job.url);
  const base = `${API}/users/${profile.ownerUid}/applications`;
  const headers = { "Content-Type": "application/json" };
  const fields = {
    jobId: str(id), role: str(job.title), company: str(job.company), portal: str(job.portal),
    url: { stringValue: String(job.url).slice(0, 1500) }, stage: str(stage), source: str("extension"),
    syncToken: str(token), createdAt: time(), updatedAt: time(),
    ...(stage === "applied" && { appliedAt: time() }),
  };
  const created = await fetch(`${base}?documentId=${id}`, { method: "POST", headers, body: JSON.stringify({ fields }) });
  if (created.ok) return { status: "created" };
  if (created.status !== 409) throw new Error(await explain(created));

  // Already tracked: only move it forward to Applied, never back to Saved.
  if (stage === "saved") return { status: "exists" };
  const query = MASK.map((m) => `updateMask.fieldPaths=${m}`).join("&");
  const patch = { stage: fields.stage, updatedAt: fields.updatedAt, appliedAt: fields.appliedAt, syncToken: fields.syncToken };
  const updated = await fetch(`${base}/${id}?${query}`, { method: "PATCH", headers, body: JSON.stringify({ fields: patch }) });
  if (!updated.ok) throw new Error(await explain(updated));
  return { status: "updated" };
}

async function explain(res) {
  if (res.status === 403) return "Permission denied. Publish the latest firestore.rules in Firebase, then reconnect the extension.";
  return `Could not save (error ${res.status}).`;
}

async function fillAll(tabId) {
  const { profile } = await chrome.storage.local.get("profile");
  if (!profile) throw new Error("Connect the extension first (paste your sync token).");
  const frames = await chrome.webNavigation.getAllFrames({ tabId });
  const results = await Promise.all(frames.map((f) =>
    chrome.tabs.sendMessage(tabId, { type: "applyflow-fill", profile }, { frameId: f.frameId }).catch(() => null)));
  return { filled: [...new Set(results.filter(Boolean).flatMap((r) => r.filled))] };
}

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  const run = msg?.type === "log" ? logApplication(msg)
    : msg?.type === "fill-all" ? fillAll(msg.tabId ?? sender.tab?.id) : null;
  if (!run) return;
  run.then((r) => reply({ ok: true, ...r }), (e) => reply({ ok: false, error: e.message }));
  return true; // keep the channel open for the async reply
});
