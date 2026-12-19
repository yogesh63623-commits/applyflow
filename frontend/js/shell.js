// Shared page frame: auth guard, sidebar, user card.
import { onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";
import { auth } from "./firebase.js";
import { saveProfile, watchProfile } from "./data.js";
import { $, toast } from "./util.js";

export function fail(err) {
  console.error(err);
  toast(err?.code === "permission-denied"
    ? "Permission denied. Check that the security rules are deployed."
    : err?.message || "Something went wrong.");
}

export function requireUser(onReady) {
  const sidebar = $("#sidebar-nav");
  $("#mobile-menu-btn").addEventListener("click", () => {
    const open = sidebar.classList.contains("hidden");
    sidebar.classList.toggle("hidden", !open);
    for (const c of ["flex", "fixed", "inset-y-0", "left-0", "w-[240px]"]) sidebar.classList.toggle(c, open);
  });
  $("#logout-btn").addEventListener("click", () => signOut(auth).catch(fail));

  let started = false;
  onAuthStateChanged(auth, async (user) => {
    if (!user) return location.replace("index.html");
    if (started) return;
    started = true;
    document.body.classList.remove("invisible");
    try {
      await saveProfile(user);
      watchProfile(user.uid, (p) => {
        const name = p.fullName || user.email || "You";
        $("#user-name").textContent = name;
        $("#user-role").textContent = p.targetRoles?.[0] || "Add a target role";
        $("#user-initials").textContent = name.split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
      }, fail);
      await onReady(user);
    } catch (err) { fail(err); }
  });
}
