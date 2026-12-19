import { Metadata } from "next";
import { getEyeScansOverviewAction } from "@/app/actions/eye-scan";
import { AuditClient } from "./audit-client";

export const metadata: Metadata = {
  title: "6-Second Recruiter Eye-Scan & Resume Auditor | CareerPilot",
  description:
    "Simulate a senior recruiter's 6-second skim above the fold, detect rejection triggers, purge cliché buzzwords, and rewrite your resume top-third.",
};

export default async function ResumeEyeScanPage() {
  const overview = await getEyeScansOverviewAction();

  return (
    <AuditClient
      initialScans={overview.scans || []}
      tailoredOptions={overview.tailoredOptions || []}
      initialCreditBalance={overview.creditBalance ?? 50}
    />
  );
}
