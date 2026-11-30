// The store for the draft. Where the draft is kept sits behind DraftStorage:
// it is in memory for now, and issue #9 will make it persist.
import { emptyDraft, type Draft } from "./draft";

export interface DraftStorage {
  /** Null when no draft has been started. */
  load(): Draft | null;
  save(draft: Draft): void;
  clear(): void;
}

/** Lasts until the page is reloaded or closed. */
export function memoryStorage(): DraftStorage {
  let kept: Draft | null = null;
  return {
    load: () => kept,
    save: (draft) => {
      kept = draft;
    },
    clear: () => {
      kept = null;
    },
  };
}

export function createDraftStore(storage: DraftStorage) {
  const blank = emptyDraft();
  const listeners = new Set<() => void>();
  const notify = () => listeners.forEach((listener) => listener());

  return {
    /** The same object until something changes, as React needs. */
    get: (): Draft => storage.load() ?? blank,
    hasDraft: (): boolean => storage.load() !== null,
    update(change: (draft: Draft) => Draft): void {
      storage.save(change(storage.load() ?? blank));
      notify();
    },
    reset(): void {
      storage.clear();
      notify();
    },
    subscribe(listener: () => void): () => void {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

export const draftStore = createDraftStore(memoryStorage());
