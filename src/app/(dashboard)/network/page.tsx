import { Metadata } from "next";
import { getNetworkOverviewAction } from "@/app/actions/network";
import { NetworkClient } from "./network-client";

export const metadata: Metadata = {
  title: "Warm Networking & Referral CRM | CareerPilot",
  description:
    "Track warm contacts, alumni, and hiring leads, synthesize relationship-calibrated referral pitches, forwardable blurbs, and 15-minute coffee chat agendas.",
};

export default async function NetworkPage({
  searchParams,
}: {
  searchParams?: Promise<{ company?: string; applicationId?: string }>;
}) {
  const resolvedParams = searchParams ? await searchParams : undefined;
  const overview = await getNetworkOverviewAction();

  return (
    <NetworkClient
      initialContacts={overview.contacts || []}
      applications={overview.applications || []}
      initialCreditBalance={overview.creditBalance ?? 50}
      hasConnectedGmail={overview.hasConnectedGmail ?? false}
      portfolioUrl={overview.portfolioUrl || null}
      initialCompanyFilter={resolvedParams?.company}
      initialApplicationId={resolvedParams?.applicationId}
    />
  );
}
