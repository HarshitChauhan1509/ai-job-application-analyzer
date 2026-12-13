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
  ComparisonOfferEntry,
  OFFER_COMPARISON_PRESETS,
  OfferComparisonVerdict,
  OfferStage,
  PriorityWeights,
  generateOfferComparisonVerdict,
} from "@/lib/ai/offer-comparator";

export interface OfferComparisonItem {
  id: string;
  title: string;
  offers: ComparisonOfferEntry[];
  weights: PriorityWeights;
  verdict: OfferComparisonVerdict;
  createdAt: string;
  updatedAt: string;
}

function serializeComparison(record: {
  id: string;
  title: string;
  offersJson: string;
  weightsJson: string;
  verdictJson: string;
  createdAt: Date;
  updatedAt: Date;
}): OfferComparisonItem | null {
  try {
    return {
      id: record.id,
      title: record.title,
      offers: JSON.parse(record.offersJson) as ComparisonOfferEntry[],
      weights: JSON.parse(record.weightsJson) as PriorityWeights,
      verdict: JSON.parse(record.verdictJson) as OfferComparisonVerdict,
      createdAt: record.createdAt.toISOString(),
      updatedAt: record.updatedAt.toISOString(),
    };
  } catch {
    return null;
  }
}

/**
 * Loads saved Offer Comparisons, logged JobOffer records converted to entries, and AI credit balance.
 */
export async function getOfferComparisonOverviewAction(): Promise<{
  success: boolean;
  comparisons?: OfferComparisonItem[];
  loggedOfferEntries?: ComparisonOfferEntry[];
  creditBalance: number;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return { success: false, error: "Unauthorized", creditBalance: 0 };
    }

    const [creditSummary, rawComparisons, rawJobOffers] = await Promise.all([
      getOrCreateUserCredit(user.id),
      prisma.offerComparison.findMany({
        where: { userId: user.id },
        orderBy: { updatedAt: "desc" },
      }),
      prisma.jobOffer.findMany({
        where: { userId: user.id },
        orderBy: { annualTC: "desc" },
        take: 10,
      }),
    ]);

    const comparisons: OfferComparisonItem[] = [];
    for (const r of rawComparisons) {
      const item = serializeComparison(r);
      if (item) comparisons.push(item);
    }

    const loggedOfferEntries: ComparisonOfferEntry[] = rawJobOffers.map((jo) => {
      const annualEquity =
        jo.vestingYears > 0
          ? Math.round(jo.equityEstimatedValue / jo.vestingYears)
          : 0;
      const inferredStage: OfferStage =
        jo.equityType === "RSU"
          ? "PUBLIC"
          : jo.equityType === "OPTIONS"
            ? "SERIES_AB"
            : "LATE_PRIVATE";

      return {
        id: jo.id,
        company: jo.company,
        role: jo.role,
        stage: inferredStage,
        baseSalary: Math.round(jo.baseSalary),
        targetBonus: Math.round(jo.targetBonus),
        signOnBonus: Math.round(jo.signOnBonus),
        annualEquityValue: annualEquity,
        liquidityDiscountPct: inferredStage === "PUBLIC" ? 0 : 40,
        scopeScore: 8,
        teamBarScore: 8,
        upsideScore: inferredStage === "SERIES_AB" ? 8 : 6,
        flexibilityScore: 7,
      };
    });

    return {
      success: true,
      comparisons,
      loggedOfferEntries,
      creditBalance: creditSummary.balance,
    };
  } catch (error) {
    console.error("Error loading offer comparisons:", error);
    return {
      success: false,
      error: "Failed to load offer decision matrix",
      creditBalance: 0,
    };
  }
}

/**
 * Evaluates competing offers across risk-adjusted 0.25x/1x/3x scenarios and leverage scripts (1 Credit).
 */
export async function createOfferComparisonAction(params: {
  title: string;
  offers: ComparisonOfferEntry[];
  weights: PriorityWeights;
}): Promise<{
  success: boolean;
  comparison?: OfferComparisonItem;
  creditBalance?: number;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) return { success: false, error: "Unauthorized" };

    if (!params.offers || params.offers.length < 2) {
      return {
        success: false,
        error: "Please include at least 2 offers to compare side-by-side.",
      };
    }

    const title =
      params.title.trim() ||
      params.offers.map((o) => o.company).slice(0, 3).join(" vs ");

    const cost = CREDIT_COSTS.OFFER_COMPARISON || 1;
    const creditCheck = await hasEnoughCredits(user.id, cost);
    if (!creditCheck.hasEnough) {
      return {
        success: false,
        error: `Insufficient AI credits (${creditCheck.currentBalance} left). Running a Multi-Offer Decision Matrix requires ${cost} credit.`,
        creditBalance: creditCheck.currentBalance,
      };
    }

    const verdict = await generateOfferComparisonVerdict({
      title,
      offers: params.offers,
      weights: params.weights,
    });

    const deductRes = await deductCredits({
      userId: user.id,
      amount: cost,
      action: "OFFER_COMPARISON",
      description: `Evaluated Multi-Offer Decision Matrix: ${title}`,
    });

    const record = await prisma.offerComparison.create({
      data: {
        userId: user.id,
        title,
        offersJson: JSON.stringify(params.offers),
        weightsJson: JSON.stringify(params.weights),
        verdictJson: JSON.stringify(verdict),
      },
    });

    revalidatePath("/offers/compare");

    return {
      success: true,
      comparison: serializeComparison(record) || undefined,
      creditBalance: deductRes.balanceAfter ?? 0,
    };
  } catch (error) {
    console.error("Error generating offer comparison:", error);
    return { success: false, error: "Failed to run offer comparison matrix." };
  }
}

/**
 * Loads one of the curated Multi-Offer Shootout presets (0 credits).
 */
export async function loadPresetOfferComparisonAction(
  presetId: string
): Promise<{
  success: boolean;
  comparison?: OfferComparisonItem;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) return { success: false, error: "Unauthorized" };

    const preset = OFFER_COMPARISON_PRESETS[presetId];
    if (!preset) return { success: false, error: "Unknown preset" };

    const verdict = await generateOfferComparisonVerdict({
      title: preset.title,
      offers: preset.offers,
      weights: preset.weights,
    });

    const record = await prisma.offerComparison.create({
      data: {
        userId: user.id,
        title: preset.title,
        offersJson: JSON.stringify(preset.offers),
        weightsJson: JSON.stringify(preset.weights),
        verdictJson: JSON.stringify(verdict),
      },
    });

    revalidatePath("/offers/compare");
    return {
      success: true,
      comparison: serializeComparison(record) || undefined,
    };
  } catch (error) {
    console.error("Error loading preset comparison:", error);
    return { success: false, error: "Failed to load preset comparison." };
  }
}

/**
 * Deletes a saved Offer Comparison.
 */
export async function deleteOfferComparisonAction(id: string): Promise<{
  success: boolean;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) return { success: false, error: "Unauthorized" };

    const existing = await prisma.offerComparison.findUnique({ where: { id } });
    if (!existing || existing.userId !== user.id) {
      return { success: false, error: "Comparison not found" };
    }

    await prisma.offerComparison.delete({ where: { id } });
    revalidatePath("/offers/compare");
    return { success: true };
  } catch (error) {
    console.error("Error deleting offer comparison:", error);
    return { success: false, error: "Failed to delete comparison." };
  }
}
