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
  EQUITY_WATERFALL_PRESETS,
  EquityWaterfallInput,
  EquityWaterfallReport,
  simulateEquityWaterfall,
} from "@/lib/ai/equity-waterfall";

export interface EquityOfferOption {
  id: string;
  company: string;
  role: string;
  equityType: string;
  equityShares: number;
  strikePrice: number;
  currentValuation: number;
  equityEstimatedValue: number;
}

export interface EquityWaterfallSimItem {
  id: string;
  jobOfferId: string | null;
  company: string;
  role: string;
  equityType: string;
  companyStage: string;
  grantHeadline: string;
  verdictLabel: string;
  expectedNetValue: number;
  report: EquityWaterfallReport;
  createdAt: string;
  updatedAt: string;
}

function serializeEquitySim(record: {
  id: string;
  jobOfferId: string | null;
  company: string;
  role: string;
  equityType: string;
  companyStage: string;
  grantHeadline: string;
  verdictLabel: string;
  expectedNetValue: number;
  reportJson: string;
  createdAt: Date;
  updatedAt: Date;
}): EquityWaterfallSimItem | null {
  try {
    return {
      id: record.id,
      jobOfferId: record.jobOfferId,
      company: record.company,
      role: record.role,
      equityType: record.equityType,
      companyStage: record.companyStage,
      grantHeadline: record.grantHeadline,
      verdictLabel: record.verdictLabel,
      expectedNetValue: record.expectedNetValue,
      report: JSON.parse(record.reportJson) as EquityWaterfallReport,
      createdAt: record.createdAt.toISOString(),
      updatedAt: record.updatedAt.toISOString(),
    };
  } catch {
    return null;
  }
}

/**
 * Loads saved Equity Waterfall simulations, logged offers for 1-click import, and AI credit balance.
 */
export async function getEquityWaterfallOverviewAction(): Promise<{
  success: boolean;
  sims?: EquityWaterfallSimItem[];
  loggedOffers?: EquityOfferOption[];
  creditBalance: number;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return { success: false, error: "Unauthorized", creditBalance: 0 };
    }

    const [creditSummary, rawSims, offers] = await Promise.all([
      getOrCreateUserCredit(user.id),
      prisma.equityWaterfallSim.findMany({
        where: { userId: user.id },
        orderBy: { updatedAt: "desc" },
      }),
      prisma.jobOffer.findMany({
        where: { userId: user.id },
        select: {
          id: true,
          company: true,
          role: true,
          equityType: true,
          equityShares: true,
          strikePrice: true,
          currentValuation: true,
          equityEstimatedValue: true,
        },
        orderBy: { updatedAt: "desc" },
      }),
    ]);

    const sims: EquityWaterfallSimItem[] = [];
    for (const r of rawSims) {
      const item = serializeEquitySim(r);
      if (item) sims.push(item);
    }

    return {
      success: true,
      sims,
      loggedOffers: offers,
      creditBalance: creditSummary.balance,
    };
  } catch (error) {
    console.error("Error loading equity waterfall overview:", error);
    return {
      success: false,
      error: "Failed to load equity waterfall simulations",
      creditBalance: 0,
    };
  }
}

/**
 * Runs deterministic 4-scenario equity waterfall + AI counsel (1 Credit).
 */
