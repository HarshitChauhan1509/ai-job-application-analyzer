import { Metadata } from "next";
import { getLevelingOverviewAction } from "@/app/actions/leveling";
import { LevelingClient } from "./leveling-client";

export const metadata: Metadata = {
  title: "Engineering Leveling Calibration & Risk Audit | CareerPilot",
  description:
    "Audit your STAR stories, RFC case studies, experience timeline, and technical drills against L5 Senior, L6 Staff, L7 Principal, and EM hiring committee rubrics.",
};

export default async function LevelingAuditPage() {
  const overview = await getLevelingOverviewAction();

  return (
    <LevelingClient
      initialAudits={overview.audits || []}
      initialSignals={
        overview.signals || {
          candidateHeadline: null,
          experienceCount: 0,
          experienceSummary: [],
          storiesCount: 0,
          avgStoryScore: null,
          storyCompetenciesCovered: [],
          caseStudiesCount: 0,
          publishedStudiesCount: 0,
          drillsCount: 0,
          avgDrillScore: null,
          resumeKeywordsCount: 0,
        }
      }
      initialCreditBalance={overview.creditBalance ?? 50}
    />
  );
}
