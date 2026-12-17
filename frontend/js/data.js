import {
  doc, collection, runTransaction, getDocs, addDoc, setDoc, updateDoc, deleteDoc,
  onSnapshot, query, orderBy, limit, serverTimestamp,
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";
import { ref, uploadBytes, getDownloadURL } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-storage.js";
import { db, storage } from "./firebase.js";

/** Fields mirrored to syncProfiles/{token}, which the Chrome extension reads. */
export const SYNC_FIELDS = [
  "fullName", "email", "phone", "city", "linkedinUrl", "githubUrl",
  "degree", "branch", "cgpa", "graduationYear", "targetRoles", "preferredLocations",
  "willingToRelocate", "currentCtc", "expectedSalaryMin", "expectedSalaryMax",
  "noticePeriod", "earliestJoiningDate", "preferences",
];

const userRef = (uid) => doc(db, "users", uid);
const syncRef = (token) => doc(db, "syncProfiles", token);

export function newSyncToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return "af_" + [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function syncCopy(uid, profile) {
  const copy = { ownerUid: uid, updatedAt: serverTimestamp() };
  for (const key of SYNC_FIELDS) if (profile[key] !== undefined) copy[key] = profile[key];
  return copy;
}

/** Writes the profile and its extension copy together, creating both on first sign-in. */
export function saveProfile(user, patch = {}, { rotateToken = false } = {}) {
  return runTransaction(db, async (tx) => {
    const snap = await tx.get(userRef(user.uid));
    const current = snap.exists() ? snap.data() : {
      email: user.email ?? "",
      fullName: user.displayName ?? "",
      willingToRelocate: false,
      targetRoles: [],
      preferredLocations: [],
      preferences: { autoDetect: true, autoLog: true },
      createdAt: serverTimestamp(),
    };
    const token = rotateToken || !current.syncToken ? newSyncToken() : current.syncToken;
    if (current.syncToken && current.syncToken !== token) tx.delete(syncRef(current.syncToken));
    const next = { ...current, ...patch, syncToken: token, updatedAt: serverTimestamp() };
    tx.set(userRef(user.uid), next);
    tx.set(syncRef(token), syncCopy(user.uid, next));
    return next;
  });
}

export const watchProfile = (uid, cb, onError) =>
  onSnapshot(userRef(uid), (s) => s.exists() && cb(s.data()), onError);

// ---- Resume ----
export const MAX_RESUME_BYTES = 5 * 1024 * 1024;

async function extractPdfText(file) {
  const pdfjs = await import("https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.min.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = "https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs";
  const pdf = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
  const pages = [];
  for (let i = 1; i <= pdf.numPages; i++) {
    const content = await (await pdf.getPage(i)).getTextContent();
    pages.push(content.items.map((item) => item.str).join(" "));
  }
  return pages.join("\n").slice(0, 100000);
}

export async function uploadResume(user, file) {
  if (file.type !== "application/pdf") throw new Error("Please choose a PDF file.");
  if (file.size >= MAX_RESUME_BYTES) throw new Error("The PDF must be smaller than 5 MB.");
  const path = `resumes/${user.uid}/resume.pdf`;
  await uploadBytes(ref(storage, path), file, { contentType: "application/pdf" });
  let resumeText = "";
  try { resumeText = await extractPdfText(file); }
  catch (err) { console.warn("Could not extract resume text", err); }
  await saveProfile(user, {
    resume: { fileName: file.name, size: file.size, path, uploadedAt: new Date().toISOString() },
    resumeText,
  });
  return { textFound: resumeText.trim().length > 0 };
}

export const resumeUrl = (path) => getDownloadURL(ref(storage, path));

// ---- Applications ----
const appsRef = (uid) => collection(db, "users", uid, "applications");

export const watchApplications = (uid, cb, onError) =>
  onSnapshot(query(appsRef(uid), orderBy("createdAt", "desc")),
    (s) => cb(s.docs.map((d) => ({ id: d.id, ...d.data({ serverTimestamps: "estimate" }) }))), onError);

const stamps = () => ({ createdAt: serverTimestamp(), updatedAt: serverTimestamp() });

export const addApplication = (uid, data) =>
  addDoc(appsRef(uid), { ...data, ...(data.stage === "applied" && { appliedAt: serverTimestamp() }), ...stamps() });

/** Uses the job id as the document id so saving a job twice never duplicates it. */
export const trackJob = (uid, job) =>
  setDoc(doc(appsRef(uid), job.id), {
    jobId: job.id, company: job.company ?? "", role: job.title ?? "", portal: job.portal ?? "Other",
    url: job.url ?? "", matchScore: job.score ?? null, stage: "saved", ...stamps(),
  });

export const moveApplication = (uid, app, stage) =>
  updateDoc(doc(appsRef(uid), app.id), {
    stage, updatedAt: serverTimestamp(),
    ...(stage === "applied" && !app.appliedAt && { appliedAt: serverTimestamp() }),
  });

export const removeApplication = (uid, id) => deleteDoc(doc(appsRef(uid), id));

// ---- Shared jobs (written only by the aggregator) ----
export async function fetchMatchedJobs(uid) {
  const [jobs, matches] = await Promise.all([
    getDocs(query(collection(db, "jobs"), orderBy("fetchedAt", "desc"), limit(100))),
    getDocs(collection(db, "users", uid, "matches")),
  ]);
  const scores = new Map(matches.docs.map((d) => [d.id, d.data().score]));
  return jobs.docs
    .map((d) => ({ id: d.id, ...d.data(), score: scores.get(d.id) ?? null }))
    .sort((a, b) => (b.score ?? -1) - (a.score ?? -1));
}
