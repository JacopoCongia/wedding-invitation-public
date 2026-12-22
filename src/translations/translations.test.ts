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

test.each([
  ["English", en],
  ["Italian", it],
])("the %s success message doesn't promise an email", (_, translations) => {
  expect(translations.guest_view.rsvp_message_success).not.toMatch(/e-?mail/i);
});
