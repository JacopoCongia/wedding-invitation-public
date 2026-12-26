import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, beforeEach, vi } from "vitest";

// jsdom has no IntersectionObserver, which Motion needs for "whileInView"
vi.stubGlobal(
  "IntersectionObserver",
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);

// jsdom can't open or close a <dialog>. What the browser adds (keeping the
// keyboard inside, Escape, returning to the button) can't be tested here.
HTMLDialogElement.prototype.showModal = function () {
  this.open = true;
};
HTMLDialogElement.prototype.close = function () {
  this.open = false;
};

// Default every test to English; the app itself defaults to Italian
beforeEach(() => {
  localStorage.setItem("selectedLanguage", "en");
});

afterEach(() => {
  cleanup();
  localStorage.clear();
});
