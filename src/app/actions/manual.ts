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
  ManualPersonaTrack,
  OPERATING_MANUAL_PRESETS,
  OperatingManualDoc,
  generateOperatingManual,
} from "@/lib/ai/manual-generator";

export interface OperatingManualItem {
  id: string;
  title: string;
  personaTrack: string;
  coreValues: string | null;
  manual: OperatingManualDoc;
  isPublished: boolean;
  createdAt: string;
  updatedAt: string;
}

function serializeOperatingManual(record: {
  id: string;
  title: string;
  personaTrack: string;
  coreValues: string | null;
  manualJson: string;
  isPublished: boolean;
  createdAt: Date;
  updatedAt: Date;
}): OperatingManualItem | null {
  try {
    return {
      id: record.id,
      title: record.title,
      personaTrack: record.personaTrack,
      coreValues: record.coreValues,
      manual: JSON.parse(record.manualJson) as OperatingManualDoc,
      isPublished: record.isPublished,
      createdAt: record.createdAt.toISOString(),
      updatedAt: record.updatedAt.toISOString(),
    };
  } catch {
    return null;
  }
}

/**
 * Loads saved "Work-With-Me" Operating Manuals, portfolio handle, and AI credit balance.
 */
export async function getOperatingManualsOverviewAction(): Promise<{
  success: boolean;
  manuals?: OperatingManualItem[];
  portfolioUsername?: string | null;
  creditBalance: number;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return { success: false, error: "Unauthorized", creditBalance: 0 };
    }

    const [creditSummary, rawManuals, profile] = await Promise.all([
      getOrCreateUserCredit(user.id),
      prisma.operatingManual.findMany({
        where: { userId: user.id },
        orderBy: { updatedAt: "desc" },
      }),
      prisma.profile.findUnique({
        where: { userId: user.id },
        select: { username: true },
      }),
    ]);

    const manuals: OperatingManualItem[] = [];
    for (const r of rawManuals) {
      const item = serializeOperatingManual(r);
      if (item) manuals.push(item);
    }

    return {
      success: true,
      manuals,
      portfolioUsername: profile?.username || null,
      creditBalance: creditSummary.balance,
    };
  } catch (error) {
    console.error("Error loading operating manuals overview:", error);
    return {
      success: false,
      error: "Failed to load operating manuals",
      creditBalance: 0,
    };
  }
}

/**
 * Generates an executive "Work-With-Me" Operating Manual grounded in profile & STAR stories (1 Credit).
 */
export async function generateOperatingManualAction(params: {
  title: string;
  personaTrack: ManualPersonaTrack;
  coreValues?: string;
}): Promise<{
  success: boolean;
  manual?: OperatingManualItem;
  creditBalance?: number;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) return { success: false, error: "Unauthorized" };

    const title = params.title.trim() || "Working With Me — Operating Manual";
    const cost = CREDIT_COSTS.OPERATING_MANUAL || 1;
    const creditCheck = await hasEnoughCredits(user.id, cost);
    if (!creditCheck.hasEnough) {
      return {
        success: false,
        error: `Insufficient AI credits (${creditCheck.currentBalance} left). Synthesizing an Operating Manual requires ${cost} credit.`,
        creditBalance: creditCheck.currentBalance,
      };
    }

    const [profile, stories] = await Promise.all([
      prisma.profile.findUnique({
        where: { userId: user.id },
        select: { headline: true },
      }),
      prisma.behavioralStory.findMany({
        where: { userId: user.id },
        orderBy: { staffLevelScore: "desc" },
        select: { title: true, competency: true },
        take: 3,
      }),
    ]);

    const doc = await generateOperatingManual({
      title,
      candidateName: user.name || "Engineering Candidate",
      personaTrack: params.personaTrack,
      coreValues: params.coreValues?.trim() || undefined,
      profileHeadline: profile?.headline || null,
      storyHighlights: stories.map((s) => `${s.competency}: ${s.title}`),
    });

    const deductRes = await deductCredits({
      userId: user.id,
      amount: cost,
      action: "OPERATING_MANUAL",
      description: `Synthesized Operating Manual (${title})`,
    });

    const record = await prisma.operatingManual.create({
      data: {
        userId: user.id,
        title,
        personaTrack: params.personaTrack,
        coreValues: params.coreValues?.trim() || null,
        manualJson: JSON.stringify(doc),
        isPublished: false,
      },
    });

    revalidatePath("/brand/manual");

    return {
      success: true,
      manual: serializeOperatingManual(record) || undefined,
      creditBalance: deductRes.balanceAfter ?? 0,
    };
  } catch (error) {
    console.error("Error generating operating manual:", error);
    return { success: false, error: "Failed to synthesize operating manual." };
  }
}

/**
 * Loads a curated 0-credit Operating Manual benchmark preset.
 */
export async function loadPresetOperatingManualAction(presetId: string): Promise<{
  success: boolean;
  manual?: OperatingManualItem;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) return { success: false, error: "Unauthorized" };

    const preset = OPERATING_MANUAL_PRESETS[presetId];
    if (!preset) return { success: false, error: "Unknown preset operating manual" };

    const record = await prisma.operatingManual.create({
      data: {
        userId: user.id,
        title: preset.title,
        personaTrack: preset.personaTrack,
        coreValues: preset.coreValues,
        manualJson: JSON.stringify(preset.doc),
        isPublished: false,
      },
    });

    revalidatePath("/brand/manual");
    return { success: true, manual: serializeOperatingManual(record) || undefined };
  } catch (error) {
    console.error("Error loading operating manual preset:", error);
    return { success: false, error: "Failed to load preset operating manual." };
  }
}

/**
 * Toggles public visibility of an Operating Manual on /p/[username].
 */
export async function toggleOperatingManualPublishAction(id: string): Promise<{
  success: boolean;
  isPublished?: boolean;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) return { success: false, error: "Unauthorized" };

    const existing = await prisma.operatingManual.findUnique({ where: { id } });
    if (!existing || existing.userId !== user.id) {
      return { success: false, error: "Operating manual not found" };
    }

    const nextPublished = !existing.isPublished;
    if (nextPublished) {
      // Keep at most one active published Operating Manual per user for a clean public card
      await prisma.operatingManual.updateMany({
        where: { userId: user.id, isPublished: true },
        data: { isPublished: false },
      });
    }

    await prisma.operatingManual.update({
      where: { id },
      data: { isPublished: nextPublished },
    });

    const profile = await prisma.profile.findUnique({
      where: { userId: user.id },
      select: { username: true },
    });

    revalidatePath("/brand/manual");
    if (profile?.username) {
      revalidatePath(`/p/${profile.username}`);
    }

    return { success: true, isPublished: nextPublished };
  } catch (error) {
    console.error("Error toggling manual visibility:", error);
    return { success: false, error: "Failed to update publish status." };
  }
}

/**
 * Deletes a saved OperatingManual.
 */
export async function deleteOperatingManualAction(id: string): Promise<{
  success: boolean;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) return { success: false, error: "Unauthorized" };

    const existing = await prisma.operatingManual.findUnique({ where: { id } });
    if (!existing || existing.userId !== user.id) {
      return { success: false, error: "Operating manual not found" };
    }

    await prisma.operatingManual.delete({ where: { id } });

    const profile = await prisma.profile.findUnique({
      where: { userId: user.id },
      select: { username: true },
    });
    revalidatePath("/brand/manual");
    if (profile?.username) {
      revalidatePath(`/p/${profile.username}`);
    }
    return { success: true };
  } catch (error) {
    console.error("Error deleting operating manual:", error);
    return { success: false, error: "Failed to delete operating manual." };
  }
}
