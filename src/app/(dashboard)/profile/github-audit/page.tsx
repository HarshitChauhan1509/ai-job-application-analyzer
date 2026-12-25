import { Metadata } from "next";
import { getGitHubAuditsOverviewAction } from "@/app/actions/github-audit";
import { GitHubAuditClient } from "./github-audit-client";

export const metadata: Metadata = {
  title: "GitHub Proof-of-Work & Repo Auditor | CareerPilot",
  description:
    "Audit pinned GitHub repositories from a CTO/VP perspective: replace toy-repo signals with benchmarks, tradeoffs, rewritten README hero Markdown, and 2-min demo scripts.",
};

export default async function GitHubRepoAuditPage() {
  const overview = await getGitHubAuditsOverviewAction();

  return (
    <GitHubAuditClient
      initialAudits={overview.audits || []}
      pinnedOptions={overview.pinnedOptions || []}
      initialCreditBalance={overview.creditBalance ?? 50}
    />
  );
}
