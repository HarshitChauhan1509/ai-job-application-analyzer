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
  LEVELING_PRESETS,
  LevelingAuditReport,
  LevelingDossierSignals,
  TargetEngineeringLevel,
  generateLevelingAuditReport,
} from "@/lib/ai/leveling-generator";

export interface LevelingAuditItem {
  id: string;
  targetLevel: string;
  calibratedLevel: string;
  readinessScore: number;
  report: LevelingAuditReport;
  createdAt: string;
  updatedAt: string;
}

async function gatherUserDossierSignals(userId: string): Promise<LevelingDossierSignals> {
  const [profile, primaryResume, stories, studies, drills] = await Promise.all([
    prisma.profile.findUnique({
      where: { userId },
      select: { headline: true, experience: true },
    }),
    prisma.resume.findFirst({
      where: { userId },
      orderBy: [{ isPrimary: "desc" }, { updatedAt: "desc" }],
      select: { tags: true },
    }),
    prisma.behavioralStory.findMany({
      where: { userId },
      select: { competency: true, staffLevelScore: true },
    }),
    prisma.technicalCaseStudy.findMany({
      where: { userId },
      select: { isPublished: true },
    }),
    prisma.technicalDrillAttempt.findMany({
      where: { userId },
      select: { score: true },
    }),
  ]);

  let expItems: { title?: string; company?: string }[] = [];
  if (profile?.experience) {
    try {
      const parsed = JSON.parse(profile.experience);
      if (Array.isArray(parsed)) expItems = parsed;
    } catch {}
  }

  let resumeKeywordsCount = 0;
  if (primaryResume?.tags) {
    try {
      const tags = JSON.parse(primaryResume.tags);
      if (Array.isArray(tags)) resumeKeywordsCount = tags.length;
    } catch {}
  }

  const scoredStories = stories.filter((s) => typeof s.staffLevelScore === "number");
  const avgStoryScore =
    scoredStories.length > 0
      ? Math.round(
          scoredStories.reduce((sum, s) => sum + (s.staffLevelScore || 0), 0) /
            scoredStories.length
        )
      : null;

  const scoredDrills = drills.filter((d) => typeof d.score === "number");
  const avgDrillScore =
    scoredDrills.length > 0
      ? Math.round(
          scoredDrills.reduce((sum, d) => sum + (d.score || 0), 0) / scoredDrills.length
        )
      : null;

  const competenciesSet = new Set(stories.map((s) => s.competency));

  return {
    candidateHeadline: profile?.headline || null,
    experienceCount: expItems.length,
    experienceSummary: expItems
      .slice(0, 5)
      .map((e) => `${e.title || "Engineer"} at ${e.company || "Company"}`),
    storiesCount: stories.length,
    avgStoryScore,
    storyCompetenciesCovered: Array.from(competenciesSet),
    caseStudiesCount: studies.length,
    publishedStudiesCount: studies.filter((s) => s.isPublished).length,
    drillsCount: drills.length,
    avgDrillScore,
    resumeKeywordsCount,
  };
}

function serializeAudit(record: {
  id: string;
  targetLevel: string;
  calibratedLevel: string;
  readinessScore: number;
  auditJson: string;
  createdAt: Date;
  updatedAt: Date;
}): LevelingAuditItem | null {
  try {
    return {
      id: record.id,
      targetLevel: record.targetLevel,
      calibratedLevel: record.calibratedLevel,
      readinessScore: record.readinessScore,
      report: JSON.parse(record.auditJson) as LevelingAuditReport,
      createdAt: record.createdAt.toISOString(),
      updatedAt: record.updatedAt.toISOString(),
    };
  } catch {
    return null;
  }
}

/**
 * Loads saved Leveling Audits, live cross-module dossier counts, and AI credit balance.
 */
