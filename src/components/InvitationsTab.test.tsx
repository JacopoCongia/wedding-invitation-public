import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import { renderWithProviders } from "../test/renderWithProviders";
import { type ManagedInvitation } from "../types/invitation";
import { type Rsvp } from "../types/rsvp-form";
import {
  createInvitation,
  fetchInvitations,
  resetRsvp,
  setInvitationActive,
  updateInvitation,
} from "../utils/invitations";
import { fetchRsvps } from "../utils/rsvps";
import CouplePage from "./CouplePage";

// The tab inside the couple's page, so the tests also see the RSVP dashboard

vi.mock("../utils/rsvps", () => ({ fetchRsvps: vi.fn() }));
vi.mock("../utils/invitations", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  fetchInvitations: vi.fn(),
  createInvitation: vi.fn(),
  updateInvitation: vi.fn(),
  setInvitationActive: vi.fn(),
  resetRsvp: vi.fn(),
}));

const invitation = (
  id: string,
  label: string,
  changes: Partial<ManagedInvitation> = {},
): ManagedInvitation => ({
  id,
  label,
  maxGuests: 2,
  active: true,
  createdAt: new Date("2026-01-01T10:00:00Z"),
  ...changes,
});

const rsvp = (id: string, firstName: string): Rsvp => ({
  id,
  firstName,
  lastName: "Rossi",
  email: `${firstName}@example.com`,
  attendance: true,
  menu: "regular",
  dietaryRestrictions: "",
  plusOnes: [],
  submittedAt: new Date("2026-01-05T10:00:00Z"),
});

const WAITING = invitation("invite-1", "Zia Maria");
const ANSWERED = invitation("invite-2", "Nonni");
const REVOKED = invitation("invite-3", "Coro", { active: false });
const ADA = rsvp(ANSWERED.id, "Ada");

const openTab = async (
  invitations = [WAITING, ANSWERED, REVOKED],
  rsvps = [ADA],
) => {
  vi.mocked(fetchInvitations).mockResolvedValue(invitations);
  vi.mocked(fetchRsvps).mockResolvedValue(rsvps);
  renderWithProviders(<CouplePage weddingId="ours" />);
  await userEvent.click(
    await screen.findByRole("tab", { name: /Invitations|Inviti/ }),
  );
  // The page fades in, and "toBeVisible" fails while it's still transparent
  await waitFor(() => expect(screen.getByRole("tablist")).toBeVisible());
};

// One invitation in the list
const item = (label: string) =>
  within(
    screen
      .getAllByRole("listitem")
      .find((li) => within(li).queryByRole("heading", { name: label }))!,
  );
const labels = () =>
  within(screen.getByRole("list"))
    .getAllByRole("heading")
    .map((heading) => heading.textContent);
const click = (label: string, button: string) =>
  userEvent.click(item(label).getByRole("button", { name: button }));
const message = (label: string) => item(label).getByRole("status");

const dialog = () => within(screen.getByRole("dialog"));
const fillIn = async (
  form: ReturnType<typeof within>,
  label: string,
  seats: string,
) => {
  await userEvent.clear(form.getByLabelText("Who it's for"));
  if (label) await userEvent.type(form.getByLabelText("Who it's for"), label);
  await userEvent.selectOptions(form.getByLabelText("Seats"), seats);
};
const create = async (label: string, seats = "4") => {
  await fillIn(screen, label, seats);
  await userEvent.click(
    screen.getByRole("button", { name: "Create invitation" }),
  );
};

const stubClipboard = (writeText?: () => Promise<void>) => {
  const clipboard = writeText && { writeText: vi.fn(writeText) };
  vi.stubGlobal(
    "navigator",
    Object.create(navigator, { clipboard: { value: clipboard } }),
  );
  return clipboard?.writeText;
};

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  return () => vi.unstubAllGlobals();
});

