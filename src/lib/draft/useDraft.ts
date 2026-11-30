"use client";

import { useSyncExternalStore } from "react";
import { emptyDraft } from "./draft";
import { draftStore } from "./store";

// The server never has a draft.
const serverDraft = emptyDraft();

export function useDraft() {
  const draft = useSyncExternalStore(draftStore.subscribe, draftStore.get, () => serverDraft);
  return [draft, draftStore.update] as const;
}

/** For the Home screen (issue #4). */
export function useHasDraft(): boolean {
  return useSyncExternalStore(draftStore.subscribe, draftStore.hasDraft, () => false);
}
