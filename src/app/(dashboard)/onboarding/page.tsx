import { Metadata } from "next";
import { getOnboardingOverviewAction } from "@/app/actions/onboarding";
import { OnboardingClient } from "./onboarding-client";

export const metadata: Metadata = {
  title: "30-60-90 Day Onboarding & Ramp-Up Studio | CareerPilot",
  description:
    "Design executive 30-60-90 day onboarding plans, stakeholder listening tours, and 'First 90 Days' interview scripts for final loops and post-offer starts.",
};

export default async function OnboardingPage({
  searchParams,
}: {
  searchParams?: Promise<{ company?: string; role?: string; applicationId?: string }>;
}) {
  const resolvedParams = searchParams ? await searchParams : undefined;
  const overview = await getOnboardingOverviewAction();

  return (
    <OnboardingClient
      initialPlans={overview.plans || []}
      applications={overview.applications || []}
      initialCreditBalance={overview.creditBalance ?? 50}
      initialCompany={resolvedParams?.company}
      initialRole={resolvedParams?.role}
      initialApplicationId={resolvedParams?.applicationId}
    />
  );
}
