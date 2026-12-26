import { beforeEach, expect, test, vi } from "vitest";
import { type FormState } from "../types/rsvp-form";

const form: FormState = {
  firstName: "Ada",
  lastName: "Rossi",
  email: "ada@example.com",
  attendance: true,
  menu: "vegetarian",
  dietaryRestrictions: "Nuts",
  plusOnes: [
    {
      firstName: "Leo",
      lastName: "Bianchi",
      menu: "regular",
      dietaryRestrictions: "",
    },
  ],
};

// A fresh copy of the module, as after reloading the page
const openPage = () => {
  vi.resetModules();
  return import("./demoRsvps");
};

// Sends from the start page's link, unless told otherwise
const send = (
  page: Awaited<ReturnType<typeof openPage>>,
  changes: Partial<FormState> = {},
  inviteId = "demo",
) => page.sendRsvp({ ...form, ...changes }, "demo", inviteId);

const blockStorage = (...methods: ("getItem" | "setItem")[]) => {
  for (const method of methods) {
    vi.spyOn(Storage.prototype, method).mockImplementation(() => {
      throw new DOMException("Storage is blocked", "SecurityError");
    });
  }
};

let demo: Awaited<ReturnType<typeof openPage>>;

beforeEach(async () => {
  demo = await openPage();
});

test("starts with made-up RSVPs that use only example.com emails", async () => {
  const rsvps = await demo.fetchRsvps();
  expect(rsvps.length).toBeGreaterThan(0);
  for (const { email } of rsvps) expect(email).toMatch(/@example\.com$/);
});

test("a sent RSVP is listed with its date, also after a reload", async () => {
  const before = await demo.fetchRsvps();
  await send(demo);

  for (const page of [demo, await openPage()]) {
    const rsvps = await page.fetchRsvps();
    expect(rsvps).toHaveLength(before.length + 1);
    expect(rsvps.at(-1)).toMatchObject(form);
    expect(rsvps.at(-1)?.submittedAt).toBeInstanceOf(Date);
  }
});

test("works when the browser blocks storage completely", async () => {
  blockStorage("getItem", "setItem");
  const before = await demo.fetchRsvps();
  await send(demo);
  await send(demo, { firstName: "Eva" });
  const names = (await demo.fetchRsvps()).map((rsvp) => rsvp.firstName);
  expect(names).toHaveLength(before.length + 2);
  expect(names.slice(-2)).toEqual(["Ada", "Eva"]);
});

test("keeps earlier RSVPs when storage becomes full", async () => {
  await send(demo);
  blockStorage("setItem");
  await send(demo, { firstName: "Eva" });
  const names = (await demo.fetchRsvps()).map((rsvp) => rsvp.firstName);
  expect(names.slice(-2)).toEqual(["Ada", "Eva"]);
});

test("ignores damaged saved data", async () => {
  const before = await demo.fetchRsvps();
  localStorage.setItem("demoRsvps", "{not json");
  expect(await demo.fetchRsvps()).toEqual(before);
});

test("RSVPs saved by the demo's older version don't break it", async () => {
  const before = await demo.fetchRsvps();
  localStorage.setItem(
    "demoRsvps",
    JSON.stringify([{ ...form, id: "sent-1" }]),
  );
  expect(await demo.fetchRsvps()).toEqual(before);
});

test("the start page's link stays open, so visitors can try again", async () => {
  const open = { status: "open", maxGuests: 6 };
  expect(await demo.fetchInvitation("demo", "demo")).toEqual(open);
  expect(await send(demo)).toEqual({ status: "sent" });
  expect(await demo.fetchInvitation("demo", "demo")).toEqual(open);
});
