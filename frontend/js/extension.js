import { requireUser, fail } from "./shell.js";
import { saveProfile, watchProfile } from "./data.js";
import { $, $$, toast, setSwitch, isOn } from "./util.js";

const ZIP = "applyflow-extension.zip";
requireUser((user) => {
  for (const id of ["#header-download-btn", "#step-download-btn"])
    $(id).addEventListener("click", () => { location.href = ZIP; toast("Downloading the extension. Unzip it, then load the folder in chrome://extensions."); });
  const input = $("#api-key-input");
  let preferences = {};
  watchProfile(user.uid, (p) => {
    input.value = p.syncToken;
    preferences = p.preferences ?? {};
    $$("[data-pref]").forEach((b) => setSwitch(b, preferences[b.dataset.pref] !== false));
  }, fail);

  $("#reveal-key-btn").addEventListener("click", (e) => {
    const hidden = input.type === "password";
    input.type = hidden ? "text" : "password";
    e.currentTarget.textContent = hidden ? "Hide" : "Show";
  });
  $("#copy-key-btn").addEventListener("click", () =>
    navigator.clipboard.writeText(input.value).then(() => toast("Sync token copied")).catch(fail));
  $("#regenerate-key-btn").addEventListener("click", () => {
    if (!confirm("The old token stops working immediately. Continue?")) return;
    saveProfile(user, {}, { rotateToken: true }).then(() => toast("New sync token created")).catch(fail);
  });
  $$("[data-pref]").forEach((b) => b.addEventListener("click", () =>
    saveProfile(user, { preferences: { ...preferences, [b.dataset.pref]: !isOn(b) } }).catch(fail)));
});
