"use client";

// The Calculate page: a green header band, then the parts of the page as folds
// (the date, what you have, one part for each ticked tile, and the prices), with
// one open at a time, and the live panel beside them. One Calculate button
// checks everything. What is typed is saved on the device as it is typed.
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { flushSync } from "react-dom";
import type { AssetStepId } from "@/lib/draft/draft";
import { tileLabel } from "@/lib/draft/flow";
import { pageForms, pageProblems, sectionDone, type PageProblem } from "@/lib/draft/pageCheck";
import { sectionSummary } from "@/lib/draft/sectionSummary";
import { sectionId, sectionTopic, type Section } from "@/lib/draft/steps";
import { draftStore } from "@/lib/draft/store";
import { useDraft } from "@/lib/draft/useDraft";
import { todayLocal } from "@/lib/draft/zakatYear";
import { useHydrated } from "@/lib/storage/useStorage";
import { Button } from "./Button";
import layout from "./calculate.module.css";
import { DateSection } from "./DateSection";
import { StarPattern } from "./Decor";
import { FormBody } from "./DetailsSection";
import { ErrorBox } from "./ErrorBox";
import { ErrorText, goToField, OPEN_FOLD_EVENT } from "./Field";
import { STEP_COPY } from "./flow-copy";
import { BackLink, WhyDisclosure } from "./flow-parts";
import { Fold } from "./Fold";
import styles from "./form.module.css";
import { CheckIcon } from "./Icons";
import { LivePanel } from "./LivePanel";
import { OwnedSection } from "./OwnedSection";
import { PricesStep } from "./PricesStep";
import { ReminderBanner } from "./ReminderBanner";
import { VisuallyHidden } from "./VisuallyHidden";

const FORM_ID = "calculate-form";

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

/** The parts of the page, in order: the date, what you have, each ticked tile, and the prices. */
function pageSections(forms: AssetStepId[]): { section: Section; title: string }[] {
  return [
    { section: "setup", title: "Your date" },
    { section: "owned", title: "What you have" },
    ...forms.map((step) => ({ section: step, title: tileLabel(step) })),
    { section: "prices", title: STEP_COPY.prices.title },
  ];
}

/**
 * The part to open when the page opens: the one named in the address, as in
 * /calculate#prices, or else the first that is not finished.
 */
function firstOpen(): string | null {
  const draft = draftStore.get();
  const sections = pageSections(pageForms(draft)).map(({ section }) => section);
  const hash = typeof window === "undefined" ? "" : decodeURIComponent(window.location.hash.slice(1));
  const named = sections.find((section) => sectionId(section) === hash);
  if (named) return sectionId(named);
  const today = todayLocal();
  const unfinished = sections.find((section) => !sectionDone(draft, section, today));
  return unfinished ? sectionId(unfinished) : null;
}

/** A link from Home or the result to a part of the page, as /calculate#prices, once the page has drawn it. */
function useScrollToHash() {
  useEffect(() => {
    const id = decodeURIComponent(window.location.hash.slice(1));
    if (!id) return;
    const frame = requestAnimationFrame(() => {
      const element = document.getElementById(id);
      // A field inside a folded part opens that part.
      element
        ?.closest("[data-fold]")
        ?.dispatchEvent(new CustomEvent(OPEN_FOLD_EVENT, { bubbles: true }));
      element?.scrollIntoView?.();
    });
    return () => cancelAnimationFrame(frame);
  }, []);
}

/** Done parts with a tick, the open one filled, the ones to come grey. */
function StepChips({
  sections,
  open,
  done,
}: {
  sections: { section: Section; title: string }[];
  open: string | null;
  done: (section: Section) => boolean;
}) {
  return (
    <ol className={layout.chips} aria-label="Your progress">
      {sections.map(({ section, title }) => {
        const state =
          sectionId(section) === open ? "current" : done(section) ? "done" : "upcoming";
        return (
          <li key={section} className={layout.chip} data-state={state}>
            {state === "done" && <CheckIcon size={14} />}
            {title}
            <VisuallyHidden>
              {state === "done" ? ", done" : state === "current" ? ", open" : ""}
            </VisuallyHidden>
          </li>
        );
      })}
    </ol>
  );
}

