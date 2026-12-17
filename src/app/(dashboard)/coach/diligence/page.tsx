import { Metadata } from "next";
import { getDiligenceOverviewAction } from "@/app/actions/diligence";
import { DiligenceClient } from "./diligence-client";

export const metadata: Metadata = {
  title: "Reverse-Interview & Culture Due Diligence | CareerPilot",
  description:
    "Detect organizational churn, on-call burnout, promo freezes, and equity traps with AI-synthesized reverse-interview questions and org health scorecards.",
};

interface DiligencePageProps {
  searchParams: Promise<{
    company?: string;
    role?: string;
    applicationId?: string;
  }>;
}

export default async function CompanyDiligencePage({
  searchParams,
}: DiligencePageProps) {
  const [overview, params] = await Promise.all([
    getDiligenceOverviewAction(),
    searchParams,
  ]);

  return (
    <DiligenceClient
      initialAudits={overview.audits || []}
      initialApplications={overview.applications || []}
      initialCreditBalance={overview.creditBalance ?? 50}
      prefillCompany={params.company}
      prefillRole={params.role}
      prefillApplicationId={params.applicationId}
    />
  );
}
