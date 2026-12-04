import { Metadata } from "next";
import { getReferencesOverviewAction } from "@/app/actions/references";
import { ReferencesClient } from "./references-client";

export const metadata: Metadata = {
  title: "Reference Check Manager & Prep Vault | CareerPilot",
  description:
    "Organize managers, tech leads, and peer referees, synthesize 1-page reference prep briefs, predict evaluation questions, and dispatch via Gmail.",
};

export default async function ReferencesPage({
  searchParams,
}: {
  searchParams?: Promise<{ company?: string; applicationId?: string }>;
}) {
  const resolvedParams = searchParams ? await searchParams : undefined;
  const overview = await getReferencesOverviewAction();

  return (
    <ReferencesClient
      initialReferences={overview.references || []}
      applications={overview.applications || []}
      initialCreditBalance={overview.creditBalance ?? 50}
      hasConnectedGmail={overview.hasConnectedGmail ?? false}
      initialCompany={resolvedParams?.company}
      initialApplicationId={resolvedParams?.applicationId}
    />
  );
}