test("lists every invitation with its seats and status", async () => {
  await openTab();
  expect(item("Zia Maria").getByText("Waiting for an answer")).toBeVisible();
  expect(item("Zia Maria").getByText(/Seats: 2/)).toBeVisible();
  expect(item("Nonni").getByText("Answered")).toBeVisible();
  expect(item("Nonni").getByText(/Answer from: Ada Rossi/)).toBeVisible();
  expect(item("Coro").getByText("Revoked")).toBeVisible();
  expect(
    screen.getByText("Waiting for an answer: 1 · Answered: 1 · Revoked: 1"),
  ).toBeVisible();
});

test("offers only the actions that make sense", async () => {
  await openTab();
  const actions = (label: string) =>
    item(label)
      .getAllByRole("button")
      .map((button) => button.textContent);
  expect(actions("Zia Maria")).toEqual(["Copy link", "Edit", "Revoke"]);
  expect(actions("Nonni")).toEqual([
    "Copy link",
    "Edit",
    "Revoke",
    "Delete answer",
  ]);
  expect(actions("Coro")).toEqual(["Edit", "Undo revoke"]);
});

test("explains an empty list", async () => {
  await openTab([], []);
  expect(screen.getByText(/No invitations yet/)).toBeVisible();
});

test("a created invitation appears first and can be followed by another", async () => {
  await openTab();
  vi.mocked(createInvitation).mockImplementation(async (_, id, details) => ({
    ...details,
    id,
    active: true,
    createdAt: new Date(),
  }));
  await create("  Zio Piero ");
  expect(await screen.findByText(/Invitation created/)).toBeVisible();
  expect(createInvitation).toHaveBeenCalledWith("ours", expect.any(String), {
    label: "Zio Piero",
    maxGuests: 4,
  });
  expect(labels()[0]).toBe("Zio Piero");
  expect(screen.getByLabelText("Who it's for")).toHaveValue("");

  await create("Cugini");
  await waitFor(() => expect(labels()).toContain("Cugini"));
  const [first, second] = vi.mocked(createInvitation).mock.calls;
  expect(first[1]).not.toBe(second[1]);
});

test("nothing is created without saying who it's for", async () => {
  await openTab();
  await create("   ");
  expect(screen.getByRole("alert")).toHaveTextContent(
    "Write who the invitation is for.",
  );
  expect(createInvitation).not.toHaveBeenCalled();
  expect(screen.getByLabelText("Who it's for")).toHaveAttribute(
    "maxlength",
    "100",
  );
});

test("an uncertain creation keeps the text and is tried again with the same ID", async () => {
  await openTab();
  vi.mocked(createInvitation).mockRejectedValueOnce(new Error("offline"));
  await create("Zio Piero");
  expect(await screen.findByRole("alert")).toHaveTextContent(
    /it can't be created twice/,
  );
  expect(screen.getByLabelText("Who it's for")).toHaveValue("Zio Piero");
  expect(labels()).not.toContain("Zio Piero");

  vi.mocked(createInvitation).mockImplementation(async (_, id, details) =>
    invitation(id, details.label),
  );
  await userEvent.click(
    screen.getByRole("button", { name: "Create invitation" }),
  );
  await waitFor(() => expect(labels()).toContain("Zio Piero"));
  const [first, second] = vi.mocked(createInvitation).mock.calls;
  expect(first[1]).toBe(second[1]);
});

test("a double click creates one invitation", async () => {
  await openTab();
  vi.mocked(createInvitation).mockReturnValue(new Promise(() => {}));
  await userEvent.type(screen.getByLabelText("Who it's for"), "Zio{Enter}");
  await userEvent.click(screen.getByRole("button", { name: "Loading..." }));
  expect(createInvitation).toHaveBeenCalledOnce();
});

test("half-typed text survives a look at the RSVPs", async () => {
  await openTab();
  await userEvent.type(screen.getByLabelText("Who it's for"), "Zio");
  await userEvent.click(screen.getByRole("tab", { name: "RSVPs" }));
  await userEvent.click(screen.getByRole("tab", { name: "Invitations" }));
  expect(screen.getByLabelText("Who it's for")).toHaveValue("Zio");
});

