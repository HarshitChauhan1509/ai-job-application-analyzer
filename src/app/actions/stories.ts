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
  polishBehavioralStory,
  StoryCompetency,
  StoryFollowUpProbe,
  STORY_PRESETS,
} from "@/lib/ai/story-generator";

export interface BehavioralStoryItem {
  id: string;
  title: string;
  competency: string;
  companyContext: string | null;
  situation: string;
  task: string;
  action: string;
  result: string;
  quantifiedMetric: string | null;
  spokenScript2Min: string;
  followUpProbes: StoryFollowUpProbe[];
  coachingTips: string[];
  staffLevelScore: number | null;
  rawDraft: string | null;
  createdAt: string;
  updatedAt: string;
}

/**
 * Loads user's saved STAR behavioral stories and credit balance.
 */
export async function getStoryBankOverviewAction(): Promise<{
  success: boolean;
  stories?: BehavioralStoryItem[];
  creditBalance: number;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return { success: false, error: "Unauthorized", creditBalance: 0 };
    }

    const [creditSummary, records] = await Promise.all([
      getOrCreateUserCredit(user.id),
      prisma.behavioralStory.findMany({
        where: { userId: user.id },
        orderBy: [{ staffLevelScore: "desc" }, { updatedAt: "desc" }],
      }),
    ]);

    const stories: BehavioralStoryItem[] = records.map((r) => {
      let probes: StoryFollowUpProbe[] = [];
      let tips: string[] = [];
      try {
        probes = JSON.parse(r.followUpProbes);
      } catch {}
      if (r.coachingTips) {
        try {
          tips = JSON.parse(r.coachingTips);
        } catch {}
      }

      return {
        id: r.id,
        title: r.title,
        competency: r.competency,
        companyContext: r.companyContext,
        situation: r.situation,
        task: r.task,
        action: r.action,
        result: r.result,
        quantifiedMetric: r.quantifiedMetric,
        spokenScript2Min: r.spokenScript2Min,
        followUpProbes: probes,
        coachingTips: tips,
        staffLevelScore: r.staffLevelScore,
        rawDraft: r.rawDraft,
        createdAt: r.createdAt.toISOString(),
        updatedAt: r.updatedAt.toISOString(),
      };
    });

    return {
      success: true,
      stories,
      creditBalance: creditSummary.balance,
    };
  } catch (error) {
    console.error("Error loading story bank:", error);
    return { success: false, error: "Failed to load STAR stories", creditBalance: 0 };
  }
}

/**
 * Polishes raw notes into a Staff-level STAR story & follow-up probes (1 Credit) and saves to DB.
 */
