// The summary of the last calculation.
import type { ZakatInput, ZakatReport } from "../zakat/types";
import { appStorage } from "./appStorage";
import type { ResultSummary } from "./schema";

/** The device's own date, as YYYY-MM-DD. */
export function localDate(now: Date): string {
  const two = (value: number) => String(value).padStart(2, "0");
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
}

/** A short code that changes when the input changes (FNV-1a). Not for security. */
export function inputFingerprint(input: ZakatInput): string {
  let hash = 0x811c9dc5;
  for (const character of JSON.stringify(input)) {
    hash = Math.imul(hash ^ character.codePointAt(0)!, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

/**
 * `notYetDue` is given when a full Hijri year has not passed since the nisab
 * was first owned, with the first zakat date. It is kept only for a result with
 * an amount (due or below the nisab), as the others never give one.
 */
export function summarise(
  input: ZakatInput,
  report: ZakatReport,
  today: string,
  notYetDue?: { firstDue: string | null },
): ResultSummary {
  const withAmount = report.status === "due" || report.status === "not-due";
  return {
    calculatedOn: today,
    status: report.status,
    zakatPaisas: report.zakatPaisas,
    priceDate: report.ratesUsed.date,
    zakatDate: report.zakatDate,
    inputFingerprint: inputFingerprint(input),
    ...(notYetDue && withAmount ? { notYetDue } : {}),
  };
}

/** Opening the same result again keeps the day it was first calculated. */
export function rememberResult(summary: ResultSummary): void {
  const previous = appStorage.get().lastResult;
  if (
    previous?.inputFingerprint === summary.inputFingerprint &&
    previous.status === summary.status &&
    previous.zakatPaisas === summary.zakatPaisas &&
    previous.notYetDue?.firstDue === summary.notYetDue?.firstDue &&
    Boolean(previous.notYetDue) === Boolean(summary.notYetDue)
  ) {
    return;
  }
  appStorage.update({ lastResult: summary });
}
