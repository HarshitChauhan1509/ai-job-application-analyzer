import { Metadata } from "next";
import { getCapacityEstimatesOverviewAction } from "@/app/actions/capacity";
import { CapacityEstimatorClient } from "./estimator-client";

export const metadata: Metadata = {
  title: "System Design Capacity & Scale Estimator | CareerPilot",
  description:
    "Compute back-of-the-envelope QPS, peak write concurrency, 5-year storage footprint, Redis cache sizing, shards, and Staff-level bottleneck mitigations.",
};

export default async function CapacityEstimatorPage() {
  const overview = await getCapacityEstimatesOverviewAction();

  return (
    <CapacityEstimatorClient
      initialEstimates={overview.estimates || []}
      initialCreditBalance={overview.creditBalance ?? 50}
    />
  );
}
