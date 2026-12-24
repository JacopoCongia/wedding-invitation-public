import {
  assertFails,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import {
  doc,
  serverTimestamp,
  setDoc,
  setLogLevel,
  updateDoc,
  type Firestore,
} from "firebase/firestore";
import { deleteApp, initializeApp, type FirebaseApp } from "firebase/app";
import * as lite from "firebase/firestore/lite";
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
import { type FormState } from "../src/types/rsvp-form";
import {
  fetchInvitation,
  fetchRsvps,
  sendRsvp,
} from "../src/utils/firestoreRsvps";

// The website's Firestore functions, run against the emulator with the real
// rules. "current.db" decides who is using the website: a guest or the couple.
const current = vi.hoisted(() => ({ db: undefined as unknown }));
vi.mock("../src/utils/firebase", () => ({
  get db() {
    return current.db;
  },
}));

const INVITE = "open-invite-000000000001";

const OPEN = { status: "open", maxGuests: 2 };

let env: RulesTestEnvironment;
let apps: FirebaseApp[] = [];

// The website uses the "lite" version of Firestore, so these tests do too
const connectAs = (uid?: string) => {
  const app = initializeApp(
    { projectId: "demo-wedding" },
    `app-${apps.length}`,
  );
  apps.push(app);
  const db = lite.getFirestore(app);
  lite.connectFirestoreEmulator(
    db,
    "127.0.0.1",
    8080,
    uid ? { mockUserToken: { sub: uid } } : {},
  );
  current.db = db;
};
const beGuest = () => connectAs();
const beCouple = (uid = "couple") => connectAs(uid);

const changeInvitation = (changes: object) =>
  env.withSecurityRulesDisabled((context) =>
    updateDoc(
      doc(
        context.firestore() as unknown as Firestore,
        `weddings/ours/invitations/${INVITE}`,
      ),
      changes,
    ),
  );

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
  // Hide the expected "permission denied" warnings
  setLogLevel("silent");
  lite.setLogLevel("silent");
  env = await initializeTestEnvironment({
    projectId: "demo-wedding",
    firestore: { rules },
  });
});

afterAll(() => env?.cleanup());

afterEach(async () => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  await Promise.all(apps.map(deleteApp));
  apps = [];
});

beforeEach(async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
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

const sentNames = async () => {
  beCouple();
  return (await fetchRsvps("ours")).map((rsvp) => rsvp.firstName);
};

test("an open invitation says how many people it's for", async () => {
  beGuest();
  expect(await fetchInvitation("ours", INVITE)).toEqual(OPEN);
});

test("a revoked invitation is reported, even if it was answered", async () => {
  beGuest();
  await changeInvitation({ active: false });
  expect(await fetchInvitation("ours", INVITE)).toEqual({ status: "revoked" });
  await changeInvitation({ answered: true });
  expect(await fetchInvitation("ours", INVITE)).toEqual({ status: "revoked" });
});

test.each(["unknown", "", "a/b", "..", "__a__", "è", "%"])(
  "the invite ID %j isn't found",
  async (inviteId) => {
    beGuest();
    expect(await fetchInvitation("ours", inviteId)).toEqual({
      status: "not_found",
    });
  },
);

test("another wedding's invitation isn't found", async () => {
  beGuest();
  expect(await fetchInvitation("theirs", INVITE)).toEqual({
    status: "not_found",
  });
});

test("the couple sees exactly what a guest sent", async () => {
  beGuest();
  expect(await sendRsvp(form(), "ours", INVITE)).toEqual({ status: "sent" });
  // Nothing about the RSVP itself
  expect(await fetchInvitation("ours", INVITE)).toEqual({ status: "answered" });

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
  const declined = form({
    attendance: false,
    menu: "",
    dietaryRestrictions: "",
    plusOnes: [],
  });
  expect(await sendRsvp(declined, "ours", INVITE)).toEqual({ status: "sent" });
});

test("more people than seats is refused and leaves the invitation open", async () => {
  beGuest();
  const [plusOne] = form().plusOnes;
  const tooMany = form({ plusOnes: [plusOne, plusOne] });
  expect(await sendRsvp(tooMany, "ours", INVITE)).toEqual(OPEN);
  expect(await sentNames()).toEqual([]);
});

test("an invitation answered while the form is open keeps the first RSVP", async () => {
  beGuest();
  await sendRsvp(form(), "ours", INVITE);
  expect(await sendRsvp(form({ firstName: "Eve" }), "ours", INVITE)).toEqual({
    status: "answered",
  });
  expect(await sentNames()).toEqual(["Ada"]);
});

test("an invitation revoked while the form is open refuses the RSVP", async () => {
  beGuest();
  await changeInvitation({ active: false });
  expect(await sendRsvp(form(), "ours", INVITE)).toEqual({ status: "revoked" });
  expect(await sentNames()).toEqual([]);
});

test("an RSVP sent without a connection fails, never arrives later and can be retried", async () => {
  beGuest();
  const offline = vi.fn().mockRejectedValue(new TypeError("Failed to fetch"));
  vi.stubGlobal("fetch", offline);
  await expect(fetchInvitation("ours", INVITE)).rejects.toThrow();
  await expect(sendRsvp(form(), "ours", INVITE)).rejects.toThrow();
  expect(offline).toHaveBeenCalled();

  vi.unstubAllGlobals(); // the connection is back
  await new Promise((resolve) => setTimeout(resolve, 1000));
  expect(await fetchInvitation("ours", INVITE)).toEqual(OPEN);
  expect(await sendRsvp(form(), "ours", INVITE)).toEqual({ status: "sent" });
  expect(await sentNames()).toEqual(["Ada"]);
});

test("an RSVP that arrives is recognised even if the server's reply is lost", async () => {
  beGuest();
  const realFetch = fetch;
  vi.stubGlobal(
    "fetch",
    vi.fn(realFetch).mockImplementationOnce(async (...request) => {
      await realFetch(...request);
      throw new TypeError("Failed to fetch");
    }),
  );
  expect(await sendRsvp(form(), "ours", INVITE)).toEqual({
    status: "answered",
  });
  expect(await sentNames()).toEqual(["Ada"]);
});

test("an RSVP that arrives after giving up isn't saved twice by the retry", async () => {
  beGuest();
  const realFetch = fetch;
  let deliver = async () => {};
  vi.stubGlobal(
    "fetch",
    vi.fn(realFetch).mockImplementationOnce(
      (...request) =>
        new Promise((resolve) => {
          deliver = async () => resolve(await realFetch(...request));
        }),
    ),
  );
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  const sending = sendRsvp(form(), "ours", INVITE);
  await vi.advanceTimersByTimeAsync(15_000);
  vi.useRealTimers();
  expect(await sending).toEqual(OPEN);

  await deliver();
  expect(await sendRsvp(form({ firstName: "Eve" }), "ours", INVITE)).toEqual({
    status: "answered",
  });
  expect(await sentNames()).toEqual(["Ada"]);
});

test("a connection that hangs is given up on", async () => {
  beGuest();
  vi.stubGlobal("fetch", () => new Promise(() => {}));
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  const sending = expect(sendRsvp(form(), "ours", INVITE)).rejects.toThrow(
    "took too long",
  );
  // Once for sending, once for checking the invitation
  await vi.advanceTimersByTimeAsync(30_000);
  await sending;
});

test("guests and other couples can't fetch the RSVPs", async () => {
  beGuest();
  await assertFails(fetchRsvps("ours"));
  beCouple("other-couple");
  await assertFails(fetchRsvps("ours"));
});
