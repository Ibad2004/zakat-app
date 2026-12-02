// The shapes used by automatic prices. Prices are whole paisas per tola. They are
// bigint inside the server, and strings in the JSON the browser receives, so that
// no digit is lost on the way.

export const PRICE_KEYS = ["24", "22", "21", "18", "silver"] as const;
export type PriceKey = (typeof PRICE_KEYS)[number];

/** A Pakistani market rate, or an estimate worked out from the international price. */
export type SourceKind = "pakistan-market" | "international-estimate";

/** What one source gave, before it is checked. */
export interface SourceReading {
  /** The name shown to the person, such as the website the rate was read from. */
  source: string;
  kind: SourceKind;
  /** When this server read it, as an ISO time. */
  fetchedAt: string;
  /** When the source says the rate was set, if it says. An ISO time. */
  sourceTime: string | null;
  /** Price of one tola, in whole paisas. Only what the source published. */
  perTola: Partial<Record<PriceKey, bigint>>;
  /** Price of ten grams, in whole paisas, where the source published it. */
  perTenGram: Partial<Record<PriceKey, bigint>>;
}

/** An error whose message is safe to show: it holds no key, no address and no page text. */
export class ReadError extends Error {
  constructor(
    message: string,
    /**
     * How long to leave the source alone afterwards, in seconds. Set when the source
     * asked to be called less often or refused. Without it, a short pause is used.
     */
    readonly pauseSeconds?: number,
  ) {
    super(message);
    this.name = "ReadError";
  }
}

export interface ReadContext {
  fetch: typeof fetch;
  now: Date;
}

/** One small reader per source, so that one can fail without breaking the others. */
export interface PriceAdapter {
  id: string;
  kind: SourceKind;
  /** The longest the answer may be reused, in seconds. For a provider, its terms set this. */
  cacheSeconds: number;
  /**
   * How long the answer may be kept as the last good result, in seconds. Equal to
   * cacheSeconds where the provider's terms do not allow keeping it longer.
   */
  retainSeconds: number;
  read(context: ReadContext): Promise<SourceReading>;
}

/** One price as the browser receives it. */
export interface PriceEntry {
  /** Whole paisas per tola, as a string. */
  perTolaPaisas: string;
  source: string;
  kind: SourceKind;
  /** An ISO time. */
  fetchedAt: string;
}

export type PriceEntries = Partial<Record<PriceKey, PriceEntry>>;

export interface PricesResponse {
  /**
   * ok: every price. partial: some. unavailable: none could be read now. In every
   * case the person can still type a price.
   */
  status: "ok" | "partial" | "unavailable";
  prices: PriceEntries;
  /** The newest good prices from before, when some could not be read now. Never pre-filled by the server. */
  lastGood: PriceEntries | null;
  /** Plain reasons, one for each source that was not used. No keys, no addresses. */
  problems: string[];
}
