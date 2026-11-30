// The current choice, shared by every component that shows or applies it.
import {
  applyTheme,
  DARK_QUERY,
  readThemeChoice,
  THEME_STORAGE_KEY,
  writeThemeChoice,
  type ThemeChoice,
} from "./theme";

const listeners = new Set<() => void>();

/** Holds a choice that could not be saved, so it still works until reload. */
let unsaved: ThemeChoice | null = null;

export function getThemeChoice(): ThemeChoice {
  return unsaved ?? readThemeChoice();
}

export function setThemeChoice(choice: ThemeChoice): void {
  unsaved = writeThemeChoice(choice) ? null : choice;
  applyTheme(choice);
  listeners.forEach((listener) => listener());
}

export function subscribeToThemeChoice(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * Keeps the page in step when the device setting changes, or when the choice
 * is changed in another tab. Returns a function that stops watching.
 */
export function watchTheme(): () => void {
  const reapply = () => applyTheme(getThemeChoice());

  const onStorage = (event: StorageEvent) => {
    if (event.key !== THEME_STORAGE_KEY && event.key !== null) return;
    unsaved = null;
    reapply();
    listeners.forEach((listener) => listener());
  };

  let media: MediaQueryList | null = null;
  try {
    media = window.matchMedia(DARK_QUERY);
  } catch {
    media = null;
  }

  reapply();
  media?.addEventListener("change", reapply);
  window.addEventListener("storage", onStorage);

  return () => {
    media?.removeEventListener("change", reapply);
    window.removeEventListener("storage", onStorage);
  };
}
