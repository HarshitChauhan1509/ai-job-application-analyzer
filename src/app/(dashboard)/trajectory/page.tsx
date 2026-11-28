import { Metadata } from "next";
import { getUserCareerTrajectoryAction } from "@/app/actions/trajectory";
import { TrajectoryClient } from "./trajectory-client";

export const metadata: Metadata = {
  title: "AI Career Trajectory & Skill Gap Roadmapper | CareerPilot",
  description:
    "Model your career pathway to Staff Systems Architect, Founding Engineer, or AI Platform Lead with an actionable 4-quarter proof-of-work milestone roadmap.",
};

export default async function TrajectoryPage() {
  const result = await getUserCareerTrajectoryAction();

  return (
    <TrajectoryClient
      initialTrajectory={result.trajectory || null}
      savedRecord={result.savedRecord || null}
      initialCreditBalance={result.creditBalance ?? 50}
      profileSummary={result.profileSummary}
    />
  );
}
