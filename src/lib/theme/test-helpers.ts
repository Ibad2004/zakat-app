import { vi } from "vitest";

/** jsdom has no matchMedia, so the tests provide one. */
export function mockSystemTheme(prefersDark: boolean) {
  let matches = prefersDark;
  const listeners = new Set<() => void>();

  vi.stubGlobal("matchMedia", () => ({
    get matches() {
      return matches;
    },
    addEventListener: (_: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
  }));

  return {
    change(dark: boolean) {
      matches = dark;
      listeners.forEach((listener) => listener());
    },
  };
}

/** Makes reading and writing storage throw, as a blocked browser does. */
export function blockStorage() {
  const fail = () => {
    throw new Error("Storage is blocked");
  };
  vi.stubGlobal("localStorage", { getItem: fail, setItem: fail, clear: () => {} });
}
