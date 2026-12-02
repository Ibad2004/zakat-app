// What the browser accepts from the server, and from what it saved before.
import { z } from "zod";

const entry = z.object({
  perTolaPaisas: z.string().regex(/^[1-9]\d{0,14}$/),
  source: z.string().min(1).max(200),
  kind: z.enum(["pakistan-market", "international-estimate"]),
  fetchedAt: z.iso.datetime({ offset: true }),
});

export const entriesSchema = z.object({
  "24": entry.optional(),
  "22": entry.optional(),
  "21": entry.optional(),
  "18": entry.optional(),
  silver: entry.optional(),
});

export const responseSchema = z.object({
  status: z.enum(["ok", "partial", "unavailable"]),
  prices: entriesSchema,
  lastGood: entriesSchema.nullable(),
  problems: z.array(z.string().max(300)).max(20),
});
