import { type GetTranslation } from "../types/language";
import type { NavLink, SectionId } from "../types/navlinks";

export const getNavigationLinks = (
  getTranslation: GetTranslation,
  sections: SectionId[],
): NavLink[] =>
  sections.map((id) => ({ label: getTranslation(`header.${id}`), id }));
