import { initializeApp } from "firebase/app";
// The "lite" version asks the server every time and has no offline queue: a
// request without a connection fails, instead of waiting and being sent later
import {
  connectFirestoreEmulator,
  getFirestore,
} from "firebase/firestore/lite";

export const app = initializeApp({
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
});

// "npm run dev:emulators": a Firebase that runs only on this computer
export const usesEmulators = import.meta.env.MODE === "emulators";

export const db = getFirestore(app);
if (usesEmulators) connectFirestoreEmulator(db, "127.0.0.1", 8080);
