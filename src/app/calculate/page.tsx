import type { Metadata } from "next";
import { CalculateScreen } from "@/components/CalculateScreen";

export const metadata: Metadata = { title: "Calculate" };

export default function CalculatePage() {
  return <CalculateScreen />;
}
