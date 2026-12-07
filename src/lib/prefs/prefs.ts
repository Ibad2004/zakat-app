// Settings kept on this device, apart from the answers: whether every option
// is shown on the Calculate page, and the day the reminder was hidden. They
// stay when the person starts again. Nothing is sent anywhere.
import { z } from "zod";

export const PREFS_KEY = "zakat-app-prefs-v1";

export interface Prefs {
  /** Show the rarer situations on the Calculate page without "More situations". */
  showAll: boolean;
  /** The day (YYYY-MM-DD) the reminder was hidden with "Hide for today". */
  reminderHiddenOn: string | null;
}

const prefsSchema = z.strictObject({
  showAll: z.boolean(),
  reminderHiddenOn: z.iso.date().nullable(),
});

export const defaultPrefs = (): Prefs => ({ showAll: false, reminderHiddenOn: null });

const listeners = new Set<() => void>();
/** The same object until something changes, as React needs. */
let current: Prefs | null = null;

function read(): Prefs {
  if (typeof window === "undefined") return defaultPrefs();
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    if (raw === null) return defaultPrefs();
    const parsed = prefsSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : defaultPrefs();
  } catch {
    return defaultPrefs();
  }
}

export function getPrefs(): Prefs {
  return (current ??= read());
}

export function setPrefs(changes: Partial<Prefs>): void {
  current = { ...getPrefs(), ...changes };
  try {
    window.localStorage.setItem(PREFS_KEY, JSON.stringify(current));
  } catch {
    // Kept in memory until the page is closed.
  }
  listeners.forEach((listener) => listener());
}

/** Reads the device again, as after the data was deleted or another tab changed it. */
export function reloadPrefs(): void {
  current = null;
  listeners.forEach((listener) => listener());
}

let watching = false;

export function subscribeToPrefs(listener: () => void): () => void {
  if (!watching && typeof window !== "undefined") {
    watching = true;
    window.addEventListener("storage", (event) => {
      if (event.key === PREFS_KEY || event.key === null) reloadPrefs();
    });
  }
  listeners.add(listener);
  return () => void listeners.delete(listener);
}
