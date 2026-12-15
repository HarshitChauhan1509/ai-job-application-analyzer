import { Metadata } from "next";
import { getSprintsOverviewAction } from "@/app/actions/sprints";
import { SprintsClient } from "./sprints-client";

export const metadata: Metadata = {
  title: "Weekly Search Sprints & Execution Velocity | CareerPilot",
  description:
    "Set weekly leading-indicator quotas across applications, warm outreach, debugging drills, and STAR artifacts with live AI pacing diagnostics.",
};

export default async function SearchSprintsPage() {
  const overview = await getSprintsOverviewAction();

  return (
    <SprintsClient
      initialSprints={overview.sprints || []}
      initialActuals={
        overview.actuals || {
          actualApps: 0,
          actualOutreach: 0,
          actualPractice: 0,
          actualArtifacts: 0,
          overdueFollowUps: 0,
          activeInterviewsCount: 0,
          watchedTier1Count: 0,
        }
      }
      initialCreditBalance={overview.creditBalance ?? 50}
    />
  );
}
