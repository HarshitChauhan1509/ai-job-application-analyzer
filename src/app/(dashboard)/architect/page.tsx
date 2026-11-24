import { Metadata } from "next";
import { getUserTechnicalAssignmentsAction } from "@/app/actions/architect";
import { ArchitectClient } from "./architect-client";

export const metadata: Metadata = {
  title: "AI System Architect & Take-Home Studio | CareerPilot",
  description: "Deconstruct technical take-home assignments and system design prompts into production-grade topologies, data models, API contracts, and submission READMEs.",
};

export default async function ArchitectPage({
  searchParams,
}: {
  searchParams?: Promise<{ company?: string; role?: string; prompt?: string }>;
}) {
  const resolvedParams = searchParams ? await searchParams : undefined;
  const result = await getUserTechnicalAssignmentsAction();

  return (
    <ArchitectClient
      initialAssignments={result.assignments || []}
      initialCreditBalance={result.creditBalance || 0}
      initialCompany={resolvedParams?.company}
      initialRole={resolvedParams?.role}
      initialPrompt={resolvedParams?.prompt}
    />
  );
}
