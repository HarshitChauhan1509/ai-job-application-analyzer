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
  CONTENT_POST_PRESETS,
  PostAudienceBar,
  PostContentAngle,
  TechnicalPostBundle,
  generateTechnicalPostBundle,
} from "@/lib/ai/content-generator";

export interface TechnicalPostDraftItem {
  id: string;
  title: string;
  angle: string;
  sourceNotes: string;
  audienceBar: string;
  bundle: TechnicalPostBundle;
  createdAt: string;
  updatedAt: string;
}

export interface ContentSeedSourceOption {
  id: string;
  sourceType: "CASE_STUDY" | "STAR_STORY";
  title: string;
  notes: string;
}

function serializePostDraft(record: {
  id: string;
  title: string;
  angle: string;
  sourceNotes: string;
  audienceBar: string;
  bundleJson: string;
  createdAt: Date;
  updatedAt: Date;
}): TechnicalPostDraftItem | null {
  try {
    return {
      id: record.id,
      title: record.title,
      angle: record.angle,
      sourceNotes: record.sourceNotes,
      audienceBar: record.audienceBar,
      bundle: JSON.parse(record.bundleJson) as TechnicalPostBundle,
      createdAt: record.createdAt.toISOString(),
      updatedAt: record.updatedAt.toISOString(),
    };
  } catch {
    return null;
  }
}

/**
 * Loads saved thought-leadership drafts, importable case studies/STAR stories, and credit balance.
 */
export async function getContentStudioOverviewAction(): Promise<{
  success: boolean;
  drafts?: TechnicalPostDraftItem[];
  seedSources?: ContentSeedSourceOption[];
  portfolioUrl?: string | null;
  creditBalance: number;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return { success: false, error: "Unauthorized", creditBalance: 0 };
    }

    const [creditSummary, rawDrafts, rawStudies, rawStories, profile] =
      await Promise.all([
        getOrCreateUserCredit(user.id),
        prisma.technicalPostDraft.findMany({
          where: { userId: user.id },
          orderBy: { updatedAt: "desc" },
        }),
        prisma.technicalCaseStudy.findMany({
          where: { userId: user.id },
          select: {
            id: true,
            title: true,
            problemStatement: true,
            architectureSummary: true,
            headlineMetric: true,
          },
          orderBy: { updatedAt: "desc" },
          take: 10,
        }),
        prisma.behavioralStory.findMany({
          where: { userId: user.id },
          select: {
            id: true,
            title: true,
            action: true,
            result: true,
            quantifiedMetric: true,
          },
          orderBy: { staffLevelScore: "desc" },
          take: 10,
        }),
        prisma.profile.findUnique({
          where: { userId: user.id },
          select: { username: true },
        }),
      ]);

    const drafts: TechnicalPostDraftItem[] = [];
    for (const r of rawDrafts) {
      const item = serializePostDraft(r);
      if (item) drafts.push(item);
    }

    const seedSources: ContentSeedSourceOption[] = [
      ...rawStudies.map((cs) => ({
        id: `cs-${cs.id}`,
        sourceType: "CASE_STUDY" as const,
        title: cs.title,
        notes: `${cs.headlineMetric ? `Headline Impact: ${cs.headlineMetric}\n` : ""}Problem: ${cs.problemStatement}\nArchitecture: ${cs.architectureSummary}`,
      })),
      ...rawStories.map((st) => ({
        id: `st-${st.id}`,
        sourceType: "STAR_STORY" as const,
        title: st.title,
        notes: `${st.quantifiedMetric ? `Metric: ${st.quantifiedMetric}\n` : ""}Action: ${st.action}\nResult: ${st.result}`,
      })),
    ];

    const portfolioUrl = profile?.username
      ? `https://careerpilot.app/p/${profile.username}`
      : null;

    return {
      success: true,
      drafts,
      seedSources,
      portfolioUrl,
      creditBalance: creditSummary.balance,
    };
  } catch (error) {
    console.error("Error loading content studio overview:", error);
    return {
      success: false,
      error: "Failed to load technical content studio",
      creditBalance: 0,
    };
  }
}

