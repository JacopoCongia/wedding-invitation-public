import { beforeEach, expect, test, vi } from "vitest";
import { type FormState } from "../types/rsvp-form";

const NEW = "0f5e8d1c-new-invitation";
const details = { label: "Zia Maria", maxGuests: 2 };

const plusOne = {
  firstName: "Leo",
  lastName: "Bianchi",
  menu: "regular",
  dietaryRestrictions: "",
};
const form: FormState = {
  firstName: "Ada",
  lastName: "Rossi",
  email: "ada@example.com",
  attendance: true,
  menu: "vegetarian",
  dietaryRestrictions: "",
  plusOnes: [plusOne],
};

// Fresh copies of both sides of the demo, as after reloading the page
const openPage = async () => {
  vi.resetModules();
  const couple = await import("./demoInvitations");
  const guest = await import("./demoRsvps");
  return {
    ...couple,
    open: (inviteId: string) => guest.fetchInvitation("demo", inviteId),
    send: (inviteId: string, changes: Partial<FormState> = {}) =>
      guest.sendRsvp({ ...form, ...changes }, "demo", inviteId),
    fetchRsvps: guest.fetchRsvps,
    find: async (inviteId: string) =>
      (await couple.fetchInvitations()).find(({ id }) => id === inviteId),
  };
};

let demo: Awaited<ReturnType<typeof openPage>>;

beforeEach(async () => {
  demo = await openPage();
});

test("every made-up RSVP belongs to an invitation with enough seats", async () => {
  for (const rsvp of await demo.fetchRsvps()) {
    const invitation = await demo.find(rsvp.id);
    expect(invitation?.label).toBeTruthy();
    expect(invitation?.maxGuests).toBeGreaterThan(rsvp.plusOnes.length);
  }
});

test("the made-up invitations show every status", async () => {
  const statuses = [];
  for (const { id } of await demo.fetchInvitations()) {
    statuses.push((await demo.open(id)).status);
  }
  expect(new Set(statuses)).toEqual(new Set(["open", "answered", "revoked"]));
});

test("a created invitation can be answered once, also after a reload", async () => {
  expect(await demo.open(NEW)).toEqual({ status: "not_found" });
  await demo.createInvitation("demo", NEW, details);

  demo = await openPage();
  expect(await demo.find(NEW)).toMatchObject({ ...details, active: true });
  expect((await demo.find(NEW))?.createdAt).toBeInstanceOf(Date);
  expect(await demo.open(NEW)).toEqual({ status: "open", maxGuests: 2 });
  expect(await demo.send(NEW)).toEqual({ status: "sent" });
  expect(await demo.open(NEW)).toEqual({ status: "answered" });
  expect(await demo.send(NEW)).toEqual({ status: "answered" });
  expect((await demo.fetchRsvps()).filter(({ id }) => id === NEW)).toHaveLength(
    1,
  );
});

test("an invitation's seats can't be exceeded, also after changing them", async () => {
  await demo.createInvitation("demo", NEW, details);
  await demo.updateInvitation("demo", NEW, { label: "Zio", maxGuests: 1 });
  expect(await demo.find(NEW)).toMatchObject({ label: "Zio", maxGuests: 1 });
  expect(await demo.send(NEW)).toEqual({ status: "open", maxGuests: 1 });
  expect(await demo.send(NEW, { plusOnes: [] })).toEqual({ status: "sent" });
});

test("a revoked invitation refuses answers until that is undone", async () => {
  await demo.createInvitation("demo", NEW, details);
  await demo.setInvitationActive("demo", NEW, false);
  expect(await demo.open(NEW)).toEqual({ status: "revoked" });
  expect(await demo.send(NEW)).toEqual({ status: "revoked" });
  await demo.setInvitationActive("demo", NEW, true);
  expect(await demo.send(NEW)).toEqual({ status: "sent" });
});

test("a reset deletes only that RSVP and reopens its invitation", async () => {
  const [first, ...others] = await demo.fetchRsvps();
  expect(await demo.resetRsvp("demo", first)).toBeNull();
  expect(await demo.fetchRsvps()).toEqual(others);
  expect((await demo.open(first.id)).status).toBe("open");
  expect(await demo.resetRsvp("demo", first)).toBeNull(); // already gone
});

test("a reset keeps an RSVP that is newer than the one the couple saw", async () => {
  const [seen] = await demo.fetchRsvps();
  await demo.resetRsvp("demo", seen);
  await demo.send(seen.id, { firstName: "Bea" });
  expect(await demo.resetRsvp("demo", seen)).toMatchObject({
    firstName: "Bea",
  });
  expect((await demo.open(seen.id)).status).toBe("answered");
});

test("each answer from the start page gets its own invitation", async () => {
  const before = await demo.fetchInvitations();
  await demo.send("demo");
  await demo.send("demo", { firstName: "Eva" });
  const added = (await demo.fetchInvitations()).slice(before.length);
  expect(added.map(({ label }) => label)).toEqual([
    "Demo: Ada Rossi",
    "Demo: Eva Rossi",
  ]);
  for (const { id } of added) {
    expect(await demo.open(id)).toEqual({ status: "answered" });
  }
});

test("works when the browser blocks storage completely", async () => {
  for (const method of ["getItem", "setItem"] as const) {
    vi.spyOn(Storage.prototype, method).mockImplementation(() => {
      throw new DOMException("Storage is blocked", "SecurityError");
    });
  }
  await demo.createInvitation("demo", NEW, details);
  await demo.send(NEW);
  expect(await demo.open(NEW)).toEqual({ status: "answered" });
});
