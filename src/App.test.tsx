import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import App from "./App";
import { renderWithProviders } from "./test/renderWithProviders";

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

test("an RSVP sent in the demo shows up first in the couple's dashboard", async () => {
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  renderWithProviders(<App />);
  await userEvent.click(screen.getByRole("button", { name: "Guest View" }));
  await userEvent.type(await screen.findByLabelText("Name"), "Ada");
  await userEvent.type(screen.getByLabelText("Last Name"), "Rossi");
  await userEvent.type(screen.getByLabelText("Email"), "ada@example.com");
  await userEvent.click(screen.getByLabelText("No"));
  await userEvent.click(screen.getByRole("button", { name: "Submit RSVP" }));
  await screen.findByText(/Your RSVP has been successfully submitted/);

  await userEvent.click(
    screen.getAllByRole("button", { name: "Back to login" })[0],
  );
  await userEvent.click(
    await screen.findByRole("button", { name: "Couple View" }),
  );
  const [, firstRow] = await screen.findAllByRole("row");
  expect(firstRow).toHaveTextContent("ada@example.com");
});
