import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import App from "./App";
import { renderWithProviders } from "./test/renderWithProviders";

// Replace the data layer so tests never reach a real database
vi.mock("./utils/supabaseClient", () => ({
  fetchGuests: vi.fn().mockResolvedValue([]),
}));

test.each([
  ["Guest View", "Gift Registry"],
  ["Couple View", "Couple's Dashboard"],
])("%s opens its page and the back button returns", async (button, heading) => {
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  renderWithProviders(<App />);
  await userEvent.click(screen.getByRole("button", { name: button }));
  expect(
    await screen.findByRole("heading", { name: heading }),
  ).toBeInTheDocument();

  await userEvent.click(
    screen.getAllByRole("button", { name: "Back to login" })[0],
  );
  expect(
    await screen.findByRole("button", { name: button }),
  ).toBeInTheDocument();
});
