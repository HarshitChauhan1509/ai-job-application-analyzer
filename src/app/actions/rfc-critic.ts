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
  critiqueArchitectureRfc,
  RFC_CRITIC_PRESETS,
  RfcCriticReport,
  RfcReviewerPersona,
  RfcScaleTier,
} from "@/lib/ai/rfc-critic";

export interface ArchitectureRfcReviewItem {
  id: string;
  title: string;
  reviewerPersona: string;
  targetScaleTier: string;
  rfcDraftText: string;
  rigorScore: number;
  approvalVerdict: string;
  report: RfcCriticReport;
  createdAt: string;
  updatedAt: string;
}

export interface RfcImportableSeed {
  id: string;
  sourceLabel: string;
  title: string;
  draftText: string;
}

function serializeRfcReview(record: {
  id: string;
  title: string;
  reviewerPersona: string;
  targetScaleTier: string;
  rfcDraftText: string;
  rigorScore: number;
  approvalVerdict: string;
  reportJson: string;
  createdAt: Date;
  updatedAt: Date;
}): ArchitectureRfcReviewItem | null {
  try {
    return {
      id: record.id,
      title: record.title,
      reviewerPersona: record.reviewerPersona,
      targetScaleTier: record.targetScaleTier,
      rfcDraftText: record.rfcDraftText,
      rigorScore: record.rigorScore,
      approvalVerdict: record.approvalVerdict,
      report: JSON.parse(record.reportJson) as RfcCriticReport,
      createdAt: record.createdAt.toISOString(),
      updatedAt: record.updatedAt.toISOString(),
    };
  } catch {
    return null;
  }
}

/**
 * Loads saved ArchitectureRfcReview items, importable Architect/CaseStudy seeds, and credit balance.
 */
export async function getRfcCriticOverviewAction(): Promise<{
  success: boolean;
  reviews?: ArchitectureRfcReviewItem[];
  importSeeds?: RfcImportableSeed[];
  creditBalance: number;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return { success: false, error: "Unauthorized", creditBalance: 0 };
    }

    const [creditSummary, rawReviews, assignments, studies] = await Promise.all([
      getOrCreateUserCredit(user.id),
      prisma.architectureRfcReview.findMany({
        where: { userId: user.id },
        orderBy: { updatedAt: "desc" },
      }),
      prisma.technicalAssignment.findMany({
        where: { userId: user.id },
        select: {
          id: true,
          title: true,
          company: true,
          techStack: true,
          prompt: true,
        },
        take: 4,
        orderBy: { updatedAt: "desc" },
      }),
      prisma.technicalCaseStudy.findMany({
        where: { userId: user.id },
        select: {
          id: true,
          title: true,
          problemStatement: true,
          architectureSummary: true,
          lessonsAndNextScale: true,
        },
        take: 4,
        orderBy: { updatedAt: "desc" },
      }),
    ]);

    const reviews: ArchitectureRfcReviewItem[] = [];
    for (const r of rawReviews) {
      const item = serializeRfcReview(r);
      if (item) reviews.push(item);
    }

    const importSeeds: RfcImportableSeed[] = [
      ...assignments.map((a) => ({
        id: `assign-${a.id}`,
        sourceLabel: `Take-Home (${a.company})`,
        title: `RFC: ${a.title}`,
        draftText: `Problem / Assignment:\n${a.prompt}\n\nProposed Stack: ${a.techStack || "TypeScript / Postgres / Redis"}`,
      })),
      ...studies.map((s) => ({
        id: `study-${s.id}`,
        sourceLabel: "Case Study",
        title: `RFC: ${s.title}`,
        draftText: `Problem:\n${s.problemStatement}\n\nArchitecture:\n${s.architectureSummary}\n\nNext-Scale Tradeoffs:\n${s.lessonsAndNextScale}`,
      })),
    ];

    return {
      success: true,
      reviews,
      importSeeds,
      creditBalance: creditSummary.balance,
    };
  } catch (error) {
    console.error("Error loading RFC critic overview:", error);
    return {
      success: false,
      error: "Failed to load RFC critiques",
      creditBalance: 0,
    };
  }
}

