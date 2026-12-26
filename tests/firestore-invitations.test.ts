import {
  assertFails,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import { doc, setDoc, setLogLevel, type Firestore } from "firebase/firestore";
import { deleteApp, initializeApp, type FirebaseApp } from "firebase/app";
import * as lite from "firebase/firestore/lite";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  test,
  vi,
} from "vitest";
import rules from "../firestore.rules?raw";
import { type Rsvp } from "../src/types/rsvp-form";
import {
  createInvitation,
  fetchInvitations,
  resetRsvp,
  setInvitationActive,
  updateInvitation,
} from "../src/utils/firestoreInvitations";
import {
  fetchInvitation,
  fetchRsvps,
  sendRsvp,
} from "../src/utils/firestoreRsvps";
import { createInviteId } from "../src/utils/invitations";

// What the couple can do with invitations, run against the emulator with the
// real rules. "current.db" decides who is using the website.
const current = vi.hoisted(() => ({ db: undefined as unknown }));
vi.mock("../src/utils/firebase", () => ({
  get db() {
    return current.db;
  },
}));

const DETAILS = { label: "Zia Maria", maxGuests: 2 };
const OPEN = { status: "open", maxGuests: 2 };

let env: RulesTestEnvironment;
let apps: FirebaseApp[] = [];
let inviteId: string;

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
const beCouple = () => connectAs("couple");
const beOtherCouple = () => connectAs("other-couple");

const send = (firstName = "Ada") =>
  sendRsvp(
    {
      firstName,
      lastName: "Rossi",
      email: "ada@example.com",
      attendance: true,
      menu: "regular",
      dietaryRestrictions: "",
      plusOnes: [],
    },
    "ours",
    inviteId,
  );

// The invitation is answered by a guest; the couple then sees the RSVP
const answer = async (firstName?: string): Promise<Rsvp> => {
  beGuest();
  expect(await send(firstName)).toEqual({ status: "sent" });
  beCouple();
  return (await fetchRsvps("ours")).find(({ id }) => id === inviteId)!;
};

const readList = () => {
  beCouple();
  return fetchInvitations("ours");
};
const readNames = async () => {
  beCouple();
  return (await fetchRsvps("ours")).map(({ firstName }) => firstName);
};

const realFetch = fetch;
const lost = () => {
  throw new TypeError("Failed to fetch");
};
// Lets the first requests through as given, and all later ones normally
const stubFirstRequests = (...first: (typeof fetch)[]) => {
  const stub = vi.fn(realFetch);
  first.forEach((request) => stub.mockImplementationOnce(request));
  vi.stubGlobal("fetch", stub);
};
const loseReply: typeof fetch = async (...request) => {
  await realFetch(...request);
  return lost();
};
const isCommit = ([url]: Parameters<typeof fetch>) =>
  String(url).includes(":commit");
// Every change arrives, but its reply is lost
const loseCommitReplies = () =>
  vi.stubGlobal("fetch", (...request: Parameters<typeof fetch>) =>
    isCommit(request) ? loseReply(...request) : realFetch(...request),
  );
// Reading works, but no change arrives
const loseCommits = () =>
  vi.stubGlobal("fetch", async (...request: Parameters<typeof fetch>) =>
    isCommit(request) ? lost() : realFetch(...request),
  );
const goOffline = () => vi.stubGlobal("fetch", async () => lost());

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
    await setDoc(doc(db, "weddings/theirs/admins/other-couple"), {});
  });
  beCouple();
  inviteId = createInviteId();
});

