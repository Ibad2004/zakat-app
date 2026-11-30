// The page language and direction, set on <html>. Only English is in use;
// Urdu text and the language switch come with issue #15.

export const LANGUAGES = {
  en: { lang: "en", dir: "ltr" },
  ur: { lang: "ur", dir: "rtl" },
} as const;

export type Language = keyof typeof LANGUAGES;

export const DEFAULT_LANGUAGE: Language = "en";