test("copies the full link and says so", async () => {
  await openTab();
  const writeText = stubClipboard(async () => {});
  await click("Zia Maria", "Copy link");
  expect(writeText).toHaveBeenCalledWith("http://localhost:3000/i/invite-1");
  expect(message("Zia Maria")).toHaveTextContent("Link copied.");
  expect(screen.queryByLabelText("Invitation link")).toBeNull();
});

test.each([
  ["refuses", () => Promise.reject(new Error("blocked"))],
  ["has no clipboard", undefined],
])("shows the link when the browser %s", async (_, writeText) => {
  await openTab();
  stubClipboard(writeText);
  await click("Zia Maria", "Copy link");
  expect(message("Zia Maria")).toHaveTextContent(/Copy it from here/);
  const link = screen.getByLabelText<HTMLInputElement>("Invitation link");
  expect(link).toHaveValue("http://localhost:3000/i/invite-1");
  expect(link).toHaveFocus();
  expect(link.selectionEnd).toBe(link.value.length);
});

test("revokes an invitation and undoes it", async () => {
  await openTab();
  await click("Zia Maria", "Revoke");
  expect(setInvitationActive).toHaveBeenLastCalledWith(
    "ours",
    "invite-1",
    false,
  );
  expect(item("Zia Maria").getByText("Revoked")).toBeVisible();
  expect(message("Zia Maria")).toHaveTextContent(/no longer works/);

  await click("Zia Maria", "Undo revoke");
  expect(setInvitationActive).toHaveBeenLastCalledWith(
    "ours",
    "invite-1",
    true,
  );
  expect(item("Zia Maria").getByText("Waiting for an answer")).toBeVisible();
  expect(message("Zia Maria")).toHaveTextContent(/works again/);
});

