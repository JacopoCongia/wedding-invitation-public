import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import { renderWithProviders } from "../test/renderWithProviders";
import { type Rsvp } from "../types/rsvp-form";
import { fetchInvitations } from "../utils/invitations";
import { fetchRsvps } from "../utils/rsvps";
import CouplePage from "./CouplePage";

// Replace the data layer so tests never reach a real database
vi.mock("../utils/rsvps", () => ({ fetchRsvps: vi.fn() }));
vi.mock("../utils/invitations", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  fetchInvitations: vi.fn(),
}));

const plusOne = (menu: string) => ({
  firstName: "plus",
  lastName: "test",
  menu,
  dietaryRestrictions: "",
});

const rsvp = (id: number, overrides: Partial<Rsvp> = {}): Rsvp => ({
  id: `invite-${id}`,
  submittedAt: new Date("2026-01-01T10:00:00Z"),
  firstName: `guest${id}`,
  lastName: "test",
  email: `guest${id}@example.com`,
  attendance: true,
  menu: "regular",
  dietaryRestrictions: "",
  plusOnes: [],
  ...overrides,
});

const renderPage = () => renderWithProviders(<CouplePage weddingId="ours" />);

// The number shown in the same card as the given title
const total = async (title: string) =>
  (await screen.findByRole("heading", { name: title })).nextElementSibling;

beforeEach(() => {
  vi.mocked(fetchRsvps).mockReset().mockResolvedValue([]);
  vi.mocked(fetchInvitations).mockReset().mockResolvedValue([]);
});

test("adds up guests and meals, plus ones included", async () => {
  vi.mocked(fetchRsvps).mockResolvedValue([
    rsvp(1, { plusOnes: [plusOne("vegetarian"), plusOne("regular")] }),
    rsvp(2, { menu: "vegetarian" }),
    rsvp(3, { attendance: false, menu: "" }),
  ]);
  renderPage();

  expect(await total("Total RSVPs")).toHaveTextContent(/^3$/);
  expect(await total("Total Guests")).toHaveTextContent(/^4$/);
  expect(await total("Total Regular Meals")).toHaveTextContent(/^2$/);
  expect(await total("Total Vegetarian Meals")).toHaveTextContent(/^2$/);
});

test("lists the newest RSVP first", async () => {
  vi.mocked(fetchRsvps).mockResolvedValue([
    rsvp(1, { submittedAt: new Date("2026-01-02T10:00:00Z") }),
    rsvp(2, { submittedAt: new Date("2026-01-10T10:00:00Z") }),
    rsvp(3, { submittedAt: new Date("2025-12-31T10:00:00Z") }),
  ]);
  renderPage();

  const emails = await screen.findAllByText(/@example\.com$/);
  expect(emails.map((cell) => cell.textContent)).toEqual([
    "guest2@example.com",
    "guest1@example.com",
    "guest3@example.com",
  ]);
  expect(fetchRsvps).toHaveBeenCalledWith("ours");
});

test("shows a message when there are no RSVPs", async () => {
  vi.mocked(fetchRsvps).mockResolvedValue([]);
  renderPage();
  expect(await screen.findByText("No RSVPs yet :(")).toBeInTheDocument();
});

test("each RSVP shows the label of its invitation", async () => {
  vi.mocked(fetchRsvps).mockResolvedValue([rsvp(1), rsvp(2)]);
  vi.mocked(fetchInvitations).mockResolvedValue([
    {
      id: "invite-1",
      label: "Zia Maria",
      maxGuests: 2,
      active: true,
      createdAt: new Date("2026-01-01T09:00:00Z"),
    },
  ]);
  renderPage();

  expect(await screen.findByRole("row", { name: /guest1@/ })).toHaveTextContent(
    /^Zia Maria/,
  );
  expect(screen.getByRole("row", { name: /guest2@/ })).toHaveTextContent(/^—/);
  expect(fetchInvitations).toHaveBeenCalledWith("ours");
});

test.each([
  ["RSVPs", fetchRsvps],
  ["invitations", fetchInvitations],
])("when the %s can't be loaded, trying again works", async (_, load) => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.mocked(load).mockRejectedValueOnce(new Error("offline"));
  renderPage();
  expect(await screen.findByRole("alert")).toHaveTextContent(
    /We couldn't load the RSVPs and invitations/,
  );
  expect(screen.queryByRole("tab")).toBeNull();

  await userEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByText("No RSVPs yet :(")).toBeInTheDocument();
  expect(screen.queryByRole("alert")).toBeNull();
});

test("the arrow keys switch between the tabs", async () => {
  renderPage();
  const tab = (name: string) => screen.getByRole("tab", { name });
  await userEvent.click(await screen.findByRole("tab", { name: "RSVPs" }));
  expect(screen.getByRole("tabpanel")).toHaveAccessibleName("RSVPs");

  await userEvent.keyboard("{ArrowRight}");
  expect(tab("Invitations")).toHaveFocus();
  expect(tab("Invitations")).toHaveAttribute("aria-selected", "true");
  expect(screen.getByRole("tabpanel")).toHaveAccessibleName("Invitations");

  await userEvent.keyboard("{ArrowLeft}");
  expect(tab("RSVPs")).toHaveFocus();
  expect(screen.getByRole("tabpanel")).toHaveAccessibleName("RSVPs");
});

test("shows the whole table in Italian when Italian is selected", async () => {
  localStorage.setItem("selectedLanguage", "it");
  vi.mocked(fetchRsvps).mockResolvedValue([
    rsvp(1, { plusOnes: [plusOne("vegetarian")] }),
    rsvp(2, { attendance: false, menu: "" }),
  ]);
  renderPage();

  expect(await screen.findByText("✓ Sì")).toBeInTheDocument();
  expect(screen.getByText("✗ No")).toBeInTheDocument();
  expect(screen.getByText("Normale")).toBeInTheDocument();
  expect(screen.getByText("Vegetariano")).toBeInTheDocument();
  expect(screen.getByText("Nessuno")).toBeInTheDocument();
});

test("shows the loading error in Italian when Italian is selected", async () => {
  localStorage.setItem("selectedLanguage", "it");
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.mocked(fetchRsvps).mockRejectedValue(new Error("offline"));
  renderPage();
  expect(
    await screen.findByText(/Non siamo riusciti a caricare le conferme/),
  ).toBeInTheDocument();
});
