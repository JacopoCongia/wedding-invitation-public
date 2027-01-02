import { expect, test } from "vitest";
import { type SectionId } from "../types/navlinks";
import { isDarkSection } from "./isDarkSection";

test.each<[SectionId[], boolean[]]>([
  [
    ["us", "where_and_when", "menu", "gift", "rsvp"],
    [true, false, true, false, true],
  ],
  [
    ["us", "where_and_when", "gift", "rsvp"],
    [false, true, false, true],
  ],
  [["rsvp"], [true]],
])("%j alternate and end with a dark RSVP", (sections, expected) => {
  expect(sections.map((id) => isDarkSection(sections, id))).toEqual(expected);
});
