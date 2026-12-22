import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import { useLanguage } from "../hooks/useLanguage";
import { renderWithProviders } from "../test/renderWithProviders";

function Probe({ translationKey }: { translationKey: string }) {
  const { getTranslation, setLanguage } = useLanguage();
  return (
    <>
      <p data-testid="text">{getTranslation(translationKey)}</p>
      <button onClick={() => setLanguage("it")}>Italian</button>
    </>
  );
}

test("defaults to Italian when no language is saved", () => {
  localStorage.clear();
  renderWithProviders(<Probe translationKey="general.first_name" />);
  expect(screen.getByTestId("text")).toHaveTextContent("Nome");
});

test("uses the saved language", () => {
  renderWithProviders(<Probe translationKey="general.first_name" />);
  expect(screen.getByTestId("text")).toHaveTextContent("Name");
});

test("resolves deeply nested keys", () => {
  renderWithProviders(<Probe translationKey="guest_view.sections.us_2" />);
  expect(screen.getByTestId("text")).toHaveTextContent(/next big step/);
});

test.each(["general.missing", "missing.key", "general.yes.too_deep"])(
  "returns the key itself when %s doesn't exist",
  (key) => {
    renderWithProviders(<Probe translationKey={key} />);
    expect(screen.getByTestId("text")).toHaveTextContent(key);
  },
);

test("switches language and remembers the choice", async () => {
  renderWithProviders(<Probe translationKey="general.first_name" />);
  await userEvent.click(screen.getByRole("button", { name: "Italian" }));
  expect(screen.getByTestId("text")).toHaveTextContent("Nome");
  expect(localStorage.getItem("selectedLanguage")).toBe("it");
});

test("still works when the browser blocks storage", async () => {
  for (const method of ["getItem", "setItem"] as const) {
    vi.spyOn(Storage.prototype, method).mockImplementation(() => {
      throw new DOMException("Storage is blocked", "SecurityError");
    });
  }
  renderWithProviders(<Probe translationKey="general.first_name" />);
  await userEvent.click(screen.getByRole("button", { name: "Italian" }));
  expect(screen.getByTestId("text")).toHaveTextContent("Nome");
});
