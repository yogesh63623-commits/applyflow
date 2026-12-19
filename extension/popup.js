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

$("fill").addEventListener("click", async () => {
  const { profile } = await chrome.storage.local.get("profile");
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  $("message").style.color = "#475569";
  $("message").textContent = "Filling...";
  try {
    // The form may sit inside an iframe, so ask every frame and add up the results.
    const frames = await chrome.webNavigation.getAllFrames({ tabId: tab.id });
    const results = await Promise.all(frames.map((f) =>
      chrome.tabs.sendMessage(tab.id, { type: "applyflow-fill", profile }, { frameId: f.frameId }).catch(() => null)));
    const done = [...new Set(results.filter(Boolean).flatMap((r) => r.filled))];
    $("message").textContent = done.length
      ? `Filled ${done.length} fields. Please review everything, then submit yourself.`
      : "No matching fields found. Open the application form first.";
  } catch {
    $("message").textContent = "Open a LinkedIn, Naukri, Indeed or Unstop application page first.";
  }
});