export async function runEquityWaterfallSimulationAction(params: {
  jobOfferId?: string;
  input: EquityWaterfallInput;
}): Promise<{
  success: boolean;
  sim?: EquityWaterfallSimItem;
  creditBalance?: number;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) return { success: false, error: "Unauthorized" };

    const cleanInput: EquityWaterfallInput = {
      ...params.input,
      company: params.input.company.trim() || "Target Startup",
      role: params.input.role.trim() || "Staff Software Engineer",
      shareCount: Math.max(1, Number(params.input.shareCount) || 1),
      strikePrice: Math.max(0, Number(params.input.strikePrice) || 0),
      current409AFmv: Math.max(0.01, Number(params.input.current409AFmv) || 1),
      preferredSharePrice: Math.max(0.01, Number(params.input.preferredSharePrice) || 1),
      currentValuationMillions: Math.max(1, Number(params.input.currentValuationMillions) || 50),
      liqPrefStackMillions: Math.max(0, Number(params.input.liqPrefStackMillions) || 0),
      expectedDilutionPct: Math.min(80, Math.max(0, Number(params.input.expectedDilutionPct) || 0)),
      ptewDays: Math.max(1, Number(params.input.ptewDays) || 90),
      effectiveTaxRatePct: Math.min(55, Math.max(5, Number(params.input.effectiveTaxRatePct) || 28)),
    };

    const cost = CREDIT_COSTS.EQUITY_WATERFALL || 1;
    const creditCheck = await hasEnoughCredits(user.id, cost);
    if (!creditCheck.hasEnough) {
      return {
        success: false,
        error: `Insufficient AI credits (${creditCheck.currentBalance} left). Running an Equity Waterfall analysis requires ${cost} credit.`,
        creditBalance: creditCheck.currentBalance,
      };
    }

    let validOfferId: string | null = null;
    if (params.jobOfferId) {
      const offer = await prisma.jobOffer.findUnique({
        where: { id: params.jobOfferId },
        select: { id: true, userId: true },
      });
      if (offer && offer.userId === user.id) {
        validOfferId = offer.id;
      }
    }

    const report = await simulateEquityWaterfall(cleanInput);

    const deductRes = await deductCredits({
      userId: user.id,
      amount: cost,
      action: "EQUITY_WATERFALL",
      description: `Simulated Equity Waterfall (${cleanInput.company} — ${cleanInput.equityType})`,
    });

    const record = await prisma.equityWaterfallSim.create({
      data: {
        userId: user.id,
        jobOfferId: validOfferId,
        company: cleanInput.company,
        role: cleanInput.role,
        equityType: cleanInput.equityType,
        companyStage: cleanInput.companyStage,
        grantHeadline: report.math.grantHeadline,
        verdictLabel: report.math.verdictLabel,
        expectedNetValue: report.math.baseCaseNetValue,
        reportJson: JSON.stringify(report),
      },
    });

    revalidatePath("/offers/equity");
    revalidatePath("/offers");
    return {
      success: true,
      sim: serializeEquitySim(record) || undefined,
      creditBalance: deductRes.balanceAfter ?? 0,
    };
  } catch (error) {
    console.error("Error running equity waterfall simulation:", error);
    return { success: false, error: "Failed to simulate equity waterfall." };
  }
}

/**
 * Loads one of the curated 0-credit Equity & 409A benchmark simulations.
 */
export async function loadPresetEquitySimAction(presetId: string): Promise<{
  success: boolean;
  sim?: EquityWaterfallSimItem;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) return { success: false, error: "Unauthorized" };

    const preset = EQUITY_WATERFALL_PRESETS[presetId];
    if (!preset) return { success: false, error: "Unknown equity simulation preset" };

    const record = await prisma.equityWaterfallSim.create({
      data: {
        userId: user.id,
        company: preset.report.input.company,
        role: preset.report.input.role,
        equityType: preset.report.input.equityType,
        companyStage: preset.report.input.companyStage,
        grantHeadline: preset.report.math.grantHeadline,
        verdictLabel: preset.report.math.verdictLabel,
        expectedNetValue: preset.report.math.baseCaseNetValue,
        reportJson: JSON.stringify(preset.report),
      },
    });

    revalidatePath("/offers/equity");
    return { success: true, sim: serializeEquitySim(record) || undefined };
  } catch (error) {
    console.error("Error loading preset equity simulation:", error);
    return { success: false, error: "Failed to load preset simulation." };
  }
}

/**
 * Deletes a saved EquityWaterfallSim record.
 */
export async function deleteEquityWaterfallSimAction(id: string): Promise<{
  success: boolean;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) return { success: false, error: "Unauthorized" };

    const existing = await prisma.equityWaterfallSim.findUnique({ where: { id } });
    if (!existing || existing.userId !== user.id) {
      return { success: false, error: "Equity simulation not found" };
    }

    await prisma.equityWaterfallSim.delete({ where: { id } });
    revalidatePath("/offers/equity");
    return { success: true };
  } catch (error) {
    console.error("Error deleting equity simulation:", error);
    return { success: false, error: "Failed to delete equity simulation." };
  }
}
