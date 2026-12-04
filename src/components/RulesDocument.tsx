// The Rules & Sources page's content: every word of the document, with an
// anchor on each section and each numbered rule.
import type { ReactNode } from "react";
import {
  linksIn,
  parseMarkdown,
  ruleAnchor,
  type Block,
  type Inline,
} from "./rules-markdown";
import { FocusTarget } from "./FocusTarget";
import { REVIEW_NOTE } from "./review-note";
import styles from "./rules.module.css";

function Inlines({ inline }: { inline: Inline[] }): ReactNode {
  return inline.map((part, index) => {
    if (part.type === "text") return part.text;
    if (part.type === "bold") return <strong key={index}>{<Inlines inline={part.children} />}</strong>;
    return (
      <a key={index} href={part.href} target="_blank" rel="noreferrer">
        {part.text}
      </a>
    );
  });
}

function BlockView({ block, table }: { block: Block; table: number }) {
  switch (block.type) {
    case "heading":
      return block.level === 1 ? (
        <h1 className={styles.title}>{block.text}</h1>
      ) : block.level === 2 ? (
        <h2 id={block.id}>{block.text}</h2>
      ) : (
        <h3 id={block.id}>{block.text}</h3>
      );
    case "paragraph":
      return (
        <p id={block.ruleId ? ruleAnchor(block.ruleId) : undefined}>
          <Inlines inline={block.inline} />
        </p>
      );
    case "quote":
      return (
        <blockquote className={styles.quote}>
          <Inlines inline={block.inline} />
        </blockquote>
      );
    case "list": {
      const Tag = block.ordered ? "ol" : "ul";
      return (
        <Tag>
          {block.items.map((item, index) => (
            <li key={index}>
              <Inlines inline={item} />
            </li>
          ))}
        </Tag>
      );
    }
    case "table":
      return (
        // A table can be wider than the screen, so it scrolls, and can be reached by keyboard.
        <div className={styles.scroll} role="region" aria-label={`Table ${table}`} tabIndex={0}>
          <table className={styles.table}>
            <thead>
              <tr>
                {block.header.map((cell, index) => (
                  <th key={index} scope="col">
                    <Inlines inline={cell} />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((row, rowIndex) => (
                <tr key={rowIndex} id={block.rowIds[rowIndex]}>
                  {row.map((cell, index) => (
                    <td key={index}>
                      <Inlines inline={cell} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
  }
}

/** The document, and nothing else. A test compares its text with the document. */
export function RulesText({ blocks }: { blocks: Block[] }) {
  let tables = 0;
  return (
    <div data-rules-text className={styles.text}>
      {blocks.map((block, index) => (
        <BlockView key={index} block={block} table={block.type === "table" ? ++tables : 0} />
      ))}
    </div>
  );
}

export function RulesPage({ source, cz50 }: { source: string; cz50: string | null }) {
  const blocks = parseMarkdown(source);
  const sections = blocks.flatMap((block) =>
    block.type === "heading" && block.level === 2 ? [block] : [],
  );
  const links = linksIn(blocks);
  const bank = sections.find((section) => section.text.startsWith("6."));

  return (
    <div className={styles.page} data-wide>
      <FocusTarget />
      <p className={styles.status} role="note">
        {REVIEW_NOTE}
      </p>

      <nav aria-labelledby="contents">
        <h2 id="contents">Contents</h2>
        <ol className={styles.contents}>
          {sections.map((section) => (
            <li key={section.id}>
              <a href={`#${section.id}`}>{section.text}</a>
            </li>
          ))}
          <li>
            <a href="#all-links">All source links</a>
          </li>
        </ol>
      </nav>

      {cz50 && bank && (
        <aside className={styles.callout} aria-labelledby="cz50">
          <h2 id="cz50">CZ-50 declaration</h2>
          <p>{cz50}</p>
          <p>
            <a href={`#${bank.id}`}>Read section 6, bank deduction on 1st Ramadan</a>
          </p>
        </aside>
      )}

      <RulesText blocks={blocks} />

      <section aria-labelledby="all-links" className={styles.text}>
        <h2 id="all-links">All source links</h2>
        <p className={styles.muted}>Every link in the document above, once each.</p>
        <ul>
          {links.map((link) => (
            <li key={link.href}>
              <a href={link.href} target="_blank" rel="noreferrer">
                {link.text}
              </a>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
