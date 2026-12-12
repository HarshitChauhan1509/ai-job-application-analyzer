import { Metadata } from "next";
import { getScreenPitchesOverviewAction } from "@/app/actions/pitches";
import { PitchesClient } from "./pitches-client";

export const metadata: Metadata = {
  title: "Recruiter Screen & Elevator Pitch Vault | CareerPilot",
  description:
    "Generate time-calibrated 45s, 90s, and 3-minute 'Tell Me About Yourself' scripts, compensation deflection answers, and sticky screen trap replies.",
};

interface PitchesPageProps {
  searchParams: Promise<{
    company?: string;
    role?: string;
    applicationId?: string;
  }>;
}

export default async function ScreenPitchesPage({ searchParams }: PitchesPageProps) {
  const [overview, params] = await Promise.all([
    getScreenPitchesOverviewAction(),
    searchParams,
  ]);

  return (
    <PitchesClient
      initialPitches={overview.pitches || []}
      initialApplications={overview.applications || []}
      initialCreditBalance={overview.creditBalance ?? 50}
      prefillCompany={params.company}
      prefillRole={params.role}
      prefillApplicationId={params.applicationId}
    />
  );
}
