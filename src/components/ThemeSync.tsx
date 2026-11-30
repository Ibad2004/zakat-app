"use client";

// Mounted once in the layout, so the theme stays right on every page. It also
// puts data-theme back if React removes it when remounting in development.
import { useLayoutEffect } from "react";
import { watchTheme } from "@/lib/theme/theme-store";

export function ThemeSync() {
  useLayoutEffect(() => watchTheme(), []);
  return null;
}
