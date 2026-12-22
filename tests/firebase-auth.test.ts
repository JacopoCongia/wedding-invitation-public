import {
  assertFails,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import { doc, setDoc, setLogLevel, type Firestore } from "firebase/firestore";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  expect,
  test,
  vi,
} from "vitest";
import rules from "../firestore.rules?raw";
import { createAccount, deleteAllAccounts } from "../scripts/emulatorAccounts";
import { type AccessStatus } from "../src/types/auth";
import {
  sendPasswordReset,
  signIn,
  signOut,
  watchAccess,
} from "../src/utils/firebaseAuth";
import { fetchRsvps } from "../src/utils/firestoreRsvps";

// The website's real login, run against the Auth and Firestore emulators with
// the real rules

const PASSWORD = "test-only";

let env: RulesTestEnvironment;
let status: AccessStatus | undefined;
let stopWatching: () => void;

const watch = (weddingId: string) => {
  stopWatching?.();
  status = undefined;
  stopWatching = watchAccess(weddingId, (next) => {
    status = next;
  });
};
const expectStatus = (expected: AccessStatus) =>
  vi.waitFor(() => expect(status).toBe(expected), 5000);

beforeAll(async () => {
  setLogLevel("silent"); // hide the expected "permission denied" warnings
  env = await initializeTestEnvironment({
    projectId: "demo-wedding",
    firestore: { rules },
  });
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore() as unknown as Firestore;
    await setDoc(doc(db, "weddings/ours/admins/couple"), {});
    await setDoc(doc(db, "weddings/theirs/admins/other-couple"), {});
  });
  await deleteAllAccounts();
  await createAccount("couple", "couple@example.com", PASSWORD);
  await createAccount("other-couple", "other@example.com", PASSWORD);
  await createAccount("nobody", "nobody@example.com", PASSWORD);
});

beforeEach(() => watch("ours"));

afterEach(async () => {
  stopWatching();
  await signOut();
});

afterAll(async () => {
  await deleteAllAccounts();
  await env?.cleanup();
});

test("a visitor who isn't signed in gets nothing", async () => {
  await expectStatus("signed_out");
  await assertFails(fetchRsvps("ours"));
});

test("the couple signs in, reads the RSVPs and signs out", async () => {
  expect(await signIn("couple@example.com", PASSWORD)).toBeNull();
  await expectStatus("admin");
  expect(await fetchRsvps("ours")).toEqual([]);

  await signOut();
  await expectStatus("signed_out");
  await assertFails(fetchRsvps("ours"));
});

test.each([
  ["someone on no admin list", "nobody@example.com"],
  ["the admin of another wedding", "other@example.com"],
])("%s signs in but gets nothing", async (_, email) => {
  expect(await signIn(email, PASSWORD)).toBeNull();
  await expectStatus("not_admin");
  await assertFails(fetchRsvps("ours"));
});

test("the same account is checked against the site's own wedding", async () => {
  await signIn("other@example.com", PASSWORD);
  await expectStatus("not_admin");
  watch("theirs");
  await expectStatus("admin");
});

test.each([
  ["a wrong password", "couple@example.com", "wrong"],
  ["an unknown email", "stranger@example.com", PASSWORD],
  ["a badly written email", "couple", PASSWORD],
])("%s is refused", async (_, email, password) => {
  expect(await signIn(email, password)).toBe("wrong_details");
  await expectStatus("signed_out");
});

test("a password reset doesn't reveal which emails have an account", async () => {
  expect(await sendPasswordReset("couple@example.com", "it")).toBeNull();
  expect(await sendPasswordReset("stranger@example.com", "it")).toBeNull();
});
