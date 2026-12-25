"use server";

import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import {
  getOrCreateUserCredit,
  hasEnoughCredits,
  deductCredits,
  CREDIT_COSTS,
} from "@/lib/credits";
import {
  GITHUB_AUDIT_PRESETS,
  GitHubAuditReport,
  GitHubAuditRoleTier,
  auditGitHubRepositoryProof,
} from "@/lib/ai/github-auditor";
import { GitHubRepoItem } from "@/lib/github";

export interface GitHubRepoAuditItem {
  id: string;
  repoFullName: string;
  repoUrl: string | null;
  targetRoleTier: string;
  readmeSnippet: string;
  signalScore: number;
  verdictLabel: string;
  report: GitHubAuditReport;
  createdAt: string;
  updatedAt: string;
}

export interface PinnedRepoImportOption {
  fullName: string;
  url: string;
  formattedSummary: string;
}

function serializeGitHubAudit(record: {
  id: string;
  repoFullName: string;
  repoUrl: string | null;
  targetRoleTier: string;
  readmeSnippet: string;
  signalScore: number;
  verdictLabel: string;
  reportJson: string;
  createdAt: Date;
  updatedAt: Date;
}): GitHubRepoAuditItem | null {
  try {
    return {
      id: record.id,
      repoFullName: record.repoFullName,
      repoUrl: record.repoUrl,
      targetRoleTier: record.targetRoleTier,
      readmeSnippet: record.readmeSnippet,
      signalScore: record.signalScore,
      verdictLabel: record.verdictLabel,
      report: JSON.parse(record.reportJson) as GitHubAuditReport,
      createdAt: record.createdAt.toISOString(),
      updatedAt: record.updatedAt.toISOString(),
    };
  } catch {
    return null;
  }
}

/**
 * Loads saved GitHub Proof-of-Work audits, pinned profile repos, and AI credit balance.
 */
export async function getGitHubAuditsOverviewAction(): Promise<{
  success: boolean;
  audits?: GitHubRepoAuditItem[];
  pinnedOptions?: PinnedRepoImportOption[];
  creditBalance: number;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return { success: false, error: "Unauthorized", creditBalance: 0 };
    }

    const [creditSummary, rawAudits, profile] = await Promise.all([
      getOrCreateUserCredit(user.id),
      prisma.gitHubRepoAudit.findMany({
        where: { userId: user.id },
        orderBy: { updatedAt: "desc" },
      }),
      prisma.profile.findUnique({
        where: { userId: user.id },
        select: { githubProjects: true },
      }),
    ]);

    const audits: GitHubRepoAuditItem[] = [];
    for (const r of rawAudits) {
      const item = serializeGitHubAudit(r);
      if (item) audits.push(item);
    }

    const pinnedOptions: PinnedRepoImportOption[] = [];
    if (profile?.githubProjects) {
      try {
        const parsed = JSON.parse(profile.githubProjects) as GitHubRepoItem[];
        if (Array.isArray(parsed)) {
          for (const repo of parsed.slice(0, 8)) {
            const topicsStr = repo.topics?.length ? `Topics: ${repo.topics.join(", ")}` : "";
            pinnedOptions.push({
              fullName: repo.fullName || repo.name,
              url: repo.url,
              formattedSummary: `# ${repo.name}\nLanguage: ${repo.language || "TypeScript"} • Stars: ${repo.stars}\nDescription: ${repo.description || "(no description set)"}\n${repo.homepage ? `Live Demo: ${repo.homepage}\n` : ""}${topicsStr}`.trim(),
            });
          }
        }
      } catch {}
    }

    return {
      success: true,
      audits,
      pinnedOptions,
      creditBalance: creditSummary.balance,
    };
  } catch (error) {
    console.error("Error loading GitHub repo audits:", error);
    return {
      success: false,
      error: "Failed to load GitHub repository audits",
      creditBalance: 0,
    };
  }
}

/**
 * Runs a recruiter/CTO audit on a GitHub repository & README draft (1 Credit).
 */
