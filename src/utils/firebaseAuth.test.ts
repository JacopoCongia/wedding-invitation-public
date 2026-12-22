import { FirebaseError } from "firebase/app";
import {
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  type NextOrObserver,
  type User,
} from "firebase/auth";
import { getDocFromServer } from "firebase/firestore";
import { beforeEach, expect, test, vi } from "vitest";
import { sendPasswordReset, signIn, watchAccess } from "./firebaseAuth";

// Situations the emulator can't produce. The rest is in tests/firebase-auth.test.ts

const auth = vi.hoisted(() => ({
  currentUser: null as { uid: string } | null,
  languageCode: "",
}));
vi.mock("./firebase", () => ({ app: {}, db: {}, usesEmulators: false }));
vi.mock("firebase/firestore", () => ({
  doc: vi.fn(),
  getDocFromServer: vi.fn(),
}));
vi.mock("firebase/auth", () => ({
  browserLocalPersistence: {},
  indexedDBLocalPersistence: {},
  initializeAuth: () => auth,
  onAuthStateChanged: vi.fn(),
  sendPasswordResetEmail: vi.fn(),
  signInWithEmailAndPassword: vi.fn(),
  signOut: vi.fn(),
}));

const error = (code: string) => new FirebaseError(code, "made up");

// Starts watching, and returns a function that switches to another user
const watch = (onChange: (status: string) => void) => {
  const stop = watchAccess("ours", onChange);
  const listener = vi.mocked(onAuthStateChanged).mock.lastCall?.[1];
  const switchTo = (uid: string | null) => {
    auth.currentUser = uid ? { uid } : null;
    (listener as Extract<NextOrObserver<User>, (u: User | null) => unknown>)(
      auth.currentUser as User | null,
    );
  };
  return { stop, switchTo };
};

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

test.each([
  ["auth/invalid-credential", "wrong_details"],
  ["auth/invalid-email", "wrong_details"],
  ["auth/too-many-requests", "too_many_attempts"],
  ["auth/network-request-failed", "no_connection"],
  ["auth/something-new", "failed"],
])("%s is reported as %s", async (code, problem) => {
  vi.mocked(signInWithEmailAndPassword).mockRejectedValue(error(code));
  expect(await signIn("ada@example.com", "secret")).toBe(problem);
  vi.mocked(sendPasswordResetEmail).mockRejectedValue(error(code));
  expect(await sendPasswordReset("ada@example.com", "it")).toBe(problem);
});

test("the reset email is in the website's language", async () => {
  await sendPasswordReset("ada@example.com", "it");
  expect(auth.languageCode).toBe("it");
});

test("a failed check of the admin list is reported, not taken as a no", async () => {
  const onChange = vi.fn();
  vi.mocked(getDocFromServer).mockRejectedValue(error("unavailable"));
  watch(onChange).switchTo("couple");
  await vi.waitFor(() =>
    expect(onChange.mock.calls).toEqual([["checking"], ["unavailable"]]),
  );
});

test.each(["signing out", "leaving the page"])(
  "a late answer is ignored after %s",
  async (action) => {
    let answer: (snapshot: object) => void = () => {};
    vi.mocked(getDocFromServer).mockImplementation(
      () => new Promise((resolve) => (answer = resolve as typeof answer)),
    );
    vi.mocked(onAuthStateChanged).mockReturnValue(() => {});
    const onChange = vi.fn();
    const { stop, switchTo } = watch(onChange);

    switchTo("couple");
    if (action === "signing out") switchTo(null);
    else stop();
    answer({ exists: () => true });
    await new Promise((resolve) => setTimeout(resolve));
    expect(onChange).not.toHaveBeenCalledWith("admin");
  },
);
