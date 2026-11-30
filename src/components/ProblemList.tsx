// What is missing or wrong, each with a link to the screen that fixes it.
import Link from "next/link";
import { findStep, stepHref } from "@/lib/draft/steps";
import type { Problem } from "@/lib/draft/toEngineInput";
import styles from "./form.module.css";

function text(problem: Problem): string {
  const topic = problem.step === "setup" ? "Zakat date" : findStep(problem.step)!.topic;
  return `${topic}: ${problem.message}`;
}

const href = (problem: Problem) =>
  problem.step === "setup" ? "/setup?from=review" : stepHref(problem.step, true);

export function ProblemList({ problems }: { problems: Problem[] }) {
  // One line for each different thing.
  const lines = [...new Map(problems.map((problem) => [text(problem), href(problem)]))];

  return (
    <ul className={styles.problems}>
      {lines.map(([line, link]) => (
        <li key={line}>
          <Link href={link}>{line}</Link>
        </li>
      ))}
    </ul>
  );
}
