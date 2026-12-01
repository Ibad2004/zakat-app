// Reads docs/zakat-rules.md. Only the Rules & Sources page uses this, on the
// server at build time. The browser never reads files.
import { readFileSync } from "node:fs";
import path from "node:path";

export const RULES_FILE = path.join(process.cwd(), "docs", "zakat-rules.md");

export const readRulesDocument = (): string => readFileSync(RULES_FILE, "utf8");

/** The document's own sentence about the CZ-50 declaration. */
export function cz50Sentence(source: string): string | null {
  return /[A-Z][^.\n]*CZ-50[^.\n]*\./.exec(source)?.[0] ?? null;
}
