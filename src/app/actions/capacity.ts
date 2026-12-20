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
  CAPACITY_ESTIMATE_PRESETS,
  CapacityInputParams,
  SystemArchetype,
  SystemCapacityReport,
  generateSystemCapacityReport,
} from "@/lib/ai/capacity-estimator";

export interface CapacityEstimateItem {
  id: string;
  systemName: string;
  archetype: string;
  dauCount: number;
  readsPerUserDay: number;
  writesPerUserDay: number;
  avgPayloadKb: number;
  retentionYears: number;
  peakMultiplier: number;
  replicationFactor: number;
  companyTarget: string | null;
  report: SystemCapacityReport;
  createdAt: string;
  updatedAt: string;
}

function serializeEstimate(record: {
  id: string;
  systemName: string;
  archetype: string;
  dauCount: number;
  readsPerUserDay: number;
  writesPerUserDay: number;
  avgPayloadKb: number;
  retentionYears: number;
  peakMultiplier: number;
  replicationFactor: number;
  companyTarget: string | null;
  reportJson: string;
  createdAt: Date;
  updatedAt: Date;
}): CapacityEstimateItem | null {
  try {
    return {
      id: record.id,
      systemName: record.systemName,
      archetype: record.archetype,
      dauCount: record.dauCount,
      readsPerUserDay: record.readsPerUserDay,
      writesPerUserDay: record.writesPerUserDay,
      avgPayloadKb: record.avgPayloadKb,
      retentionYears: record.retentionYears,
      peakMultiplier: record.peakMultiplier,
      replicationFactor: record.replicationFactor,
      companyTarget: record.companyTarget,
      report: JSON.parse(record.reportJson) as SystemCapacityReport,
      createdAt: record.createdAt.toISOString(),
      updatedAt: record.updatedAt.toISOString(),
    };
  } catch {
    return null;
  }
}

/**
 * Loads saved back-of-the-envelope capacity estimates and AI credit balance.
 */
export async function getCapacityEstimatesOverviewAction(): Promise<{
  success: boolean;
  estimates?: CapacityEstimateItem[];
  creditBalance: number;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return { success: false, error: "Unauthorized", creditBalance: 0 };
    }

    const [creditSummary, rawEstimates] = await Promise.all([
      getOrCreateUserCredit(user.id),
      prisma.systemCapacityEstimate.findMany({
        where: { userId: user.id },
        orderBy: { updatedAt: "desc" },
      }),
    ]);

    const estimates: CapacityEstimateItem[] = [];
    for (const r of rawEstimates) {
      const item = serializeEstimate(r);
      if (item) estimates.push(item);
    }

    return {
      success: true,
      estimates,
      creditBalance: creditSummary.balance,
    };
  } catch (error) {
    console.error("Error loading capacity estimates overview:", error);
    return {
      success: false,
      error: "Failed to load capacity estimates",
      creditBalance: 0,
    };
  }
}

/**
 * Computes deterministic capacity math and generates Staff bottleneck critique (1 Credit).
 */
