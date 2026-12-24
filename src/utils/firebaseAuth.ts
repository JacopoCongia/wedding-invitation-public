import { FirebaseError } from "firebase/app";
import {
  browserLocalPersistence,
  connectAuthEmulator,
  indexedDBLocalPersistence,
  initializeAuth,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
} from "firebase/auth";
import { doc, getDoc } from "firebase/firestore/lite";
import { type AccessStatus, type AuthProblem } from "../types/auth";
import { app, db, usesEmulators } from "./firebase";
import { withTimeout } from "./withTimeout";

// Lighter than getAuth(), which also loads the code for Google-style pop-ups.
// The sign-in is saved in the browser, so it survives a reload.
const auth = initializeAuth(app, {
  persistence: [indexedDBLocalPersistence, browserLocalPersistence],
});
if (usesEmulators) {
  connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
}

export const watchAccess = (
  weddingId: string,
  onChange: (status: AccessStatus) => void,
): (() => void) => {
  let isStopped = false;

  const stopListening = onAuthStateChanged(auth, async (user) => {
    if (!user) return onChange("signed_out");

    onChange("checking");
    let status: AccessStatus;
    try {
      const admin = await withTimeout(
        getDoc(doc(db, "weddings", weddingId, "admins", user.uid)),
      );
      status = admin.exists() ? "admin" : "not_admin";
    } catch (err) {
      console.error("Failed to check the admin list:", err);
      status = "unavailable";
    }
    // Ignore the answer if this person has signed out in the meantime
    if (!isStopped && auth.currentUser?.uid === user.uid) onChange(status);
  });

  return () => {
    isStopped = true;
    stopListening();
  };
};

const getProblem = (err: unknown): AuthProblem => {
  switch (err instanceof FirebaseError && err.code) {
    // Newer projects always answer "invalid-credential", so nobody can find
    // out which emails have an account. Older ones and the emulator say more.
    case "auth/invalid-credential":
    case "auth/user-not-found":
    case "auth/wrong-password":
    case "auth/invalid-email":
      return "wrong_details";
    case "auth/too-many-requests":
      return "too_many_attempts";
    case "auth/network-request-failed":
      return "no_connection";
    default:
      console.error("Firebase Auth failed:", err);
      return "failed";
  }
};

export const signIn = async (
  email: string,
  password: string,
): Promise<AuthProblem | null> => {
  try {
    await signInWithEmailAndPassword(auth, email, password);
    return null;
  } catch (err) {
    return getProblem(err);
  }
};

export const signOut = (): Promise<void> => firebaseSignOut(auth);

export const sendPasswordReset = async (
  email: string,
  language: string,
): Promise<AuthProblem | null> => {
  auth.languageCode = language; // the language of the email
  try {
    await sendPasswordResetEmail(auth, email);
    return null;
  } catch (err) {
    // Don't reveal that an email has no account
    if (err instanceof FirebaseError && err.code === "auth/user-not-found") {
      return null;
    }
    return getProblem(err);
  }
};
