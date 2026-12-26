import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
  setLogLevel,
  updateDoc,
  writeBatch,
  type Firestore,
} from "firebase/firestore";
import { afterAll, beforeAll, beforeEach, describe, test } from "vitest";
import rules from "../firestore.rules?raw";

const INVITE = "open-invite-000000000001";
const REVOKED = "revoked-invite-000000001";
const ANSWERED = "answered-invite-00000001";
const NEW_INVITE = "new-invite-0000000000001";

let env: RulesTestEnvironment;
let guest: Firestore;
let admin: Firestore;
let otherAdmin: Firestore;

const at = (db: Firestore, path: string) => doc(db, `weddings/ours/${path}`);

const plusOne = (overrides: object = {}) => ({
  firstName: "Leo",
  lastName: "Bianchi",
  menu: "vegetarian",
  dietaryRestrictions: "",
  ...overrides,
});

const rsvp = (overrides: object = {}) => ({
  firstName: "Ada",
  lastName: "Rossi",
  email: "ada@example.com",
  attendance: true,
  menu: "regular",
  dietaryRestrictions: "",
  plusOnes: [],
  submittedAt: serverTimestamp(),
  ...overrides,
});

const declined = (overrides: object = {}) =>
  rsvp({ attendance: false, menu: "", ...overrides });

const invitation = (overrides: object = {}) => ({
  maxGuests: 3,
  active: true,
  answered: false,
  createdAt: serverTimestamp(),
  ...overrides,
});

// How the website sends an RSVP: both writes succeed or fail together
const sendRsvp = (db: Firestore, inviteId: string, data: object = rsvp()) => {
  const batch = writeBatch(db);
  batch.set(at(db, `rsvps/${inviteId}`), data);
  batch.update(at(db, `invitations/${inviteId}`), { answered: true });
  return batch.commit();
};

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
    const batch = writeBatch(db);
    batch.set(doc(db, "weddings/ours"), { content: { it: {}, en: {} } });
    batch.set(doc(db, "weddings/theirs"), { content: { it: {}, en: {} } });
    batch.set(doc(db, "weddings/ours/admins/couple"), {});
    batch.set(doc(db, "weddings/theirs/admins/other-couple"), {});
    batch.set(at(db, `invitations/${INVITE}`), invitation());
    batch.set(at(db, `invitationLabels/${INVITE}`), { label: "Zia Maria" });
    batch.set(at(db, `invitations/${REVOKED}`), invitation({ active: false }));
    batch.set(
      at(db, `invitations/${ANSWERED}`),
      invitation({ answered: true }),
    );
    batch.set(at(db, `rsvps/${ANSWERED}`), rsvp());
    await batch.commit();
  });
  guest = env.unauthenticatedContext().firestore() as unknown as Firestore;
  admin = env
    .authenticatedContext("couple")
    .firestore() as unknown as Firestore;
  otherAdmin = env
    .authenticatedContext("other-couple")
    .firestore() as unknown as Firestore;
});

describe("wedding and admins", () => {
  test("anyone can open a wedding's text, but not list weddings", async () => {
    await assertSucceeds(getDoc(doc(guest, "weddings/ours")));
    await assertFails(getDocs(collection(guest, "weddings")));
  });

  test("nobody can edit a wedding from the website, not even the couple", async () => {
    await assertFails(updateDoc(doc(guest, "weddings/ours"), { content: {} }));
    await assertFails(updateDoc(doc(admin, "weddings/ours"), { content: {} }));
  });

  test("users can check only their own admin status", async () => {
    await assertSucceeds(getDoc(at(admin, "admins/couple")));
    await assertFails(getDoc(at(otherAdmin, "admins/couple")));
    await assertFails(getDoc(at(guest, "admins/couple")));
    await assertFails(getDocs(collection(admin, "weddings/ours/admins")));
  });

  test("nobody can make themselves an admin", async () => {
    await assertFails(setDoc(at(otherAdmin, "admins/other-couple"), {}));
    await assertFails(setDoc(at(admin, "admins/someone"), {}));
  });

  test("anything not mentioned in the rules is closed", async () => {
    await assertFails(getDoc(doc(admin, "something/else")));
    await assertFails(setDoc(doc(admin, "something/else"), {}));
  });
});

