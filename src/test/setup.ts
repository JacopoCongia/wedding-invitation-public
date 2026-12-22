import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, beforeEach } from "vitest";

// Default every test to English; the app itself defaults to Italian
beforeEach(() => {
  localStorage.setItem("selectedLanguage", "en");
});

afterEach(() => {
  cleanup();
  localStorage.clear();
});