export async function runGitHubRepoAuditAction(params: {
  repoFullName: string;
  repoUrl?: string;
  targetRoleTier: GitHubAuditRoleTier;
  readmeSnippet: string;
}): Promise<{
  success: boolean;
  audit?: GitHubRepoAuditItem;
  creditBalance?: number;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) return { success: false, error: "Unauthorized" };

    const repoFullName = params.repoFullName.trim();
    const snippet = params.readmeSnippet.trim();
    if (repoFullName.length < 2) {
      return { success: false, error: "Please enter a repository name (e.g. user/project)." };
    }
    if (snippet.length < 25) {
      return {
        success: false,
        error: "Paste your README hero section, repo description, or architecture notes (25+ chars).",
      };
    }

    const cost = CREDIT_COSTS.GITHUB_REPO_AUDIT || 1;
    const creditCheck = await hasEnoughCredits(user.id, cost);
    if (!creditCheck.hasEnough) {
      return {
        success: false,
        error: `Insufficient AI credits (${creditCheck.currentBalance} left). Auditing a GitHub repository requires ${cost} credit.`,
        creditBalance: creditCheck.currentBalance,
      };
    }

    const report = await auditGitHubRepositoryProof({
      repoFullName,
      repoUrl: params.repoUrl?.trim() || undefined,
      targetRoleTier: params.targetRoleTier,
      readmeSnippet: snippet,
    });

    const deductRes = await deductCredits({
      userId: user.id,
      amount: cost,
      action: "GITHUB_REPO_AUDIT",
      description: `Audited GitHub proof-of-work (${repoFullName})`,
    });

    const record = await prisma.gitHubRepoAudit.create({
      data: {
        userId: user.id,
        repoFullName,
        repoUrl: params.repoUrl?.trim() || null,
        targetRoleTier: params.targetRoleTier,
        readmeSnippet: snippet,
        signalScore: report.signalScore,
        verdictLabel: report.verdictLabel,
        reportJson: JSON.stringify(report),
      },
    });

    revalidatePath("/profile/github-audit");
    return {
      success: true,
      audit: serializeGitHubAudit(record) || undefined,
      creditBalance: deductRes.balanceAfter ?? 0,
    };
  } catch (error) {
    console.error("Error auditing GitHub repository:", error);
    return { success: false, error: "Failed to run GitHub repository audit." };
  }
}

/**
 * Loads one of the curated 0-credit GitHub Repo Audit benchmarks.
 */
export async function loadPresetGitHubAuditAction(presetId: string): Promise<{
  success: boolean;
  audit?: GitHubRepoAuditItem;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) return { success: false, error: "Unauthorized" };

    const preset = GITHUB_AUDIT_PRESETS[presetId];
    if (!preset) return { success: false, error: "Unknown preset repository audit" };

    const record = await prisma.gitHubRepoAudit.create({
      data: {
        userId: user.id,
        repoFullName: preset.repoFullName,
        repoUrl: preset.repoUrl,
        targetRoleTier: preset.targetRoleTier,
        readmeSnippet: preset.readmeSnippet,
        signalScore: preset.report.signalScore,
        verdictLabel: preset.report.verdictLabel,
        reportJson: JSON.stringify(preset.report),
      },
    });

    revalidatePath("/profile/github-audit");
    return { success: true, audit: serializeGitHubAudit(record) || undefined };
  } catch (error) {
    console.error("Error loading GitHub audit preset:", error);
    return { success: false, error: "Failed to load preset repository audit." };
  }
}

/**
 * Deletes a saved GitHubRepoAudit.
 */
export async function deleteGitHubAuditAction(id: string): Promise<{
  success: boolean;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) return { success: false, error: "Unauthorized" };

    const existing = await prisma.gitHubRepoAudit.findUnique({ where: { id } });
    if (!existing || existing.userId !== user.id) {
      return { success: false, error: "GitHub audit not found" };
    }

    await prisma.gitHubRepoAudit.delete({ where: { id } });
    revalidatePath("/profile/github-audit");
    return { success: true };
  } catch (error) {
    console.error("Error deleting GitHub audit:", error);
    return { success: false, error: "Failed to delete GitHub audit." };
  }
}
