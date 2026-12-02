import type { Metadata } from "next";
import { Suspense } from "react";
import { OwnedRoute } from "@/components/FlowRoutes";
import { OwnedScreen } from "@/components/OwnedScreen";

export const metadata: Metadata = { title: "What do you own?" };

export default function OwnedPage() {
  return (
    <Suspense fallback={<OwnedScreen fromReview={false} />}>
      <OwnedRoute />
    </Suspense>
  );
}
