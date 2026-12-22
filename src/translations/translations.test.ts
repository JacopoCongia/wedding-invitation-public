import { expect, test } from "vitest";
import en from "./en.json";
import it from "./it.json";

// Turn nested objects into a flat list like "general.yes"
const flattenKeys = (value: object, prefix = ""): string[] =>
  Object.entries(value).flatMap(([key, child]) =>
    typeof child === "object" && child !== null
      ? flattenKeys(child, `${prefix}${key}.`)
      : [`${prefix}${key}`],
  );

test("Italian and English have the same translation keys", () => {
  expect(flattenKeys(it).sort()).toEqual(flattenKeys(en).sort());
});
