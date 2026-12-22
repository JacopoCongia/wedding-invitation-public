import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test } from "vitest";
import { renderWithProviders } from "../test/renderWithProviders";
import RSVP from "./RSVP";

const submit = () =>
  userEvent.click(screen.getByRole("button", { name: "Submit RSVP" }));

const fillMainGuest = async (email = "ada@example.com") => {
  await userEvent.type(screen.getByLabelText("Name"), "Ada");
  await userEvent.type(screen.getByLabelText("Last Name"), "Rossi");
  await userEvent.type(screen.getByLabelText("Email"), email);
};

const successMessage = () =>
  screen.queryByText(/Your RSVP has been successfully submitted/);

beforeEach(() => {
  renderWithProviders(<RSVP />);
});

test("shows every required-field error on an empty form", async () => {
  await submit();
  expect(screen.getByText("First name is required.")).toBeInTheDocument();
  expect(screen.getByText("Last name is required.")).toBeInTheDocument();
  expect(screen.getByText("An email address is required.")).toBeInTheDocument();
  expect(
    screen.getByText("Please select if you will attend."),
  ).toBeInTheDocument();
  expect(successMessage()).not.toBeInTheDocument();
});

test("rejects an invalid email", async () => {
  // Passes the browser's own email check, but not the form's
  await fillMainGuest("ada@example");
  await userEvent.click(screen.getByLabelText("No"));
  await submit();
  expect(
    screen.getByText("Please enter a valid email address."),
  ).toBeInTheDocument();
  expect(successMessage()).not.toBeInTheDocument();
});

test("a guest who isn't attending doesn't need a menu", async () => {
  await fillMainGuest();
  await userEvent.click(screen.getByLabelText("No"));
  expect(screen.queryByLabelText("Vegetarian")).not.toBeInTheDocument();
  await submit();
  expect(successMessage()).toBeInTheDocument();
});

test("a guest who is attending must choose a menu", async () => {
  await fillMainGuest();
  await userEvent.click(screen.getByLabelText("Yes"));
  await submit();
  expect(
    screen.getByText("Please select a menu preference."),
  ).toBeInTheDocument();

  await userEvent.click(screen.getByLabelText("Regular"));
  await submit();
  expect(successMessage()).toBeInTheDocument();
});

test("each plus one needs a name, a last name and a menu", async () => {
  await fillMainGuest();
  await userEvent.click(screen.getByLabelText("Yes"));
  await userEvent.click(screen.getByLabelText("Regular"));
  await userEvent.click(screen.getByLabelText("1"));
  await submit();

  // Plus-one name errors are shown as placeholders
  const firstName = screen.getByPlaceholderText("First name is required.");
  const lastName = screen.getByPlaceholderText("Last name is required.");
  expect(
    screen.getByText("Please select a menu preference."),
  ).toBeInTheDocument();

  await userEvent.type(firstName, "Leo");
  await userEvent.type(lastName, "Bianchi");
  // The first "Vegetarian" belongs to the main guest, the second to the plus one
  await userEvent.click(screen.getAllByLabelText("Vegetarian")[1]);
  await submit();
  expect(successMessage()).toBeInTheDocument();
});

test("changing the number of plus ones adds and removes their fields", async () => {
  await userEvent.click(screen.getByLabelText("Yes"));
  await userEvent.click(screen.getByLabelText("3"));
  expect(screen.getAllByRole("heading", { name: /Plus One/ })).toHaveLength(3);
  await userEvent.click(screen.getByLabelText("1"));
  expect(screen.getAllByRole("heading", { name: /Plus One/ })).toHaveLength(1);
});
