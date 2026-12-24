import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import { renderWithProviders } from "../test/renderWithProviders";
import { type Invitation } from "../types/invitation";
import { fetchInvitation, sendRsvp } from "../utils/rsvps";
import GuestPage from "./GuestPage";

vi.mock("../utils/rsvps", () => ({
  fetchInvitation: vi.fn(),
  sendRsvp: vi.fn(),
}));

const openLink = () =>
  renderWithProviders(<GuestPage weddingId="ours" inviteId="invite-1" />);

const details = () => screen.queryByRole("heading", { name: "Where & When" });
const submitButton = () =>
  screen.queryByRole("button", { name: "Submit RSVP" });

const declineAndSend = async () => {
  await userEvent.type(await screen.findByLabelText("Name"), "Ada");
  await userEvent.type(screen.getByLabelText("Last Name"), "Rossi");
  await userEvent.type(screen.getByLabelText("Email"), "ada@example.com");
  await userEvent.click(screen.getByLabelText("No"));
  await userEvent.click(submitButton()!);
};

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
});

test("shows nothing about the wedding while the invitation loads", () => {
  vi.mocked(fetchInvitation).mockReturnValue(new Promise(() => {}));
  openLink();
  expect(screen.getByRole("status")).toHaveTextContent("Loading...");
  expect(fetchInvitation).toHaveBeenCalledExactlyOnceWith("ours", "invite-1");
  expect(details()).toBeNull();
  expect(submitButton()).toBeNull();
});

test("an open invitation shows the details and an empty form", async () => {
  vi.mocked(fetchInvitation).mockResolvedValue({
    status: "open",
    maxGuests: 3,
  });
  openLink();
  expect(await screen.findByLabelText("Name")).toHaveValue("");
  expect(screen.getByLabelText("Last Name")).toHaveValue("");
  expect(screen.getByLabelText("Email")).toHaveValue("");
  expect(details()).toBeInTheDocument();
});

test("an answered invitation shows the details, and a message instead of the form", async () => {
  vi.mocked(fetchInvitation).mockResolvedValue({ status: "answered" });
  openLink();
  expect(
    await screen.findByText(/We've received the answer to this invitation/),
  ).toBeInTheDocument();
  expect(details()).toBeInTheDocument();
  expect(submitButton()).toBeNull();
  expect(screen.queryByRole("textbox")).toBeNull();
});

test.each<[Invitation["status"], string, string]>([
  ["revoked", "en", "This link is no longer active"],
  ["revoked", "it", "Questo link non è più attivo"],
  ["not_found", "en", "We can't find this invitation"],
  ["not_found", "it", "Non troviamo questo invito"],
])("a %s invitation (%s) shows only a message", async (status, lang, title) => {
  localStorage.setItem("selectedLanguage", lang);
  vi.mocked(fetchInvitation).mockResolvedValue({ status } as Invitation);
  openLink();
  expect(
    await screen.findByRole("heading", { name: title }),
  ).toBeInTheDocument();
  expect(screen.getAllByRole("heading")).toHaveLength(1);
  expect(screen.queryByRole("textbox")).toBeNull();
});

test("without a connection, the guest can try again", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.mocked(fetchInvitation)
    .mockRejectedValueOnce(new Error("offline"))
    .mockResolvedValueOnce({ status: "open", maxGuests: 1 });
  openLink();
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "We couldn't load your invitation.",
  );
  expect(details()).toBeNull();

  await userEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByLabelText("Name")).toBeInTheDocument();
  expect(screen.queryByRole("alert")).toBeNull();
});

test("after sending, the form is gone, also when the link is opened again", async () => {
  vi.mocked(fetchInvitation).mockResolvedValueOnce({
    status: "open",
    maxGuests: 1,
  });
  vi.mocked(sendRsvp).mockResolvedValue({ status: "sent" });
  const page = openLink();
  await declineAndSend();
  expect(
    await screen.findByText(/Your RSVP has been successfully submitted/),
  ).toBeInTheDocument();
  expect(submitButton()).toBeNull();

  page.unmount();
  vi.mocked(fetchInvitation).mockResolvedValueOnce({ status: "answered" });
  openLink();
  await screen.findByText(/We've received the answer to this invitation/);
  expect(submitButton()).toBeNull();
  expect(screen.queryByText(/Ada|Rossi|ada@example.com/)).toBeNull();
});

test.each<[Invitation["status"], RegExp, boolean]>([
  ["answered", /We've received the answer to this invitation/, true],
  ["revoked", /This link is no longer active/, false],
  ["not_found", /We can't find this invitation/, false],
])(
  "an invitation that turns out to be %s while sending replaces the form",
  async (status, message, showsDetails) => {
    vi.mocked(fetchInvitation).mockResolvedValue({
      status: "open",
      maxGuests: 1,
    });
    vi.mocked(sendRsvp).mockResolvedValue({ status } as Invitation);
    openLink();
    await declineAndSend();
    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(submitButton()).toBeNull();
    expect(screen.queryByText(/successfully submitted/)).toBeNull();
    expect(details() !== null).toBe(showsDetails);
  },
);
