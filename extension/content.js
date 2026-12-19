// Fills application forms from the saved ApplyFlow profile. It never clicks Submit.
(() => {
  if (window.__applyflowLoaded) return;
  window.__applyflowLoaded = true;

  // Each rule: profile key (or function) and words that may appear in a field's label.
  const RULES = [
    ["fullName", ["full name", "your name", "name", "candidate name"], ["first", "last", "company", "user"]],
    ["email", ["email", "e-mail"], []],
    ["phone", ["phone", "mobile", "contact number"], ["country code"]],
    ["city", ["current city", "current location", "city", "location"], ["preferred"]],
    ["linkedinUrl", ["linkedin"], []],
    ["githubUrl", ["github", "portfolio", "website"], []],
    ["cgpa", ["cgpa", "gpa", "percentage", "grade point"], []],
    ["graduationYear", ["graduation year", "year of passing", "passing year", "batch"], []],
    ["degree", ["degree", "qualification"], []],
    ["branch", ["branch", "specialization", "specialisation", "field of study"], []],
    ["currentCtc", ["current ctc", "current salary", "current compensation"], ["expected"]],
    ["expectedSalary", ["expected ctc", "expected salary", "expected compensation", "salary expectation"], ["current"]],
    ["noticePeriod", ["notice period", "joining", "start date", "how soon"], []],
    ["relocate", ["relocate", "relocation"], []],
  ];

  const clean = (s) => (s || "").toLowerCase().replace(/[*:?]/g, " ").replace(/\s+/g, " ").trim();

  function labelOf(field) {
    const parts = [];
    if (field.labels) for (const l of field.labels) parts.push(l.textContent);
    const by = field.getAttribute("aria-labelledby");
    if (by) for (const id of by.split(" ")) parts.push(document.getElementById(id)?.textContent);
    parts.push(field.getAttribute("aria-label"), field.placeholder, field.name, field.id);
    // LinkedIn wraps its question and input in one container.
    const group = field.closest("[data-test-form-element], .fb-dash-form-element, .form-group, .formField, fieldset");
    const legend = group?.querySelector("label, legend, span.t-14");
    if (legend) parts.push(legend.textContent);
    return clean(parts.filter(Boolean).join(" "));
  }

  function matchKey(label) {
    for (const [key, words, blockers] of RULES) {
      if (blockers.some((b) => label.includes(b))) continue;
      if (words.some((w) => label.includes(w))) return key;
    }
    return null;
  }

  function valueFor(key, p) {
    switch (key) {
      case "expectedSalary": return [p.expectedSalaryMin, p.expectedSalaryMax].filter(Boolean).join(" - ") || null;
      case "relocate": return p.willingToRelocate ? "Yes" : "No";
      default: return p[key] ? String(p[key]) : null;
    }
  }

  // React and Angular ignore plain `.value =`. The native setter plus events makes them notice.
  function setNative(field, value) {
    const proto = field instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype
      : field instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, "value").set.call(field, value);
    field.dispatchEvent(new Event("input", { bubbles: true }));
    field.dispatchEvent(new Event("change", { bubbles: true }));
    field.dispatchEvent(new Event("blur", { bubbles: true }));
  }

  function fillSelect(field, want) {
    const w = clean(want);
    const opt = [...field.options].find((o) => clean(o.textContent) === w)
      || [...field.options].find((o) => o.value && clean(o.textContent).includes(w));
    if (!opt) return false;
    setNative(field, opt.value);
    return true;
  }

  function fillRadios(group, want) {
    const w = clean(want);
    const radio = group.find((r) => clean(r.labels?.[0]?.textContent || r.value) === w);
    if (!radio) return false;
    radio.click();
    return true;
  }

  function fillPage(p) {
    const filled = [];
    const skipped = [];
    const radios = new Map();
    for (const field of document.querySelectorAll("input, select, textarea")) {
      if (field.disabled || field.readOnly || field.offsetParent === null) continue;
      const type = (field.type || "").toLowerCase();
      if (["hidden", "submit", "button", "file", "password", "checkbox"].includes(type)) continue;
      if (type === "radio") {
        if (!radios.has(field.name)) radios.set(field.name, []);
        radios.get(field.name).push(field);
        continue;
      }
      const label = labelOf(field);
      const key = matchKey(label);
      if (!key) continue;
      const value = valueFor(key, p);
      if (!value) { skipped.push(key); continue; }
      if (field.value && field.value.trim() && type !== "select-one") continue; // keep what the user typed
      const ok = field instanceof HTMLSelectElement ? fillSelect(field, value) : (setNative(field, value), true);
      if (ok) { filled.push(key); field.style.outline = "2px solid #2563eb"; }
    }
    for (const group of radios.values()) {
      const key = matchKey(labelOf(group[0]) + " " + clean(group[0].closest("fieldset")?.textContent));
      const value = key && valueFor(key, p);
      if (value && !group.some((r) => r.checked) && fillRadios(group, value)) filled.push(key);
    }
    return { filled: [...new Set(filled)], skipped: [...new Set(skipped)] };
  }

  // ---- Job details from the current page ----
  const SITES = { "linkedin.com": "LinkedIn", "naukri.com": "Naukri", "indeed.": "Indeed", "unstop.com": "Unstop" };
  const portal = Object.entries(SITES).find(([host]) => location.hostname.includes(host))?.[1] || "Other";
  const SELECTORS = {
    title: ["h1.t-24", ".job-details-jobs-unified-top-card__job-title", "h1.jd-header-title", "[data-testid='jobsearch-JobInfoHeader-title']", ".jobsearch-JobInfoHeader-title", "h1"],
    company: [".job-details-jobs-unified-top-card__company-name", ".jd-header-comp-name a", ".jd-header-comp-name", "[data-testid='inlineHeader-companyName']", "[data-company-name]", ".company-name"],
  };
  const pick = (list) => {
    for (const s of list) {
      const t = document.querySelector(s)?.textContent.replace(/\s+/g, " ").trim();
      if (t) return t.replace(/\s*-\s*job post$/i, "");
    }
    return "";
  };
  function pageUrl() {
    const u = new URL(location.href);
    const li = u.searchParams.get("currentJobId");
    if (portal === "LinkedIn" && li) return `https://www.linkedin.com/jobs/view/${li}/`;
    const jk = u.searchParams.get("jk") || u.searchParams.get("vjk");
    if (portal === "Indeed" && jk) return `${u.origin}/viewjob?jk=${jk}`;
    return u.origin + u.pathname;
  }
  function jobInfo() {
    let title = pick(SELECTORS.title);
    let company = pick(SELECTORS.company);
    if (!title || !company) {
      const parts = document.title.split(/\s[|\-–]\s/).map((s) => s.trim());
      title = title || parts[0] || "";
      company = company || (parts[1] && !/linkedin|naukri|indeed|unstop/i.test(parts[1]) ? parts[1] : "");
    }
    return { title: title.slice(0, 200), company: company.slice(0, 200), portal, url: pageUrl() };
  }
  const send = (msg) => chrome.runtime.sendMessage(msg);

  // ---- Floating widget (top frame only) ----
  async function buildWidget() {
    if (window !== window.top || document.getElementById("applyflow-widget")) return;
    const { profile } = await chrome.storage.local.get("profile");
    if (!profile || profile.preferences?.autoDetect === false) return;
    if (portal === "LinkedIn" && !location.pathname.startsWith("/jobs")) return;

    const host = document.createElement("div");
    host.id = "applyflow-widget";
    host.style.cssText = "all:initial;position:fixed;right:16px;bottom:16px;z-index:2147483647";
    const root = host.attachShadow({ mode: "open" });
    root.innerHTML = `<style>
      .box{font:13px system-ui,sans-serif;width:230px;background:#fff;color:#0f172a;border:1px solid #e5e7eb;border-radius:12px;padding:12px;box-shadow:0 4px 16px rgba(15,23,42,.15)}
      b{display:block;margin-bottom:8px;font-size:14px} button{width:100%;margin-top:6px;padding:8px;border-radius:8px;border:1px solid #e5e7eb;background:#fff;font:inherit;cursor:pointer}
      .p{background:#2563eb;color:#fff;border-color:#2563eb} .hint{margin-top:8px;color:#475569;font-size:12px;min-height:16px} .x{width:auto;float:right;margin:-4px 0 0;border:0;padding:0 4px}
    </style><div class="box"><button class="x" id="x" aria-label="Close">×</button><b>ApplyFlow</b>
      <button class="p" id="fill">Auto-Fill this page</button>
      <button id="saved">Log to Tracker: Saved</button><button id="applied">Log to Tracker: Applied</button>
      <div class="hint" id="hint">Review everything, then submit yourself.</div></div>`;
    const hint = root.getElementById("hint");
    const say = (t) => (hint.textContent = t);
    root.getElementById("x").onclick = () => host.remove();
    root.getElementById("fill").onclick = async () => {
      say("Filling...");
      const r = await send({ type: "fill-all" });
      say(!r.ok ? r.error : r.filled.length ? `Filled ${r.filled.length} fields. Review, then submit yourself.` : "No matching fields found on this page.");
    };
    const log = (stage) => async () => {
      const job = jobInfo();
      job.title = job.title || prompt("Job title?") || "";
      job.company = job.company || prompt("Company name?") || "";
      const r = await send({ type: "log", job, stage });
      say(!r.ok ? r.error : r.status === "exists" ? "Already in your tracker." : `Logged as ${stage === "applied" ? "Applied" : "Saved"}.`);
    };
    root.getElementById("saved").onclick = log("saved");
    root.getElementById("applied").onclick = log("applied");
    document.documentElement.append(host);

    // We never click Submit. If the user submits, remind them to log it.
    document.addEventListener("click", (e) => {
      const b = e.target.closest?.("button, input[type=submit]");
      if (b && /^(submit( application)?|apply now|send application)$/i.test((b.textContent || b.value || "").trim()))
        say("Submitted? Click Log to Tracker: Applied.");
    }, true);
  }

  chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
    if (msg?.type === "applyflow-fill") reply(fillPage(msg.profile));
    else if (msg?.type === "applyflow-job") reply(jobInfo());
  });
  buildWidget();
  // Single-page sites change URL without reloading.
  let last = location.href;
  setInterval(() => { if (location.href !== last) { last = location.href; buildWidget(); } }, 1500);
})();
