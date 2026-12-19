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

  chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
    if (msg?.type !== "applyflow-fill") return;
    reply(fillPage(msg.profile));
  });
})();
