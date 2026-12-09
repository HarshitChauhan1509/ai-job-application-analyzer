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
  generateInterviewLoopStrategy,
  InterviewLoopStrategy,
  LOOP_PRESETS,
  LoopStage,
  LoopSavedStoryCandidate,
} from "@/lib/ai/loop-generator";

export interface InterviewLoopItem {
  id: string;
  applicationId: string | null;
  company: string;
  role: string;
  loopStage: string;
  rawScheduleText: string | null;
  strategy: InterviewLoopStrategy;
  completedRounds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface LoopAppOption {
  id: string;
  company: string;
  position: string;
  status: string;
}

export interface LoopStoryVaultSummary {
  id: string;
  title: string;
  competency: string;
  quantifiedMetric: string | null;
  staffLevelScore: number | null;
}

function serializeLoopRecord(record: {
  id: string;
  applicationId: string | null;
  company: string;
  role: string;
  loopStage: string;
  rawScheduleText: string | null;
  strategyJson: string;
  completedRounds: string;
  createdAt: Date;
  updatedAt: Date;
}): InterviewLoopItem | null {
  try {
    const strategy = JSON.parse(record.strategyJson) as InterviewLoopStrategy;
    let completedRounds: string[] = [];
    try {
      completedRounds = JSON.parse(record.completedRounds || "[]");
    } catch {}

    return {
      id: record.id,
      applicationId: record.applicationId,
      company: record.company,
      role: record.role,
      loopStage: record.loopStage,
      rawScheduleText: record.rawScheduleText,
      strategy,
      completedRounds,
      createdAt: record.createdAt.toISOString(),
      updatedAt: record.updatedAt.toISOString(),
    };
  } catch {
    return null;
  }
}

/**
 * Loads user's saved Interview Loop battle plans, linkable applications, STAR vault summaries, and credits.
 */
export async function getInterviewLoopsOverviewAction(): Promise<{
  success: boolean;
  loops?: InterviewLoopItem[];
  applications?: LoopAppOption[];
  stories?: LoopStoryVaultSummary[];
  creditBalance: number;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return { success: false, error: "Unauthorized", creditBalance: 0 };
    }

    const [creditSummary, rawLoops, rawApps, rawStories] = await Promise.all([
      getOrCreateUserCredit(user.id),
      prisma.interviewLoop.findMany({
        where: { userId: user.id },
        orderBy: { updatedAt: "desc" },
      }),
      prisma.application.findMany({
        where: { userId: user.id },
        include: { job: { select: { company: true, position: true } } },
        orderBy: { updatedAt: "desc" },
        take: 40,
      }),
      prisma.behavioralStory.findMany({
        where: { userId: user.id },
        select: {
          id: true,
          title: true,
          competency: true,
          quantifiedMetric: true,
          staffLevelScore: true,
        },
        orderBy: [{ staffLevelScore: "desc" }, { updatedAt: "desc" }],
      }),
    ]);

    const loops: InterviewLoopItem[] = [];
    for (const r of rawLoops) {
      const item = serializeLoopRecord(r);
      if (item) loops.push(item);
    }

    const applications: LoopAppOption[] = rawApps.map((a) => ({
      id: a.id,
      company: a.job.company,
      position: a.job.position,
      status: a.status,
    }));

    return {
      success: true,
      loops,
      applications,
      stories: rawStories,
      creditBalance: creditSummary.balance,
    };
  } catch (error) {
    console.error("Error loading interview loops overview:", error);
    return {
      success: false,
      error: "Failed to load interview loop battle plans",
      creditBalance: 0,
    };
  }
}

/**
 * Generates an interviewer-by-interviewer battle strategy with zero STAR story collisions (1 credit).
 */
export async function createInterviewLoopStrategyAction(params: {
  applicationId?: string;
  company: string;
  role: string;
  loopStage: LoopStage;
  rawScheduleText?: string;
}): Promise<{
  success: boolean;
  loop?: InterviewLoopItem;
  creditBalance?: number;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return { success: false, error: "Unauthorized" };
    }

    const company = params.company.trim();
    const role = params.role.trim();
    if (!company || !role) {
      return { success: false, error: "Company and role are required." };
    }

    const cost = CREDIT_COSTS.INTERVIEW_LOOP || 1;
    const creditCheck = await hasEnoughCredits(user.id, cost);
    if (!creditCheck.hasEnough) {
      return {
        success: false,
        error: `Insufficient AI credits (${creditCheck.currentBalance} left). Building an Interview Loop Strategy requires ${cost} credit.`,
        creditBalance: creditCheck.currentBalance,
      };
    }

    let validAppId: string | null = null;
    let jobDescription: string | undefined;

    if (params.applicationId) {
      const app = await prisma.application.findUnique({
        where: { id: params.applicationId },
        include: { job: { select: { description: true } } },
      });
      if (app && app.userId === user.id) {
        validAppId = app.id;
        jobDescription = app.job.description;
      }
    }

    const [cachedDossier, userStories] = await Promise.all([
      prisma.companyDossier.findUnique({
        where: { company: company.toLowerCase() },
        select: { dossier: true },
      }),
      prisma.behavioralStory.findMany({
        where: { userId: user.id },
        select: {
          id: true,
          title: true,
          competency: true,
          quantifiedMetric: true,
          result: true,
          staffLevelScore: true,
        },
        orderBy: [{ staffLevelScore: "desc" }, { updatedAt: "desc" }],
        take: 15,
      }),
    ]);

    let dossierCulture: string | undefined;
    if (cachedDossier?.dossier) {
      dossierCulture = cachedDossier.dossier.slice(0, 700);
    }

    const savedStories: LoopSavedStoryCandidate[] = userStories;
    const strategy = await generateInterviewLoopStrategy({
      company,
      role,
      loopStage: params.loopStage,
      rawScheduleText: params.rawScheduleText,
      jobDescription,
      dossierCulture,
      savedStories,
    });

    const deductRes = await deductCredits({
      userId: user.id,
      amount: cost,
      action: "INTERVIEW_LOOP",
      description: `Synthesized Interview Loop Strategy for ${company} (${role})`,
    });

    const record = await prisma.interviewLoop.create({
      data: {
        userId: user.id,
        applicationId: validAppId,
        company,
        role,
        loopStage: params.loopStage,
        rawScheduleText: params.rawScheduleText?.trim() || null,
        strategyJson: JSON.stringify(strategy),
        completedRounds: "[]",
      },
    });

    if (validAppId) {
      await prisma.applicationEvent.create({
        data: {
          applicationId: validAppId,
          type: "NOTE_ADDED",
          description: `Built ${strategy.rounds.length}-round Interview Loop Strategy for ${company} (${role})`,
        },
      });
      revalidatePath(`/applications/${validAppId}`);
    }

    revalidatePath("/coach/loop");

    return {
      success: true,
      loop: serializeLoopRecord(record) || undefined,
      creditBalance: deductRes.balanceAfter ?? 0,
    };
  } catch (error) {
    console.error("Error generating interview loop strategy:", error);
    return { success: false, error: "Failed to build interview loop strategy." };
  }
}

