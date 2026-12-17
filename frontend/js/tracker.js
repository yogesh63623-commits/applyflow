import { requireUser, fail } from "./shell.js";
import { watchApplications, addApplication, moveApplication, removeApplication } from "./data.js";
import { $, $$, el, icon, safeUrl, shortDate, toDate } from "./util.js";

export const STAGES = { saved: "Saved / Ready to Apply", applied: "Applied", interview: "Assessment / Interview", closed: "Offer / Closed" };
let apps = [];
let user;

const timeline = (a) => (a.appliedAt ? `Applied ${shortDate(a.appliedAt)}` : `Saved ${shortDate(a.createdAt)}`);
const chip = "px-gutter-sm py-gutter-xs rounded bg-surface-muted text-on-surface-secondary border border-border font-label text-label-md";

function stageSelect(a) {
  const select = el("select", { "aria-label": `Stage for ${a.role}`, class: "rounded border border-border bg-surface-subtle py-gutter-xs font-label text-label-md",
    onchange: () => moveApplication(user.uid, a, select.value).catch(fail) },
    ...Object.entries(STAGES).map(([value, label]) => el("option", { value }, label)));
  select.value = a.stage;
  return select;
}

function card(a) {
  const url = safeUrl(a.url);
  return el("article", { class: "bg-surface border border-border rounded-md p-gutter-base shadow-sm flex flex-col gap-gutter-sm" },
    el("div", { class: "flex items-start justify-between gap-gutter-sm" },
      el("div", { class: "min-w-0" },
        el("h3", { class: "font-title text-title-sm" }, a.role),
        el("p", { class: "font-body text-body-sm text-on-surface-secondary" }, a.company)),
      el("button", { type: "button", "aria-label": `Delete ${a.role}`, class: "text-on-surface-muted hover:text-error",
        onclick: () => confirm(`Delete "${a.role}" at ${a.company}?`) && removeApplication(user.uid, a.id).catch(fail) }, icon("delete"))),
    el("div", { class: "flex flex-wrap gap-gutter-xs" }, el("span", { class: chip }, a.portal),
      a.matchScore != null && el("span", { class: chip }, `${a.matchScore}% Match`)),
    el("p", { class: "font-body text-body-sm text-on-surface-muted" }, timeline(a)),
    el("footer", { class: "flex items-center justify-between gap-gutter-sm pt-gutter-sm border-t border-border" },
      url ? el("a", { href: url, target: "_blank", rel: "noopener noreferrer", class: "font-label text-label-md text-primary hover:underline" }, "View JD") : el("span"),
      stageSelect(a)));
}

function draw() {
  const q = $("#tracker-search").value.trim().toLowerCase();
  const portal = $("#portal-filter").value;
  const visible = apps.filter((a) => (portal === "all" || a.portal === portal) && (!q || `${a.role} ${a.company}`.toLowerCase().includes(q)));
  for (const stage of Object.keys(STAGES)) {
    const inStage = visible.filter((a) => a.stage === stage);
    $(`[data-column="${stage}"]`).replaceChildren(...inStage.map(card));
    $(`[data-count="${stage}"]`).textContent = inStage.length;
    $(`[data-kpi="${stage}"]`).textContent = apps.filter((a) => a.stage === stage).length;
  }
  const weekAgo = Date.now() - 7 * 864e5;
  $("#kpi-week").textContent = `+${apps.filter((a) => toDate(a.appliedAt)?.getTime() > weekAgo).length} this week`;
  $("#table-body").replaceChildren(...visible.map((a) => el("tr", {},
    ...[`${a.role} · ${a.company}`, a.portal, a.matchScore != null ? `${a.matchScore}%` : "—"].map((t) => el("td", { class: "px-gutter-base py-gutter-md" }, t)),
    el("td", { class: "px-gutter-base py-gutter-md" }, stageSelect(a)),
    el("td", { class: "px-gutter-base py-gutter-md text-on-surface-muted" }, timeline(a)))));
}

function setView(table) {
  $("#kanban-board").hidden = table;
  $("#table-view").hidden = !table;
  for (const [btn, active] of [[$("#view-kanban-btn"), !table], [$("#view-table-btn"), table]]) {
    btn.setAttribute("aria-pressed", String(active));
    for (const c of ["bg-surface", "text-on-surface", "shadow-sm"]) btn.classList.toggle(c, active);
    btn.classList.toggle("text-on-surface-secondary", !active);
  }
}

requireUser((u) => {
  user = u;
  watchApplications(user.uid, (list) => { apps = list; draw(); }, fail);
  $("#tracker-search").addEventListener("input", draw);
  $("#portal-filter").addEventListener("change", draw);
  $("#view-kanban-btn").addEventListener("click", () => setView(false));
  $("#view-table-btn").addEventListener("click", () => setView(true));

  const dialog = $("#log-dialog");
  const form = $("#log-form");
  $("#log-manual-btn").addEventListener("click", () => dialog.showModal());
  $("#log-cancel").addEventListener("click", () => dialog.close());
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(form));
    try { await addApplication(user.uid, data); form.reset(); dialog.close(); }
    catch (err) { fail(err); }
  });
});
