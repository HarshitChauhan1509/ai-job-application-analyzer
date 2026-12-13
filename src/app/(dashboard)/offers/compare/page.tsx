import { Metadata } from "next";
import { getOfferComparisonOverviewAction } from "@/app/actions/offer-compare";
import { CompareClient } from "./compare-client";

export const metadata: Metadata = {
  title: "Multi-Offer Decision Matrix & Equity Risk Comparator | CareerPilot",
  description:
    "Compare competing offers across liquid cash, 0.25x/1x/3x 4-year equity scenarios, weighted priorities, and AI competing-offer leverage scripts.",
};

export default async function CompareOffersPage() {
  const overview = await getOfferComparisonOverviewAction();

  return (
    <CompareClient
      initialComparisons={overview.comparisons || []}
      loggedOfferEntries={overview.loggedOfferEntries || []}
      initialCreditBalance={overview.creditBalance ?? 50}
    />
  );
}
