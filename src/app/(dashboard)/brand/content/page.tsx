import { Metadata } from "next";
import { getContentStudioOverviewAction } from "@/app/actions/content";
import { ContentStudioClient } from "./content-client";

export const metadata: Metadata = {
  title: "Inbound Engineering Post & Thread Studio | CareerPilot",
  description:
    "Turn shipped architecture case studies and STAR stories into zero-fluff LinkedIn breakdowns, X/Twitter threads, and Substack outlines that attract inbound founder DMs.",
};

export default async function BrandContentStudioPage() {
  const overview = await getContentStudioOverviewAction();

  return (
    <ContentStudioClient
      initialDrafts={overview.drafts || []}
      seedSources={overview.seedSources || []}
      portfolioUrl={overview.portfolioUrl || null}
      initialCreditBalance={overview.creditBalance ?? 50}
    />
  );
}