/**
 * Audits an engineering RFC / Design Doc through an adversarial Principal Engineer lens (1 Credit).
 */
export async function runRfcCritiqueAction(params: {
  title: string;
  reviewerPersona: RfcReviewerPersona;
  targetScaleTier: RfcScaleTier;
  rfcDraftText: string;
}): Promise<{
  success: boolean;
  review?: ArchitectureRfcReviewItem;
  creditBalance?: number;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) return { success: false, error: "Unauthorized" };

    const rfcDraftText = params.rfcDraftText.trim();
    if (rfcDraftText.length < 40) {
      return {
        success: false,
        error: "Please enter at least 40 characters of architecture notes or RFC text to review.",
      };
    }

    const title = params.title.trim() || "Engineering Design RFC";

    const cost = CREDIT_COSTS.RFC_CRITIC || 1;
    const creditCheck = await hasEnoughCredits(user.id, cost);
    if (!creditCheck.hasEnough) {
      return {
        success: false,
        error: `Insufficient AI credits (${creditCheck.currentBalance} left). Running a Staff RFC Critique requires ${cost} credit.`,
        creditBalance: creditCheck.currentBalance,
      };
    }

    const report = await critiqueArchitectureRfc({
      title,
      reviewerPersona: params.reviewerPersona,
      targetScaleTier: params.targetScaleTier,
      rfcDraftText,
    });

    const deductRes = await deductCredits({
      userId: user.id,
      amount: cost,
      action: "RFC_CRITIC",
      description: `Critiqued RFC (${title} — ${params.reviewerPersona})`,
    });

    const record = await prisma.architectureRfcReview.create({
      data: {
        userId: user.id,
        title,
        reviewerPersona: params.reviewerPersona,
        targetScaleTier: params.targetScaleTier,
        rfcDraftText,
        rigorScore: report.rigorScore,
        approvalVerdict: report.approvalVerdict,
        reportJson: JSON.stringify(report),
      },
    });

    revalidatePath("/architect/rfc-critic");
    return {
      success: true,
      review: serializeRfcReview(record) || undefined,
      creditBalance: deductRes.balanceAfter ?? 0,
    };
  } catch (error) {
    console.error("Error critiquing RFC:", error);
    return { success: false, error: "Failed to run Staff RFC critique." };
  }
}

/**
 * Loads one of the curated 0-credit benchmark RFC critiques.
 */
export async function loadPresetRfcCritiqueAction(presetId: string): Promise<{
  success: boolean;
  review?: ArchitectureRfcReviewItem;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) return { success: false, error: "Unauthorized" };

    const preset = RFC_CRITIC_PRESETS[presetId];
    if (!preset) return { success: false, error: "Unknown preset RFC review" };

    const record = await prisma.architectureRfcReview.create({
      data: {
        userId: user.id,
        title: preset.title,
        reviewerPersona: preset.reviewerPersona,
        targetScaleTier: preset.targetScaleTier,
        rfcDraftText: preset.rfcDraftText,
        rigorScore: preset.report.rigorScore,
        approvalVerdict: preset.report.approvalVerdict,
        reportJson: JSON.stringify(preset.report),
      },
    });

    revalidatePath("/architect/rfc-critic");
    return { success: true, review: serializeRfcReview(record) || undefined };
  } catch (error) {
    console.error("Error loading RFC preset:", error);
    return { success: false, error: "Failed to load preset RFC review." };
  }
}

/**
 * Deletes a saved ArchitectureRfcReview record.
 */
export async function deleteRfcCritiqueAction(id: string): Promise<{
  success: boolean;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) return { success: false, error: "Unauthorized" };

    const existing = await prisma.architectureRfcReview.findUnique({ where: { id } });
    if (!existing || existing.userId !== user.id) {
      return { success: false, error: "RFC critique not found" };
    }

    await prisma.architectureRfcReview.delete({ where: { id } });
    revalidatePath("/architect/rfc-critic");
    return { success: true };
  } catch (error) {
    console.error("Error deleting RFC critique:", error);
    return { success: false, error: "Failed to delete RFC critique." };
  }
}