describe("reading invitations", () => {
  test("a guest can open an invitation by ID but never list them", async () => {
    await assertSucceeds(getDoc(at(guest, `invitations/${INVITE}`)));
    await assertFails(getDocs(collection(guest, "weddings/ours/invitations")));
  });

  test("a guest can't see the couple's private label", async () => {
    await assertFails(getDoc(at(guest, `invitationLabels/${INVITE}`)));
    await assertFails(
      getDocs(collection(guest, "weddings/ours/invitationLabels")),
    );
  });

  test("the couple can list invitations and labels, another couple can't", async () => {
    for (const name of ["invitations", "invitationLabels", "rsvps"]) {
      const path = `weddings/ours/${name}`;
      await assertSucceeds(getDocs(collection(admin, path)));
      await assertFails(getDocs(collection(otherAdmin, path)));
    }
  });
});

describe("sending an RSVP", () => {
  test("a guest can accept, with plus ones up to the limit", async () => {
    await assertSucceeds(
      sendRsvp(guest, INVITE, rsvp({ plusOnes: [plusOne(), plusOne()] })),
    );
  });

  test("a guest can decline", async () => {
    await assertSucceeds(sendRsvp(guest, INVITE, declined()));
  });

  test("an invitation for 6 works with 5 plus ones", async () => {
    await updateDoc(at(admin, `invitations/${INVITE}`), { maxGuests: 6 });
    const plusOnes = Array.from({ length: 5 }, () => plusOne());
    await assertSucceeds(sendRsvp(guest, INVITE, rsvp({ plusOnes })));
  });

  test("a bad plus one is caught in every position", async () => {
    await updateDoc(at(admin, `invitations/${INVITE}`), { maxGuests: 6 });
    for (let bad = 0; bad < 5; bad++) {
      const plusOnes = Array.from({ length: 5 }, (_, i) =>
        plusOne(i === bad ? { menu: "steak" } : {}),
      );
      await assertFails(sendRsvp(guest, INVITE, rsvp({ plusOnes })));
    }
  });

  test("more people than the invitation allows is refused", async () => {
    const plusOnes = [plusOne(), plusOne(), plusOne()];
    await assertFails(sendRsvp(guest, INVITE, rsvp({ plusOnes })));
  });

  test("a revoked, used or made-up invitation is refused", async () => {
    await assertFails(sendRsvp(guest, REVOKED));
    await assertFails(sendRsvp(guest, ANSWERED));
    await assertFails(sendRsvp(guest, NEW_INVITE));
  });

  test("a second RSVP on the same invitation is refused", async () => {
    await assertSucceeds(sendRsvp(guest, INVITE));
    await assertFails(sendRsvp(guest, INVITE, rsvp({ firstName: "Eve" })));
  });

  test("an RSVP and its 'answered' mark can't be sent separately", async () => {
    await assertFails(setDoc(at(guest, `rsvps/${INVITE}`), rsvp()));
    await assertFails(
      updateDoc(at(guest, `invitations/${INVITE}`), { answered: true }),
    );
  });

  test("a guest can't raise their own limit while answering", async () => {
    const batch = writeBatch(guest);
    batch.set(at(guest, `rsvps/${INVITE}`), rsvp());
    batch.update(at(guest, `invitations/${INVITE}`), {
      answered: true,
      maxGuests: 6,
    });
    await assertFails(batch.commit());
  });

  test.each<[string, object]>([
    ["an empty first name", rsvp({ firstName: "" })],
    ["a last name of only spaces", rsvp({ lastName: "   " })],
    ["a very long name", rsvp({ firstName: "a".repeat(101) })],
    ["a name that isn't text", rsvp({ firstName: 42 })],
    ["an invalid email", rsvp({ email: "ada@example" })],
    ["an unknown menu", rsvp({ menu: "steak" })],
    ["no menu when attending", rsvp({ menu: "" })],
    ["a very long note", rsvp({ dietaryRestrictions: "a".repeat(501) })],
    ["no answer on attendance", rsvp({ attendance: null })],
    ["an extra field", rsvp({ isAdmin: true })],
    ["a made-up date", rsvp({ submittedAt: new Date(2020, 0, 1) })],
    ["a menu when declining", declined({ menu: "regular" })],
    ["plus ones when declining", declined({ plusOnes: [plusOne()] })],
    ["plus ones that aren't a list", rsvp({ plusOnes: "many" })],
    ["a nameless plus one", rsvp({ plusOnes: [plusOne({ firstName: "" })] })],
    ["an extra plus-one field", rsvp({ plusOnes: [plusOne({ age: 5 })] })],
  ])("refuses %s", async (_, data) => {
    await assertFails(sendRsvp(guest, INVITE, data));
  });

  test("refuses an RSVP with any field missing", async () => {
    for (const field of Object.keys(rsvp())) {
      const incomplete = Object.fromEntries(
        Object.entries(rsvp()).filter(([key]) => key !== field),
      );
      await assertFails(sendRsvp(guest, INVITE, incomplete));
    }
  });
});

