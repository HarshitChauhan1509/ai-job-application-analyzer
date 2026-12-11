import { Metadata } from "next";
import { getDrillsOverviewAction } from "@/app/actions/drills";
import { DrillsClient } from "./drills-client";

export const metadata: Metadata = {
  title: "Technical Screen & Debugging Drill Arena | CareerPilot",
  description:
    "Practice live production debugging, SQL deadlock triage, concurrency races, and AI pipeline optimizations with Staff-level scorecard evaluations.",
};

export default async function TechnicalDrillsPage() {
  const overview = await getDrillsOverviewAction();

  return (
    <DrillsClient
      initialAttempts={overview.attempts || []}
      initialCreditBalance={overview.creditBalance ?? 50}
    />
  );
}
