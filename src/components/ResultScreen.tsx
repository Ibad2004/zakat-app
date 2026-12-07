"use client";

import Link from "next/link";
import { useEffect } from "react";
import { calculateZakat } from "@/lib/zakat/calculate";
import { dateSummary } from "@/lib/draft/dateSummary";
import { todayLocal } from "@/lib/draft/zakatYear";
import { stepForPath, toEngineInput, type Problem } from "@/lib/draft/toEngineInput";
import { useDraft } from "@/lib/draft/useDraft";
import { localDate, rememberResult, summarise } from "@/lib/storage/result";
import { useHydrated } from "@/lib/storage/useStorage";
import form from "./form.module.css";
import { ErrorBox } from "./ErrorBox";
import { PrintLinksProvider } from "./PrintLinks";
import { ProblemList } from "./ProblemList";
import { ReminderBanner } from "./ReminderBanner";
import type { RuleSources } from "./rule-sources";
import { ResultReport } from "./ResultReport";

function calculate(converted: ReturnType<typeof toEngineInput>) {
  if (!converted.ok) return { ok: false as const, problems: converted.problems };
  const result = calculateZakat(converted.input);
  if (result.ok) return { ok: true as const, input: converted.input, report: result.report };
  const problems: Problem[] = result.errors.map(({ path, message }) => ({
    step: stepForPath(path),
    field: path,
    message,
  }));
  return { ok: false as const, problems };
}

export function ResultScreen({
  ruleSources = {},
  siteAddress = "",
  calendarAddress = "",
}: {
  /** Each rule's outside source links, from the rules document, for printing. */
  ruleSources?: RuleSources;
  /** The app's public address, for full addresses in a printed copy. */
  siteAddress?: string;
  /** SITE_URL for the calendar file, or empty when it is not set. */
  calendarAddress?: string;
}) {
  const hydrated = useHydrated();
  const [draft] = useDraft();
  const outcome = hydrated ? calculate(toEngineInput(draft)) : null;
  const input = outcome?.ok ? outcome.input : null;
  const report = outcome?.ok ? outcome.report : null;
  // Worked out from the dates as the date step does: the engine has no "not yet due".
  const summary = hydrated ? dateSummary(draft, todayLocal()) : null;
  const notYetDue = summary?.notYetDue === true;
  const firstDue = summary?.notYetDue ? summary.zakatDate.gregorian : null;

  // Kept for the Home screen. Saving the same result again changes nothing.
  useEffect(() => {
    if (input && report) {
      const today = localDate(new Date());
      rememberResult(summarise(input, report, today, notYetDue ? { firstDue } : undefined));
    }
  }, [input, report, notYetDue, firstDue]);

  // Nothing is said about the entries before they have been read.
  if (outcome === null) return <h1 className={form.title}>Zakat result</h1>;

  if (!outcome.ok) {
    return (
      <div className={form.stack}>
        <ReminderBanner />
        <h1 className={form.title}>Zakat result</h1>
        <ErrorBox alert>
          <p>The result cannot be calculated yet. These need attention:</p>
          <ProblemList problems={outcome.problems} />
        </ErrorBox>
        <Link href="/calculate" className={form.editLink}>
          Back to Calculate
        </Link>
      </div>
    );
  }

  return (
    <PrintLinksProvider siteAddress={siteAddress} sources={ruleSources}>
      <ResultReport report={outcome.report} draft={draft} calendarAddress={calendarAddress} />
    </PrintLinksProvider>
  );
}
