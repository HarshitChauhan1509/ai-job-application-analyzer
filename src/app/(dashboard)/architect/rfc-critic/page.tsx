import { Metadata } from "next";
import { getRfcCriticOverviewAction } from "@/app/actions/rfc-critic";
import { RfcCriticClient } from "./rfc-critic-client";

export const metadata: Metadata = {
  title: "AI Staff RFC & Design-Doc Critic | CareerPilot",
  description:
    "Audit engineering RFCs and architecture proposals for dual-write races, missing backfill/rollback plans, FinOps over-engineering, and L7 review defense Q&A.",
};

export default async function RfcCriticPage() {
  const overview = await getRfcCriticOverviewAction();

  return (
    <RfcCriticClient
      initialReviews={overview.reviews || []}
      importSeeds={overview.importSeeds || []}
      initialCreditBalance={overview.creditBalance ?? 50}
    />
  );
}
