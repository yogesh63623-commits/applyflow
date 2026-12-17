import {
  onAuthStateChanged, signInWithPopup, GoogleAuthProvider,
  signInWithEmailAndPassword, createUserWithEmailAndPassword, sendPasswordResetEmail,
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";
import { auth } from "./firebase.js";
import { $ } from "./util.js";

const form = $("#auth-form");
const message = $("#auth-message");
let creating = false;

onAuthStateChanged(auth, (user) => user && location.replace("jobs.html"));

const FRIENDLY = {
  "auth/invalid-credential": "Wrong email or password.",
  "auth/email-already-in-use": "An account with this email already exists. Try signing in.",
  "auth/weak-password": "Use at least 6 characters for the password.",
  "auth/popup-closed-by-user": "Google sign-in was closed before finishing.",
};
const show = (text) => (message.textContent = text);
const run = (promise) => promise.catch((err) => show(FRIENDLY[err.code] || err.message));

$("#google-btn").addEventListener("click", () => run(signInWithPopup(auth, new GoogleAuthProvider())));
$("#mode-btn").addEventListener("click", () => {
  creating = !creating;
  $("#submit-btn").textContent = creating ? "Create account" : "Sign in";
  $("#mode-btn").textContent = creating ? "I already have an account" : "Create a new account";
  form.password.autocomplete = creating ? "new-password" : "current-password";
  show("");
});
$("#reset-btn").addEventListener("click", () => {
  if (!form.email.reportValidity() || !form.email.value) return show("Enter your email first.");
  run(sendPasswordResetEmail(auth, form.email.value).then(() => show("If that account exists, a reset email is on its way.")));
});
form.addEventListener("submit", (e) => {
  e.preventDefault();
  show("");
  const action = creating ? createUserWithEmailAndPassword : signInWithEmailAndPassword;
  run(action(auth, form.email.value, form.password.value));
});
