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
  generateNarrativeShield,
  NARRATIVE_SHIELD_PRESETS,
  NarrativeScenarioType,
  NarrativeShieldReport,
} from "@/lib/ai/narrative-shield";

export interface NarrativeShieldItem {
  id: string;
  title: string;
  scenarioType: string;
  targetRole: string;
  rawSituation: string;
  shieldScore: number;
  riskLevel: string;
  report: NarrativeShieldReport;
  createdAt: string;
  updatedAt: string;
}

function serializeShield(record: {
  id: string;
  title: string;
  scenarioType: string;
  targetRole: string;
  rawSituation: string;
  shieldScore: number;
  riskLevel: string;
  shieldJson: string;
  createdAt: Date;
  updatedAt: Date;
}): NarrativeShieldItem | null {
  try {
    return {
      id: record.id,
      title: record.title,
      scenarioType: record.scenarioType,
      targetRole: record.targetRole,
      rawSituation: record.rawSituation,
      shieldScore: record.shieldScore,
      riskLevel: record.riskLevel,
      report: JSON.parse(record.shieldJson) as NarrativeShieldReport,
      createdAt: record.createdAt.toISOString(),
      updatedAt: record.updatedAt.toISOString(),
    };
  } catch {
    return null;
  }
}

/**
 * Loads saved NarrativeShield records and user credit balance.
 */
export async function getNarrativeShieldsOverviewAction(): Promise<{
  success: boolean;
  shields?: NarrativeShieldItem[];
  creditBalance: number;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return { success: false, error: "Unauthorized", creditBalance: 0 };
    }

    const [creditSummary, rawShields] = await Promise.all([
      getOrCreateUserCredit(user.id),
      prisma.narrativeShield.findMany({
        where: { userId: user.id },
        orderBy: { updatedAt: "desc" },
      }),
    ]);

    const shields: NarrativeShieldItem[] = [];
    for (const r of rawShields) {
      const item = serializeShield(r);
      if (item) shields.push(item);
    }

    return {
      success: true,
      shields,
      creditBalance: creditSummary.balance,
    };
  } catch (error) {
    console.error("Error loading narrative shields:", error);
    return {
      success: false,
      error: "Failed to load narrative shields",
      creditBalance: 0,
    };
  }
}

/**
 * Generates an objection-neutralizing Narrative Shield packet (1 Credit).
 */
export async function createNarrativeShieldAction(params: {
  scenarioType: NarrativeScenarioType;
  targetRole: string;
  rawSituation: string;
}): Promise<{
  success: boolean;
  shield?: NarrativeShieldItem;
  creditBalance?: number;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) return { success: false, error: "Unauthorized" };

    const rawSituation = params.rawSituation.trim();
    if (rawSituation.length < 25) {
      return {
        success: false,
        error: "Please describe your career situation in at least 25 characters.",
      };
    }

    const targetRole = params.targetRole.trim() || "Senior Software Engineer";

    const cost = CREDIT_COSTS.NARRATIVE_SHIELD || 1;
    const creditCheck = await hasEnoughCredits(user.id, cost);
    if (!creditCheck.hasEnough) {
      return {
        success: false,
        error: `Insufficient AI credits (${creditCheck.currentBalance} left). Building a Narrative Shield requires ${cost} credit.`,
        creditBalance: creditCheck.currentBalance,
      };
    }

    const report = await generateNarrativeShield({
      scenarioType: params.scenarioType,
      targetRole,
      rawSituation,
    });

    const deductRes = await deductCredits({
      userId: user.id,
      amount: cost,
      action: "NARRATIVE_SHIELD",
      description: `Built Narrative Shield (${params.scenarioType} — ${targetRole})`,
    });

    const record = await prisma.narrativeShield.create({
      data: {
        userId: user.id,
        title: report.headlineTitle,
        scenarioType: params.scenarioType,
        targetRole,
        rawSituation,
        shieldScore: report.shieldScore,
        riskLevel: report.riskLevel,
        shieldJson: JSON.stringify(report),
      },
    });

    revalidatePath("/coach/narrative-shield");
    return {
      success: true,
      shield: serializeShield(record) || undefined,
      creditBalance: deductRes.balanceAfter ?? 0,
    };
  } catch (error) {
    console.error("Error generating narrative shield:", error);
    return { success: false, error: "Failed to build Narrative Shield." };
  }
}

/**
 * Loads one of the curated 0-credit benchmark shields.
 */
export async function loadPresetNarrativeShieldAction(presetId: string): Promise<{
  success: boolean;
  shield?: NarrativeShieldItem;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) return { success: false, error: "Unauthorized" };

    const preset = NARRATIVE_SHIELD_PRESETS[presetId];
    if (!preset) return { success: false, error: "Unknown narrative shield preset" };

    const record = await prisma.narrativeShield.create({
      data: {
        userId: user.id,
        title: preset.report.headlineTitle,
        scenarioType: preset.scenarioType,
        targetRole: preset.targetRole,
        rawSituation: preset.rawSituation,
        shieldScore: preset.report.shieldScore,
        riskLevel: preset.report.riskLevel,
        shieldJson: JSON.stringify(preset.report),
      },
    });

    revalidatePath("/coach/narrative-shield");
    return { success: true, shield: serializeShield(record) || undefined };
  } catch (error) {
    console.error("Error loading narrative shield preset:", error);
    return { success: false, error: "Failed to load benchmark shield." };
  }
}

/**
 * Deletes a saved NarrativeShield record.
 */
export async function deleteNarrativeShieldAction(id: string): Promise<{
  success: boolean;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) return { success: false, error: "Unauthorized" };

    const existing = await prisma.narrativeShield.findUnique({ where: { id } });
    if (!existing || existing.userId !== user.id) {
      return { success: false, error: "Narrative shield not found" };
    }

    await prisma.narrativeShield.delete({ where: { id } });
    revalidatePath("/coach/narrative-shield");
    return { success: true };
  } catch (error) {
    console.error("Error deleting narrative shield:", error);
    return { success: false, error: "Failed to delete narrative shield." };
  }
}
