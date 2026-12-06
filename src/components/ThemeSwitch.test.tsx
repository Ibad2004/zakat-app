import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { blockStorage, mockSystemTheme } from "@/lib/theme/test-helpers";
import { THEME_STORAGE_KEY } from "@/lib/theme/theme";
import { themeScript } from "@/lib/theme/theme-script";
import { setThemeChoice } from "@/lib/theme/theme-store";
import { ThemeSwitch } from "./ThemeSwitch";

beforeEach(() => {
  mockSystemTheme(true);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  setThemeChoice("system");
  window.localStorage.clear();
  document.documentElement.removeAttribute("data-theme");
});

const button = (name: string) => screen.getByRole("button", { name });
const pressed = () =>
  screen
    .getAllByRole("button")
    .filter((b) => b.getAttribute("aria-pressed") === "true")
    .map((b) => b.textContent);
const theme = () => document.documentElement.getAttribute("data-theme");

describe("ThemeSwitch", () => {
  it("is a labelled group of three real buttons that keyboards can reach", () => {
    render(<ThemeSwitch />);
    const buttons = within(screen.getByRole("group", { name: "Theme" })).getAllByRole("button");

    expect(buttons.map((b) => b.textContent)).toEqual(["Automatic", "Light", "Dark"]);
    for (const item of buttons) {
      expect(item.tagName).toBe("BUTTON");
      expect(item.getAttribute("type")).toBe("button");
      expect(item.getAttribute("tabindex")).toBeNull();
      item.focus();
      expect(document.activeElement).toBe(item);
    }
  });

  it("starts on Automatic", () => {
    render(<ThemeSwitch />);
    expect(pressed()).toEqual(["Automatic"]);
  });

  it.each([
    ["Light", "light", "light"],
    ["Dark", "dark", "dark"],
    ["Automatic", "system", "dark"],
  ])("choosing %s saves %s and shows the %s theme", (name, saved, shown) => {
    render(<ThemeSwitch />);
    fireEvent.click(button(name));

    expect(theme()).toBe(shown);
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe(saved);
    expect(pressed()).toEqual([name]);
  });

  it("shows the saved choice when it is mounted again", () => {
    render(<ThemeSwitch />);
    fireEvent.click(button("Light"));
    cleanup();

    render(<ThemeSwitch />);
    expect(pressed()).toEqual(["Light"]);
  });

  it("works when storage fails", () => {
    blockStorage();
    render(<ThemeSwitch />);
    fireEvent.click(button("Light"));

    expect(theme()).toBe("light");
    expect(pressed()).toEqual(["Light"]);
  });

  it("keeps the choice after the page is loaded again", () => {
    render(<ThemeSwitch />);
    fireEvent.click(button("Dark"));
    cleanup();

    // A fresh page: no theme yet, the device asks for light, and the script in <head> runs.
    document.documentElement.removeAttribute("data-theme");
    mockSystemTheme(false);
    new Function(themeScript)();
    expect(theme()).toBe("dark");

    render(<ThemeSwitch />);
    expect(pressed()).toEqual(["Dark"]);
  });
});
