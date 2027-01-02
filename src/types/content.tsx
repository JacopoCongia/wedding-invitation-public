import { type Language } from "./language";

// The sections the couple writes, in the order they appear on the page
export const CONTENT_SECTIONS = [
  "us",
  "where_and_when",
  "menu",
  "gift",
] as const;

export type ContentSection = (typeof CONTENT_SECTIONS)[number];
export type TextField = ContentSection | "picture_alt";

// The wedding's own text, in the same shape as "content" in Firestore (see
// README.md). Anything can be missing.
export interface WeddingContent extends Record<Language, WeddingTexts> {
  picture_url?: string;
  picture_credit?: string;
}

export type WeddingTexts = Partial<Record<TextField, string>>;

// A text ready to be shown. Its language can differ from the page's.
export interface LocalText {
  paragraphs: string[];
  language: Language;
}
