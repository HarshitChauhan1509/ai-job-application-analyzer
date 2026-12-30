import { Metadata } from "next";
import { getEquityWaterfallOverviewAction } from "@/app/actions/equity-waterfall";
import { EquityClient } from "./equity-client";

export const metadata: Metadata = {
  title: "Startup Equity, 409A & Exit Waterfall Simulator | CareerPilot",
  description:
    "Model ISO/NSO/RSU net after-tax proceeds across liquidation preference stacks, future dilution, ISO AMT exposure, 90-day PTEW traps, and Section 1202 QSBS.",
};

export default async function OfferEquityPage() {
  const overview = await getEquityWaterfallOverviewAction();

  return (
    <EquityClient
      initialSims={overview.sims || []}
      loggedOffers={overview.loggedOffers || []}
      initialCreditBalance={overview.creditBalance ?? 50}
    />
  );
}
