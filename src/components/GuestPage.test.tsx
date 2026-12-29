import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import { renderWithProviders } from "../test/renderWithProviders";
import { type WeddingContent } from "../types/content";
import { type Invitation } from "../types/invitation";
import { fetchContent } from "../utils/content";
import { fetchInvitation, sendRsvp } from "../utils/rsvps";
import GuestPage from "./GuestPage";

vi.mock("../utils/rsvps", () => ({
  fetchInvitation: vi.fn(),
  sendRsvp: vi.fn(),
}));
vi.mock("../utils/content", () => ({ fetchContent: vi.fn() }));

const CONTENT: WeddingContent = {
  it: {
    us: "Siamo Anna e Marco.\nVi aspettiamo!",
    where_and_when: "Il 12 maggio al lago.",
    menu: "Piatti di casa.",
    gift: "Basta la vostra presenza.",
    picture_alt: "Anna e Marco al mare",
  },
  en: {
    us: "We're Anna and Marco.\nSee you there!",
    where_and_when: "On May 12 by the lake.",
    menu: "Home cooking.",
    gift: "Your presence is enough.",
    picture_alt: "Anna and Marco by the sea",
  },
  picture_url: "https://example.com/us.jpg",
  picture_credit: "Photo: Zia Carla",
};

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
  vi.mocked(fetchContent).mockResolvedValue(CONTENT);
});

const openWith = async (content: WeddingContent) => {
  vi.mocked(fetchInvitation).mockResolvedValue({
    status: "open",
    maxGuests: 1,
  });
  vi.mocked(fetchContent).mockResolvedValue(content);
  openLink();
  await screen.findByLabelText("Name");
};

const sectionTitles = () =>
  screen.getAllByRole("heading").map((heading) => heading.textContent);
// The header and the sidebar each have the same links
const linksTo = (name: string) => screen.queryAllByRole("button", { name });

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
  // Nothing about the wedding even reaches the browser
  expect(fetchContent).not.toHaveBeenCalled();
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

test("shows what the couple wrote, in the page's language", async () => {
  await openWith(CONTENT);
  expect(fetchContent).toHaveBeenCalledExactlyOnceWith("ours");
  expect(sectionTitles()).toEqual([
    "About Us",
    "Where & When",
    "Food & Drinks",
    "Gift Registry",
    "RSVP",
  ]);
  // One paragraph per line
  expect(screen.getByText("We're Anna and Marco.")).toBeInTheDocument();
  expect(screen.getByText("See you there!")).toBeInTheDocument();
  expect(screen.getByText("On May 12 by the lake.")).toBeInTheDocument();
  expect(screen.getByText("Home cooking.")).toBeInTheDocument();
  expect(screen.getByText("Your presence is enough.")).toBeInTheDocument();
  expect(
    screen.getByRole("img", { name: "Anna and Marco by the sea" }),
  ).toHaveAttribute("src", "https://example.com/us.jpg");
  expect(screen.getByText("Photo: Zia Carla")).toBeInTheDocument();

  await userEvent.click(screen.getByText("ITA"));
  expect(screen.getByText("Il 12 maggio al lago.")).toBeInTheDocument();
  expect(
    screen.getByRole("img", { name: "Anna e Marco al mare" }),
  ).toBeInTheDocument();
  expect(screen.queryByText("On May 12 by the lake.")).toBeNull();
  expect(fetchContent).toHaveBeenCalledOnce();
});

test("shows nothing about the wedding while its text loads", async () => {
  vi.mocked(fetchInvitation).mockResolvedValue({
    status: "open",
    maxGuests: 1,
  });
  vi.mocked(fetchContent).mockReturnValue(new Promise(() => {}));
  openLink();
  await vi.waitFor(() => expect(fetchContent).toHaveBeenCalled());
  expect(screen.getByRole("status")).toHaveTextContent("Loading...");
  expect(screen.queryByRole("heading")).toBeNull();
  expect(submitButton()).toBeNull();
});

test("when the wedding's text can't be loaded, the guest can try again", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.mocked(fetchInvitation).mockResolvedValue({
    status: "open",
    maxGuests: 1,
  });
  vi.mocked(fetchContent).mockRejectedValueOnce(new Error("offline"));
  openLink();
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "We couldn't load your invitation.",
  );
  expect(submitButton()).toBeNull();

  await userEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByText("On May 12 by the lake.")).toBeInTheDocument();
  expect(submitButton()).toBeInTheDocument();
});

test("without any text, only the RSVP is left and still works", async () => {
  vi.mocked(sendRsvp).mockResolvedValue({ status: "sent" });
  await openWith({ it: {}, en: {} });
  expect(sectionTitles()).toEqual(["RSVP"]);
  expect(screen.queryByRole("img")).toBeNull();
  expect(linksTo("RSVP")).toHaveLength(2);
  expect(linksTo("About Us")).toEqual([]);

  await declineAndSend();
  expect(
    await screen.findByText(/Your RSVP has been successfully submitted/),
  ).toBeInTheDocument();
});

test("a section without text disappears, and so do its links", async () => {
  await openWith({
    ...CONTENT,
    it: { ...CONTENT.it, menu: undefined },
    en: { ...CONTENT.en, menu: undefined },
  });
  expect(sectionTitles()).toEqual([
    "About Us",
    "Where & When",
    "Gift Registry",
    "RSVP",
  ]);
  expect(linksTo("Menu")).toEqual([]);
  expect(linksTo("Gift")).toHaveLength(2);
});

test("a text in one language only is shown in both, marked with its language", async () => {
  await openWith({ it: CONTENT.it, en: { menu: "Home cooking." } });
  const place = screen.getByText("Il 12 maggio al lago.");
  expect(place).toHaveAttribute("lang", "it");
  expect(screen.getByText("Home cooking.")).toHaveAttribute("lang", "en");
  // The page itself stays in the guest's language
  expect(details()).toBeInTheDocument();
});

test("without a picture, none is shown", async () => {
  await openWith({ it: CONTENT.it, en: CONTENT.en, picture_credit: "Me" });
  expect(screen.queryByRole("img")).toBeNull();
  expect(screen.queryByText("Me")).toBeNull();
});

test("a picture needs no text, credit or description", async () => {
  await openWith({ it: {}, en: {}, picture_url: "/us.jpg" });
  expect(sectionTitles()).toEqual(["About Us", "RSVP"]);
  const section = document.getElementById("us")!;
  // Without a description, screen readers skip it instead of reading the URL
  expect(within(section).getByRole("presentation")).toHaveAttribute("alt", "");
  expect(section.querySelector("p")).toBeNull();
});
