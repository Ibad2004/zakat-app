import type { Metadata } from "next";
import { ResultScreen } from "@/components/ResultScreen";
import { readRulesDocument } from "@/components/rules-document";
import { parseMarkdown } from "@/components/rules-markdown";
import { sourcesByRule } from "@/components/rule-sources";
import { calendarSiteUrl, siteUrl } from "../site";

export const metadata: Metadata = { title: "Result" };

// Built once. The rules document's source links go into the page, so that a
// printed result can list them; the page itself still reads no files.
export const dynamic = "force-static";

export default function ResultPage() {
  return (
    <ResultScreen
      ruleSources={sourcesByRule(parseMarkdown(readRulesDocument()))}
      siteAddress={siteUrl()}
      calendarAddress={calendarSiteUrl()}
    />
  );
}
