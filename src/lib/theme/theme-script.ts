// Runs in <head> before the first paint, so the wrong theme never flashes.
// It cannot import anything, so it repeats the rule in resolveTheme(); a test
// checks that the two agree.
import { DARK_QUERY, THEME_STORAGE_KEY } from "./theme";

export const themeScript = `(function () {
  var choice = null;
  try { choice = window.localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)}); } catch (e) {}
  var dark = false;
  try { dark = window.matchMedia(${JSON.stringify(DARK_QUERY)}).matches; } catch (e) {}
  var theme = choice === "light" || choice === "dark" ? choice : dark ? "dark" : "light";
  document.documentElement.setAttribute("data-theme", theme);
})();`;
