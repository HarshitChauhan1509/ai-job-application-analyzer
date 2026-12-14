import { Metadata } from "next";
import { getRadarOverviewAction } from "@/app/actions/radar";
import { RadarClient } from "./radar-client";

export const metadata: Metadata = {
  title: "Target Company Radar & Dream-Role Watchlist | CareerPilot",
  description:
    "Track dream target companies, aggregate cross-module warm contacts and pitch readiness, synthesize backchannel entry wedges, and promote targets straight to your pipeline.",
};

export default async function TargetRadarPage() {
  const overview = await getRadarOverviewAction();

  return (
    <RadarClient
      initialCompanies={overview.companies || []}
      initialCreditBalance={overview.creditBalance ?? 50}
    />
  );
}
