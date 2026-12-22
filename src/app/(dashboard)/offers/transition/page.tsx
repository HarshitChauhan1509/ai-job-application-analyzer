import { Metadata } from "next";
import { getTransitionKitsOverviewAction } from "@/app/actions/transition";
import { TransitionClient } from "./transition-client";

export const metadata: Metadata = {
  title: "Offer Acceptance, Counter-Offer Shield & Resignation Kit | CareerPilot",
  description:
    "Lock in accepted offers, defend against current-employer counter-offers, decline runner-up teams with zero burned bridges, and track your handover checklist.",
};

export default async function OfferTransitionPage({
  searchParams,
}: {
  searchParams?: Promise<{ offerId?: string }>;
}) {
  const resolvedParams = searchParams ? await searchParams : undefined;
  const overview = await getTransitionKitsOverviewAction();

  return (
    <TransitionClient
      initialKits={overview.kits || []}
      loggedOffers={overview.loggedOffers || []}
      initialCreditBalance={overview.creditBalance ?? 50}
      initialOfferId={resolvedParams?.offerId}
    />
  );
}
