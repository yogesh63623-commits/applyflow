import { requireUser, fail } from "./shell.js";
import { saveProfile, uploadResume, watchProfile, watchApplications, fetchMatchedJobs, trackJob } from "./data.js";
import { $, el, icon, toast, setSwitch, isOn, safeUrl, toDate } from "./util.js";

const COMPLETENESS = ["fullName", "phone", "city", "linkedinUrl", "githubUrl", "resume", "degree", "branch",
  "cgpa", "graduationYear", "targetRoles", "preferredLocations", "currentCtc", "expectedSalaryMin", "noticePeriod"];
const chip = "inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded bg-surface-muted text-on-surface-secondary border border-border font-label text-label-md";
let jobs = [];
let tracked = new Map();
let user;

function card(job) {
  const app = tracked.get(job.id);
  const url = safeUrl(job.url);
  const track = () => trackJob(user.uid, job).then(() => toast("Saved to your tracker")).catch(fail);
  return el("article", { class: "bg-surface border border-border rounded-md p-gutter-lg shadow-sm flex flex-col gap-gutter-md" },
    el("header", { class: "flex items-start justify-between gap-gutter-md" },
      el("div", {},
        el("h3", { class: "font-title text-title-md text-on-surface" }, job.title || "Untitled role"),
        el("p", { class: "font-body text-body-sm text-on-surface-secondary" }, job.company || "")),
      el("div", { class: "flex items-center gap-gutter-sm shrink-0" },
        el("span", { class: chip }, job.portal || "Other"),
        el("span", { class: "px-gutter-sm py-gutter-xs rounded-full bg-success-container text-on-success-container font-label text-label-md" },
          job.score === null ? "Not scored" : `${job.score}% Match`))),
    el("div", { class: "flex flex-wrap gap-gutter-sm" },
      job.location && el("span", { class: chip }, icon("location_on", "text-[14px]"), job.location),
      job.salary && el("span", { class: chip }, job.salary),
      job.skills?.length && el("span", { class: chip }, job.skills.join(" · "))),
    el("footer", { class: "flex justify-end gap-gutter-sm pt-gutter-sm border-t border-border" },
      el("button", { type: "button", disabled: !!app, onclick: track, class: "inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded border border-border font-label text-label-md disabled:opacity-60" },
        icon("bookmark"), app ? "In tracker" : "Save"),
      url && el("a", { href: url, target: "_blank", rel: "noopener noreferrer", onclick: () => !app && track(), class: "inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded bg-primary text-on-primary font-label text-label-md" },
        icon("open_in_new"), "Open application")));
}

function draw() {
  const q = $("#job-search").value.trim().toLowerCase();
  const portal = $("#portal-filter").value;
  const visible = jobs.filter((j) =>
    (portal === "all" || j.portal === portal) &&
    (!q || [j.title, j.company, j.location, ...(j.skills ?? [])].join(" ").toLowerCase().includes(q)));
  $("#jobs-list").replaceChildren(...visible.map(card));
  if (!visible.length) $("#jobs-list").append(el("p", { class: "border border-dashed border-border-strong rounded-md p-gutter-xl text-center text-on-surface-muted" },
    jobs.length ? "No jobs match these filters." : "No jobs yet. They will appear here once the aggregator (Phase 3) runs."));
  $("#match-count").textContent = `Showing ${visible.length} of ${jobs.length}`;
}

async function loadJobs() {
  jobs = await fetchMatchedJobs(user.uid);
  const today = new Date().toDateString();
  $("#kpi-new").textContent = jobs.filter((j) => toDate(j.fetchedAt)?.toDateString() === today).length;
  draw();
}

requireUser(async (u) => {
  user = u;
  const salary = $("#vault-salary");
  const notice = $("#vault-notice");
  const relocate = $("#relocate-toggle");
  const save = (patch) => saveProfile(user, patch).then(() => toast("Saved")).catch(fail);

  watchProfile(user.uid, (p) => {
    const filled = COMPLETENESS.filter((k) => (Array.isArray(p[k]) ? p[k].length : p[k])).length;
    $("#kpi-profile").textContent = `${Math.round((filled / COMPLETENESS.length) * 100)}%`;
    $("#vault-resume").textContent = p.resume?.fileName ?? "No resume yet";
    if (document.activeElement !== salary)
      salary.value = [p.expectedSalaryMin, p.expectedSalaryMax].filter(Boolean).join(" - ");
    notice.value = p.noticePeriod ?? "";
    setSwitch(relocate, !!p.willingToRelocate);
    $("#relocate-status-text").textContent = p.willingToRelocate ? "Yes" : "No";
    $("#api-key-value").textContent = `${p.syncToken.slice(0, 7)}…${p.syncToken.slice(-4)}`;
    $("#copy-api-key-btn").onclick = () =>
      navigator.clipboard.writeText(p.syncToken).then(() => toast("Sync token copied")).catch(fail);
  }, fail);

  watchApplications(user.uid, (apps) => {
    tracked = new Map(apps.map((a) => [a.id, a]));
    const weekAgo = Date.now() - 7 * 864e5;
    $("#kpi-saved").textContent = apps.filter((a) => a.stage === "saved").length;
    $("#kpi-applied").textContent = apps.filter((a) => toDate(a.appliedAt)?.getTime() > weekAgo).length;
    draw();
  }, fail);

  salary.addEventListener("change", () => {
    const [min = "", max = ""] = salary.value.split(/\s*(?:-|–|to)\s*/);
    save({ expectedSalaryMin: min.trim(), expectedSalaryMax: max.trim() });
  });
  notice.addEventListener("change", () => save({ noticePeriod: notice.value }));
  relocate.addEventListener("click", () => save({ willingToRelocate: !isOn(relocate) }));

  const file = $("#vault-file");
  $("#vault-replace").addEventListener("click", () => file.click());
  file.addEventListener("change", async () => {
    if (!file.files[0]) return;
    toast("Uploading resume…");
    try { await uploadResume(user, file.files[0]); toast("Resume uploaded"); } catch (err) { fail(err); }
    file.value = "";
  });

  $("#job-search").addEventListener("input", draw);
  $("#portal-filter").addEventListener("change", draw);
  $("#sync-jobs-btn").addEventListener("click", () => loadJobs().then(() => toast("Job list refreshed")).catch(fail));
  await loadJobs();
});
