import { Metadata } from "next";
import { getOutreachAuditsOverviewAction } from "@/app/actions/outreach-audit";
import { OutreachAuditorClient } from "./auditor-client";

export const metadata: Metadata = {
  title: "Cold Outreach & Referral Stress-Tester | CareerPilot",
  description:
    "Audit LinkedIn DMs, cold emails, founder notes, and referral asks for passive filler, wall-of-text friction, and missing proof — get 3 high-reply rewrites.",
};

export default async function OutreachAuditorPage({
  searchParams,
}: {
  searchParams?: Promise<{ contactId?: string }>;
}) {
  const resolvedParams = searchParams ? await searchParams : undefined;
  const overview = await getOutreachAuditsOverviewAction();

  return (
    <OutreachAuditorClient
      initialAudits={overview.audits || []}
      contactOptions={overview.contactOptions || []}
      initialCreditBalance={overview.creditBalance ?? 50}
      initialContactId={resolvedParams?.contactId}
    />
  );
}
