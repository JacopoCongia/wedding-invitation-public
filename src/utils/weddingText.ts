import {
  CONTENT_SECTIONS,
  type LocalText,
  type TextField,
  type WeddingContent,
  type WeddingTexts,
} from "../types/content";
import { LANGUAGES, type Language } from "../types/language";

const TEXT_FIELDS: TextField[] = [...CONTENT_SECTIONS, "picture_alt"];

// A new paragraph starts at a line break, or where someone typed "\n" because
// the Firebase console offered no way to enter one
const toParagraphs = (text: string): string[] =>
  text
    .split(/\n|\\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);

const toMap = (value: unknown): Record<string, unknown> =>
  typeof value === "object" && value !== null
    ? (value as Record<string, unknown>)
    : {};

const toText = (value: unknown): string | undefined =>
  typeof value === "string" && toParagraphs(value).length > 0
    ? value.trim()
    : undefined;

const parseTexts = (value: unknown): WeddingTexts => {
  const texts = toMap(value);
  return Object.fromEntries(
    TEXT_FIELDS.map((field) => [field, toText(texts[field])]),
  );
};

// "content" is typed by hand in the Firebase console, so anything can be
// missing, empty or of the wrong type. What can't be shown counts as missing.
export const parseContent = (value: unknown): WeddingContent => {
  const content = toMap(value);
  return {
    it: parseTexts(content.it),
    en: parseTexts(content.en),
    picture_url: toText(content.picture_url),
    picture_credit: toText(content.picture_credit),
  };
};

// A text in the page's language, or else in the other one
export const getWeddingText = (
  content: WeddingContent,
  field: TextField,
  pageLanguage: Language,
): LocalText | undefined => {
  const language = [pageLanguage, ...LANGUAGES].find(
    (candidate) => content[candidate][field],
  );
  if (!language) return undefined;
  return { paragraphs: toParagraphs(content[language][field]!), language };
};