describe("creating", () => {
  test("the couple sees it with its label, and the guest can open it", async () => {
    const created = await createInvitation("ours", inviteId, DETAILS);
    expect(created).toEqual({
      ...DETAILS,
      id: inviteId,
      active: true,
      createdAt: expect.any(Date),
    });
    const [listed, ...others] = await fetchInvitations("ours");
    expect(others).toEqual([]);
    expect(listed).toEqual({ ...created, createdAt: expect.any(Date) });
    expect(
      Math.abs(listed.createdAt.getTime() - created.createdAt.getTime()),
    ).toBeLessThan(60_000);

    beGuest();
    // Nothing about the label
    expect(await fetchInvitation("ours", inviteId)).toEqual(OPEN);
  });

  test("a label can have 100 characters, accents included, but not 101", async () => {
    const label = "è".repeat(100);
    await createInvitation("ours", inviteId, { ...DETAILS, label });
    expect((await readList())[0].label).toBe(label);
    await assertFails(
      createInvitation("ours", createInviteId(), {
        ...DETAILS,
        label: `${label}è`,
      }),
    );
    expect(await readList()).toHaveLength(1);
  });

  test("a lost reply is recognised as a success", async () => {
    loseCommitReplies();
    await createInvitation("ours", inviteId, DETAILS);
    vi.unstubAllGlobals();
    expect(await readList()).toMatchObject([DETAILS]);
  });

  test("without a connection it fails, never arrives later and can be tried again", async () => {
    goOffline();
    await expect(createInvitation("ours", inviteId, DETAILS)).rejects.toThrow();
    vi.unstubAllGlobals();
    await new Promise((resolve) => setTimeout(resolve, 1000));
    expect(await readList()).toEqual([]);
    await createInvitation("ours", inviteId, DETAILS);
    expect(await readList()).toHaveLength(1);
  });

  test("trying again after it arrived doesn't create a second one", async () => {
    // The reply and the check are both lost, so the first try looks failed
    stubFirstRequests(loseReply, lost, lost);
    await expect(createInvitation("ours", inviteId, DETAILS)).rejects.toThrow();
    const [arrived] = await readList();

    await createInvitation("ours", inviteId, DETAILS);
    expect(await readList()).toEqual([arrived]);
  });

  test("trying again with corrected details corrects the one that arrived", async () => {
    stubFirstRequests(loseReply, lost, lost);
    await expect(createInvitation("ours", inviteId, DETAILS)).rejects.toThrow();

    const corrected = { label: "Zia Mara", maxGuests: 3 };
    expect(await createInvitation("ours", inviteId, corrected)).toMatchObject(
      corrected,
    );
    const list = await readList();
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject(corrected);
  });
});

describe("changing", () => {
  beforeEach(async () => {
    await createInvitation("ours", inviteId, DETAILS);
  });

  const changed = { label: "Nonni", maxGuests: 1 };

  test("the couple can change the label and seats, and the link stays", async () => {
    await updateInvitation("ours", inviteId, changed);
    expect(await fetchInvitations("ours")).toMatchObject([
      { ...changed, id: inviteId, active: true },
    ]);
    beGuest();
    expect(await fetchInvitation("ours", inviteId)).toEqual({
      status: "open",
      maxGuests: 1,
    });
  });

  test("an answered invitation can be changed and keeps its answer", async () => {
    await answer();
    await updateInvitation("ours", inviteId, changed);
    expect(await readList()).toMatchObject([changed]);
    expect(await readNames()).toEqual(["Ada"]);
  });

  test("a revoke closes the link until it's undone", async () => {
    await setInvitationActive("ours", inviteId, false);
    expect(await fetchInvitations("ours")).toMatchObject([{ active: false }]);
    beGuest();
    expect(await send()).toEqual({ status: "revoked" });

    beCouple();
    await setInvitationActive("ours", inviteId, true);
    beGuest();
    expect(await send()).toEqual({ status: "sent" });
  });

  test("lost replies are recognised as successes", async () => {
    loseCommitReplies();
    await updateInvitation("ours", inviteId, changed);
    await setInvitationActive("ours", inviteId, false);
    vi.unstubAllGlobals();
    expect(await readList()).toMatchObject([{ ...changed, active: false }]);
  });

  test.each([
    ["changes never arrive", loseCommits],
    ["there's no connection", goOffline],
  ])("fails when %s, and changes nothing", async (_, breakConnection) => {
    breakConnection();
    await expect(updateInvitation("ours", inviteId, changed)).rejects.toThrow();
    await expect(
      setInvitationActive("ours", inviteId, false),
    ).rejects.toThrow();
    vi.unstubAllGlobals();
    expect(await readList()).toMatchObject([{ ...DETAILS, active: true }]);
  });
});

