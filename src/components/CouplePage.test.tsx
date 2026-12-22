import { screen } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import { renderWithProviders } from "../test/renderWithProviders";
import { fetchGuests } from "../utils/supabaseClient";
import CouplePage from "./CouplePage";

// Replace the data layer so tests never reach a real database
vi.mock("../utils/supabaseClient", () => ({ fetchGuests: vi.fn() }));

const plusOne = (id: number, menu: string) => ({
  id,
  guest_id: 1,
  created_at: "2026-01-01T10:00:00Z",
  first_name: `plus${id}`,
  last_name: "test",
  menu_choice: menu,
  dietary_restrictions: null,
});

const guest = (id: number, overrides: object = {}) => ({
  id,
  created_at: "2026-01-01T10:00:00Z",
  first_name: `guest${id}`,
  last_name: "test",
  email: `guest${id}@example.com`,
  attendance: true,
  menu_choice: "regular",
  dietary_restrictions: null,
  plus_ones: [],
  ...overrides,
});

const renderPage = () =>
  renderWithProviders(<CouplePage setLoggedInView={() => {}} />);

// The number shown in the same card as the given title
const total = async (title: string) =>
  (await screen.findByRole("heading", { name: title })).nextElementSibling;

beforeEach(() => {
  vi.mocked(fetchGuests).mockReset();
});

test("adds up guests and meals, plus ones included", async () => {
  vi.mocked(fetchGuests).mockResolvedValue([
    guest(1, { plus_ones: [plusOne(1, "vegetarian"), plusOne(2, "regular")] }),
    guest(2, { menu_choice: "vegetarian" }),
    guest(3, { attendance: false, menu_choice: "" }),
  ]);
  renderPage();

  expect(await total("Total RSVPs")).toHaveTextContent(/^3$/);
  expect(await total("Total Guests")).toHaveTextContent(/^4$/);
  expect(await total("Total Regular Meals")).toHaveTextContent(/^2$/);
  expect(await total("Total Vegetarian Meals")).toHaveTextContent(/^2$/);
});

test("shows a message when there are no RSVPs", async () => {
  vi.mocked(fetchGuests).mockResolvedValue([]);
  renderPage();
  expect(await screen.findByText("No RSVPs yet :(")).toBeInTheDocument();
});

test("shows an error when loading fails", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.mocked(fetchGuests).mockRejectedValue(new Error("offline"));
  renderPage();
  expect(await screen.findByText("Failed to load RSVPs")).toBeInTheDocument();
});

test("shows the whole table in Italian when Italian is selected", async () => {
  localStorage.setItem("selectedLanguage", "it");
  vi.mocked(fetchGuests).mockResolvedValue([
    guest(1, { plus_ones: [plusOne(1, "vegetarian")] }),
    guest(2, { attendance: false, menu_choice: "" }),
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
  vi.mocked(fetchGuests).mockRejectedValue(new Error("offline"));
  renderPage();
  expect(
    await screen.findByText("Impossibile caricare le conferme"),
  ).toBeInTheDocument();
});
