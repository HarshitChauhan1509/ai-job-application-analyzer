import { Metadata } from "next";
import { getIncidentPostMortemsOverviewAction } from "@/app/actions/incident-postmortem";
import { PostMortemClient } from "./postmortem-client";

export const metadata: Metadata = {
  title: "SEV-1 Incident Post-Mortem & RCA Arena | CareerPilot",
  description:
    "Practice blameless Staff SRE / Backend outage post-mortem rounds: trace timestamped timelines, isolate systemic root causes, and design automated guardrails.",
};

export default async function IncidentPostMortemPage() {
  const overview = await getIncidentPostMortemsOverviewAction();

  return (
    <PostMortemClient
      initialSims={overview.sims || []}
      initialCreditBalance={overview.creditBalance ?? 50}
    />
  );
}