/**
 * Generates an inbound LinkedIn post, X thread, and Substack outline (1 Credit).
 */
export async function generateTechnicalPostAction(params: {
  title: string;
  angle: PostContentAngle;
  sourceNotes: string;
  audienceBar: PostAudienceBar;
}): Promise<{
  success: boolean;
  draft?: TechnicalPostDraftItem;
  creditBalance?: number;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) return { success: false, error: "Unauthorized" };

    const title = params.title.trim();
    const notes = params.sourceNotes.trim();
    if (title.length < 3 || notes.length < 25) {
      return {
        success: false,
        error: "Provide a descriptive post topic and at least 25 characters of build/tradeoff notes.",
      };
    }

    const cost = CREDIT_COSTS.TECHNICAL_POST || 1;
    const creditCheck = await hasEnoughCredits(user.id, cost);
    if (!creditCheck.hasEnough) {
      return {
        success: false,
        error: `Insufficient AI credits (${creditCheck.currentBalance} left). Synthesizing a post bundle requires ${cost} credit.`,
        creditBalance: creditCheck.currentBalance,
      };
    }

    const profile = await prisma.profile.findUnique({
      where: { userId: user.id },
      select: { username: true },
    });

    const bundle = await generateTechnicalPostBundle({
      title,
      angle: params.angle,
      sourceNotes: notes,
      audienceBar: params.audienceBar,
      portfolioUrl: profile?.username
        ? `https://careerpilot.app/p/${profile.username}`
        : null,
    });

    const deductRes = await deductCredits({
      userId: user.id,
      amount: cost,
      action: "TECHNICAL_POST",
      description: `Synthesized Inbound Engineering Post (${title})`,
    });

    const record = await prisma.technicalPostDraft.create({
      data: {
        userId: user.id,
        title,
        angle: params.angle,
        sourceNotes: notes,
        audienceBar: params.audienceBar,
        bundleJson: JSON.stringify(bundle),
      },
    });

    revalidatePath("/brand/content");
    return {
      success: true,
      draft: serializePostDraft(record) || undefined,
      creditBalance: deductRes.balanceAfter ?? 0,
    };
  } catch (error) {
    console.error("Error generating technical post bundle:", error);
    return { success: false, error: "Failed to generate technical post bundle." };
  }
}

/**
 * Loads one of the 0-credit inbound engineering post presets.
 */
export async function loadPresetTechnicalPostAction(presetId: string): Promise<{
  success: boolean;
  draft?: TechnicalPostDraftItem;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) return { success: false, error: "Unauthorized" };

    const preset = CONTENT_POST_PRESETS[presetId];
    if (!preset) return { success: false, error: "Unknown preset post" };

    const record = await prisma.technicalPostDraft.create({
      data: {
        userId: user.id,
        title: preset.title,
        angle: preset.angle,
        sourceNotes: preset.sourceNotes,
        audienceBar: preset.audienceBar,
        bundleJson: JSON.stringify(preset.bundle),
      },
    });

    revalidatePath("/brand/content");
    return { success: true, draft: serializePostDraft(record) || undefined };
  } catch (error) {
    console.error("Error loading content preset:", error);
    return { success: false, error: "Failed to load preset post." };
  }
}

/**
 * Deletes a saved TechnicalPostDraft.
 */
export async function deleteTechnicalPostDraftAction(id: string): Promise<{
  success: boolean;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) return { success: false, error: "Unauthorized" };

    const existing = await prisma.technicalPostDraft.findUnique({ where: { id } });
    if (!existing || existing.userId !== user.id) {
      return { success: false, error: "Post draft not found" };
    }

    await prisma.technicalPostDraft.delete({ where: { id } });
    revalidatePath("/brand/content");
    return { success: true };
  } catch (error) {
    console.error("Error deleting technical post draft:", error);
    return { success: false, error: "Failed to delete post draft." };
  }
}
