import { expect, test } from "vitest";
import { type TranslationKey } from "../types/language";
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

// Checked by "npm run build": it fails if one of these wrong keys is accepted,
// because "@ts-expect-error" then has no error to expect
test("only existing keys are accepted", () => {
  const keys: TranslationKey[] = [
    "general.yes",
    // @ts-expect-error: no such name
    "general.missing",
    // @ts-expect-error: no such group
    "missing.yes",
    // @ts-expect-error: a group isn't a text
    "general",
  ];
  expect(keys).toHaveLength(4);
});

test.each([
  ["English", en],
  ["Italian", it],
])("the %s success message doesn't promise an email", (_, translations) => {
  expect(translations.guest_view.rsvp_message_success).not.toMatch(/e-?mail/i);
});
