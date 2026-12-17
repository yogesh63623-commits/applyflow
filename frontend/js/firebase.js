import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import { getAuth, connectAuthEmulator } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";
import { getFirestore, connectFirestoreEmulator } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";
import { getStorage, connectStorageEmulator } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-storage.js";
import { firebaseConfig } from "./firebase-config.js";

// On localhost with the placeholder config, talk to the local emulators.
const useEmulators = ["localhost", "127.0.0.1"].includes(location.hostname)
  && firebaseConfig.apiKey.startsWith("YOUR_");

const app = initializeApp(useEmulators
  ? { apiKey: "demo-key", authDomain: "demo-applyflow.firebaseapp.com", projectId: "demo-applyflow", storageBucket: "demo-applyflow.appspot.com" }
  : firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);

if (useEmulators) {
  connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  connectFirestoreEmulator(db, "127.0.0.1", 8080);
  connectStorageEmulator(storage, "127.0.0.1", 9199);
}
