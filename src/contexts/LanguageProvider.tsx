import { useState, useEffect } from "react";
import { LanguageContext } from "./language-context";
import {
  LANGUAGES,
  type GetTranslation,
  type Language,
  type Translations,
} from "../types/language";
import en from "../translations/en.json";
import it from "../translations/it.json";

// Available languages and their translation files. A key missing from it.json
// doesn't type-check.
const translations: Record<Language, Translations> = { it, en };

const DEFAULT_LANGUAGE: Language = "it";

// The saved value can be anything: an older version or the visitor wrote it
const readSavedLanguage = (): Language => {
  try {
    const saved = localStorage.getItem("selectedLanguage");
    return LANGUAGES.find((language) => language === saved) ?? DEFAULT_LANGUAGE;
  } catch {
    return DEFAULT_LANGUAGE; // the browser blocks storage
  }
};

// Language Provider component
export const LanguageProvider = ({
  children,
}: {
  children: React.ReactNode;
}) => {
  const [language, setLanguage] = useState(readSavedLanguage);

  // Remember the choice, and tell browsers and screen readers which language
  // the page is in
  useEffect(() => {
    document.documentElement.lang = language;
    try {
      localStorage.setItem("selectedLanguage", language);
    } catch {
      // The browser blocks storage: the choice lasts until the page is reloaded
    }
  }, [language]);

  // Function to get translated text
  const getTranslation: GetTranslation = (key) => {
    const [group, name] = key.split(".");
    const texts: Record<string, Record<string, string>> =
      translations[language];
    return texts[group][name];
  };

  return (
    <LanguageContext.Provider value={{ language, setLanguage, getTranslation }}>
      {children}
    </LanguageContext.Provider>
  );
};
