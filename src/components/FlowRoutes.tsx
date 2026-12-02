"use client";

// Reads "?from=review" in the browser, so the pages can be built in advance.
// Use inside <Suspense>.
import { useSearchParams } from "next/navigation";
import type { StepId } from "@/lib/draft/steps";
import { OwnedScreen } from "./OwnedScreen";
import { SetupScreen } from "./SetupScreen";
import { WizardScreen } from "./WizardScreen";

const useFromReview = () => useSearchParams().get("from") === "review";

export function SetupRoute() {
  return <SetupScreen fromReview={useFromReview()} />;
}

export function OwnedRoute() {
  return <OwnedScreen fromReview={useFromReview()} />;
}

export function WizardRoute({ stepId }: { stepId: StepId }) {
  // The key gives each step its own error state.
  return <WizardScreen key={stepId} stepId={stepId} fromReview={useFromReview()} />;
}
