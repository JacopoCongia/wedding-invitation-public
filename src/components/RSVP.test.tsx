import {
  act,
  cleanup,
  fireEvent,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { renderWithProviders } from "../test/renderWithProviders";
import { sendRsvp } from "../utils/rsvps";
import RSVP from "./RSVP";

vi.mock("../utils/rsvps", () => ({ sendRsvp: vi.fn() }));

const onInvitationChange = vi.fn();
const renderForm = (maxGuests = 6) =>
  renderWithProviders(
    <RSVP
      weddingId="ours"
      inviteId="invite-1"
      maxGuests={maxGuests}
      onInvitationChange={onInvitationChange}
    />,
  );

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
  onInvitationChange.mockReset();
  vi.mocked(sendRsvp).mockReset().mockResolvedValue({ status: "sent" });
  renderForm();
});

afterEach(() => {
  vi.useRealTimers();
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
  expect(sendRsvp).not.toHaveBeenCalled();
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

test("an error stays until the field is fixed", () => {
  vi.useFakeTimers();
  fireEvent.click(screen.getByRole("button", { name: "Submit RSVP" }));
  act(() => vi.advanceTimersByTime(60_000));
  expect(screen.getByText("First name is required.")).toBeInTheDocument();

  fireEvent.change(screen.getByLabelText("First name is required."), {
    target: { value: "Ada" },
  });
  expect(screen.queryByText("First name is required.")).not.toBeInTheDocument();
  expect(screen.getByText("Last name is required.")).toBeInTheDocument();
});

test("answering No clears the menu, dietary restrictions and plus ones", async () => {
  await userEvent.click(screen.getByLabelText("Yes"));
  await userEvent.click(screen.getByLabelText("Regular"));
  await userEvent.type(screen.getByLabelText("Dietary Restrictions"), "Nuts");
  await userEvent.click(screen.getByLabelText("2"));

  await userEvent.click(screen.getByLabelText("No"));
  await userEvent.click(screen.getByLabelText("Yes"));

  expect(screen.getByLabelText("Regular")).not.toBeChecked();
  expect(screen.getByLabelText("Dietary Restrictions")).toHaveValue("");
  expect(screen.getByLabelText("0")).toBeChecked();
});

test("sends what the guest typed, for the right wedding and invitation", async () => {
  await fillMainGuest();
  await userEvent.click(screen.getByLabelText("Yes"));
  await userEvent.click(screen.getByLabelText("Vegetarian"));
  await userEvent.type(screen.getByLabelText("Dietary Restrictions"), "Nuts");
  await submit();
  expect(sendRsvp).toHaveBeenCalledExactlyOnceWith(
    {
      firstName: "Ada",
      lastName: "Rossi",
      email: "ada@example.com",
      attendance: true,
      menu: "vegetarian",
      dietaryRestrictions: "Nuts",
      plusOnes: [],
    },
    "ours",
    "invite-1",
  );
});

test.each([
  [1, []],
  [2, ["0", "1"]],
  [6, ["0", "1", "2", "3", "4", "5"]],
])("an invitation for %i offers the plus ones %j", async (seats, options) => {
  cleanup();
  renderForm(seats);
  await userEvent.click(screen.getByLabelText("Yes"));
  for (const label of ["0", "1", "2", "3", "4", "5", "6"]) {
    expect(screen.queryByLabelText(label) !== null).toBe(
      options.includes(label),
    );
  }
  expect(screen.queryByText("Number of Plus Ones") !== null).toBe(seats > 1);
});

test("a failed save shows an error, keeps the form and can be retried", async () => {
  vi.mocked(sendRsvp).mockResolvedValueOnce({ status: "open", maxGuests: 6 });
  await fillMainGuest();
  await userEvent.click(screen.getByLabelText("No"));
  await submit();

  expect(screen.getByRole("alert")).toHaveTextContent(
    "There was an error submitting your RSVP. Please try again.",
  );
  expect(successMessage()).not.toBeInTheDocument();
  expect(screen.getByLabelText("Name")).toHaveValue("Ada");

  await submit();
  expect(successMessage()).toBeInTheDocument();
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

test.each([
  ["en", "We couldn't confirm that your answer arrived."],
  ["it", "Non siamo riusciti a confermare che la tua risposta sia arrivata."],
])("a lost connection (%s) can be retried", async (language, message) => {
  cleanup();
  localStorage.setItem("selectedLanguage", language);
  const { container } = renderForm();
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.mocked(sendRsvp).mockRejectedValueOnce(new Error("offline"));
  const type = (id: string, text: string) =>
    userEvent.type(container.querySelector(`#${id}`)!, text);
  await type("firstName", "Ada");
  await type("lastName", "Rossi");
  await type("email", "ada@example.com");
  await userEvent.click(container.querySelector("#attendance-no")!);
  const send = () =>
    userEvent.click(container.querySelector("button[type=submit]")!);

  await send();
  expect(screen.getByRole("alert")).toHaveTextContent(message);
  expect(container.querySelector("#firstName")).toHaveValue("Ada");
  expect(onInvitationChange).not.toHaveBeenCalled();

  await send();
  expect(sendRsvp).toHaveBeenCalledTimes(2);
  expect(container.querySelector("form")).toBeNull();
  expect(screen.queryByRole("alert")).toBeNull();
});

test("fewer seats than expected removes plus ones and asks to check them", async () => {
  const smaller = { status: "open", maxGuests: 2 } as const;
  vi.mocked(sendRsvp).mockResolvedValueOnce(smaller);
  await fillMainGuest();
  await userEvent.click(screen.getByLabelText("Yes"));
  await userEvent.click(screen.getAllByLabelText("Regular")[0]);
  await userEvent.click(screen.getByLabelText("2"));
  for (const [index, name] of ["Leo", "Eva"].entries()) {
    await userEvent.type(
      screen.getByPlaceholderText(`Name +${index + 1}`),
      name,
    );
    await userEvent.type(
      screen.getByPlaceholderText(`Last Name +${index + 1}`),
      "Bianchi",
    );
    await userEvent.click(screen.getAllByLabelText("Vegetarian")[index + 1]);
  }
  await submit();

  expect(screen.getByRole("alert")).toHaveTextContent(
    "The number of seats on this invitation has changed",
  );
  expect(onInvitationChange).toHaveBeenCalledExactlyOnceWith(smaller);
  expect(screen.getByDisplayValue("Leo")).toBeInTheDocument();
  expect(screen.queryByDisplayValue("Eva")).toBeNull();
});

test("while sending, the form can't be changed or sent again", async () => {
  let finish: (result: { status: "sent" }) => void = () => {};
  vi.mocked(sendRsvp).mockReturnValue(
    new Promise((resolve) => (finish = resolve)),
  );
  await fillMainGuest();
  await userEvent.click(screen.getByLabelText("No"));
  await submit();
  expect(screen.getByLabelText("Name")).toBeDisabled();
  expect(screen.getByLabelText("Yes")).toBeDisabled();
  await userEvent.click(screen.getByRole("button", { name: "Loading..." }));
  expect(sendRsvp).toHaveBeenCalledOnce();

  finish({ status: "sent" });
  await waitFor(() => expect(successMessage()).toBeInTheDocument());
});

const PRIVACY_NOTE = /We use these details only to plan the wedding/;
const PLUS_ONES_NOTE = /If you add other guests, please check that they agree/;
const DEMO_NOTE = /This is a demo: what you type stays in this browser/;

test("on a real site, the form says what the details are for", () => {
  cleanup();
  vi.stubEnv("VITE_DEMO_MODE", "false");
  renderForm(2);
  expect(screen.getByText(PRIVACY_NOTE)).toHaveTextContent(PLUS_ONES_NOTE);
  expect(screen.queryByText(DEMO_NOTE)).toBeNull();

  cleanup();
  renderForm(1);
  expect(screen.getByText(PRIVACY_NOTE)).not.toHaveTextContent(PLUS_ONES_NOTE);
});

test("the demo says that nothing leaves the browser", () => {
  expect(screen.getByText(DEMO_NOTE)).toBeInTheDocument();
  expect(screen.queryByText(PRIVACY_NOTE)).toBeNull();
});
