import { beforeEach, expect, test, vi } from "vitest";
import { type Rsvp } from "../types/rsvp-form";
import * as demo from "./demoInvitations";
import * as firestore from "./firestoreInvitations";
import {
  createInvitation,
  createInviteId,
  fetchInvitations,
  getInviteLink,
  resetRsvp,
  setInvitationActive,
  updateInvitation,
} from "./invitations";

const fakeStore = vi.hoisted(() => () => ({
  fetchInvitations: vi.fn(),
  createInvitation: vi.fn(),
  updateInvitation: vi.fn(),
  setInvitationActive: vi.fn(),
  resetRsvp: vi.fn(),
}));
vi.mock("./demoInvitations", fakeStore);
vi.mock("./firestoreInvitations", fakeStore);

const details = { label: "Zia Maria", maxGuests: 2 };
const rsvp = { id: "invite-1" } as Rsvp;

beforeEach(() => {
  vi.clearAllMocks();
});

// Anything but "true" must not keep a real invitation in this browser only
test.each([
  ["true", demo, firestore],
  ["false", firestore, demo],
  ["", firestore, demo],
])("VITE_DEMO_MODE=%j uses the right store", async (value, used, unused) => {
  vi.stubEnv("VITE_DEMO_MODE", value);
  await fetchInvitations("ours");
  await createInvitation("ours", "invite-1", details);
  await updateInvitation("ours", "invite-1", details);
  await setInvitationActive("ours", "invite-1", false);
  await resetRsvp("ours", rsvp);

  expect(used.fetchInvitations).toHaveBeenCalledWith("ours");
  expect(used.createInvitation).toHaveBeenCalledWith(
    "ours",
    "invite-1",
    details,
  );
  expect(used.updateInvitation).toHaveBeenCalledWith(
    "ours",
    "invite-1",
    details,
  );
  expect(used.setInvitationActive).toHaveBeenCalledWith(
    "ours",
    "invite-1",
    false,
  );
  expect(used.resetRsvp).toHaveBeenCalledWith("ours", rsvp);
  for (const action of Object.values(unused)) {
    expect(action).not.toHaveBeenCalled();
  }
});

test("invite IDs are long, different and safe in an address", () => {
  const ids = Array.from({ length: 50 }, createInviteId);
  expect(new Set(ids).size).toBe(50);
  for (const id of ids) expect(id).toMatch(/^[\w-]{20,}$/);
});

test("an invite link is a full address on the current site", () => {
  expect(getInviteLink("invite-1")).toBe("http://localhost:3000/i/invite-1");
});
