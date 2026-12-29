import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import { useLanguage } from "../hooks/useLanguage";
import { renderWithProviders } from "../test/renderWithProviders";

function Probe() {
  const { getTranslation, setLanguage } = useLanguage();
  return (
    <>
      <p data-testid="text">{getTranslation("general.first_name")}</p>
      <button onClick={() => setLanguage("it")}>Italian</button>
    </>
  );
}

const text = () => screen.getByTestId("text").textContent;

test("defaults to Italian when no language is saved", () => {
  localStorage.clear();
  renderWithProviders(<Probe />);
  expect(text()).toBe("Nome");
  expect(document.documentElement.lang).toBe("it");
});

test("uses the saved language", () => {
  renderWithProviders(<Probe />);
  expect(text()).toBe("Name");
  expect(document.documentElement.lang).toBe("en");
});

test.each(["fr", "EN", "", "constructor"])(
  "falls back to Italian when the saved language is %j",
  (saved) => {
    localStorage.setItem("selectedLanguage", saved);
    renderWithProviders(<Probe />);
    expect(text()).toBe("Nome");
    expect(localStorage.getItem("selectedLanguage")).toBe("it");
  },
);

test("switches language, also for the browser, and remembers the choice", async () => {
  renderWithProviders(<Probe />);
  await userEvent.click(screen.getByRole("button", { name: "Italian" }));
  expect(text()).toBe("Nome");
  expect(document.documentElement.lang).toBe("it");
  expect(localStorage.getItem("selectedLanguage")).toBe("it");
});

test("still works when the browser blocks storage", async () => {
  for (const method of ["getItem", "setItem"] as const) {
    vi.spyOn(Storage.prototype, method).mockImplementation(() => {
      throw new DOMException("Storage is blocked", "SecurityError");
    });
  }
  renderWithProviders(<Probe />);
  await userEvent.click(screen.getByRole("button", { name: "Italian" }));
  expect(text()).toBe("Nome");
});
