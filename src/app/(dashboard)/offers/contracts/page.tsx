import { Metadata } from "next";
import { getContractAuditsOverviewAction } from "@/app/actions/contract-audit";
import { ContractsClient } from "./contracts-client";

export const metadata: Metadata = {
  title: "Offer Terms, Equity & Contract Redline Auditor | CareerPilot",
  description:
    "Scan offer letters, ISO/RSU equity terms, 90-day exercise windows, sign-on clawbacks, and PIIA IP clauses for costly traps and draft polite redline emails.",
};

export default async function OfferContractsPage() {
  const overview = await getContractAuditsOverviewAction();

  return (
    <ContractsClient
      initialAudits={overview.audits || []}
      loggedOffers={overview.loggedOffers || []}
      initialCreditBalance={overview.creditBalance ?? 50}
    />
  );
}