describe("resetting an RSVP", () => {
  beforeEach(async () => {
    await createInvitation("ours", inviteId, DETAILS);
  });

  test("deletes it and lets the guest answer again", async () => {
    const rsvp = await answer();
    expect(await resetRsvp("ours", rsvp)).toBeNull();
    expect(await readNames()).toEqual([]);
    beGuest();
    expect(await fetchInvitation("ours", inviteId)).toEqual(OPEN);
    await answer("Bea");
    expect(await readNames()).toEqual(["Bea"]);
  });

  test("works for a revoked invitation, which stays revoked", async () => {
    const rsvp = await answer();
    await setInvitationActive("ours", inviteId, false);
    expect(await resetRsvp("ours", rsvp)).toBeNull();
    expect(await readNames()).toEqual([]);
    expect(await readList()).toMatchObject([{ active: false }]);
  });

  test("repeating it does nothing", async () => {
    const rsvp = await answer();
    await resetRsvp("ours", rsvp);
    expect(await resetRsvp("ours", rsvp)).toBeNull();
    beGuest();
    expect(await fetchInvitation("ours", inviteId)).toEqual(OPEN);
  });

  test("a newer RSVP than the one on the page is kept", async () => {
    const seen = await answer();
    await resetRsvp("ours", seen); // for example on the other one's phone
    const newer = await answer("Bea");
    expect(await resetRsvp("ours", seen)).toEqual(newer);
    expect(await readNames()).toEqual(["Bea"]);
  });

  test("a lost reply is recognised as a success", async () => {
    const rsvp = await answer();
    loseCommitReplies();
    expect(await resetRsvp("ours", rsvp)).toBeNull();
    vi.unstubAllGlobals();
    expect(await readNames()).toEqual([]);
  });

  test.each([
    ["the change never arrives", loseCommits],
    ["there's no connection", goOffline],
  ])("fails when %s, and deletes nothing", async (_, breakConnection) => {
    const rsvp = await answer();
    breakConnection();
    await expect(resetRsvp("ours", rsvp)).rejects.toThrow();
    vi.unstubAllGlobals();
    expect(await readNames()).toEqual(["Ada"]);
    beGuest();
    expect(await fetchInvitation("ours", inviteId)).toEqual({
      status: "answered",
    });
  });

  test("gives up on a connection that hangs, and deletes nothing later", async () => {
    const rsvp = await answer();
    let deliver = async () => {};
    stubFirstRequests(
      (...request) =>
        new Promise((resolve) => {
          deliver = async () => resolve(await realFetch(...request));
        }),
    );
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const resetting = expect(resetRsvp("ours", rsvp)).rejects.toThrow(
      "took too long",
    );
    await vi.advanceTimersByTimeAsync(15_000);
    vi.useRealTimers();
    await resetting;

    await deliver(); // too late: the deletion must not follow
    await new Promise((resolve) => setTimeout(resolve, 500));
    vi.unstubAllGlobals();
    expect(await readNames()).toEqual(["Ada"]);
  });
});

test.each([
  ["guests", beGuest],
  ["another wedding's couple", beOtherCouple],
])("%s can't see or change anything", async (_, beThem) => {
  await createInvitation("ours", inviteId, DETAILS);
  const rsvp = await answer();

  beThem();
  await assertFails(fetchInvitations("ours"));
  await assertFails(createInvitation("ours", createInviteId(), DETAILS));
  await assertFails(
    updateInvitation("ours", inviteId, { label: "Changed", maxGuests: 6 }),
  );
  await assertFails(resetRsvp("ours", rsvp));
  // Guests may read the invitation, so here the check succeeds: the error is
  // still the refusal
  await assertFails(setInvitationActive("ours", inviteId, false));

  expect(await readList()).toMatchObject([
    { ...DETAILS, id: inviteId, active: true },
  ]);
  expect(await readNames()).toEqual(["Ada"]);
});
