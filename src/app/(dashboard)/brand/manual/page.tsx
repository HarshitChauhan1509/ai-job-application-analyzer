import { Metadata } from "next";
import { getOperatingManualsOverviewAction } from "@/app/actions/manual";
import { OperatingManualClient } from "./manual-client";

export const metadata: Metadata = {
  title: 'Executive "Work-With-Me" Operating Manual | CareerPilot',
  description:
    "Create a candid engineering User Manual / README detailing your communication protocols, RFC/PR review bar, feedback norms, and 30-day onboarding guide.",
};

export default async function OperatingManualPage() {
  const overview = await getOperatingManualsOverviewAction();

  return (
    <OperatingManualClient
      initialManuals={overview.manuals || []}
      portfolioUsername={overview.portfolioUsername || null}
      initialCreditBalance={overview.creditBalance ?? 50}
    />
  );
}