function CalculatePage({ ready }: { ready: boolean }) {
  const [draft] = useDraft();
  const router = useRouter();
  const today = todayLocal();
  const root = useRef<HTMLDivElement>(null);
  useScrollToHash();

  const forms = pageForms(draft);
  const sections = pageSections(forms);
  // Nothing is open on the server and while the page is first drawn in the browser.
  const [open, setOpen] = useState<string | null>(() => (ready ? firstOpen() : null));
  const done = (section: Section) => sectionDone(draft, section, today);

  // A link to a field inside a folded part, such as an error, opens that part first.
  useEffect(() => {
    const element = root.current;
    if (!element) return;
    const onOpen = (event: Event) => {
      const fold = (event.target as HTMLElement).closest("[data-fold]");
      if (fold) flushSync(() => setOpen(fold.id));
    };
    element.addEventListener(OPEN_FOLD_EVENT, onOpen);
    return () => element.removeEventListener(OPEN_FOLD_EVENT, onOpen);
  }, []);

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

  /** Folds this part and opens the next, or moves on to Calculate after the last. */
  const next = (index: number) => {
    const following = sections[index + 1];
    const target = following ? sectionId(following.section) : null;
    flushSync(() => setOpen(target));
    const focus = target
      ? document.getElementById(`${target}-header`)
      : document.getElementById("calculate-button");
    focus?.scrollIntoView?.({ block: "nearest" });
    focus?.focus({ preventScroll: true });
  };

  const body = (section: Section) => {
    switch (section) {
      case "setup":
        return <DateSection errorFor={errorFor} />;
      case "owned":
        return <OwnedSection errorFor={errorFor} />;
      case "prices":
        return (
          <>
            <PricesStep draft={draft} errorFor={errorFor} />
            <WhyDisclosure why={STEP_COPY.prices.why} />
          </>
        );
      default:
        return <FormBody step={section} draft={draft} errorFor={errorFor} />;
    }
  };

  return (
    <div className={layout.page} data-full ref={root}>
      <ReminderBanner frame={`page-width ${layout.reminder}`} />
      <header className={layout.band}>
        <StarPattern />
        <div className={`page-width ${layout.bandInner}`}>
          <BackLink href="/" />
          <h1 className={layout.title}>Calculate your zakat</h1>
          <p className={layout.lead}>
            Go through each part. A finished part folds into one line, and you can open it again
            with the arrow.
          </p>
          <StepChips sections={sections} open={open} done={done} />
        </div>
      </header>

      <div className={`page-width ${layout.content}`}>
        <div className={layout.columns}>
          <div className={layout.main}>
            {problems.length > 0 && <ErrorSummary problems={problems} />}

            <form
              id={FORM_ID}
              className={layout.form}
              onSubmit={submit}
              noValidate
              aria-label="Calculate your zakat"
            >
              {sections.map(({ section, title }, index) => {
                const id = sectionId(section);
                return (
                  <Fold
                    key={section}
                    id={id}
                    number={index + 1}
                    title={title}
                    summary={sectionSummary(draft, section, today)}
                    done={done(section)}
                    open={open === id}
                    onToggle={() => setOpen(open === id ? null : id)}
                    onContinue={() => next(index)}
                    onFocus={() => draftStore.visit(section)}
                  >
                    {body(section)}
                  </Fold>
                );
              })}

              <div className={layout.submit}>
                {problems.length > 0 && (
                  <ErrorText id="form" alert error="Check the fields marked above" />
                )}
                <Button type="submit" id="calculate-button" className={layout.calculate}>
                  Calculate
                </Button>
              </div>
            </form>
          </div>
          <LivePanel draft={draft} formId={FORM_ID} />
        </div>
      </div>
    </div>
  );
}

export function CalculateScreen() {
  // The parts to open depend on what is saved, which only the browser knows.
  // The page is drawn again once it has been read, with the right part open.
  const hydrated = useHydrated();
  return <CalculatePage key={hydrated ? "browser" : "server"} ready={hydrated} />;
}
