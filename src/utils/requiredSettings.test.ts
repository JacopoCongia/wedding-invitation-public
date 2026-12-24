import { expect, test } from "vitest";
import { getMissingSettings } from "./requiredSettings";

const realSite = {
  VITE_WEDDING_ID: "ours",
  VITE_FIREBASE_API_KEY: "key",
  VITE_FIREBASE_PROJECT_ID: "project",
  VITE_FIREBASE_APP_ID: "app",
};

test("the demo needs only VITE_DEMO_MODE", () => {
  expect(getMissingSettings({ VITE_DEMO_MODE: "true" })).toEqual([]);
});

test("a real site is fine with every setting", () => {
  expect(getMissingSettings(realSite)).toEqual([]);
  expect(getMissingSettings({ ...realSite, VITE_DEMO_MODE: "false" })).toEqual(
    [],
  );
});

test("without any settings, everything a real site needs is missing", () => {
  expect(getMissingSettings({})).toEqual(Object.keys(realSite));
});

test.each(Object.keys(realSite))("a real site needs %s", (name) => {
  expect(getMissingSettings({ ...realSite, [name]: undefined })).toEqual([
    name,
  ]);
  expect(getMissingSettings({ ...realSite, [name]: " " })).toEqual([name]);
});

// Anything but "true" is a real site, as in src/utils/site.ts
test("a mistyped VITE_DEMO_MODE doesn't count as the demo", () => {
  expect(getMissingSettings({ VITE_DEMO_MODE: "True" })).not.toEqual([]);
});
