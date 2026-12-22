import {
  assertFails,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  setLogLevel,
  type Firestore,
} from "firebase/firestore";
import { afterAll, beforeAll, beforeEach, expect, test, vi } from "vitest";
import rules from "../firestore.rules?raw";
import { type FormState } from "../src/types/rsvp-form";
import { fetchRsvps, sendRsvp } from "../src/utils/firestoreRsvps";

// The website's Firestore functions, run against the emulator with the real
// rules. "current.db" decides who is using the website: a guest or the couple.
const current = vi.hoisted(() => ({ db: undefined as unknown }));
vi.mock("../src/utils/firebase", () => ({
  get db() {
    return current.db;
  },
}));

const INVITE = "open-invite-000000000001";

let env: RulesTestEnvironment;

const beGuest = () => {
  current.db = env.unauthenticatedContext().firestore();
};
const beCouple = (uid = "couple") => {
  current.db = env.authenticatedContext(uid).firestore();
};
const isAnswered = async () => {
  const path = `weddings/ours/invitations/${INVITE}`;
  return (await getDoc(doc(current.db as Firestore, path))).get("answered");
};

const form = (overrides: Partial<FormState> = {}): FormState => ({
  firstName: "Ada",
  lastName: "Rossi",
  email: "ada@example.com",
  attendance: true,
  menu: "regular",
  dietaryRestrictions: "Nuts",
  plusOnes: [
    {
      firstName: "Leo",
      lastName: "Bianchi",
      menu: "vegetarian",
      dietaryRestrictions: "",
    },
  ],
  ...overrides,
});

beforeAll(async () => {
  setLogLevel("silent"); // hide the expected "permission denied" warnings
  env = await initializeTestEnvironment({
    projectId: "demo-wedding",
    firestore: { rules },
  });
});

afterAll(() => env?.cleanup());

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore() as unknown as Firestore;
    await setDoc(doc(db, "weddings/ours/admins/couple"), {});
    await setDoc(doc(db, `weddings/ours/invitations/${INVITE}`), {
      maxGuests: 2,
      active: true,
      answered: false,
      createdAt: serverTimestamp(),
    });
  });
});

test("the couple sees exactly what a guest sent", async () => {
  beGuest();
  await sendRsvp(form(), "ours", INVITE);
  expect(await isAnswered()).toBe(true);

  beCouple();
  const [rsvp, ...others] = await fetchRsvps("ours");
  expect(others).toEqual([]);
  expect(rsvp).toEqual({
    ...form(),
    id: INVITE,
    submittedAt: expect.any(Date),
  });
  expect(Math.abs(Date.now() - rsvp.submittedAt.getTime())).toBeLessThan(
    60_000,
  );
});

test("a guest can decline", async () => {
  beGuest();
  await sendRsvp(
    form({
      attendance: false,
      menu: "",
      dietaryRestrictions: "",
      plusOnes: [],
    }),
    "ours",
    INVITE,
  );
  expect(await isAnswered()).toBe(true);
});

test("a refused RSVP is reported and leaves the invitation open", async () => {
  beGuest();
  const [plusOne] = form().plusOnes;
  const tooMany = form({ plusOnes: [plusOne, plusOne] });
  await assertFails(sendRsvp(tooMany, "ours", INVITE));
  expect(await isAnswered()).toBe(false);
});

test("sending twice on one invitation is reported and changes nothing", async () => {
  beGuest();
  await sendRsvp(form(), "ours", INVITE);
  await assertFails(sendRsvp(form({ firstName: "Eve" }), "ours", INVITE));

  beCouple();
  expect((await fetchRsvps("ours")).map((r) => r.firstName)).toEqual(["Ada"]);
});

test("guests and other couples can't fetch the RSVPs", async () => {
  beGuest();
  await assertFails(fetchRsvps("ours"));
  beCouple("other-couple");
  await assertFails(fetchRsvps("ours"));
});
