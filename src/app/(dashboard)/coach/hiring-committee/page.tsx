import { Metadata } from "next";
import { getHiringCommitteeOverviewAction } from "@/app/actions/hiring-committee";
import { HiringCommitteeClient } from "./hiring-committee-client";

export const metadata: Metadata = {
  title: "AI Hiring Committee & Bar-Raiser Simulator | CareerPilot",
  description:
    "Simulate an adversarial 4-person Hiring Committee / Bar-Raiser calibration review over your live CareerPilot drills, PR reviews, SEV-1 post-mortems, and STAR stories.",
};

export default async function HiringCommitteePage() {
  const overview = await getHiringCommitteeOverviewAction();

  return (
    <HiringCommitteeClient
      initialSims={overview.sims || []}
      liveTelemetry={
        overview.liveTelemetry || {
          storiesCount: 0,
          avgStoryScore: null,
          drillsCount: 0,
          avgDrillScore: null,
          codeReviewsCount: 0,
          avgCodeReviewScore: null,
          postMortemsCount: 0,
          avgPostMortemScore: null,
          debriefsCount: 0,
          avgDebriefScore: null,
          publishedStudiesCount: 0,
        }
      }
      initialCreditBalance={overview.creditBalance ?? 50}
    />
  );
}
