"use client";

// The Calculate page: the zakat date, what the person owns, the forms for what
// they ticked, and the prices, top to bottom on one page, with one Calculate
// button. Everything is saved on the device as it is typed.
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { flushSync } from "react-dom";
import type { LastStep } from "@/lib/draft/draft";
import { pageProblems, type PageProblem } from "@/lib/draft/pageCheck";
import { sectionId, sectionTopic } from "@/lib/draft/steps";
import { draftStore } from "@/lib/draft/store";
import { useDraft } from "@/lib/draft/useDraft";
import { Button } from "./Button";
import layout from "./calculate.module.css";
import { Card } from "./Card";
import { DateSection } from "./DateSection";
import { DetailsSection } from "./DetailsSection";
import { ErrorBox } from "./ErrorBox";
import { ErrorText, goToField } from "./Field";
import { STEP_COPY } from "./flow-copy";
import { BackLink, WhyDisclosure } from "./flow-parts";
import styles from "./form.module.css";
import { OwnedSection } from "./OwnedSection";
import { PricesStep } from "./PricesStep";
import { SummaryPanel } from "./SummaryPanel";

/** A part of the page, in its own card. Working in it is noted for Continue. */
function PageSection({
  id,
  title,
  visit,
  children,
}: {
  id: string;
  title: string;
  visit?: LastStep;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      tabIndex={-1}
      className={layout.section}
      onFocus={visit ? () => draftStore.visit(visit) : undefined}
    >
      <Card className={styles.stack}>
        <h2 id={`${id}-title`} className={layout.sectionTitle}>
          {title}
        </h2>
        {children}
      </Card>
    </section>
  );
}

/**
 * Every problem at the top of the page, each a link to the control that fixes
 * it. The links move focus without changing the address, so the browser's Back
 * still goes to Home.
 */
function ErrorSummary({ problems }: { problems: PageProblem[] }) {
  // One line for each different thing.
  const lines = [
    ...new Map(
      problems.map((problem) => [`${sectionTopic(problem.section)}: ${problem.message}`, problem.field]),
    ),
  ];
  return (
    <ErrorBox id="problems">
      <h2 id="problems-title">Still needed before calculating</h2>
      <p>Each line takes you to the field that fixes it.</p>
      <ul className={styles.problems} aria-labelledby="problems-title">
        {lines.map(([line, field]) => (
          <li key={line}>
            <a
              href={`#${field}`}
              onClick={(event) => {
                event.preventDefault();
                goToField(field);
              }}
            >
              {line}
            </a>
          </li>
        ))}
      </ul>
    </ErrorBox>
  );
}

/** A link from Home or the result to a part of the page, as /calculate#prices, once the page has drawn it. */
function useScrollToHash() {
  useEffect(() => {
    const id = decodeURIComponent(window.location.hash.slice(1));
    if (!id) return;
    const frame = requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView?.());
    return () => cancelAnimationFrame(frame);
  }, []);
}

export function CalculateScreen() {
  const [draft] = useDraft();
  const router = useRouter();
  useScrollToHash();

  // Errors appear after the first press of Calculate, then update as the person types.
  const [attempted, setAttempted] = useState(false);
  const problems = attempted ? pageProblems(draft) : [];
  const errorFor = (field: string) => problems.find((problem) => problem.field === field)?.message;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const found = pageProblems(draftStore.get());
    if (found.length === 0) return router.push("/result");
    // Render the messages first, so they are read when focus arrives.
    flushSync(() => setAttempted(true));
    goToField(found[0].field);
  };

  return (
    <div className={layout.page} data-wide>
      <div className={layout.main}>
        <div className={styles.wizardTop}>
          <BackLink href="/" />
        </div>
        <h1 className={styles.title}>Calculate your zakat</h1>
        <p className={styles.muted}>
          Fill in each part, then press Calculate at the bottom. What you enter is saved on this
          device as you type.
        </p>
        {problems.length > 0 && <ErrorSummary problems={problems} />}

        <form className={styles.form} onSubmit={submit} noValidate aria-label="Calculate your zakat">
          <PageSection id={sectionId("setup")} title="Your zakat date" visit="setup">
            <DateSection errorFor={errorFor} />
          </PageSection>
          <PageSection id={sectionId("owned")} title="What do you own?" visit="owned">
            <OwnedSection errorFor={errorFor} />
          </PageSection>
          <PageSection id="details" title="Your details">
            <DetailsSection draft={draft} errorFor={errorFor} />
          </PageSection>
          <PageSection id={sectionId("prices")} title={STEP_COPY.prices.title} visit="prices">
            <PricesStep draft={draft} errorFor={errorFor} />
            <WhyDisclosure why={STEP_COPY.prices.why} />
          </PageSection>

          <div className={styles.actions}>
            {problems.length > 0 && (
              <ErrorText id="form" alert error="Check the fields marked above" />
            )}
            <Button type="submit">Calculate</Button>
          </div>
        </form>
      </div>
      <SummaryPanel draft={draft} />
    </div>
  );
}
