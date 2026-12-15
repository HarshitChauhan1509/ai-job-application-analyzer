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
  SPRINT_THEMES,
  SprintActualMetrics,
  SprintCommitmentItem,
  SprintFocusTheme,
  SprintRetroVerdict,
  generateSprintCoachingRetro,
} from "@/lib/ai/sprint-generator";

export interface SearchSprintItem {
  id: string;
  weekLabel: string;
  focusTheme: string;
  targetApps: number;
  targetOutreach: number;
  targetPractice: number;
  targetArtifacts: number;
  commitments: SprintCommitmentItem[];
  retro: SprintRetroVerdict | null;
  status: string;
  startDate: string;
  createdAt: string;
  updatedAt: string;
}

async function computeRollingActuals(
  userId: string,
  sinceDate: Date
): Promise<SprintActualMetrics> {
  const [
    actualApps,
    actualOutreach,
    drillsCount,
    sessionsCount,
    storiesCount,
    studiesCount,
    tailoredCount,
    overdueFollowUps,
    activeInterviewsCount,
    watchedTier1Count,
  ] = await Promise.all([
    prisma.application.count({
      where: { userId, createdAt: { gte: sinceDate } },
    }),
    prisma.networkContact.count({
      where: { userId, updatedAt: { gte: sinceDate } },
    }),
    prisma.technicalDrillAttempt.count({
      where: { userId, updatedAt: { gte: sinceDate } },
    }),
    prisma.interviewSession.count({
      where: { userId, createdAt: { gte: sinceDate } },
    }),
    prisma.behavioralStory.count({
      where: { userId, updatedAt: { gte: sinceDate } },
    }),
    prisma.technicalCaseStudy.count({
      where: { userId, updatedAt: { gte: sinceDate } },
    }),
    prisma.tailoredResume.count({
      where: { userId, createdAt: { gte: sinceDate } },
    }),
    prisma.application.count({
      where: {
        userId,
        OR: [
          { followUpStatus: "OVERDUE" },
          { followUpStatus: "SCHEDULED", followUpDueAt: { lt: new Date() } },
        ],
      },
    }),
    prisma.application.count({
      where: { userId, status: { in: ["SCREENING", "INTERVIEW"] } },
    }),
    prisma.targetCompany.count({
      where: { userId, tier: "TIER_1_DREAM" },
    }),
  ]);

  return {
    actualApps,
    actualOutreach,
    actualPractice: drillsCount + sessionsCount,
    actualArtifacts: storiesCount + studiesCount + tailoredCount,
    overdueFollowUps,
    activeInterviewsCount,
    watchedTier1Count,
  };
}

function serializeSprint(record: {
  id: string;
  weekLabel: string;
  focusTheme: string;
  targetApps: number;
  targetOutreach: number;
  targetPractice: number;
  targetArtifacts: number;
  commitmentsJson: string;
  retroJson: string | null;
  status: string;
  startDate: Date;
  createdAt: Date;
  updatedAt: Date;
}): SearchSprintItem {
  let commitments: SprintCommitmentItem[] = [];
  let retro: SprintRetroVerdict | null = null;
  try {
    commitments = JSON.parse(record.commitmentsJson);
  } catch {}
  if (record.retroJson) {
    try {
      retro = JSON.parse(record.retroJson) as SprintRetroVerdict;
    } catch {}
  }

  return {
    id: record.id,
    weekLabel: record.weekLabel,
    focusTheme: record.focusTheme,
    targetApps: record.targetApps,
    targetOutreach: record.targetOutreach,
    targetPractice: record.targetPractice,
    targetArtifacts: record.targetArtifacts,
    commitments,
    retro,
    status: record.status,
    startDate: record.startDate.toISOString(),
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}

/**
 * Loads user's Search Sprints alongside live 7-day rolling execution metrics from PostgreSQL.
 */
export async function getSprintsOverviewAction(): Promise<{
  success: boolean;
  sprints?: SearchSprintItem[];
  actuals?: SprintActualMetrics;
  creditBalance: number;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return { success: false, error: "Unauthorized", creditBalance: 0 };
    }

    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const [creditSummary, rawSprints, actuals] = await Promise.all([
      getOrCreateUserCredit(user.id),
      prisma.searchSprint.findMany({
        where: { userId: user.id },
        orderBy: [{ status: "asc" }, { startDate: "desc" }],
      }),
      computeRollingActuals(user.id, sevenDaysAgo),
    ]);

    return {
      success: true,
      sprints: rawSprints.map(serializeSprint),
      actuals,
      creditBalance: creditSummary.balance,
    };
  } catch (error) {
    console.error("Error loading search sprints overview:", error);
    return {
      success: false,
      error: "Failed to load weekly search sprints",
      creditBalance: 0,
    };
  }
}

/**
 * Launches a new Weekly Search Sprint (0 credits to initialize targets & commitments).
 */
export async function createSearchSprintAction(params: {
  weekLabel: string;
  focusTheme: SprintFocusTheme;
  targetApps: number;
  targetOutreach: number;
  targetPractice: number;
  targetArtifacts: number;
}): Promise<{
  success: boolean;
  sprint?: SearchSprintItem;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) return { success: false, error: "Unauthorized" };

    const weekLabel = params.weekLabel.trim() || "Current Weekly Sprint";
    const themeMeta =
      SPRINT_THEMES.find((t) => t.value === params.focusTheme) || SPRINT_THEMES[0];

    const record = await prisma.searchSprint.create({
      data: {
        userId: user.id,
        weekLabel,
        focusTheme: params.focusTheme,
        targetApps: Math.max(0, params.targetApps),
        targetOutreach: Math.max(0, params.targetOutreach),
        targetPractice: Math.max(0, params.targetPractice),
        targetArtifacts: Math.max(0, params.targetArtifacts),
        commitmentsJson: JSON.stringify(themeMeta.defaultCommitments),
        status: "ACTIVE",
        startDate: new Date(),
      },
    });

    revalidatePath("/sprints");
    return { success: true, sprint: serializeSprint(record) };
  } catch (error) {
    console.error("Error creating search sprint:", error);
    return { success: false, error: "Failed to create weekly search sprint." };
  }
}

