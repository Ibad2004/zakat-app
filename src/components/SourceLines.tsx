// The lines under a price table that say where the prices came from, each with the
// credit link its source asks for (MetalCharts asks for "Metal prices by MetalCharts").
import type { SourceLine } from "@/lib/rates/auto/labels";
import styles from "./form.module.css";

export function SourceLines({ lines }: { lines: readonly SourceLine[] }) {
  return (
    <>
      {lines.map(({ text, attribution }) => (
        <p key={text} className={text.startsWith("International") ? styles.note : styles.muted}>
          {text}
          {attribution && (
            <>
              {" "}
              <a href={attribution.href} target="_blank" rel="noopener">
                {attribution.text}
              </a>
            </>
          )}
        </p>
      ))}
    </>
  );
}
