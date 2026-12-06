// The store for the draft. Where the draft is kept sits behind DraftStorage.
// The app saves it on the device; prices that are used again stay prices the
// person typed (source "user").
import { appStorage } from "../storage/appStorage";
import { emptyDraft, type Draft, type LastStep } from "./draft";

export interface DraftStorage {
  /** Null when no draft has been started. */
  load(): Draft | null;
  save(draft: Draft): void;
  clear(): void;
  /** For storage that can also change by itself, as after an import. */
  subscribe?(listener: () => void): () => void;
}

/** Saved on the device, and kept in memory when it cannot be saved. */
export const deviceStorage: DraftStorage = {
  load: () => appStorage.get().draft,
  save: (draft) => appStorage.update({ draft }),
  clear: () => appStorage.update({ draft: null }),
  subscribe: (listener) => appStorage.subscribe(listener),
};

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
  // Storage that reports its own changes does the telling.
  const notify = () => {
    if (!storage.subscribe) listeners.forEach((listener) => listener());
  };

  return {
    /** The same object until something changes, as React needs. */
    get: (): Draft => storage.load() ?? blank,
    hasDraft: (): boolean => storage.load() !== null,
    update(change: (draft: Draft) => Draft): void {
      // Every change to the entries is dated, so that Home can say when it was made.
      storage.save({ ...change(storage.load() ?? blank), lastChanged: new Date().toISOString() });
      notify();
    },
    /**
     * Notes the part of the Calculate page the person is working in, for
     * Continue. It does not count as a change, and it does not start a draft by
     * itself.
     */
    visit(step: LastStep): void {
      const draft = storage.load();
      if (draft === null || draft.lastStep === step) return;
      storage.save({ ...draft, lastStep: step });
      notify();
    },
    reset(): void {
      storage.clear();
      notify();
    },
    subscribe(listener: () => void): () => void {
      if (storage.subscribe) return storage.subscribe(listener);
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
}

export const draftStore = createDraftStore(deviceStorage);
