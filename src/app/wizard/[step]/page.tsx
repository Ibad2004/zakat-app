import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { WizardRoute } from "@/components/FlowRoutes";
import { WizardScreen } from "@/components/WizardScreen";
import { findStep, STEPS } from "@/lib/draft/steps";

export const generateStaticParams = () => STEPS.map((step) => ({ step: step.id }));

export async function generateMetadata({
  params,
}: PageProps<"/wizard/[step]">): Promise<Metadata> {
  const step = findStep((await params).step);
  return { title: step ? `${step.topic} · Zakat` : "Zakat" };
}

export default async function WizardPage({ params }: PageProps<"/wizard/[step]">) {
  const step = findStep((await params).step);
  if (!step) notFound();

  return (
    <Suspense fallback={<WizardScreen stepId={step.id} fromReview={false} />}>
      <WizardRoute stepId={step.id} />
    </Suspense>
  );
}
