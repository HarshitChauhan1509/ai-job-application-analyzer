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
  CURATED_DRILL_PACKS,
  DrillCategory,
  DrillDifficulty,
  TechnicalDrillEvaluation,
  TechnicalDrillPrompt,
  evaluateTechnicalDrillSolution,
  generateCustomTechnicalDrill,
} from "@/lib/ai/drill-generator";

export interface TechnicalDrillAttemptItem {
  id: string;
  title: string;
  category: string;
  difficulty: string;
  companyTarget: string | null;
  prompt: TechnicalDrillPrompt;
  candidateSolution: string | null;
  evaluation: TechnicalDrillEvaluation | null;
  score: number | null;
  status: string;
  createdAt: string;
  updatedAt: string;
}

function serializeDrillAttempt(record: {
  id: string;
  title: string;
  category: string;
  difficulty: string;
  companyTarget: string | null;
  promptJson: string;
  candidateSolution: string | null;
  evaluationJson: string | null;
  score: number | null;
  status: string;
  createdAt: Date;
  updatedAt: Date;
}): TechnicalDrillAttemptItem | null {
  try {
    const prompt = JSON.parse(record.promptJson) as TechnicalDrillPrompt;
    let evaluation: TechnicalDrillEvaluation | null = null;
    if (record.evaluationJson) {
      try {
        evaluation = JSON.parse(record.evaluationJson) as TechnicalDrillEvaluation;
      } catch {}
    }

    return {
      id: record.id,
      title: record.title,
      category: record.category,
      difficulty: record.difficulty,
      companyTarget: record.companyTarget,
      prompt,
      candidateSolution: record.candidateSolution,
      evaluation,
      score: record.score,
      status: record.status,
      createdAt: record.createdAt.toISOString(),
      updatedAt: record.updatedAt.toISOString(),
    };
  } catch {
    return null;
  }
}

/**
 * Loads user's live technical screen drill attempts and credit balance.
 */
export async function getDrillsOverviewAction(): Promise<{
  success: boolean;
  attempts?: TechnicalDrillAttemptItem[];
  creditBalance: number;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return { success: false, error: "Unauthorized", creditBalance: 0 };
    }

    const [creditSummary, rawAttempts] = await Promise.all([
      getOrCreateUserCredit(user.id),
      prisma.technicalDrillAttempt.findMany({
        where: { userId: user.id },
        orderBy: { updatedAt: "desc" },
      }),
    ]);

    const attempts: TechnicalDrillAttemptItem[] = [];
    for (const r of rawAttempts) {
      const item = serializeDrillAttempt(r);
      if (item) attempts.push(item);
    }

    return {
      success: true,
      attempts,
      creditBalance: creditSummary.balance,
    };
  } catch (error) {
    console.error("Error loading technical drills:", error);
    return {
      success: false,
      error: "Failed to load technical drill arena",
      creditBalance: 0,
    };
  }
}

/**
 * Launches one of the curated Staff production debugging packs (0 credits).
 */
export async function startCuratedDrillAction(packId: string): Promise<{
  success: boolean;
  attempt?: TechnicalDrillAttemptItem;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) return { success: false, error: "Unauthorized" };

    const pack = CURATED_DRILL_PACKS[packId];
    if (!pack) return { success: false, error: "Unknown drill scenario" };

    const record = await prisma.technicalDrillAttempt.create({
      data: {
        userId: user.id,
        title: pack.title,
        category: pack.category,
        difficulty: pack.difficulty,
        companyTarget: pack.companyTarget,
        promptJson: JSON.stringify(pack),
        status: "IN_PROGRESS",
      },
    });

    revalidatePath("/coach/drills");
    return {
      success: true,
      attempt: serializeDrillAttempt(record) || undefined,
    };
  } catch (error) {
    console.error("Error launching curated drill:", error);
    return { success: false, error: "Failed to launch curated drill." };
  }
}

/**
 * Generates a custom AI production debugging / live-screen scenario (1 Credit).
 */
