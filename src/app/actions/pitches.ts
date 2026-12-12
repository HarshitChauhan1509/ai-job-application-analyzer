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
  PitchPersona,
  SCREEN_PITCH_PRESETS,
  ScreenPitchKit,
  generateScreenPitchKit,
} from "@/lib/ai/pitch-generator";

export interface ScreenPitchItem {
  id: string;
  applicationId: string | null;
  title: string;
  companyContext: string;
  roleTarget: string;
  pitchPersona: string;
  transitionReason: string | null;
  targetCompBand: string | null;
  kit: ScreenPitchKit;
  createdAt: string;
  updatedAt: string;
}

export interface PitchAppOption {
  id: string;
  company: string;
  position: string;
  status: string;
}

function serializeScreenPitch(record: {
  id: string;
  applicationId: string | null;
  title: string;
  companyContext: string;
  roleTarget: string;
  pitchPersona: string;
  transitionReason: string | null;
  targetCompBand: string | null;
  kitJson: string;
  createdAt: Date;
  updatedAt: Date;
}): ScreenPitchItem | null {
  try {
    const kit = JSON.parse(record.kitJson) as ScreenPitchKit;
    return {
      id: record.id,
      applicationId: record.applicationId,
      title: record.title,
      companyContext: record.companyContext,
      roleTarget: record.roleTarget,
      pitchPersona: record.pitchPersona,
      transitionReason: record.transitionReason,
      targetCompBand: record.targetCompBand,
      kit,
      createdAt: record.createdAt.toISOString(),
      updatedAt: record.updatedAt.toISOString(),
    };
  } catch {
    return null;
  }
}

/**
 * Loads saved Recruiter Screen & Elevator Pitch kits, linkable applications, and AI credit balance.
 */
export async function getScreenPitchesOverviewAction(): Promise<{
  success: boolean;
  pitches?: ScreenPitchItem[];
  applications?: PitchAppOption[];
  creditBalance: number;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return { success: false, error: "Unauthorized", creditBalance: 0 };
    }

    const [creditSummary, rawPitches, rawApps] = await Promise.all([
      getOrCreateUserCredit(user.id),
      prisma.screenPitch.findMany({
        where: { userId: user.id },
        orderBy: { updatedAt: "desc" },
      }),
      prisma.application.findMany({
        where: { userId: user.id },
        include: { job: { select: { company: true, position: true } } },
        orderBy: { updatedAt: "desc" },
        take: 40,
      }),
    ]);

    const pitches: ScreenPitchItem[] = [];
    for (const r of rawPitches) {
      const item = serializeScreenPitch(r);
      if (item) pitches.push(item);
    }

    const applications: PitchAppOption[] = rawApps.map((a) => ({
      id: a.id,
      company: a.job.company,
      position: a.job.position,
      status: a.status,
    }));

    return {
      success: true,
      pitches,
      applications,
      creditBalance: creditSummary.balance,
    };
  } catch (error) {
    console.error("Error loading screen pitches overview:", error);
    return {
      success: false,
      error: "Failed to load screen pitch vault",
      creditBalance: 0,
    };
  }
}

/**
 * Synthesizes a multi-duration Elevator Pitch & Screen Q&A Kit (1 Credit).
 */
