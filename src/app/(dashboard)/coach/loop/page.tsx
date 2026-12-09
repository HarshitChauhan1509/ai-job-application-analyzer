import { Metadata } from "next";
import { getInterviewLoopsOverviewAction } from "@/app/actions/loop";
import { LoopClient } from "./loop-client";

export const metadata: Metadata = {
  title: "Interview Loop & Panel Strategist | CareerPilot",
  description:
    "Map multi-round onsite interviewer schedules, assign non-overlapping STAR stories from your vault, and prepare persona-calibrated questions and rubrics.",
};

interface LoopPageProps {
  searchParams: Promise<{
    company?: string;
    role?: string;
    applicationId?: string;
  }>;
}

export default async function InterviewLoopPage({ searchParams }: LoopPageProps) {
  const [overview, params] = await Promise.all([
    getInterviewLoopsOverviewAction(),
    searchParams,
  ]);

  return (
    <LoopClient
      initialLoops={overview.loops || []}
      initialApplications={overview.applications || []}
      initialStories={overview.stories || []}
      initialCreditBalance={overview.creditBalance ?? 50}
      prefillCompany={params.company}
      prefillRole={params.role}
      prefillApplicationId={params.applicationId}
    />
  );
}
