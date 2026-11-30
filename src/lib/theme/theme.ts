// The theme choice. "system" follows the device (prefers-color-scheme).
// The page itself only ever carries data-theme="light" or data-theme="dark".

export const THEME_CHOICES = ["system", "light", "dark"] as const;

export type ThemeChoice = (typeof THEME_CHOICES)[number];
export type ResolvedTheme = "light" | "dark";

export const THEME_STORAGE_KEY = "zakat-theme";
export const DARK_QUERY = "(prefers-color-scheme: dark)";

export function isThemeChoice(value: unknown): value is ThemeChoice {
  return (THEME_CHOICES as readonly unknown[]).includes(value);
}

export function resolveTheme(choice: ThemeChoice, systemPrefersDark: boolean): ResolvedTheme {
  if (choice === "system") return systemPrefersDark ? "dark" : "light";
  return choice;
}

/** Storage can be blocked or missing. The choice then falls back to "system". */
export function readThemeChoice(): ThemeChoice {
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    return isThemeChoice(stored) ? stored : "system";
  } catch {
    return "system";
  }
}

/** Returns false when the choice could not be saved. */
export function writeThemeChoice(choice: ThemeChoice): boolean {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, choice);
    return true;
  } catch {
    return false;
  }
}

export function systemPrefersDark(): boolean {
  try {
    return window.matchMedia(DARK_QUERY).matches;
  } catch {
    return false;
  }
}

export function applyTheme(choice: ThemeChoice): ResolvedTheme {
  const theme = resolveTheme(choice, systemPrefersDark());
  document.documentElement.setAttribute("data-theme", theme);
  return theme;
}
