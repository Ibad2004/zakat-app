"use client";

import { useSyncExternalStore } from "react";
import { appStorage, type StorageStatus } from "./appStorage";
import type { AppData } from "./schema";

const subscribe = (listener: () => void) => appStorage.subscribe(listener);
const serverData: AppData = { draft: null, lastResult: null };

export function useAppData(): AppData {
  return useSyncExternalStore(subscribe, appStorage.get, () => serverData);
}

export function useStorageStatus(): StorageStatus {
  return useSyncExternalStore(subscribe, appStorage.status, () => "ok");
}

/**
 * False until the page runs in the browser, so that nothing about saved data is
 * shown before it has been read.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
}
