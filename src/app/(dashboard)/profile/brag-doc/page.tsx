import { Metadata } from "next";
import { getBragDocOverviewAction } from "@/app/actions/brag-doc";
import { BragDocClient } from "./brag-doc-client";

export const metadata: Metadata = {
  title: "Engineering Brag Doc & Quantified Impact Vault | CareerPilot",
  description:
    "Transform raw shipped work logs into Google XYZ resume bullets, Staff promo packet blurbs, 30s spoken hooks, and scope-calibrated metric gap audits.",
};

export default async function BragDocPage() {
  const overview = await getBragDocOverviewAction();

  return (
    <BragDocClient
      initialEntries={overview.entries || []}
      experienceSeeds={overview.experienceSeeds || []}
      initialCreditBalance={overview.creditBalance ?? 50}
    />
  );
}
