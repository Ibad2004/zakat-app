// Gets the prices: the Pakistani sources first, then the international estimate
// for whatever is still missing. Each source is read on its own, so one that
// fails does not stop the others. Nothing here is shown to the person until
// every price has passed validate.ts.
import { agree, checkReading, PROBLEM, type Checked } from "./validate";
import {
  PRICE_KEYS,
  ReadError,
  type PriceAdapter,
  type PriceEntries,
  type PriceKey,
  type PricesResponse,
  type SourceReading,
} from "./types";

/** After a failure, the source is left alone for this long. After "slow down", for longer. */
const FAILURE_PAUSE_SECONDS = 60;
const SLOW_DOWN_PAUSE_SECONDS = 5 * 60;

export interface ServiceOptions {
  /** In the order they are tried. All Pakistani sources, then the international one. */
  adapters: readonly PriceAdapter[];
  fetch: typeof fetch;
  now: () => Date;
  /** Told once for every source that is not used. No keys or addresses. */
  notes?: readonly string[];
}

interface Slot {
  /** The newest read, good or not. */
  at: number;
  until: number;
  checked: Checked | null;
  problem: string | null;
}

interface Kept {
  reading: SourceReading;
  until: number;
}

function entriesOf(reading: SourceReading, keys: readonly PriceKey[]): PriceEntries {
  const entries: PriceEntries = {};
  for (const key of keys) {
    const price = reading.perTola[key];
    if (price === undefined) continue;
    entries[key] = {
      perTolaPaisas: price.toString(),
      source: reading.source,
      kind: reading.kind,
      fetchedAt: reading.fetchedAt,
    };
  }
  return entries;
}

const missingFrom = (entries: PriceEntries): PriceKey[] =>
  PRICE_KEYS.filter((key) => entries[key] === undefined);

export function createPriceService(options: ServiceOptions) {
  const slots = new Map<string, Slot>();
  const kept = new Map<string, Kept>();
  const reading = new Map<string, Promise<Slot>>();

  /** Reads one source, or reuses what it gave within its caching limit. */
  function read(adapter: PriceAdapter): Promise<Slot> {
    const now = options.now();
    const slot = slots.get(adapter.id);
    if (slot && now.getTime() < slot.until) return Promise.resolve(slot);
    // Many callers at once make one read.
    const running = reading.get(adapter.id);
    if (running) return running;

    const run = (async (): Promise<Slot> => {
      let result: Slot;
      try {
        const raw = await adapter.read({ fetch: options.fetch, now });
        const checked = checkReading(raw, now);
        const good = Object.keys(checked.reading.perTola).length > 0;
        result = {
          at: now.getTime(),
          until: now.getTime() + adapter.cacheSeconds * 1000,
          checked,
          problem: good ? null : (checked.problems[0] ?? "The source gave no prices."),
        };
        if (good) {
          kept.set(adapter.id, {
            reading: checked.reading,
            until: now.getTime() + adapter.retainSeconds * 1000,
          });
        }
      } catch (error) {
        const pause =
          error instanceof ReadError && error.slowDown ? SLOW_DOWN_PAUSE_SECONDS : FAILURE_PAUSE_SECONDS;
        result = {
          at: now.getTime(),
          until: now.getTime() + pause * 1000,
          checked: null,
          problem: error instanceof ReadError ? error.message : "A price source could not be read.",
        };
      }
      slots.set(adapter.id, result);
      return result;
    })().finally(() => reading.delete(adapter.id));
    reading.set(adapter.id, run);
    return run;
  }

  /** Reads every source of one kind. A source that fails is noted and left out. */
  async function readAll(adapters: readonly PriceAdapter[], problems: string[]) {
    const slotsRead = await Promise.all(adapters.map((adapter) => read(adapter)));
    const good: { adapter: PriceAdapter; reading: SourceReading }[] = [];
    slotsRead.forEach((slot, index) => {
      if (slot.checked) {
        for (const problem of slot.checked.problems) problems.push(problem);
        if (Object.keys(slot.checked.reading.perTola).length > 0) {
          good.push({ adapter: adapters[index], reading: slot.checked.reading });
        }
      } else if (slot.problem) {
        problems.push(slot.problem);
      }
    });
    return good;
  }

  return {
    async get(): Promise<PricesResponse> {
      const problems: string[] = [...(options.notes ?? [])];
      const prices: PriceEntries = {};
      const fill = (entries: PriceEntries) => {
        for (const key of PRICE_KEYS) {
          if (prices[key] === undefined && entries[key] !== undefined) prices[key] = entries[key];
        }
      };

      // 1. The Pakistani market rate. Two of them must agree, or neither is used.
      const pakistani = options.adapters.filter((adapter) => adapter.kind === "pakistan-market");
      let pakistaniGood = await readAll(pakistani, problems);
      let disagreed = false;
      if (pakistaniGood.length >= 2) {
        const [first, ...others] = pakistaniGood;
        if (others.every((other) => agree(first.reading, other.reading))) {
          // The first is used, and the others fill what it lacks.
        } else {
          disagreed = true;
          problems.push(PROBLEM.disagree);
          pakistaniGood = [];
        }
      }
      for (const { reading: source } of pakistaniGood) fill(entriesOf(source, PRICE_KEYS));

      // 2. The international estimate, for what is still missing.
      if (missingFrom(prices).length > 0) {
        const international = options.adapters.filter(
          (adapter) => adapter.kind === "international-estimate",
        );
        for (const { reading: source } of await readAll(international, problems)) {
          fill(entriesOf(source, missingFrom(prices)));
        }
      }

      // 3. What is still missing may be typed by the person. The newest good price
      // from before is offered only as a reminder, with its own time.
      const missing = missingFrom(prices);
      let lastGood: PriceEntries | null = null;
      if (missing.length > 0) {
        const now = options.now().getTime();
        const old: PriceEntries = {};
        for (const adapter of options.adapters) {
          const saved = kept.get(adapter.id);
          if (!saved || saved.until < now) continue;
          // Sources that disagreed are not offered as a reminder either.
          if (disagreed && adapter.kind === "pakistan-market") continue;
          for (const key of missing) {
            if (old[key] === undefined) Object.assign(old, entriesOf(saved.reading, [key]));
          }
        }
        if (Object.keys(old).length > 0) lastGood = old;
      }

      const status = missing.length === 0 ? "ok" : missing.length === PRICE_KEYS.length ? "unavailable" : "partial";
      return { status, prices, lastGood, problems: [...new Set(problems)] };
    },
  };
}

export type PriceService = ReturnType<typeof createPriceService>;
