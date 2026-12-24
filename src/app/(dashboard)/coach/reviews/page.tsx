import { Metadata } from "next";
import { getCodeReviewsOverviewAction } from "@/app/actions/code-reviews";
import { CodeReviewsClient } from "./reviews-client";

export const metadata: Metadata = {
  title: "Live PR & Code Review Simulation Arena | CareerPilot",
  description:
    "Practice Staff-level Pull Request review interview rounds: catch production blockers, calibrate [Blocker] vs [Nit] feedback, and get graded on mentorship tone.",
};

export default async function CodeReviewsPage() {
  const overview = await getCodeReviewsOverviewAction();

  return (
    <CodeReviewsClient
      initialSims={overview.sims || []}
      initialCreditBalance={overview.creditBalance ?? 50}
    />
  );
}
