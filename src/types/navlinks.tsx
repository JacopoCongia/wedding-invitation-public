import { type ContentSection } from "./content";

export type SectionId = ContentSection | "rsvp";

export interface NavLink {
  label: string;
  id: SectionId;
}
