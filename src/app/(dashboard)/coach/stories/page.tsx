import { Metadata } from "next";
import { getStoryBankOverviewAction } from "@/app/actions/stories";
import { StoriesClient } from "./stories-client";

export const metadata: Metadata = {
  title: "STAR Story Bank & Behavioral Matrix | CareerPilot",
  description:
    "Build reusable, Staff-calibrated STAR stories across 7 core engineering leadership competencies, complete with 2-minute spoken scripts and follow-up probe prep.",
};

export default async function StoriesPage() {
  const overview = await getStoryBankOverviewAction();

  return (
    <StoriesClient
      initialStories={overview.stories || []}
      initialCreditBalance={overview.creditBalance ?? 50}
    />
  );
}