export async function runCapacityEstimateAction(
  params: Omit<CapacityInputParams, "archetype"> & { archetype: SystemArchetype }
): Promise<{
  success: boolean;
  estimate?: CapacityEstimateItem;
  creditBalance?: number;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) return { success: false, error: "Unauthorized" };

    const systemName = params.systemName.trim();
    if (systemName.length < 3) {
      return {
        success: false,
        error: "Please give this system estimate a descriptive name.",
      };
    }

    if (!Number.isFinite(params.dauCount) || params.dauCount <= 0) {
      return {
        success: false,
        error: "Daily Active Users (DAU) must be greater than zero.",
      };
    }

    const cost = CREDIT_COSTS.CAPACITY_ESTIMATE || 1;
    const creditCheck = await hasEnoughCredits(user.id, cost);
    if (!creditCheck.hasEnough) {
      return {
        success: false,
        error: `Insufficient AI credits (${creditCheck.currentBalance} left). Running a Capacity Estimate requires ${cost} credit.`,
        creditBalance: creditCheck.currentBalance,
      };
    }

    const cleanInput: CapacityInputParams = {
      systemName,
      archetype: params.archetype,
      dauCount: params.dauCount,
      readsPerUserDay: Math.max(0, params.readsPerUserDay),
      writesPerUserDay: Math.max(0, params.writesPerUserDay),
      avgPayloadKb: Math.max(0.1, params.avgPayloadKb),
      retentionYears: Math.max(0.25, params.retentionYears),
      peakMultiplier: Math.max(1, params.peakMultiplier),
      replicationFactor: Math.max(1, Math.round(params.replicationFactor)),
      companyTarget: params.companyTarget?.trim() || undefined,
    };

    const report = await generateSystemCapacityReport(cleanInput);

    const deductRes = await deductCredits({
      userId: user.id,
      amount: cost,
      action: "CAPACITY_ESTIMATE",
      description: `Sized ${cleanInput.systemName} (${cleanInput.dauCount.toLocaleString()} DAU)`,
    });

    const record = await prisma.systemCapacityEstimate.create({
      data: {
        userId: user.id,
        systemName: cleanInput.systemName,
        archetype: cleanInput.archetype,
        dauCount: cleanInput.dauCount,
        readsPerUserDay: cleanInput.readsPerUserDay,
        writesPerUserDay: cleanInput.writesPerUserDay,
        avgPayloadKb: cleanInput.avgPayloadKb,
        retentionYears: cleanInput.retentionYears,
        peakMultiplier: cleanInput.peakMultiplier,
        replicationFactor: cleanInput.replicationFactor,
        companyTarget: cleanInput.companyTarget || null,
        reportJson: JSON.stringify(report),
      },
    });

    revalidatePath("/architect/estimator");

    return {
      success: true,
      estimate: serializeEstimate(record) || undefined,
      creditBalance: deductRes.balanceAfter ?? 0,
    };
  } catch (error) {
    console.error("Error running capacity estimate:", error);
    return { success: false, error: "Failed to run capacity estimation." };
  }
}

/**
 * Loads one of the curated 0-credit Staff capacity modeling presets.
 */
export async function loadPresetCapacityEstimateAction(presetId: string): Promise<{
  success: boolean;
  estimate?: CapacityEstimateItem;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) return { success: false, error: "Unauthorized" };

    const preset = CAPACITY_ESTIMATE_PRESETS[presetId];
    if (!preset) return { success: false, error: "Unknown preset architecture" };

    const record = await prisma.systemCapacityEstimate.create({
      data: {
        userId: user.id,
        systemName: preset.input.systemName,
        archetype: preset.input.archetype,
        dauCount: preset.input.dauCount,
        readsPerUserDay: preset.input.readsPerUserDay,
        writesPerUserDay: preset.input.writesPerUserDay,
        avgPayloadKb: preset.input.avgPayloadKb,
        retentionYears: preset.input.retentionYears,
        peakMultiplier: preset.input.peakMultiplier,
        replicationFactor: preset.input.replicationFactor,
        companyTarget: preset.input.companyTarget || null,
        reportJson: JSON.stringify(preset.report),
      },
    });

    revalidatePath("/architect/estimator");
    return { success: true, estimate: serializeEstimate(record) || undefined };
  } catch (error) {
    console.error("Error loading capacity preset:", error);
    return { success: false, error: "Failed to load preset estimate." };
  }
}

/**
 * Deletes a saved capacity estimate.
 */
export async function deleteCapacityEstimateAction(id: string): Promise<{
  success: boolean;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) return { success: false, error: "Unauthorized" };

    const existing = await prisma.systemCapacityEstimate.findUnique({ where: { id } });
    if (!existing || existing.userId !== user.id) {
      return { success: false, error: "Capacity estimate not found" };
    }

    await prisma.systemCapacityEstimate.delete({ where: { id } });
    revalidatePath("/architect/estimator");
    return { success: true };
  } catch (error) {
    console.error("Error deleting capacity estimate:", error);
    return { success: false, error: "Failed to delete capacity estimate." };
  }
}
