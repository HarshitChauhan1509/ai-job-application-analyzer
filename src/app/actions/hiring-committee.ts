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
  CommitteeTargetBar,
  CommitteeTelemetrySnapshot,
  HIRING_COMMITTEE_PRESETS,
  HiringCommitteeReport,
  simulateHiringCommitteePacket,
} from "@/lib/ai/hiring-committee";

export interface HiringCommitteeSimItem {
  id: string;
  companyTarget: string;
  roleTarget: string;
  targetBar: string;
  packetVerdict: string;
  confidenceScore: number;
  report: HiringCommitteeReport;
  createdAt: string;
  updatedAt: string;
}

function avgScore(items: { score?: number | null; staffLevelScore?: number | null; overallScore?: number | null }[], field: "score" | "staffLevelScore" | "overallScore"): number | null {
  const nums = items
    .map((i) => i[field])
    .filter((v): v is number => typeof v === "number");
  if (nums.length === 0) return null;
  return Math.round(nums.reduce((a, b) => a + b, 0) / nums.length);
}

async function gatherCommitteeTelemetry(userId: string): Promise<CommitteeTelemetrySnapshot> {
  const [stories, drills, reviews, postMortems, debriefs, studies] = await Promise.all([
    prisma.behavioralStory.findMany({
      where: { userId },
      select: { staffLevelScore: true },
    }),
    prisma.technicalDrillAttempt.findMany({
      where: { userId },
      select: { score: true },
    }),
    prisma.codeReviewSim.findMany({
      where: { userId },
      select: { score: true },
    }),
    prisma.incidentPostMortemSim.findMany({
      where: { userId },
      select: { score: true },
    }),
    prisma.interviewDebrief.findMany({
      where: { userId },
      select: { overallScore: true },
    }),
    prisma.technicalCaseStudy.findMany({
      where: { userId, isPublished: true },
      select: { id: true },
    }),
  ]);

  return {
    storiesCount: stories.length,
    avgStoryScore: avgScore(stories, "staffLevelScore"),
    drillsCount: drills.length,
    avgDrillScore: avgScore(drills, "score"),
    codeReviewsCount: reviews.length,
    avgCodeReviewScore: avgScore(reviews, "score"),
    postMortemsCount: postMortems.length,
    avgPostMortemScore: avgScore(postMortems, "score"),
    debriefsCount: debriefs.length,
    avgDebriefScore: avgScore(debriefs, "overallScore"),
    publishedStudiesCount: studies.length,
  };
}

function serializeCommitteeSim(record: {
  id: string;
  companyTarget: string;
  roleTarget: string;
  targetBar: string;
  packetVerdict: string;
  confidenceScore: number;
  packetJson: string;
  createdAt: Date;
  updatedAt: Date;
}): HiringCommitteeSimItem | null {
  try {
    return {
      id: record.id,
      companyTarget: record.companyTarget,
      roleTarget: record.roleTarget,
      targetBar: record.targetBar,
      packetVerdict: record.packetVerdict,
      confidenceScore: record.confidenceScore,
      report: JSON.parse(record.packetJson) as HiringCommitteeReport,
      createdAt: record.createdAt.toISOString(),
      updatedAt: record.updatedAt.toISOString(),
    };
  } catch {
    return null;
  }
}

/**
 * Loads saved Hiring Committee simulations, live telemetry snapshot, and AI credits.
 */
export async function getHiringCommitteeOverviewAction(): Promise<{
  success: boolean;
  sims?: HiringCommitteeSimItem[];
  liveTelemetry?: CommitteeTelemetrySnapshot;
  creditBalance: number;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return { success: false, error: "Unauthorized", creditBalance: 0 };
    }

    const [creditSummary, rawSims, liveTelemetry] = await Promise.all([
      getOrCreateUserCredit(user.id),
      prisma.hiringCommitteeSim.findMany({
        where: { userId: user.id },
        orderBy: { updatedAt: "desc" },
      }),
      gatherCommitteeTelemetry(user.id),
    ]);

    const sims: HiringCommitteeSimItem[] = [];
    for (const r of rawSims) {
      const item = serializeCommitteeSim(r);
      if (item) sims.push(item);
    }

    return {
      success: true,
      sims,
      liveTelemetry,
      creditBalance: creditSummary.balance,
    };
  } catch (error) {
    console.error("Error loading hiring committee overview:", error);
    return {
      success: false,
      error: "Failed to load hiring committee packets",
      creditBalance: 0,
    };
  }
}