export async function createScreenPitchKitAction(params: {
  applicationId?: string;
  companyContext: string;
  roleTarget: string;
  pitchPersona: PitchPersona;
  transitionReason?: string;
  targetCompBand?: string;
}): Promise<{
  success: boolean;
  pitch?: ScreenPitchItem;
  creditBalance?: number;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) return { success: false, error: "Unauthorized" };

    const companyContext = params.companyContext.trim();
    const roleTarget = params.roleTarget.trim();
    if (!companyContext || !roleTarget) {
      return { success: false, error: "Company and target role are required." };
    }

    const cost = CREDIT_COSTS.SCREEN_PITCH || 1;
    const creditCheck = await hasEnoughCredits(user.id, cost);
    if (!creditCheck.hasEnough) {
      return {
        success: false,
        error: `Insufficient AI credits (${creditCheck.currentBalance} left). Crafting a Screen Pitch Kit requires ${cost} credit.`,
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

    const [profile, cachedDossier, stories] = await Promise.all([
      prisma.profile.findUnique({
        where: { userId: user.id },
        select: { headline: true },
      }),
      prisma.companyDossier.findUnique({
        where: { company: companyContext.toLowerCase() },
        select: { dossier: true },
      }),
      prisma.behavioralStory.findMany({
        where: { userId: user.id },
        select: { title: true, quantifiedMetric: true, result: true },
        orderBy: [{ staffLevelScore: "desc" }, { updatedAt: "desc" }],
        take: 3,
      }),
    ]);

    const topStoriesSummary = stories.map(
      (s) =>
        `${s.title}${s.quantifiedMetric ? ` (${s.quantifiedMetric})` : ""}: ${s.result.slice(0, 120)}`
    );

    const kit = await generateScreenPitchKit({
      companyContext,
      roleTarget,
      pitchPersona: params.pitchPersona,
      transitionReason: params.transitionReason,
      targetCompBand: params.targetCompBand,
      candidateHeadline: profile?.headline || undefined,
      topStoriesSummary,
      jobDescription,
      dossierSummary: cachedDossier?.dossier?.slice(0, 500),
    });

    const deductRes = await deductCredits({
      userId: user.id,
      amount: cost,
      action: "SCREEN_PITCH",
      description: `Synthesized Screen Pitch Kit for ${companyContext} (${roleTarget})`,
    });

    const record = await prisma.screenPitch.create({
      data: {
        userId: user.id,
        applicationId: validAppId,
        title: kit.title,
        companyContext,
        roleTarget,
        pitchPersona: params.pitchPersona,
        transitionReason: params.transitionReason?.trim() || null,
        targetCompBand: params.targetCompBand?.trim() || null,
        kitJson: JSON.stringify(kit),
      },
    });

    if (validAppId) {
      await prisma.applicationEvent.create({
        data: {
          applicationId: validAppId,
          type: "NOTE_ADDED",
          description: `Generated Screen Pitch & Comp Script Kit for ${roleTarget} at ${companyContext}`,
        },
      });
      revalidatePath(`/applications/${validAppId}`);
    }

    revalidatePath("/coach/pitches");

    return {
      success: true,
      pitch: serializeScreenPitch(record) || undefined,
      creditBalance: deductRes.balanceAfter ?? 0,
    };
  } catch (error) {
    console.error("Error generating screen pitch kit:", error);
    return { success: false, error: "Failed to build screen pitch kit." };
  }
}

/**
 * Loads one of the curated Screen Pitch presets (0 credits).
 */
export async function loadPresetScreenPitchAction(presetId: string): Promise<{
  success: boolean;
  pitch?: ScreenPitchItem;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) return { success: false, error: "Unauthorized" };

    const preset = SCREEN_PITCH_PRESETS[presetId];
    if (!preset) return { success: false, error: "Unknown preset" };

    const record = await prisma.screenPitch.create({
      data: {
        userId: user.id,
        applicationId: null,
        title: preset.kit.title,
        companyContext: preset.companyContext,
        roleTarget: preset.roleTarget,
        pitchPersona: preset.pitchPersona,
        transitionReason: preset.transitionReason,
        targetCompBand: preset.targetCompBand,
        kitJson: JSON.stringify(preset.kit),
      },
    });

    revalidatePath("/coach/pitches");
    return {
      success: true,
      pitch: serializeScreenPitch(record) || undefined,
    };
  } catch (error) {
    console.error("Error loading screen pitch preset:", error);
    return { success: false, error: "Failed to load preset pitch kit." };
  }
}

/**
 * Deletes a saved Screen Pitch Kit.
 */
export async function deleteScreenPitchAction(pitchId: string): Promise<{
  success: boolean;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) return { success: false, error: "Unauthorized" };

    const existing = await prisma.screenPitch.findUnique({ where: { id: pitchId } });
    if (!existing || existing.userId !== user.id) {
      return { success: false, error: "Pitch kit not found" };
    }

    await prisma.screenPitch.delete({ where: { id: pitchId } });
    revalidatePath("/coach/pitches");
    return { success: true };
  } catch (error) {
    console.error("Error deleting screen pitch:", error);
    return { success: false, error: "Failed to delete pitch kit." };
  }
}
