// Where each automatic price came from, as a line for every source and time.
// Typed prices have no line: they came from the person.
import { neededKeys, rowOrigin } from "@/lib/rates/auto/client";
import { sourceLines } from "@/lib/rates/auto/labels";
import type { Draft } from "@/lib/draft/draft";
import { SourceLines } from "./SourceLines";

export function PriceSources({ draft }: { draft: Draft }) {
  const lines = sourceLines(neededKeys(draft).map((key) => rowOrigin(draft.prices, key)));
  return <SourceLines lines={lines} />;
}
