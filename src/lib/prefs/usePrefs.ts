"use client";

import { useSyncExternalStore } from "react";
import { defaultPrefs, getPrefs, subscribeToPrefs, type Prefs } from "./prefs";

const serverPrefs = defaultPrefs();

export function usePrefs(): Prefs {
  return useSyncExternalStore(subscribeToPrefs, getPrefs, () => serverPrefs);
}
