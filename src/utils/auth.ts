import { type AccessStatus, type AuthProblem } from "../types/auth";

// The couple's login. Only real wedding sites use it: the demo has none.
// This only decides what the page shows; firestore.rules protects the data.

// Loaded on demand, so guests and the demo never download the login code
const loadAuth = () => import("./firebaseAuth");

// Reports now, and after every sign-in or sign-out, whether the visitor is an
// admin of this wedding. Returns a function that stops it.
export const watchAccess = (
  weddingId: string,
  onChange: (status: AccessStatus) => void,
): (() => void) => {
  let isStopped = false;
  let stop = () => {
    isStopped = true;
  };

  loadAuth().then(
    (auth) => {
      if (!isStopped) stop = auth.watchAccess(weddingId, onChange);
    },
    (err) => {
      console.error("Failed to load the login:", err);
      if (!isStopped) onChange("unavailable");
    },
  );

  return () => stop();
};

export const signIn = async (
  email: string,
  password: string,
): Promise<AuthProblem | null> => (await loadAuth()).signIn(email, password);

export const signOut = async (): Promise<void> => (await loadAuth()).signOut();

// Firebase emails a link for choosing a new password
export const sendPasswordReset = async (
  email: string,
  language: string,
): Promise<AuthProblem | null> =>
  (await loadAuth()).sendPasswordReset(email, language);