test("an uncertain revoke changes nothing on the page", async () => {
  await openTab();
  vi.mocked(setInvitationActive).mockRejectedValue(new Error("offline"));
  await click("Zia Maria", "Revoke");
  expect(message("Zia Maria")).toHaveTextContent(/couldn't confirm the change/);
  expect(item("Zia Maria").getByText("Waiting for an answer")).toBeVisible();
});

test("an invitation handles one change at a time", async () => {
  await openTab();
  vi.mocked(setInvitationActive).mockReturnValue(new Promise(() => {}));
  await click("Nonni", "Revoke");
  await click("Nonni", "Revoke");
  await click("Nonni", "Edit");
  await click("Nonni", "Delete answer");
  expect(setInvitationActive).toHaveBeenCalledOnce();
  expect(screen.queryByRole("dialog")).toBeNull();
});

test("changes the label and seats, also in the dashboard", async () => {
  await openTab();
  await click("Nonni", "Edit");
  expect(dialog().getByLabelText("Who it's for")).toHaveValue("Nonni");
  expect(dialog().getByLabelText("Seats")).toHaveValue("2");
  expect(dialog().getByText(/already has an answer/)).toBeVisible();
  await fillIn(dialog(), "Nonni Rossi", "3");
  await userEvent.click(dialog().getByRole("button", { name: "Save" }));

  expect(updateInvitation).toHaveBeenCalledWith("ours", "invite-2", {
    label: "Nonni Rossi",
    maxGuests: 3,
  });
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(message("Nonni Rossi")).toHaveTextContent(/Changes saved/);
  expect(item("Nonni Rossi").getByText(/Seats: 3/)).toBeVisible();
  await userEvent.click(screen.getByRole("tab", { name: "RSVPs" }));
  expect(screen.getByRole("row", { name: /Ada@/ })).toHaveTextContent(
    /^Nonni Rossi/,
  );
});

test("an uncertain edit keeps the window open with the text", async () => {
  await openTab();
  vi.mocked(updateInvitation).mockRejectedValue(new Error("offline"));
  await click("Zia Maria", "Edit");
  await fillIn(dialog(), "Zia Mara", "1");
  await userEvent.click(dialog().getByRole("button", { name: "Save" }));
  expect(await dialog().findByRole("alert")).toHaveTextContent(
    /couldn't confirm the change/,
  );
  expect(dialog().getByLabelText("Who it's for")).toHaveValue("Zia Mara");

  await userEvent.click(dialog().getByRole("button", { name: "Cancel" }));
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(item("Zia Maria").getByText(/Seats: 2/)).toBeVisible();
});

test("a reset says whose answer goes, and Cancel deletes nothing", async () => {
  await openTab();
  await click("Nonni", "Delete answer");
  expect(dialog().getByText("Ada Rossi")).toBeVisible();
  expect(dialog().getByText("Nonni")).toBeVisible();
  expect(dialog().getByText(/can't be undone/)).toBeVisible();
  // The keyboard starts on the first button
  expect(dialog().getAllByRole("button")[0]).toHaveTextContent("Cancel");

  await userEvent.click(dialog().getByRole("button", { name: "Cancel" }));
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(resetRsvp).not.toHaveBeenCalled();
});

test("a confirmed reset reopens the invitation and updates the dashboard", async () => {
  await openTab();
  vi.mocked(resetRsvp).mockResolvedValue(null);
  await click("Nonni", "Delete answer");
  await userEvent.click(
    dialog().getByRole("button", { name: "Delete for good" }),
  );
  expect(resetRsvp).toHaveBeenCalledExactlyOnceWith("ours", ADA);
  expect(message("Nonni")).toHaveTextContent(/Answer deleted/);
  expect(message("Nonni")).toHaveFocus();
  expect(item("Nonni").getByText("Waiting for an answer")).toBeVisible();

  await userEvent.click(screen.getByRole("tab", { name: "RSVPs" }));
  expect(screen.getByText("No RSVPs yet :(")).toBeVisible();
});

test("an uncertain reset keeps the answer on the page", async () => {
  await openTab();
  vi.mocked(resetRsvp).mockRejectedValue(new Error("offline"));
  await click("Nonni", "Delete answer");
  await userEvent.click(
    dialog().getByRole("button", { name: "Delete for good" }),
  );
  expect(message("Nonni")).toHaveTextContent(/couldn't confirm/);
  expect(item("Nonni").getByText(/Ada Rossi/)).toBeVisible();
});

test("a newer answer is shown instead of deleted", async () => {
  await openTab();
  vi.mocked(resetRsvp).mockResolvedValue(rsvp(ANSWERED.id, "Bea"));
  await click("Nonni", "Delete answer");
  await userEvent.click(
    dialog().getByRole("button", { name: "Delete for good" }),
  );
  expect(message("Nonni")).toHaveTextContent(/Nothing was deleted/);
  expect(item("Nonni").getByText(/Bea Rossi/)).toBeVisible();
});

test("a revoked invitation's answer can be deleted, but the link stays revoked", async () => {
  await openTab([{ ...ANSWERED, active: false }]);
  vi.mocked(resetRsvp).mockResolvedValue(null);
  await click("Nonni", "Delete answer");
  expect(dialog().getByText(/the link stays revoked/)).toBeVisible();
  await userEvent.click(
    dialog().getByRole("button", { name: "Delete for good" }),
  );
  expect(message("Nonni")).toHaveTextContent(/still revoked/);
  expect(item("Nonni").getByText("Revoked")).toBeVisible();
});

test("Escape closes a window without changing anything", async () => {
  await openTab();
  await click("Nonni", "Delete answer");
  // What the browser sends when Escape is pressed
  act(() => {
    screen.getByRole("dialog").dispatchEvent(new Event("cancel"));
  });
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(resetRsvp).not.toHaveBeenCalled();
});

test("only the demo says that its links work in one browser", async () => {
  const note = /links only work here/;
  await openTab();
  expect(screen.getByText(note)).toBeVisible();
  vi.stubEnv("VITE_DEMO_MODE", "false");
  await click("Zia Maria", "Revoke"); // redraws the page
  expect(screen.queryByText(note)).toBeNull();
});

test("the tab is in Italian when Italian is selected", async () => {
  localStorage.setItem("selectedLanguage", "it");
  await openTab();
  expect(item("Nonni").getByText("Risposta ricevuta")).toBeVisible();
  await click("Nonni", "Elimina risposta");
  expect(dialog().getByText("Eliminare questa risposta?")).toBeVisible();
  expect(dialog().getByText(/Non si può annullare/)).toBeVisible();
});