export async function getLevelingOverviewAction(): Promise<{
  success: boolean;
  audits?: LevelingAuditItem[];
  signals?: LevelingDossierSignals;
  creditBalance: number;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return { success: false, error: "Unauthorized", creditBalance: 0 };
    }

    const [creditSummary, rawAudits, signals] = await Promise.all([
      getOrCreateUserCredit(user.id),
      prisma.levelingAudit.findMany({
        where: { userId: user.id },
        orderBy: { updatedAt: "desc" },
      }),
      gatherUserDossierSignals(user.id),
    ]);

    const audits: LevelingAuditItem[] = [];
    for (const r of rawAudits) {
      const item = serializeAudit(r);
      if (item) audits.push(item);
    }

    return {
      success: true,
      audits,
      signals,
      creditBalance: creditSummary.balance,
    };
  } catch (error) {
    console.error("Error loading leveling overview:", error);
    return {
      success: false,
      error: "Failed to load leveling calibration dashboard",
      creditBalance: 0,
    };
  }
}

/**
 * Evaluates user's real CareerPilot proof dossier against L5/L6/L7/M1 calibration bars (1 Credit).
 */
export async function runLevelingCalibrationAction(params: {
  targetLevel: TargetEngineeringLevel;
  extraContext?: string;
}): Promise<{
  success: boolean;
  audit?: LevelingAuditItem;
  creditBalance?: number;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) return { success: false, error: "Unauthorized" };

    const cost = CREDIT_COSTS.LEVELING_AUDIT || 1;
    const creditCheck = await hasEnoughCredits(user.id, cost);
    if (!creditCheck.hasEnough) {
      return {
        success: false,
        error: `Insufficient AI credits (${creditCheck.currentBalance} left). Running a Leveling Calibration Audit requires ${cost} credit.`,
        creditBalance: creditCheck.currentBalance,
      };
    }

    const signals = await gatherUserDossierSignals(user.id);
    const report = await generateLevelingAuditReport({
      targetLevel: params.targetLevel,
      signals,
      extraContext: params.extraContext,
    });

    const deductRes = await deductCredits({
      userId: user.id,
      amount: cost,
      action: "LEVELING_AUDIT",
      description: `Ran Leveling Calibration Audit for ${params.targetLevel}`,
    });

    const record = await prisma.levelingAudit.create({
      data: {
        userId: user.id,
        targetLevel: params.targetLevel,
        calibratedLevel: report.calibratedLevel,
        readinessScore: report.readinessScore,
        auditJson: JSON.stringify(report),
      },
    });

    revalidatePath("/leveling");

    return {
      success: true,
      audit: serializeAudit(record) || undefined,
      creditBalance: deductRes.balanceAfter ?? 0,
    };
  } catch (error) {
    console.error("Error running leveling calibration:", error);
    return { success: false, error: "Failed to run leveling calibration audit." };
  }
}

/**
 * Loads one of the curated Leveling Benchmark preset audits (0 credits).
 */
export async function loadPresetLevelingAuditAction(presetId: string): Promise<{
  success: boolean;
  audit?: LevelingAuditItem;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) return { success: false, error: "Unauthorized" };

    const preset = LEVELING_PRESETS[presetId];
    if (!preset) return { success: false, error: "Unknown preset audit" };

    const record = await prisma.levelingAudit.create({
      data: {
        userId: user.id,
        targetLevel: preset.report.targetLevel,
        calibratedLevel: preset.report.calibratedLevel,
        readinessScore: preset.report.readinessScore,
        auditJson: JSON.stringify(preset.report),
      },
    });

    revalidatePath("/leveling");
    return { success: true, audit: serializeAudit(record) || undefined };
  } catch (error) {
    console.error("Error loading preset leveling audit:", error);
    return { success: false, error: "Failed to load benchmark audit." };
  }
}

/**
 * Deletes a saved Leveling Audit.
 */
export async function deleteLevelingAuditAction(id: string): Promise<{
  success: boolean;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) return { success: false, error: "Unauthorized" };

    const existing = await prisma.levelingAudit.findUnique({ where: { id } });
    if (!existing || existing.userId !== user.id) {
      return { success: false, error: "Audit not found" };
    }

    await prisma.levelingAudit.delete({ where: { id } });
    revalidatePath("/leveling");
    return { success: true };
  } catch (error) {
    console.error("Error deleting leveling audit:", error);
    return { success: false, error: "Failed to delete leveling audit." };
  }
}
