import { act, cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import App from "./App";
import { renderWithProviders } from "./test/renderWithProviders";
import { watchAccess } from "./utils/auth";
import { fetchContent } from "./utils/content";
import { fetchInvitation, fetchRsvps, sendRsvp } from "./utils/rsvps";

// Still the real functions, but the tests can check how they were called
vi.mock("./utils/rsvps", { spy: true });
vi.mock("./utils/content", { spy: true });
vi.mock("./utils/auth", () => ({ watchAccess: vi.fn() }));

const openAddress = (address: string) => {
  window.history.pushState(null, "", address);
  renderWithProviders(<App />);
};

const heading = (name: string) => screen.findByRole("heading", { name });

const goBackToStart = async () => {
  await userEvent.click(
    screen.getAllByRole("link", { name: "Back to login" })[0],
  );
  await screen.findByRole("link", { name: "Guest View" });
};

beforeEach(() => {
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  vi.mocked(fetchRsvps).mockClear();
  // Outside the demo, nobody is signed in
  vi.mocked(watchAccess)
    .mockReset()
    .mockImplementation((_, onChange) => {
      onChange("signed_out");
      return () => {};
    });
});

test.each([
  ["/", "Welcome to Our Wedding!"],
  ["/i/demo", "Gift Registry"],
  ["/i/demo/", "Gift Registry"],
  ["/admin", "Couple's Dashboard"],
  ["/nowhere", "Page not found"],
  ["/i", "Page not found"],
  ["/i/demo/more", "Page not found"],
  ["/admin/more", "Page not found"],
])("opening %s directly shows its page", async (address, title) => {
  openAddress(address);
  expect(await heading(title)).toBeInTheDocument();
});

test.each([
  ["Guest View", "/i/demo", "Gift Registry"],
  ["Couple View", "/admin", "Couple's Dashboard"],
])(
  "%s leads to %s and the page's arrow returns",
  async (button, address, title) => {
    openAddress("/");
    await userEvent.click(screen.getByRole("link", { name: button }));
    expect(await heading(title)).toBeInTheDocument();
    expect(window.location.pathname).toBe(address);

    await goBackToStart();
    expect(window.location.pathname).toBe("/");
    expect(screen.queryByRole("heading", { name: title })).toBeNull();
  },
);

test("the browser's Back and Forward buttons change page", async () => {
  openAddress("/");
  await userEvent.click(screen.getByRole("link", { name: "Couple View" }));
  await heading("Couple's Dashboard");

  act(() => window.history.back());
  expect(await heading("Welcome to Our Wedding!")).toBeInTheDocument();
  expect(window.location.pathname).toBe("/");

  act(() => window.history.forward());
  expect(await heading("Couple's Dashboard")).toBeInTheDocument();
});

test("leaving with Back closes the mobile menu", async () => {
  openAddress("/");
  await userEvent.click(screen.getByRole("link", { name: "Guest View" }));
  await userEvent.click(
    await screen.findByRole("button", { name: "Open menu" }),
  );
  expect(
    screen.getByRole("button", { name: "Close menu" }),
  ).toBeInTheDocument();

  act(() => window.history.back());
  await userEvent.click(
    await screen.findByRole("link", { name: "Guest View" }),
  );
  expect(
    await screen.findByRole("button", { name: "Open menu" }),
  ).toBeInTheDocument();
});

test("an unknown address is explained in Italian and leads to the start page", async () => {
  localStorage.setItem("selectedLanguage", "it");
  openAddress("/nowhere");
  expect(await heading("Pagina non trovata")).toBeInTheDocument();
  await userEvent.click(
    screen.getByRole("link", { name: "Vai alla pagina iniziale" }),
  );
  expect(
    await screen.findByRole("link", { name: "Entra come Ospite" }),
  ).toBeInTheDocument();
});

test("an RSVP sent in the demo shows up first in the couple's dashboard", async () => {
  openAddress("/");
  await userEvent.click(screen.getByRole("link", { name: "Guest View" }));
  await userEvent.type(await screen.findByLabelText("Name"), "Ada");
  await userEvent.type(screen.getByLabelText("Last Name"), "Rossi");
  await userEvent.type(screen.getByLabelText("Email"), "ada@example.com");
  await userEvent.click(screen.getByLabelText("No"));
  await userEvent.click(screen.getByRole("button", { name: "Submit RSVP" }));
  await screen.findByText(/Your RSVP has been successfully submitted/);

  await goBackToStart();
  await userEvent.click(screen.getByRole("link", { name: "Couple View" }));
  const [, firstRow] = await screen.findAllByRole("row");
  expect(firstRow).toHaveTextContent("ada@example.com");
});

test("in the demo, a new invitation can be opened, answered and reset", async () => {
  openAddress("/admin");
  await userEvent.click(
    await screen.findByRole("tab", { name: "Invitations" }),
  );
  await userEvent.type(screen.getByLabelText("Who it's for"), "Zio Piero");
  await userEvent.selectOptions(screen.getByLabelText("Seats"), "1");
  await userEvent.click(
    screen.getByRole("button", { name: "Create invitation" }),
  );
  const find = async () => within((await screen.findAllByRole("listitem"))[0]);
  expect((await find()).getByText("Zio Piero")).toBeInTheDocument();
  // No clipboard in these tests, so the page shows the link instead
  await userEvent.click((await find()).getByText("Copy link"));
  const link = (await find()).getByLabelText<HTMLInputElement>(
    "Invitation link",
  ).value;
  cleanup();

  openAddress(new URL(link).pathname);
  await userEvent.type(await screen.findByLabelText("Name"), "Piero");
  await userEvent.type(screen.getByLabelText("Last Name"), "Neri");
  await userEvent.type(screen.getByLabelText("Email"), "piero@example.com");
  await userEvent.click(screen.getByLabelText("Yes"));
  await userEvent.click(screen.getByLabelText("Regular"));
  expect(screen.queryByText("Number of Plus Ones")).toBeNull(); // one seat
  await userEvent.click(screen.getByRole("button", { name: "Submit RSVP" }));
  await screen.findByText(/Your RSVP has been successfully submitted/);
  cleanup();

  openAddress("/admin");
  const [, firstRow] = await screen.findAllByRole("row");
  expect(firstRow).toHaveTextContent(/^Zio Piero.*piero@example\.com/);
  await userEvent.click(screen.getByRole("tab", { name: "Invitations" }));
  await userEvent.click((await find()).getByText("Delete answer"));
  await userEvent.click(screen.getByText("Delete for good"));
  expect(
    await (await find()).findByText("Waiting for an answer"),
  ).toBeInTheDocument();
  cleanup();

  openAddress(new URL(link).pathname);
  expect(
    await screen.findByRole("button", { name: "Submit RSVP" }),
  ).toBeInTheDocument();
});

test("the demo's dashboard needs no login", async () => {
  openAddress("/admin");
  await screen.findByText("marta.ferri@example.com");
  expect(watchAccess).not.toHaveBeenCalled();
  expect(screen.queryByRole("button", { name: "Sign out" })).toBeNull();
});

test.each([
  ["/admin", "Couple's sign-in"],
  ["/admin/", "Couple's sign-in"],
  ["/", "Page not found"],
])(
  "outside the demo, %s shows no guest data and no demo links",
  async (address, title) => {
    vi.stubEnv("VITE_DEMO_MODE", "false");
    vi.stubEnv("VITE_WEDDING_ID", "ours");
    openAddress(address);
    expect(await heading(title)).toBeInTheDocument();
    expect(fetchRsvps).not.toHaveBeenCalled();
    expect(screen.queryByRole("link")).toBeNull();
  },
);

test("outside the demo, /admin checks the admin list of the site's wedding", async () => {
  vi.stubEnv("VITE_DEMO_MODE", "false");
  vi.stubEnv("VITE_WEDDING_ID", "ours");
  openAddress("/admin");
  await heading("Couple's sign-in");
  expect(watchAccess).toHaveBeenCalledWith("ours", expect.any(Function));
});

test("outside the demo, an RSVP goes to the site's wedding and the link's invitation", async () => {
  vi.stubEnv("VITE_DEMO_MODE", "false");
  vi.stubEnv("VITE_WEDDING_ID", "ours");
  vi.mocked(fetchInvitation).mockResolvedValue({
    status: "open",
    maxGuests: 1,
  });
  vi.mocked(fetchContent).mockResolvedValue({ it: {}, en: {} });
  vi.mocked(sendRsvp).mockResolvedValue({ status: "sent" });
  openAddress("/i/invite-1");
  expect(fetchInvitation).toHaveBeenCalledWith("ours", "invite-1");
  expect(screen.queryByRole("link")).toBeNull();

  await userEvent.type(await screen.findByLabelText("Name"), "Ada");
  expect(fetchContent).toHaveBeenCalledWith("ours");
  await userEvent.type(screen.getByLabelText("Last Name"), "Rossi");
  await userEvent.type(screen.getByLabelText("Email"), "ada@example.com");
  await userEvent.click(screen.getByLabelText("No"));
  await userEvent.click(screen.getByRole("button", { name: "Submit RSVP" }));
  await waitFor(() =>
    expect(sendRsvp).toHaveBeenCalledWith(
      expect.objectContaining({ firstName: "Ada" }),
      "ours",
      "invite-1",
    ),
  );
});
