import { Metadata } from "next";
import { getCaseStudiesOverviewAction } from "@/app/actions/case-studies";
import { StudiesClient } from "./studies-client";

export const metadata: Metadata = {
  title: "Engineering Case Studies & Proof-of-Work | CareerPilot",
  description:
    "Turn architecture notes or STAR stories into Staff-grade RFC case studies with Mermaid diagrams, tradeoff matrices, and one-click public portfolio publishing.",
};

export default async function CaseStudiesPage() {
  const overview = await getCaseStudiesOverviewAction();

  return (
    <StudiesClient
      initialStudies={overview.studies || []}
      importableStories={overview.importableStories || []}
      publicUsername={overview.publicUsername || null}
      initialCreditBalance={overview.creditBalance ?? 50}
    />
  );
}
