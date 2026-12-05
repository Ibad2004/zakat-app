// Builds the price service from the environment. This file is for the server only:
// it is the one place that reads GOLD_API_KEY and METALCHARTS_API_KEY. The keys are
// never logged, returned or sent to the browser.
import { goldpricezAdapter } from "./goldpricez";
import { hamariwebAdapter } from "./hamariweb";
import { metalchartsAdapter } from "./metalcharts";
import { createPriceService, type PriceService } from "./service";
import type { PriceAdapter } from "./types";

type Environment = Record<string, string | undefined>;

/** The Pakistani readers that exist. The first is on unless PK_RATE_SOURCES says otherwise. */
const PAKISTANI: Record<string, () => PriceAdapter> = {
  hamariweb: hamariwebAdapter,
};
const PAKISTANI_DEFAULT = ["hamariweb"];

export const NOT_SET_UP = "The international price service is not set up.";

export function adaptersFromEnvironment(env: Environment): {
  adapters: PriceAdapter[];
  notes: string[];
} {
  const wanted = (env.PK_RATE_SOURCES ?? "").trim().toLowerCase();
  const names =
    wanted === ""
      ? PAKISTANI_DEFAULT
      : wanted === "none"
        ? []
        : wanted.split(",").map((name) => name.trim());
  const adapters = names.flatMap((name) => (PAKISTANI[name] ? [PAKISTANI[name]()] : []));

  const notes: string[] = [];
  const goldpricezKey = (env.GOLD_API_KEY ?? "").trim();
  const metalchartsKey = (env.METALCHARTS_API_KEY ?? "").trim();
  // Without a choice: MetalCharts if its key is set, otherwise goldpricez if its key is set.
  const chosen = (env.GOLD_API_PROVIDER ?? "").trim().toLowerCase();
  const provider =
    chosen !== "" ? chosen : metalchartsKey !== "" ? "metalcharts" : goldpricezKey !== "" ? "goldpricez" : "";
  if (provider === "metalcharts" && metalchartsKey !== "") {
    adapters.push(metalchartsAdapter(metalchartsKey));
  } else if (provider === "goldpricez" && goldpricezKey !== "") {
    adapters.push(goldpricezAdapter(goldpricezKey));
  } else {
    notes.push(NOT_SET_UP);
  }
  return { adapters, notes };
}

export function priceServiceFromEnvironment(
  env: Environment = process.env,
  fetcher: typeof fetch = fetch,
  now: () => Date = () => new Date(),
): PriceService {
  const { adapters, notes } = adaptersFromEnvironment(env);
  return createPriceService({ adapters, fetch: fetcher, now, notes });
}
