import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import { renderWithProviders } from "../test/renderWithProviders";
import { type AccessStatus } from "../types/auth";
import { sendPasswordReset, signIn, signOut, watchAccess } from "../utils/auth";
import { fetchInvitations } from "../utils/invitations";
import { fetchRsvps } from "../utils/rsvps";
import AdminPage from "./AdminPage";

vi.mock("../utils/rsvps", () => ({ fetchRsvps: vi.fn() }));
vi.mock("../utils/invitations", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  fetchInvitations: vi.fn(),
}));
vi.mock("../utils/auth", () => ({
  watchAccess: vi.fn(),
  signIn: vi.fn(),
  signOut: vi.fn(),
  sendPasswordReset: vi.fn(),
}));

// Pretends that Firebase reported this about the visitor
let report: (status: AccessStatus) => void;
const stopWatching = vi.fn();

const openPage = (status?: AccessStatus) => {
  const page = renderWithProviders(<AdminPage weddingId="ours" />);
  if (status) act(() => report(status));
  return page;
};

const button = (name: string) => screen.getByRole("button", { name });
const typeEmail = (email = "couple@example.com") =>
  userEvent.type(screen.getByLabelText("Email"), email);
const typePassword = () =>
  userEvent.type(screen.getByLabelText("Password"), "secret");

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(fetchRsvps).mockResolvedValue([]);
  vi.mocked(fetchInvitations).mockResolvedValue([]);
  vi.mocked(watchAccess).mockImplementation((_, onChange) => {
    report = onChange;
    return stopWatching;
  });
});

test.each<[AccessStatus | undefined, string]>([
  [undefined, "Loading..."],
  ["checking", "Loading..."],
  ["signed_out", "Couple's sign-in"],
  ["not_admin", "This account can't see the RSVPs"],
  ["unavailable", "We couldn't check your account."],
])("status %s shows %j and never asks for RSVPs", (status, text) => {
  openPage(status);
  expect(screen.getByText(text, { exact: false })).toBeInTheDocument();
  expect(fetchRsvps).not.toHaveBeenCalled();
  expect(fetchInvitations).not.toHaveBeenCalled();
});

test("an admin sees this wedding's dashboard and can sign out", async () => {
  openPage("admin");
  expect(await screen.findByText("No RSVPs yet :(")).toBeInTheDocument();
  expect(watchAccess).toHaveBeenCalledWith("ours", expect.any(Function));
  expect(fetchRsvps).toHaveBeenCalledWith("ours");

  await userEvent.click(button("Sign out"));
  expect(signOut).toHaveBeenCalledOnce();
  act(() => report("signed_out"));
  expect(screen.queryByText("Couple's Dashboard")).toBeNull();
  expect(screen.getByLabelText("Password")).toHaveValue("");
});

test("someone who isn't an admin can sign out", async () => {
  openPage("not_admin");
  await userEvent.click(button("Sign out"));
  expect(signOut).toHaveBeenCalledOnce();
});

test("a failed check can be tried again", async () => {
  openPage("unavailable");
  await userEvent.click(button("Try again"));
  expect(screen.getByText("Loading...")).toBeInTheDocument();
  expect(stopWatching).toHaveBeenCalledOnce();
  act(() => report("signed_out"));
  expect(button("Sign in")).toBeInTheDocument();
});

test("leaving the page stops watching", () => {
  openPage("signed_out").unmount();
  expect(stopWatching).toHaveBeenCalledOnce();
});

test("signs in with what was typed, and only once", async () => {
  vi.mocked(signIn).mockReturnValue(new Promise(() => {})); // still waiting
  openPage("signed_out");
  await typeEmail(" couple@example.com ");
  await typePassword();
  await userEvent.click(button("Sign in"));

  expect(button("Loading...")).toBeDisabled();
  await userEvent.type(screen.getByLabelText("Password"), "{Enter}");
  expect(signIn).toHaveBeenCalledExactlyOnceWith(
    "couple@example.com",
    "secret",
  );
});

test.each([
  ["wrong_details", "The email or password is wrong."],
  ["too_many_attempts", /Too many attempts/],
  ["no_connection", /No connection/],
  ["failed", /Something went wrong/],
] as const)("problem %s is explained", async (problem, text) => {
  vi.mocked(signIn).mockResolvedValue(problem);
  openPage("signed_out");
  await typeEmail();
  await typePassword();
  await userEvent.click(button("Sign in"));
  expect(await screen.findByRole("alert")).toHaveTextContent(text);
  expect(screen.getByLabelText("Email")).toHaveValue("couple@example.com");
  expect(button("Sign in")).toBeEnabled();
});

test("an unexpected error doesn't leave the form stuck", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.mocked(signIn).mockRejectedValue(new Error("broken"));
  openPage("signed_out");
  await typeEmail();
  await typePassword();
  await userEvent.click(button("Sign in"));
  expect(await screen.findByRole("alert")).toHaveTextContent(
    /Something went wrong/,
  );
  expect(button("Sign in")).toBeEnabled();
});

test("nothing is sent while a field is empty", async () => {
  openPage("signed_out");
  await userEvent.click(button("Forgot your password?"));
  expect(screen.getByRole("alert")).toHaveTextContent(/full email address/);
  await typeEmail();
  await userEvent.click(button("Sign in"));
  expect(screen.getByRole("alert")).toHaveTextContent(
    "Enter your email and password.",
  );
  expect(signIn).not.toHaveBeenCalled();
  expect(sendPasswordReset).not.toHaveBeenCalled();
});

test("a password reset only needs the email", async () => {
  vi.mocked(sendPasswordReset).mockResolvedValue(null);
  openPage("signed_out");
  await typeEmail();
  await userEvent.click(button("Forgot your password?"));
  expect(sendPasswordReset).toHaveBeenCalledWith("couple@example.com", "en");
  expect(await screen.findByRole("status")).toHaveTextContent(
    /If this email has an account/,
  );
});

test("a password reset explains a badly written email", async () => {
  vi.mocked(sendPasswordReset).mockResolvedValue("wrong_details");
  openPage("signed_out");
  await typeEmail("couple");
  await userEvent.click(button("Forgot your password?"));
  expect(await screen.findByRole("alert")).toHaveTextContent(
    /full email address/,
  );
});

test("everything is in Italian when Italian is selected", async () => {
  localStorage.setItem("selectedLanguage", "it");
  vi.mocked(signIn).mockResolvedValue("wrong_details");
  openPage("signed_out");
  await typeEmail();
  await typePassword();
  await userEvent.click(button("Accedi"));
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Email o password errata.",
  );
  act(() => report("not_admin"));
  expect(button("Esci")).toBeInTheDocument();
});