/**
 * Toggles completion for a specific sprint commitment checklist item.
 */
export async function toggleSprintCommitmentAction(
  sprintId: string,
  commitmentId: string
): Promise<{
  success: boolean;
  commitments?: SprintCommitmentItem[];
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) return { success: false, error: "Unauthorized" };

    const existing = await prisma.searchSprint.findUnique({ where: { id: sprintId } });
    if (!existing || existing.userId !== user.id) {
      return { success: false, error: "Search sprint not found" };
    }

    let items: SprintCommitmentItem[] = [];
    try {
      items = JSON.parse(existing.commitmentsJson);
    } catch {}

    const updated = items.map((c) =>
      c.id === commitmentId ? { ...c, done: !c.done } : c
    );

    await prisma.searchSprint.update({
      where: { id: sprintId },
      data: { commitmentsJson: JSON.stringify(updated) },
    });

    revalidatePath("/sprints");
    return { success: true, commitments: updated };
  } catch (error) {
    console.error("Error toggling sprint commitment:", error);
    return { success: false, error: "Failed to update sprint commitment." };
  }
}

/**
 * Runs the AI Sprint Velocity Coach & Retro Verdict against real 7-day execution data (1 Credit).
 */
export async function generateSprintRetroAction(sprintId: string): Promise<{
  success: boolean;
  retro?: SprintRetroVerdict;
  actuals?: SprintActualMetrics;
  creditBalance?: number;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) return { success: false, error: "Unauthorized" };

    const existing = await prisma.searchSprint.findUnique({ where: { id: sprintId } });
    if (!existing || existing.userId !== user.id) {
      return { success: false, error: "Search sprint not found" };
    }

    const cost = CREDIT_COSTS.SEARCH_SPRINT || 1;
    const creditCheck = await hasEnoughCredits(user.id, cost);
    if (!creditCheck.hasEnough) {
      return {
        success: false,
        error: `Insufficient AI credits (${creditCheck.currentBalance} left). Running the AI Sprint Velocity Coach requires ${cost} credit.`,
        creditBalance: creditCheck.currentBalance,
      };
    }

    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const actuals = await computeRollingActuals(user.id, sevenDaysAgo);

    let commitments: SprintCommitmentItem[] = [];
    try {
      commitments = JSON.parse(existing.commitmentsJson);
    } catch {}

    const retro = await generateSprintCoachingRetro({
      weekLabel: existing.weekLabel,
      focusTheme: existing.focusTheme as SprintFocusTheme,
      targets: {
        targetApps: existing.targetApps,
        targetOutreach: existing.targetOutreach,
        targetPractice: existing.targetPractice,
        targetArtifacts: existing.targetArtifacts,
      },
      actuals,
      commitmentsCompleted: commitments.filter((c) => c.done).length,
      commitmentsTotal: commitments.length,
    });

    const deductRes = await deductCredits({
      userId: user.id,
      amount: cost,
      action: "SEARCH_SPRINT",
      description: `Synthesized AI Weekly Sprint Retro (${existing.weekLabel})`,
    });

    await prisma.searchSprint.update({
      where: { id: sprintId },
      data: { retroJson: JSON.stringify(retro) },
    });

    revalidatePath("/sprints");

    return {
      success: true,
      retro,
      actuals,
      creditBalance: deductRes.balanceAfter ?? 0,
    };
  } catch (error) {
    console.error("Error generating sprint coaching retro:", error);
    return { success: false, error: "Failed to run AI Sprint Velocity Coach." };
  }
}

/**
 * Toggles sprint status between ACTIVE and COMPLETED.
 */
export async function toggleSprintArchiveAction(sprintId: string): Promise<{
  success: boolean;
  status?: string;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) return { success: false, error: "Unauthorized" };

    const existing = await prisma.searchSprint.findUnique({ where: { id: sprintId } });
    if (!existing || existing.userId !== user.id) {
      return { success: false, error: "Search sprint not found" };
    }

    const nextStatus = existing.status === "ACTIVE" ? "COMPLETED" : "ACTIVE";
    await prisma.searchSprint.update({
      where: { id: sprintId },
      data: { status: nextStatus },
    });

    revalidatePath("/sprints");
    return { success: true, status: nextStatus };
  } catch (error) {
    console.error("Error toggling sprint status:", error);
    return { success: false, error: "Failed to update sprint status." };
  }
}

/**
 * Deletes a search sprint.
 */
export async function deleteSearchSprintAction(sprintId: string): Promise<{
  success: boolean;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) return { success: false, error: "Unauthorized" };

    const existing = await prisma.searchSprint.findUnique({ where: { id: sprintId } });
    if (!existing || existing.userId !== user.id) {
      return { success: false, error: "Search sprint not found" };
    }

    await prisma.searchSprint.delete({ where: { id: sprintId } });
    revalidatePath("/sprints");
    return { success: true };
  } catch (error) {
    console.error("Error deleting search sprint:", error);
    return { success: false, error: "Failed to delete sprint." };
  }
}
