"use client";

// Links on the result that still work in a printed copy or a saved PDF.
//
// On screen a rule link is "/rules#rule-2-4", so it opens inside the app. A PDF
// keeps only what the page said at the moment of printing, and a browser saves
// such a link against the address the page happened to be opened at (often
// http://localhost or a preview address), so in the PDF it led nowhere. While
// printing, each link here carries the app's full https address, and the
// address is also printed after the link so it can be read on paper.
import Link from "next/link";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import type { RuleId } from "@/lib/zakat/types";
import { ruleHref, ruleName } from "./RuleLink";
import { absoluteAddress, type RuleSources } from "./rule-sources";
import styles from "./result.module.css";

interface PrintLinks {
  siteAddress: string;
  sources: RuleSources;
  printing: boolean;
}

const PrintContext = createContext<PrintLinks | null>(null);

export function PrintLinksProvider({
  siteAddress,
  sources,
  children,
}: {
  siteAddress: string;
  sources: RuleSources;
  children: ReactNode;
}) {
  const [printing, setPrinting] = useState(false);
  useEffect(() => {
    // The page must show the full addresses before the browser lays it out
    // for printing, so this change is made at once.
    const before = () => flushSync(() => setPrinting(true));
    const after = () => setPrinting(false);
    window.addEventListener("beforeprint", before);
    window.addEventListener("afterprint", after);
    return () => {
      window.removeEventListener("beforeprint", before);
      window.removeEventListener("afterprint", after);
    };
  }, []);
  return (
    <PrintContext.Provider value={{ siteAddress, sources, printing }}>{children}</PrintContext.Provider>
  );
}

const pageOrigin = () => (typeof window === "undefined" ? null : window.location.origin);

/** A rule link on the result: in the app on screen, a full address on paper. */
export function ReportRuleLink({ id, className }: { id: RuleId; className?: string }) {
  const print = useContext(PrintContext);
  const path = ruleHref(id);
  const full = print ? absoluteAddress(path, pageOrigin(), print.siteAddress) : null;
  return (
    <>
      <Link className={className} href={print?.printing && full ? full : path}>
        {ruleName(id)}
      </Link>
      {full && <span className={`print-only ${styles.address}`}> {full}</span>}
    </>
  );
}

/**
 * Printed only: each rule the result names, with the outside source links the
 * rules document gives for it, as full https addresses.
 */
export function PrintedSources({ rules }: { rules: RuleId[] }) {
  const print = useContext(PrintContext);
  if (!print) return null;
  return (
    <section className={`print-only ${styles.sources}`} aria-labelledby="printed-sources">
      <h2 id="printed-sources">Sources for the rules in this result</h2>
      {rules.map((id) => {
        const links = print.sources[id] ?? [];
        const full = absoluteAddress(ruleHref(id), pageOrigin(), print.siteAddress);
        return (
          <div key={id}>
            <h3>
              <a href={full}>{ruleName(id)}</a> <span className={styles.address}>{full}</span>
            </h3>
            {links.length === 0 ? (
              <p>The rules document gives no outside link for this one.</p>
            ) : (
              <ul>
                {links.map((link) => (
                  <li key={link.href}>
                    <a href={link.href}>{link.text}</a>{" "}
                    <span className={styles.address}>{link.href}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        );
      })}
    </section>
  );
}
