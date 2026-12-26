import { Metadata } from "next";
import { getJobDecodesOverviewAction } from "@/app/actions/job-decoder";
import { JobDecoderClient } from "./decoder-client";

export const metadata: Metadata = {
  title: "Job Description Red-Flag & Hidden-Signal Decoder | CareerPilot",
  description:
    "Decode coded job description euphemisms, unicorn wishlist traps, unstated leveling mismatches, and generate high-agency HM screen verification questions.",
};

export default async function JobDecoderPage({
  searchParams,
}: {
  searchParams?: Promise<{ jobId?: string }>;
}) {
  const resolvedParams = searchParams ? await searchParams : undefined;
  const overview = await getJobDecodesOverviewAction();

  return (
    <JobDecoderClient
      initialDecodes={overview.decodes || []}
      savedJobs={overview.savedJobs || []}
      initialCreditBalance={overview.creditBalance ?? 50}
      initialJobId={resolvedParams?.jobId}
    />
  );
}