export async function createOrPolishStoryAction(params: {
  id?: string;
  title?: string;
  competency: StoryCompetency;
  companyContext?: string;
  rawDraft: string;
}): Promise<{
  success: boolean;
  story?: BehavioralStoryItem;
  creditBalance?: number;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return { success: false, error: "Unauthorized" };
    }

    if (!params.rawDraft?.trim() || params.rawDraft.trim().length < 15) {
      return { success: false, error: "Please enter at least a couple sentences describing your project or story." };
    }

    if (params.id) {
      const existing = await prisma.behavioralStory.findUnique({
        where: { id: params.id },
        select: { userId: true },
      });
      if (!existing || existing.userId !== user.id) {
        return { success: false, error: "Story not found or unauthorized." };
      }
    }

    const cost = CREDIT_COSTS.STORY_POLISH || 1;
    const creditCheck = await hasEnoughCredits(user.id, cost);
    if (!creditCheck.hasEnough) {
      return {
        success: false,
        error: `Insufficient AI credits (${creditCheck.currentBalance} left). Polishing a STAR story requires ${cost} credit.`,
        creditBalance: creditCheck.currentBalance,
      };
    }

    const polished = await polishBehavioralStory({
      title: params.title,
      competency: params.competency,
      companyContext: params.companyContext,
      rawDraft: params.rawDraft.trim(),
    });

    const deductRes = await deductCredits({
      userId: user.id,
      amount: cost,
      action: "STORY_POLISH",
      description: `Polished STAR Story: ${polished.title}`,
    });

    const payload = {
      title: polished.title,
      competency: params.competency,
      companyContext: polished.companyContext || params.companyContext?.trim() || null,
      situation: polished.situation,
      task: polished.task,
      action: polished.action,
      result: polished.result,
      quantifiedMetric: polished.quantifiedMetric,
      spokenScript2Min: polished.spokenScript2Min,
      followUpProbes: JSON.stringify(polished.followUpProbes),
      coachingTips: JSON.stringify(polished.coachingTips),
      staffLevelScore: polished.staffLevelScore,
      rawDraft: params.rawDraft.trim(),
    };

    const record = params.id
      ? await prisma.behavioralStory.update({
          where: { id: params.id },
          data: payload,
        })
      : await prisma.behavioralStory.create({
          data: {
            userId: user.id,
            ...payload,
          },
        });

    revalidatePath("/coach/stories");

    return {
      success: true,
      story: {
        id: record.id,
        title: record.title,
        competency: record.competency,
        companyContext: record.companyContext,
        situation: record.situation,
        task: record.task,
        action: record.action,
        result: record.result,
        quantifiedMetric: record.quantifiedMetric,
        spokenScript2Min: record.spokenScript2Min,
        followUpProbes: polished.followUpProbes,
        coachingTips: polished.coachingTips,
        staffLevelScore: record.staffLevelScore,
        rawDraft: record.rawDraft,
        createdAt: record.createdAt.toISOString(),
        updatedAt: record.updatedAt.toISOString(),
      },
      creditBalance: deductRes.balanceAfter ?? 0,
    };
  } catch (error) {
    console.error("Error polishing STAR story:", error);
    return { success: false, error: "Failed to polish behavioral story" };
  }
}

/**
 * Seeds verified sample STAR stories across key competencies.
 */
export async function seedDemoStoriesAction(): Promise<{
  success: boolean;
  addedCount?: number;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return { success: false, error: "Unauthorized" };
    }

    const existing = await prisma.behavioralStory.findMany({
      where: { userId: user.id },
      select: { title: true },
    });
    const existingTitles = new Set(existing.map((e) => e.title.toLowerCase()));

    let addedCount = 0;
    for (const preset of STORY_PRESETS) {
      if (existingTitles.has(preset.polished.title.toLowerCase())) continue;

      await prisma.behavioralStory.create({
        data: {
          userId: user.id,
          title: preset.polished.title,
          competency: preset.polished.competency,
          companyContext: preset.polished.companyContext,
          situation: preset.polished.situation,
          task: preset.polished.task,
          action: preset.polished.action,
          result: preset.polished.result,
          quantifiedMetric: preset.polished.quantifiedMetric,
          spokenScript2Min: preset.polished.spokenScript2Min,
          followUpProbes: JSON.stringify(preset.polished.followUpProbes),
          coachingTips: JSON.stringify(preset.polished.coachingTips),
          staffLevelScore: preset.polished.staffLevelScore,
          rawDraft: preset.rawDraft,
        },
      });
      addedCount++;
    }

    revalidatePath("/coach/stories");
    return { success: true, addedCount };
  } catch (error) {
    console.error("Error seeding demo stories:", error);
    return { success: false, error: "Failed to seed sample stories" };
  }
}

/**
 * Deletes a behavioral story.
 */
export async function deleteBehavioralStoryAction(storyId: string): Promise<{
  success: boolean;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return { success: false, error: "Unauthorized" };
    }

    const existing = await prisma.behavioralStory.findUnique({
      where: { id: storyId },
    });

    if (!existing || existing.userId !== user.id) {
      return { success: false, error: "Story not found or unauthorized." };
    }

    await prisma.behavioralStory.delete({ where: { id: storyId } });
    revalidatePath("/coach/stories");
    return { success: true };
  } catch (error) {
    console.error("Error deleting story:", error);
    return { success: false, error: "Failed to delete story" };
  }
}
