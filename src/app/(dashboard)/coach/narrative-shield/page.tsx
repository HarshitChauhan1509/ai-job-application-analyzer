import { Metadata } from "next";
import { getNarrativeShieldsOverviewAction } from "@/app/actions/narrative-shield";
import { NarrativeShieldClient } from "./narrative-shield-client";

export const metadata: Metadata = {
  title: "Career Pivot, Layoff & Tenure Narrative Shield | CareerPilot",
  description:
    "Frame layoffs, employment gaps, short stints, track pivots, and EM-to-IC boomerangs with calm 25s spoken scripts, ATS notes, and adversarial probe prep.",
};

export default async function NarrativeShieldPage() {
  const overview = await getNarrativeShieldsOverviewAction();

  return (
    <NarrativeShieldClient
      initialShields={overview.shields || []}
      initialCreditBalance={overview.creditBalance ?? 50}
    />
  );
}
