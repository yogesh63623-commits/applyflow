const $ = (id) => document.getElementById(id);

// Firestore REST wraps every value in its type, e.g. { stringValue: "x" }.
function decode(value) {
  if ("arrayValue" in value) return (value.arrayValue.values ?? []).map(decode);
  if ("mapValue" in value) return decodeFields(value.mapValue.fields);
  if ("integerValue" in value) return Number(value.integerValue);
  if ("nullValue" in value) return null;
  return Object.values(value)[0];
}
const decodeFields = (fields = {}) =>
  Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, decode(v)]));

async function fetchProfile(token) {
  if (PROJECT_ID.startsWith("YOUR_")) throw new Error("Add your project ID in config.js, then reload the extension.");
  const res = await fetch(`https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents/syncTokens/${token}`, { cache: "no-store" });
  if (res.status === 404) throw Object.assign(new Error("Token not found. Copy the current one from your dashboard."), { gone: true });
  if (!res.ok) throw new Error(`Could not load the profile (error ${res.status}). Check the project ID and Firestore rules.`);
  return decodeFields((await res.json()).fields);
}

function show(profile) {
  $("connect").hidden = !!profile;
  $("profile").hidden = !profile;
  if (!profile) return;
  $("name").textContent = profile.fullName || "Name not set";
  $("email").textContent = profile.email || "";
  $("details").textContent = [profile.phone, profile.city, profile.resumeFileName].filter(Boolean).join(" · ");
}

async function sync(token) {
  $("message").textContent = "";
  try {
    const profile = await fetchProfile(token);
    await chrome.storage.local.set({ token, profile });
    show(profile);
  } catch (err) {
    // A regenerated token must also remove the old cached details.
    if (err.gone) { await chrome.storage.local.clear(); show(null); }
    $("message").textContent = err.message;
  }
}

$("connect").addEventListener("submit", (e) => {
  e.preventDefault();
  const token = $("token").value.trim();
  if (!/^af_[a-f0-9]{64}$/.test(token)) return ($("message").textContent = "That does not look like a sync token.");
  sync(token);
});
$("refresh").addEventListener("click", async () => sync((await chrome.storage.local.get("token")).token));
$("disconnect").addEventListener("click", async () => {
  await chrome.storage.local.clear();
  $("token").value = "";
  $("message").textContent = "";
  show(null);
});

chrome.storage.local.get(["token", "profile"]).then(({ token, profile }) => {
  show(profile ?? null);
  if (token) sync(token);
});

const activeTab = async () => (await chrome.tabs.query({ active: true, currentWindow: true }))[0];
const note = (t, bad) => { $("message").style.color = bad ? "#dc2626" : "#475569"; $("message").textContent = t; };

$("fill").addEventListener("click", async () => {
  note("Filling...");
  const r = await chrome.runtime.sendMessage({ type: "fill-all", tabId: (await activeTab()).id });
  if (!r.ok) return note(r.error, true);
  note(r.filled.length ? `Filled ${r.filled.length} fields. Please review everything, then submit yourself.`
    : "No matching fields found. Open the application form first.", !r.filled.length);
});

async function loadJob() {
  const tab = await activeTab();
  const job = await chrome.tabs.sendMessage(tab.id, { type: "applyflow-job" }, { frameId: 0 }).catch(() => null);
  if (!job) return;
  $("jt").value = job.title; $("jc").value = job.company;
  $("profile").dataset.portal = job.portal; $("profile").dataset.url = job.url;
}
async function logJob(stage) {
  const { portal, url } = $("profile").dataset;
  if (!url) return note("Open a job page on LinkedIn, Naukri, Indeed or Unstop first.", true);
  const r = await chrome.runtime.sendMessage({ type: "log", stage,
    job: { title: $("jt").value.trim(), company: $("jc").value.trim(), portal, url } });
  note(!r.ok ? r.error : r.status === "exists" ? "Already in your tracker." : `Logged as ${stage === "applied" ? "Applied" : "Saved"}.`, !r.ok);
}
$("log-saved").addEventListener("click", () => logJob("saved"));
$("log-applied").addEventListener("click", () => logJob("applied"));
loadJob();
