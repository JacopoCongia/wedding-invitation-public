import { beforeEach, expect, test, vi } from "vitest";
import { fetchContent } from "./content";
import * as demo from "./demoContent";
import * as firestore from "./firestoreContent";

vi.mock("./demoContent", { spy: true });
vi.mock("./firestoreContent", () => ({ fetchContent: vi.fn() }));

beforeEach(() => {
  vi.clearAllMocks();
});

test("demo mode never touches Firestore, and has every text in both languages", async () => {
  const content = await fetchContent("demo");
  expect(firestore.fetchContent).not.toHaveBeenCalled();
  const fields = ["us", "where_and_when", "menu", "gift", "picture_alt"];
  expect(Object.keys(content.it)).toEqual(fields);
  expect(Object.keys(content.en)).toEqual(fields);
});

test("the demo's wedding date has no year, so it never goes out of date", async () => {
  expect(JSON.stringify(await fetchContent("demo"))).not.toMatch(/20\d\d/);
});

// Anything but "true" must not show a real guest the made-up couple
test.each(["", "false"])("VITE_DEMO_MODE=%j uses Firestore", async (value) => {
  vi.stubEnv("VITE_DEMO_MODE", value);
  await fetchContent("ours");
  expect(firestore.fetchContent).toHaveBeenCalledWith("ours");
  expect(demo.fetchContent).not.toHaveBeenCalled();
});
