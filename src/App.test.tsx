import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import App from "./App";
import { renderWithProviders } from "./test/renderWithProviders";
import { fetchRsvps, sendRsvp } from "./utils/rsvps";

// Still the real functions, but the tests can check how they were called
vi.mock("./utils/rsvps", { spy: true });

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

// A real wedding's site has no login yet (#8) and no start page
test.each(["/admin", "/admin/", "/"])(
  "outside the demo, %s shows no guest data and no demo links",
  async (address) => {
    vi.stubEnv("VITE_DEMO_MODE", "false");
    vi.mocked(fetchRsvps).mockResolvedValue([]);
    openAddress(address);
    expect(await heading("Page not found")).toBeInTheDocument();
    expect(fetchRsvps).not.toHaveBeenCalled();
    expect(screen.queryByRole("link")).toBeNull();
  },
);

test("outside the demo, an RSVP goes to the site's wedding and the link's invitation", async () => {
  vi.stubEnv("VITE_DEMO_MODE", "false");
  vi.stubEnv("VITE_WEDDING_ID", "ours");
  vi.mocked(sendRsvp).mockResolvedValue();
  openAddress("/i/invite-1");
  expect(screen.queryByRole("link")).toBeNull();

  await userEvent.type(await screen.findByLabelText("Name"), "Ada");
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
