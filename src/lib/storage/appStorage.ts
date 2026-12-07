// Everything the app keeps on the device, under one versioned key. The data is
// also held in memory, so the app keeps working when it cannot be saved.
// Nothing is sent anywhere.
import { PREFS_KEY, reloadPrefs } from "../prefs/prefs";
import { THEME_STORAGE_KEY } from "../theme/theme";
import { LAST_PRICES_KEY } from "./lastPrices";
import {
  DATA_VERSION,
  isOtherVersion,
  storedSchema,
  upgrade,
  type AppData,
} from "./schema";

/** The name stays the same across data versions, so that older saves are found. */
export const DATA_KEY = "zakat-app-data-v1";

/** Every key the app writes. */
export const APP_KEYS = [DATA_KEY, THEME_STORAGE_KEY, LAST_PRICES_KEY, PREFS_KEY] as const;

export type StorageStatus =
  | "ok"
  /** The browser does not allow saving. */
  | "unavailable"
  | "full"
  /** Saved data that cannot be trusted. It is left alone, and nothing is saved over it. */
  | "unreadable"
  | "other-version";

interface State {
  data: AppData;
  status: StorageStatus;
}

const nothing = (): AppData => ({ draft: null, lastResult: null });

const isBlocked = (status: StorageStatus) => status === "unreadable" || status === "other-version";

function read(): State {
  if (typeof window === "undefined") return { data: nothing(), status: "ok" };

  let raw: string | null;
  try {
    raw = window.localStorage.getItem(DATA_KEY);
  } catch {
    return { data: nothing(), status: "unavailable" };
  }
  if (raw === null) return { data: nothing(), status: "ok" };

  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return { data: nothing(), status: "unreadable" };
  }
  if (isOtherVersion(value)) return { data: nothing(), status: "other-version" };

  const parsed = storedSchema.safeParse(upgrade(value));
  if (!parsed.success) return { data: nothing(), status: "unreadable" };
  const { draft, lastResult } = parsed.data;
  return { data: { draft, lastResult }, status: "ok" };
}

function write(data: AppData): StorageStatus {
  try {
    if (data.draft === null && data.lastResult === null) {
      window.localStorage.removeItem(DATA_KEY);
    } else {
      window.localStorage.setItem(DATA_KEY, JSON.stringify({ version: DATA_VERSION, ...data }));
    }
    return "ok";
  } catch (error) {
    const full = error instanceof Error || error instanceof DOMException;
    return full && (error as Error).name === "QuotaExceededError" ? "full" : "unavailable";
  }
}

export function createAppStorage() {
  let state: State | null = null;
  let watching = false;
  const listeners = new Set<() => void>();
  const notify = () => listeners.forEach((listener) => listener());
  const current = () => (state ??= read());

  /** Saves after every change, except over data that could not be read. */
  function commit(data: AppData): void {
    const { status } = current();
    state = { data, status: isBlocked(status) ? status : write(data) };
    notify();
  }

  function reload(): void {
    state = read();
    notify();
  }

  return {
    /** The same object until something changes. */
    get: (): AppData => current().data,
    status: (): StorageStatus => current().status,
    update(changes: Partial<AppData>): void {
      commit({ ...current().data, ...changes });
    },
    /** For an import the person confirmed: replaces everything, even unreadable data. */
    replace(data: AppData): void {
      state = { data, status: write(data) };
      notify();
    },
    /** For when the person agrees to lose data that could not be read. */
    discardUnreadable(): void {
      if (!isBlocked(current().status)) return;
      try {
        window.localStorage.removeItem(DATA_KEY);
      } catch {
        return;
      }
      state = { data: current().data, status: write(current().data) };
      notify();
    },
    /** Removes every key the app wrote. False when the browser would not let it. */
    deleteAll(): boolean {
      try {
        for (const key of APP_KEYS) window.localStorage.removeItem(key);
      } catch {
        return false;
      }
      state = { data: nothing(), status: "ok" };
      reloadPrefs();
      // The theme module listens for this, and goes back to following the device.
      window.dispatchEvent(new StorageEvent("storage", { key: THEME_STORAGE_KEY }));
      notify();
      return true;
    },
    reload,
    subscribe(listener: () => void): () => void {
      // Another tab may change the data; this one must not save stale data over it.
      if (!watching && typeof window !== "undefined") {
        watching = true;
        window.addEventListener("storage", (event) => {
          if (event.key === DATA_KEY || event.key === null) reload();
        });
      }
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
}

export const appStorage = createAppStorage();

/** For the Settings screen (issue #20). The caller asks the person first. */
export const deleteAllData = (): boolean => appStorage.deleteAll();
