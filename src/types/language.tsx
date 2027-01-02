import type en from "../translations/en.json";

export const LANGUAGES = ["it", "en"] as const;
export type Language = (typeof LANGUAGES)[number];

export type Translations = typeof en;
export type TranslationGroup = keyof Translations;

// The names inside one group of en.json, such as "yes" in "general"
export type TranslationName<Group extends TranslationGroup> =
  keyof Translations[Group] & string;

// Every key that exists in en.json, such as "general.yes"
export type TranslationKey = {
  [Group in TranslationGroup]: `${Group}.${TranslationName<Group>}`;
}[TranslationGroup];

export type GetTranslation = (key: TranslationKey) => string;

export interface LanguageContextType {
  language: Language;
  setLanguage: (language: Language) => void;
  getTranslation: GetTranslation;
}
