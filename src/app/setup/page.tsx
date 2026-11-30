import type { Metadata } from "next";
import { Suspense } from "react";
import { SetupRoute } from "@/components/FlowRoutes";
import { SetupScreen } from "@/components/SetupScreen";

export const metadata: Metadata = { title: "Your zakat date · Zakat" };

export default function SetupPage() {
  return (
    <Suspense fallback={<SetupScreen fromReview={false} />}>
      <SetupRoute />
    </Suspense>
  );
}
