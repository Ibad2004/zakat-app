import { afterEach, describe, expect, it, vi } from "vitest";
import { themeScript } from "./theme-script";
import {
  applyTheme,
  readThemeChoice,
  resolveTheme,
  systemPrefersDark,
  THEME_CHOICES,
  THEME_STORAGE_KEY,
  writeThemeChoice,
} from "./theme";
import { getThemeChoice, setThemeChoice, watchTheme } from "./theme-store";
import { blockStorage, mockSystemTheme } from "./test-helpers";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  setThemeChoice("system");
  window.localStorage.clear();
  document.documentElement.removeAttribute("data-theme");
});

const table = [
  ["system", false, "light"],
  ["system", true, "dark"],
  ["light", false, "light"],
  ["light", true, "light"],
  ["dark", false, "dark"],
  ["dark", true, "dark"],
] as const;

describe("resolveTheme", () => {
  it.each(table)("%s with a dark system %s gives %s", (choice, dark, expected) => {
    expect(resolveTheme(choice, dark)).toBe(expected);
  });
});

describe("the saved choice", () => {
  it.each(THEME_CHOICES)("saves and reads %s", (choice) => {
    expect(writeThemeChoice(choice)).toBe(true);
    expect(readThemeChoice()).toBe(choice);
  });

  it("is system when nothing or something unknown is saved", () => {
    expect(readThemeChoice()).toBe("system");
    window.localStorage.setItem(THEME_STORAGE_KEY, "purple");
    expect(readThemeChoice()).toBe("system");
  });

  it("does not throw when storage fails", () => {
    blockStorage();
    expect(() => readThemeChoice()).not.toThrow();
    expect(readThemeChoice()).toBe("system");
    expect(writeThemeChoice("dark")).toBe(false);
  });

  it("still applies and remembers a choice that cannot be saved", () => {
    mockSystemTheme(false);
    blockStorage();
    expect(() => setThemeChoice("dark")).not.toThrow();
    expect(getThemeChoice()).toBe("dark");
    expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
  });

  it("treats a missing matchMedia as a light system", () => {
    vi.stubGlobal("matchMedia", undefined);
    expect(systemPrefersDark()).toBe(false);
    expect(applyTheme("system")).toBe("light");
    expect(() => watchTheme()()).not.toThrow();
  });
});

describe("watching for changes", () => {
  const theme = () => document.documentElement.getAttribute("data-theme");

  it("follows the device only while the choice is system", () => {
    const system = mockSystemTheme(false);
    const stop = watchTheme();
    expect(theme()).toBe("light");

    system.change(true);
    expect(theme()).toBe("dark");

    setThemeChoice("light");
    system.change(true);
    expect(theme()).toBe("light");
    stop();
  });

  it("picks up a choice made in another tab", () => {
    mockSystemTheme(false);
    const stop = watchTheme();
    window.localStorage.setItem(THEME_STORAGE_KEY, "dark");
    window.dispatchEvent(new StorageEvent("storage", { key: THEME_STORAGE_KEY }));
    expect(theme()).toBe("dark");
    stop();
  });

  it("stops when asked", () => {
    const system = mockSystemTheme(false);
    watchTheme()();
    system.change(true);
    expect(theme()).toBe("light");
  });
});

describe("the script that runs before the first paint", () => {
  const run = () => new Function(themeScript)();

  it.each(table)("agrees with resolveTheme for %s, dark system %s", (choice, dark, expected) => {
    mockSystemTheme(dark);
    window.localStorage.setItem(THEME_STORAGE_KEY, choice);
    run();
    expect(document.documentElement.getAttribute("data-theme")).toBe(expected);
  });

  it.each([
    [true, "dark"],
    [false, "light"],
  ])("follows the system when storage fails (dark %s)", (dark, expected) => {
    mockSystemTheme(dark);
    blockStorage();
    expect(run).not.toThrow();
    expect(document.documentElement.getAttribute("data-theme")).toBe(expected);
  });

  it("does not throw without matchMedia", () => {
    vi.stubGlobal("matchMedia", undefined);
    expect(run).not.toThrow();
    expect(document.documentElement.getAttribute("data-theme")).toBe("light");
  });
});