/**
 * Runs a Bar-Raiser & 4-Panelist Hiring Committee simulation over live telemetry (1 Credit).
 */
export async function runHiringCommitteeSimulationAction(params: {
  companyTarget: string;
  roleTarget: string;
  targetBar: CommitteeTargetBar;
  candidateNotes?: string;
}): Promise<{
  success: boolean;
  sim?: HiringCommitteeSimItem;
  creditBalance?: number;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) return { success: false, error: "Unauthorized" };

    const company = params.companyTarget.trim() || "Target Tech";
    const role = params.roleTarget.trim() || "Staff Software Engineer";

    const cost = CREDIT_COSTS.HIRING_COMMITTEE || 1;
    const creditCheck = await hasEnoughCredits(user.id, cost);
    if (!creditCheck.hasEnough) {
      return {
        success: false,
        error: `Insufficient AI credits (${creditCheck.currentBalance} left). Running a Hiring Committee simulation requires ${cost} credit.`,
        creditBalance: creditCheck.currentBalance,
      };
    }

    const telemetry = await gatherCommitteeTelemetry(user.id);
    const report = await simulateHiringCommitteePacket({
      companyTarget: company,
      roleTarget: role,
      targetBar: params.targetBar,
      telemetry,
      candidateNotes: params.candidateNotes?.trim() || undefined,
    });

    const deductRes = await deductCredits({
      userId: user.id,
      amount: cost,
      action: "HIRING_COMMITTEE",
      description: `Simulated Hiring Committee Packet (${company} — ${params.targetBar})`,
    });

    const record = await prisma.hiringCommitteeSim.create({
      data: {
        userId: user.id,
        companyTarget: company,
        roleTarget: role,
        targetBar: params.targetBar,
        packetVerdict: report.packetVerdict,
        confidenceScore: report.confidenceScore,
        packetJson: JSON.stringify(report),
      },
    });

    revalidatePath("/coach/hiring-committee");
    return {
      success: true,
      sim: serializeCommitteeSim(record) || undefined,
      creditBalance: deductRes.balanceAfter ?? 0,
    };
  } catch (error) {
    console.error("Error running hiring committee simulation:", error);
    return { success: false, error: "Failed to run hiring committee simulation." };
  }
}

/**
 * Loads one of the curated 0-credit Bar-Raiser benchmark packets.
 */
export async function loadPresetCommitteePacketAction(presetId: string): Promise<{
  success: boolean;
  sim?: HiringCommitteeSimItem;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) return { success: false, error: "Unauthorized" };

    const preset = HIRING_COMMITTEE_PRESETS[presetId];
    if (!preset) return { success: false, error: "Unknown preset committee packet" };

    const record = await prisma.hiringCommitteeSim.create({
      data: {
        userId: user.id,
        companyTarget: preset.companyTarget,
        roleTarget: preset.roleTarget,
        targetBar: preset.targetBar,
        packetVerdict: preset.report.packetVerdict,
        confidenceScore: preset.report.confidenceScore,
        packetJson: JSON.stringify(preset.report),
      },
    });

    revalidatePath("/coach/hiring-committee");
    return { success: true, sim: serializeCommitteeSim(record) || undefined };
  } catch (error) {
    console.error("Error loading committee preset:", error);
    return { success: false, error: "Failed to load benchmark committee packet." };
  }
}

/**
 * Deletes a saved HiringCommitteeSim record.
 */
export async function deleteHiringCommitteeSimAction(id: string): Promise<{
  success: boolean;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) return { success: false, error: "Unauthorized" };

    const existing = await prisma.hiringCommitteeSim.findUnique({ where: { id } });
    if (!existing || existing.userId !== user.id) {
      return { success: false, error: "Committee packet not found" };
    }

    await prisma.hiringCommitteeSim.delete({ where: { id } });
    revalidatePath("/coach/hiring-committee");
    return { success: true };
  } catch (error) {
    console.error("Error deleting committee packet:", error);
    return { success: false, error: "Failed to delete committee packet." };
  }
}