export async function createCustomDrillAction(params: {
  category: DrillCategory;
  difficulty: DrillDifficulty;
  companyTarget?: string;
  focusTopic?: string;
}): Promise<{
  success: boolean;
  attempt?: TechnicalDrillAttemptItem;
  creditBalance?: number;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) return { success: false, error: "Unauthorized" };

    const cost = CREDIT_COSTS.TECHNICAL_DRILL || 1;
    const creditCheck = await hasEnoughCredits(user.id, cost);
    if (!creditCheck.hasEnough) {
      return {
        success: false,
        error: `Insufficient AI credits (${creditCheck.currentBalance} left). Generating a custom drill requires ${cost} credit.`,
        creditBalance: creditCheck.currentBalance,
      };
    }

    const prompt = await generateCustomTechnicalDrill(params);

    const deductRes = await deductCredits({
      userId: user.id,
      amount: cost,
      action: "TECHNICAL_DRILL",
      description: `Generated custom technical screen drill: ${prompt.title}`,
    });

    const record = await prisma.technicalDrillAttempt.create({
      data: {
        userId: user.id,
        title: prompt.title,
        category: prompt.category,
        difficulty: prompt.difficulty,
        companyTarget: prompt.companyTarget,
        promptJson: JSON.stringify(prompt),
        status: "IN_PROGRESS",
      },
    });

    revalidatePath("/coach/drills");
    return {
      success: true,
      attempt: serializeDrillAttempt(record) || undefined,
      creditBalance: deductRes.balanceAfter ?? 0,
    };
  } catch (error) {
    console.error("Error generating custom drill:", error);
    return { success: false, error: "Failed to generate custom drill." };
  }
}

/**
 * Submits candidate diagnosis and evaluates against Staff interviewer rubrics (1 Credit).
 */
export async function submitDrillSolutionAction(
  attemptId: string,
  candidateSolution: string
): Promise<{
  success: boolean;
  attempt?: TechnicalDrillAttemptItem;
  creditBalance?: number;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) return { success: false, error: "Unauthorized" };

    const cleanSolution = candidateSolution.trim();
    if (cleanSolution.length < 25) {
      return {
        success: false,
        error: "Please write at least a brief root-cause diagnosis and fix (25+ chars).",
      };
    }

    const existing = await prisma.technicalDrillAttempt.findUnique({
      where: { id: attemptId },
    });
    if (!existing || existing.userId !== user.id) {
      return { success: false, error: "Drill attempt not found" };
    }

    const cost = CREDIT_COSTS.TECHNICAL_DRILL || 1;
    const creditCheck = await hasEnoughCredits(user.id, cost);
    if (!creditCheck.hasEnough) {
      return {
        success: false,
        error: `Insufficient AI credits (${creditCheck.currentBalance} left). Grading your drill requires ${cost} credit.`,
        creditBalance: creditCheck.currentBalance,
      };
    }

    const prompt = JSON.parse(existing.promptJson) as TechnicalDrillPrompt;
    const evaluation = await evaluateTechnicalDrillSolution({
      prompt,
      candidateSolution: cleanSolution,
    });

    const deductRes = await deductCredits({
      userId: user.id,
      amount: cost,
      action: "TECHNICAL_DRILL",
      description: `Evaluated Technical Screen Drill: ${existing.title}`,
    });

    const updated = await prisma.technicalDrillAttempt.update({
      where: { id: attemptId },
      data: {
        candidateSolution: cleanSolution,
        evaluationJson: JSON.stringify(evaluation),
        score: evaluation.score,
        status: "EVALUATED",
      },
    });

    revalidatePath("/coach/drills");
    return {
      success: true,
      attempt: serializeDrillAttempt(updated) || undefined,
      creditBalance: deductRes.balanceAfter ?? 0,
    };
  } catch (error) {
    console.error("Error submitting drill solution:", error);
    return { success: false, error: "Failed to evaluate drill walkthrough." };
  }
}

/**
 * Deletes a technical drill attempt.
 */
export async function deleteDrillAttemptAction(attemptId: string): Promise<{
  success: boolean;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) return { success: false, error: "Unauthorized" };

    const existing = await prisma.technicalDrillAttempt.findUnique({
      where: { id: attemptId },
    });
    if (!existing || existing.userId !== user.id) {
      return { success: false, error: "Drill attempt not found" };
    }

    await prisma.technicalDrillAttempt.delete({ where: { id: attemptId } });
    revalidatePath("/coach/drills");
    return { success: true };
  } catch (error) {
    console.error("Error deleting drill attempt:", error);
    return { success: false, error: "Failed to delete drill attempt." };
  }
}
