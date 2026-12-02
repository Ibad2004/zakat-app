"use client";

import { useEffect, useSyncExternalStore } from "react";
import { emptyDraft, type LastStep } from "./draft";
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

/** Notes that this page was the last one visited, so that Continue opens it. */
export function useRecordVisit(step: LastStep): void {
  useEffect(() => {
    draftStore.visit(step);
  }, [step]);
}