describe("after an RSVP is sent", () => {
  test("a guest can't read, change or delete it", async () => {
    const sent = at(guest, `rsvps/${ANSWERED}`);
    await assertFails(getDoc(sent));
    await assertFails(getDocs(collection(guest, "weddings/ours/rsvps")));
    await assertFails(updateDoc(sent, { menu: "vegetarian" }));
    await assertFails(deleteDoc(sent));
  });

  test("a guest can't reopen the invitation", async () => {
    await assertFails(
      updateDoc(at(guest, `invitations/${ANSWERED}`), { answered: false }),
    );
  });

  test("the couple can read it but not rewrite it", async () => {
    const sent = at(admin, `rsvps/${ANSWERED}`);
    await assertSucceeds(getDoc(sent));
    await assertFails(updateDoc(sent, { menu: "vegetarian" }));
  });

  const reset = (db: Firestore) => {
    const batch = writeBatch(db);
    batch.delete(at(db, `rsvps/${ANSWERED}`));
    batch.update(at(db, `invitations/${ANSWERED}`), { answered: false });
    return batch.commit();
  };

  test("only the wedding's own couple can reset it", async () => {
    await assertFails(reset(guest));
    await assertFails(reset(otherAdmin));
    await assertSucceeds(reset(admin));
    await assertSucceeds(sendRsvp(guest, ANSWERED));
  });

  test("a reset must delete the RSVP and reopen the invitation together", async () => {
    await assertFails(deleteDoc(at(admin, `rsvps/${ANSWERED}`)));
    await assertFails(
      updateDoc(at(admin, `invitations/${ANSWERED}`), { answered: false }),
    );
  });
});

describe("managing invitations", () => {
  const create = (
    db: Firestore,
    inviteId = NEW_INVITE,
    data: object = invitation(),
    label: object = { label: "Zia Maria's family" },
  ) => {
    const batch = writeBatch(db);
    batch.set(at(db, `invitations/${inviteId}`), data);
    batch.set(at(db, `invitationLabels/${inviteId}`), label);
    return batch.commit();
  };

  test("only the wedding's own couple can create one", async () => {
    for (const db of [guest, otherAdmin]) {
      // Each write on its own, so one refusal can't hide the other
      await assertFails(
        setDoc(at(db, `invitations/${NEW_INVITE}`), invitation()),
      );
      await assertFails(
        setDoc(at(db, `invitationLabels/${INVITE}`), { label: "Changed" }),
      );
    }
    await assertSucceeds(create(admin));
  });

  test("only the couple can revoke one", async () => {
    const revoke = (db: Firestore) =>
      updateDoc(at(db, `invitations/${INVITE}`), { active: false });
    await assertFails(revoke(guest));
    await assertFails(revoke(otherAdmin));
    await assertSucceeds(revoke(admin));
    await assertFails(sendRsvp(guest, INVITE));
  });

  test("only the couple can change the seats and label", async () => {
    const changeSeats = (db: Firestore) =>
      updateDoc(at(db, `invitations/${INVITE}`), { maxGuests: 2 });
    const changeLabel = (db: Firestore) =>
      setDoc(at(db, `invitationLabels/${INVITE}`), { label: "Nonni" });
    for (const change of [changeSeats, changeLabel]) {
      await assertFails(change(guest));
      await assertFails(change(otherAdmin));
      await assertSucceeds(change(admin));
    }
  });

  test("a change must keep the seats valid and the creation date", async () => {
    for (const bad of [
      { maxGuests: 0 },
      { maxGuests: 7 },
      { createdAt: serverTimestamp() },
    ]) {
      await assertFails(updateDoc(at(admin, `invitations/${INVITE}`), bad));
    }
  });

  test("an invitation needs a long ID and valid values", async () => {
    await assertFails(create(admin, "short"));
    for (const bad of [
      { maxGuests: 0 },
      { maxGuests: 7 },
      { maxGuests: "3" },
      { answered: true },
      { label: "Zia Maria" },
      { createdAt: new Date(2020, 0, 1) },
    ]) {
      await assertFails(create(admin, NEW_INVITE, invitation(bad)));
    }
  });

  test("a label needs text and an existing invitation", async () => {
    await assertFails(create(admin, NEW_INVITE, invitation(), { label: "" }));
    await assertFails(
      setDoc(at(admin, `invitationLabels/${NEW_INVITE}`), { label: "Nobody" }),
    );
  });

  test("invitations can't be deleted, only revoked", async () => {
    await assertFails(deleteDoc(at(admin, `invitations/${INVITE}`)));
  });
});
