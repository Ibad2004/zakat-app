import type { Metadata } from "next";
import { ReviewScreen } from "@/components/ReviewScreen";

export const metadata: Metadata = { title: "Review · Zakat" };

export default function ReviewPage() {
  return <ReviewScreen />;
}
