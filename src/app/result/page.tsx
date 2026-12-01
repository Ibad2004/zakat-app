import type { Metadata } from "next";
import { ResultScreen } from "@/components/ResultScreen";

export const metadata: Metadata = { title: "Result" };

export default function ResultPage() {
  return <ResultScreen />;
}
