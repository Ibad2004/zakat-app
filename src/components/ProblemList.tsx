// What is missing or wrong, each with a link to the part of the Calculate page
// that fixes it.
import Link from "next/link";
import { sectionHref, sectionTopic } from "@/lib/draft/steps";
import type { Problem } from "@/lib/draft/toEngineInput";
import styles from "./form.module.css";

const text = (problem: Problem) => `${sectionTopic(problem.step)}: ${problem.message}`;

const href = (problem: Problem) => sectionHref(problem.step);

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
