import type { Metadata } from "next";
import { ResultScreen } from "@/components/ResultScreen";

export const metadata: Metadata = { title: "Zakat result" };

export default function ResultPage() {
  return <ResultScreen />;
}