/**
 * Loads one of the curated demo Interview Loop presets (0 credits).
 */
export async function loadPresetInterviewLoopAction(presetId: string): Promise<{
  success: boolean;
  loop?: InterviewLoopItem;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return { success: false, error: "Unauthorized" };
    }

    const preset = LOOP_PRESETS[presetId];
    if (!preset) {
      return { success: false, error: "Unknown loop preset." };
    }

    const record = await prisma.interviewLoop.create({
      data: {
        userId: user.id,
        applicationId: null,
        company: preset.company,
        role: preset.role,
        loopStage: preset.loopStage,
        rawScheduleText: preset.rawScheduleText,
        strategyJson: JSON.stringify(preset.strategy),
        completedRounds: "[]",
      },
    });

    revalidatePath("/coach/loop");

    return {
      success: true,
      loop: serializeLoopRecord(record) || undefined,
    };
  } catch (error) {
    console.error("Error loading preset loop:", error);
    return { success: false, error: "Failed to load preset loop." };
  }
}

/**
 * Toggles completion state for a specific round inside an Interview Loop.
 */
export async function toggleLoopRoundCompleteAction(
  loopId: string,
  roundId: string
): Promise<{
  success: boolean;
  completedRounds?: string[];
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) return { success: false, error: "Unauthorized" };

    const existing = await prisma.interviewLoop.findUnique({ where: { id: loopId } });
    if (!existing || existing.userId !== user.id) {
      return { success: false, error: "Interview loop not found" };
    }

    let current: string[] = [];
    try {
      current = JSON.parse(existing.completedRounds || "[]");
    } catch {}

    const updated = current.includes(roundId)
      ? current.filter((id) => id !== roundId)
      : [...current, roundId];

    await prisma.interviewLoop.update({
      where: { id: loopId },
      data: { completedRounds: JSON.stringify(updated) },
    });

    revalidatePath("/coach/loop");
    return { success: true, completedRounds: updated };
  } catch (error) {
    console.error("Error toggling loop round:", error);
    return { success: false, error: "Failed to update round status." };
  }
}

/**
 * Manually reassigns a saved BehavioralStory onto a specific interviewer round.
 */
export async function reassignLoopRoundStoryAction(
  loopId: string,
  roundId: string,
  storyId: string | null
): Promise<{
  success: boolean;
  strategy?: InterviewLoopStrategy;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) return { success: false, error: "Unauthorized" };

    const existing = await prisma.interviewLoop.findUnique({ where: { id: loopId } });
    if (!existing || existing.userId !== user.id) {
      return { success: false, error: "Interview loop not found" };
    }

    let storyTitle: string | null = null;
    if (storyId) {
      const story = await prisma.behavioralStory.findUnique({ where: { id: storyId } });
      if (!story || story.userId !== user.id) {
        return { success: false, error: "STAR story not found" };
      }
      storyTitle = story.title;
    }

    const strategy = JSON.parse(existing.strategyJson) as InterviewLoopStrategy;
    strategy.rounds = strategy.rounds.map((r) => {
      if (r.id !== roundId) return r;
      return {
        ...r,
        assignedStoryId: storyId,
        assignedStoryTitle: storyTitle || r.assignedStoryTitle,
        storySelectionReason: storyTitle
          ? `Manually pinned from your STAR Story Bank for ${r.interviewerName}.`
          : r.storySelectionReason,
      };
    });

    await prisma.interviewLoop.update({
      where: { id: loopId },
      data: { strategyJson: JSON.stringify(strategy) },
    });

    revalidatePath("/coach/loop");
    return { success: true, strategy };
  } catch (error) {
    console.error("Error reassigning story to round:", error);
    return { success: false, error: "Failed to update story assignment." };
  }
}

/**
 * Deletes an Interview Loop plan.
 */
export async function deleteInterviewLoopAction(loopId: string): Promise<{
  success: boolean;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) return { success: false, error: "Unauthorized" };

    const existing = await prisma.interviewLoop.findUnique({ where: { id: loopId } });
    if (!existing || existing.userId !== user.id) {
      return { success: false, error: "Interview loop not found" };
    }

    await prisma.interviewLoop.delete({ where: { id: loopId } });
    revalidatePath("/coach/loop");
    return { success: true };
  } catch (error) {
    console.error("Error deleting interview loop:", error);
    return { success: false, error: "Failed to delete interview loop." };
  }
}
