import { requireUser, fail } from "./shell.js";
import { saveProfile, saveResume, watchProfile } from "./data.js";
import { $, el, icon, toast, setSwitch, isOn } from "./util.js";

const TEXT = ["fullName", "phone", "city", "linkedinUrl", "githubUrl", "degree", "branch", "cgpa",
  "graduationYear", "currentCtc", "expectedSalaryMin", "expectedSalaryMax", "noticePeriod", "earliestJoiningDate"];
const form = $("#profile-form");
const relocate = $("#form-relocate-toggle");
let roles = [];
let dirty = false;

const setRelocate = (on) => {
  setSwitch(relocate, on);
  $("#form-relocate-label").textContent = on ? "(Yes)" : "(No)";
};

function drawRoles() {
  $("#role-chips").replaceChildren(...roles.map((role) =>
    el("span", { class: "inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full bg-primary-container text-on-primary-container font-label text-label-md" },
      role,
      el("button", { type: "button", "aria-label": `Remove ${role}`, onclick: () => { roles = roles.filter((r) => r !== role); dirty = true; drawRoles(); } },
        icon("close", "text-[14px]")))));
}

function addRole() {
  const input = $("#role-input");
  const role = input.value.trim().replace(/,+$/, "");
  if (role && !roles.some((r) => r.toLowerCase() === role.toLowerCase())) { roles.push(role); dirty = true; drawRoles(); }
  input.value = "";
}

function drawResume(p) {
  $("#resume-row").hidden = !p.resumeFileName;
  $("#resume-name").textContent = p.resumeFileName ?? "";
  $("#resume-meta").textContent = `${p.resumeSizeLabel ?? ""} · Text saved`;
}

requireUser((user) => {
  watchProfile(user.uid, (p) => {
    drawResume(p);
    if (dirty) return; // never overwrite edits in progress
    for (const key of TEXT) form.elements[key].value = p[key] ?? "";
    form.elements.preferredLocations.value = (p.preferredLocations ?? []).join(", ");
    roles = [...(p.targetRoles ?? [])];
    drawRoles();
    setRelocate(!!p.willingToRelocate);
  }, fail);

  form.addEventListener("input", (e) => { if (e.target.id !== "resume-file") dirty = true; });
  relocate.addEventListener("click", () => { setRelocate(!isOn(relocate)); dirty = true; });
  $("#role-input").addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === ",") { e.preventDefault(); addRole(); }
  });

  const save = async () => {
    addRole();
    if (!form.reportValidity()) return;
    const patch = Object.fromEntries(TEXT.map((k) => [k, form.elements[k].value.trim()]));
    patch.targetRoles = roles;
    patch.preferredLocations = form.elements.preferredLocations.value.split(",").map((s) => s.trim()).filter(Boolean);
    patch.willingToRelocate = isOn(relocate);
    try { await saveProfile(user, patch); dirty = false; toast("Profile saved"); }
    catch (err) { fail(err); }
  };
  $("#save-profile-btn").addEventListener("click", save);
  form.addEventListener("submit", (e) => { e.preventDefault(); save(); });

  const fileInput = $("#resume-file");
  const upload = async (file) => {
    if (!file) return;
    toast("Reading resume…");
    try { await saveResume(user, file); toast("Resume text saved"); }
    catch (err) { fail(err); }
    fileInput.value = "";
  };
  fileInput.addEventListener("change", () => upload(fileInput.files[0]));
  const zone = $("#drop-zone");
  zone.addEventListener("dragover", (e) => e.preventDefault());
  zone.addEventListener("drop", (e) => { e.preventDefault(); upload(e.dataTransfer.files[0]); });
  $("#resume-replace").addEventListener("click", () => fileInput.click());
});
