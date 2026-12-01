import type { Metadata } from "next";
import { cz50Sentence, readRulesDocument } from "@/components/rules-document";
import { RulesPage } from "@/components/RulesDocument";

export const metadata: Metadata = {
  title: "Rules & Sources",
  description: "Every rule the app follows, with its source.",
};

// Read once, when the app is built.
export const dynamic = "force-static";

export default function Rules() {
  const source = readRulesDocument();
  return <RulesPage source={source} cz50={cz50Sentence(source)} />;
}
