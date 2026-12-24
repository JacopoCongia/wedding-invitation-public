import { beforeEach, expect, test, vi } from "vitest";
import { type FormState } from "../types/rsvp-form";
import * as demo from "./demoRsvps";
import * as firestore from "./firestoreRsvps";
import { fetchInvitation, fetchRsvps, sendRsvp } from "./rsvps";

const fakeStore = vi.hoisted(() => () => ({
  fetchInvitation: vi.fn(),
  fetchRsvps: vi.fn(),
  sendRsvp: vi.fn(),
}));
vi.mock("./demoRsvps", fakeStore);
vi.mock("./firestoreRsvps", fakeStore);

const form = { firstName: "Ada" } as FormState;

beforeEach(() => {
  vi.clearAllMocks();
});

test("demo mode never touches Firestore", async () => {
  await fetchInvitation("ours", "invite-1");
  await fetchRsvps("ours");
  await sendRsvp(form, "ours", "invite-1");
  expect(demo.fetchInvitation).toHaveBeenCalledOnce();
  expect(demo.fetchRsvps).toHaveBeenCalledOnce();
  expect(demo.sendRsvp).toHaveBeenCalledWith(form, "ours", "invite-1");
  expect(firestore.fetchInvitation).not.toHaveBeenCalled();
  expect(firestore.fetchRsvps).not.toHaveBeenCalled();
  expect(firestore.sendRsvp).not.toHaveBeenCalled();
});

// Anything but "true" must not keep a real guest's RSVP in their browser only
test.each(["", "false"])("VITE_DEMO_MODE=%j uses Firestore", async (value) => {
  vi.stubEnv("VITE_DEMO_MODE", value);
  await fetchInvitation("ours", "invite-1");
  await fetchRsvps("ours");
  await sendRsvp(form, "ours", "invite-1");
  expect(firestore.fetchInvitation).toHaveBeenCalledWith("ours", "invite-1");
  expect(firestore.fetchRsvps).toHaveBeenCalledWith("ours");
  expect(firestore.sendRsvp).toHaveBeenCalledWith(form, "ours", "invite-1");
  expect(demo.sendRsvp).not.toHaveBeenCalled();
});
