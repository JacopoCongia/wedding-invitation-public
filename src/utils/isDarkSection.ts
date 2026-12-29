import { type SectionId } from "../types/navlinks";

// Light and dark sections alternate, whichever ones are shown. Counting starts
// from the last one, the RSVP form, whose colors only work on a dark background.
export const isDarkSection = (sections: SectionId[], id: SectionId): boolean =>
  (sections.length - 1 - sections.indexOf(id)) % 2 === 0;
