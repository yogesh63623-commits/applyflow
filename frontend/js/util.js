export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

/** Build a DOM node. Text is always set as text, never parsed as HTML. */
export function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === null || v === undefined || v === false) continue;
    if (k === "class") node.className = v;
    else if (k.startsWith("on")) node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v === true ? "" : v);
  }
  node.append(...children.filter((c) => c !== null && c !== undefined && c !== false));
  return node;
}

export const icon = (name, cls = "text-[16px]") =>
  el("span", { class: `material-symbols-outlined ${cls}`, "aria-hidden": "true" }, name);

let toastTimer;
export function toast(message) {
  const box = $("#toast-banner");
  box.textContent = message;
  box.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (box.hidden = true), 3500);
}

export function setSwitch(btn, on) {
  btn.setAttribute("aria-checked", String(on));
  btn.classList.toggle("bg-primary", on);
  btn.classList.toggle("bg-border-strong", !on);
  const thumb = btn.querySelector("span");
  thumb.classList.toggle("translate-x-5", on);
  thumb.classList.toggle("translate-x-0", !on);
}
export const isOn = (btn) => btn.getAttribute("aria-checked") === "true";

/** Only http(s) links are ever opened; job data comes from scraped pages. */
export const safeUrl = (url) => (/^https?:\/\//i.test(url || "") ? url : null);

export const toDate = (ts) => (ts?.toDate ? ts.toDate() : null);
export const shortDate = (ts) =>
  toDate(ts)?.toLocaleDateString("en-IN", { day: "numeric", month: "short" }) ?? "just now";
