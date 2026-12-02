"use client";

// Asks the server for today's prices, once when the Prices step opens and again
// when the person presses Refresh prices, and fills in what the rules allow.
import { useCallback, useEffect, useRef, useState } from "react";
import { applyAutoPrices, clearTypedPrices, fetchPrices, neededKeys, rowOrigin } from "@/lib/rates/auto/client";
import { lastGoodNote } from "@/lib/rates/auto/labels";
import type { PriceEntries } from "@/lib/rates/auto/types";
import { draftStore } from "@/lib/draft/store";
import { loadLastPrices, saveLastPrices } from "@/lib/storage/lastPrices";
import { localDate } from "@/lib/storage/result";
import type { Karat } from "@/lib/zakat/types";

export type LookupOutcome =
  | "filled"
  | "not-today"
  | "typed-other-day"
  | "typed-buy-back"
  | "none-available"
  | null;

export interface Lookup {
  /** True while the server is being asked. */
  loading: boolean;
  /** The server could not be reached, or said no prices were available. */
  failed: boolean;
  outcome: LookupOutcome;
  /** A line about the last prices read, when the needed ones were not filled in. */
  reminder: string | null;
  refresh: () => void;
  /** Empties the typed prices and fills in the automatic ones. */
  replaceTyped: () => void;
}

const KEYS = ["24", "22", "21", "18", "silver"] as const;

/** Prices kept on the device are used only when they were read today. */
function readTodayFromDevice(today: string): PriceEntries {
  const saved = loadLastPrices();
  const found: PriceEntries = {};
  if (!saved) return found;
  for (const key of KEYS) {
    const entry = saved.prices[key];
    if (entry && localDate(new Date(entry.fetchedAt)) === today) found[key] = entry;
  }
  return found;
}

export function usePriceLookup(enabled: boolean): Lookup {
  const [done, setDone] = useState(false);
  const [failed, setFailed] = useState(false);
  const [outcome, setOutcome] = useState<LookupOutcome>(null);
  const [reminder, setReminder] = useState<string | null>(null);
  const alive = useRef(true);

  const run = useCallback(async () => {
    const now = new Date();
    const today = localDate(now);
    let fresh: PriceEntries = {};
    let older: PriceEntries | null = null;
    let didFail = false;
    try {
      const response = await fetchPrices();
      fresh = response.prices;
      older = response.lastGood;
      didFail = response.status === "unavailable";
      saveLastPrices(response.prices, now);
    } catch {
      didFail = true;
    }
    if (!alive.current) return;

    // What was read today and kept on this device fills in what the server could not give.
    const entries: PriceEntries = { ...readTodayFromDevice(today), ...fresh };
    const draft = draftStore.get();
    const applied = applyAutoPrices(draft, entries, today);
    if (applied.status === "filled") draftStore.update(() => applied.draft);

    setFailed(didFail);
    setOutcome(
      applied.status === "typed-prices-kept"
        ? applied.reason === "other-day"
          ? "typed-other-day"
          : "typed-buy-back"
        : applied.status,
    );

    // A reminder of the last prices read, for a price that is still empty.
    const after = draftStore.get();
    const missing = neededKeys(after).filter(
      (key) =>
        rowOrigin(after.prices, key).kind === "user" &&
        (key === "silver" ? after.prices.silver : after.prices.gold[Number(key) as Karat]).trim() === "",
    );
    const remembered = older ?? loadLastPrices()?.prices ?? null;
    const first = remembered ? missing.map((key) => remembered[key]).find(Boolean) : undefined;
    setReminder(
      first
        ? lastGoodNote({ source: first.source, kind: first.kind, fetchedAt: first.fetchedAt })
        : null,
    );
    setDone(true);
  }, []);

  useEffect(() => {
    alive.current = true;
    if (enabled) void run();
    return () => {
      alive.current = false;
    };
  }, [enabled, run]);

  const refresh = useCallback(() => {
    setDone(false);
    void run();
  }, [run]);

  const replaceTyped = useCallback(() => {
    draftStore.update(clearTypedPrices);
    setDone(false);
    void run();
  }, [run]);

  return { loading: enabled && !done, failed, outcome, reminder, refresh, replaceTyped };
}
