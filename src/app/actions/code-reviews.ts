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
  CURATED_PR_REVIEWS,
  CodeReviewDifficulty,
  CodeReviewDomainTag,
  CodeReviewEvaluation,
  HiddenPrBug,
  evaluateCandidateCodeReview,
  generateCustomCodeReviewPR,
} from "@/lib/ai/code-review-sim";

export interface CodeReviewSimItem {
  id: string;
  title: string;
  domainTag: string;
  difficulty: string;
  prSummary: string;
  diffText: string;
  hiddenBugsCount: number;
  candidateReviewText: string | null;
  evaluation: CodeReviewEvaluation | null;
  score: number | null;
  status: string;
  createdAt: string;
  updatedAt: string;
}

function serializeCodeReviewSim(record: {
  id: string;
  title: string;
  domainTag: string;
  difficulty: string;
  prSummary: string;
  diffText: string;
  hiddenBugsJson: string;
  candidateReviewText: string | null;
  evaluationJson: string | null;
  score: number | null;
  status: string;
  createdAt: Date;
  updatedAt: Date;
}): CodeReviewSimItem | null {
  try {
    let hiddenCount = 3;
    try {
      const bugs = JSON.parse(record.hiddenBugsJson);
      if (Array.isArray(bugs)) hiddenCount = bugs.length;
    } catch {}

    let evaluation: CodeReviewEvaluation | null = null;
    if (record.evaluationJson) {
      try {
        evaluation = JSON.parse(record.evaluationJson) as CodeReviewEvaluation;
      } catch {}
    }

    return {
      id: record.id,
      title: record.title,
      domainTag: record.domainTag,
      difficulty: record.difficulty,
      prSummary: record.prSummary,
      diffText: record.diffText,
      hiddenBugsCount: hiddenCount,
      candidateReviewText: record.candidateReviewText,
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
 * Loads saved PR code review simulations and user credit balance.
 */
export async function getCodeReviewsOverviewAction(): Promise<{
  success: boolean;
  sims?: CodeReviewSimItem[];
  creditBalance: number;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return { success: false, error: "Unauthorized", creditBalance: 0 };
    }

    const [creditSummary, rawSims] = await Promise.all([
      getOrCreateUserCredit(user.id),
      prisma.codeReviewSim.findMany({
        where: { userId: user.id },
        orderBy: { updatedAt: "desc" },
      }),
    ]);

    const sims: CodeReviewSimItem[] = [];
    for (const r of rawSims) {
      const item = serializeCodeReviewSim(r);
      if (item) sims.push(item);
    }

    return {
      success: true,
      sims,
      creditBalance: creditSummary.balance,
    };
  } catch (error) {
    console.error("Error loading PR review simulations:", error);
    return {
      success: false,
      error: "Failed to load code review simulations",
      creditBalance: 0,
    };
  }
}

/**
 * Launches one of the curated 0-credit PR Code Review simulations.
 */
export async function startCuratedCodeReviewAction(presetId: string): Promise<{
  success: boolean;
  sim?: CodeReviewSimItem;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) return { success: false, error: "Unauthorized" };

    const preset = CURATED_PR_REVIEWS[presetId];
    if (!preset) return { success: false, error: "Unknown PR scenario" };

    const record = await prisma.codeReviewSim.create({
      data: {
        userId: user.id,
        title: preset.title,
        domainTag: preset.domainTag,
        difficulty: preset.difficulty,
        prSummary: preset.prSummary,
        diffText: preset.diffText,
        hiddenBugsJson: JSON.stringify(preset.hiddenBugs),
        status: "OPEN",
      },
    });

    revalidatePath("/coach/reviews");
    return { success: true, sim: serializeCodeReviewSim(record) || undefined };
  } catch (error) {
    console.error("Error starting curated PR review:", error);
    return { success: false, error: "Failed to start PR review scenario." };
  }
}

/**
 * Generates a custom PR diff challenge with hidden invariants (1 Credit).
 */
export async function createCustomCodeReviewAction(params: {
  domainTag: CodeReviewDomainTag;
  difficulty: CodeReviewDifficulty;
  topic?: string;
}): Promise<{
  success: boolean;
  sim?: CodeReviewSimItem;
  creditBalance?: number;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) return { success: false, error: "Unauthorized" };

    const cost = CREDIT_COSTS.CODE_REVIEW_SIM || 1;
    const creditCheck = await hasEnoughCredits(user.id, cost);
    if (!creditCheck.hasEnough) {
      return {
        success: false,
        error: `Insufficient AI credits (${creditCheck.currentBalance} left). Generating a custom PR challenge requires ${cost} credit.`,
        creditBalance: creditCheck.currentBalance,
      };
    }

    const generated = await generateCustomCodeReviewPR(params);

    const deductRes = await deductCredits({
      userId: user.id,
      amount: cost,
      action: "CODE_REVIEW_SIM",
      description: `Generated PR review simulation (${generated.title})`,
    });

    const record = await prisma.codeReviewSim.create({
      data: {
        userId: user.id,
        title: generated.title,
        domainTag: generated.domainTag,
        difficulty: generated.difficulty,
        prSummary: generated.prSummary,
        diffText: generated.diffText,
        hiddenBugsJson: JSON.stringify(generated.hiddenBugs),
        status: "OPEN",
      },
    });

    revalidatePath("/coach/reviews");
    return {
      success: true,
      sim: serializeCodeReviewSim(record) || undefined,
      creditBalance: deductRes.balanceAfter ?? 0,
    };
  } catch (error) {
    console.error("Error creating custom PR review:", error);
    return { success: false, error: "Failed to generate custom PR diff." };
  }
}

/**
 * Grades a candidate's submitted PR review against hidden bugs and Staff tone (1 Credit).
 */
export async function submitCodeReviewAction(params: {
  simId: string;
  reviewText: string;
}): Promise<{
  success: boolean;
  sim?: CodeReviewSimItem;
  creditBalance?: number;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) return { success: false, error: "Unauthorized" };

    const text = params.reviewText.trim();
    if (text.length < 25) {
      return {
        success: false,
        error: "Please write thorough PR comments identifying blockers and suggestions (at least 25 characters).",
      };
    }

    const existing = await prisma.codeReviewSim.findUnique({
      where: { id: params.simId },
    });
    if (!existing || existing.userId !== user.id) {
      return { success: false, error: "Code review simulation not found" };
    }

    const cost = CREDIT_COSTS.CODE_REVIEW_SIM || 1;
    const creditCheck = await hasEnoughCredits(user.id, cost);
    if (!creditCheck.hasEnough) {
      return {
        success: false,
        error: `Insufficient AI credits (${creditCheck.currentBalance} left). Grading a PR review requires ${cost} credit.`,
        creditBalance: creditCheck.currentBalance,
      };
    }

    let hiddenBugs: HiddenPrBug[] = [];
    try {
      hiddenBugs = JSON.parse(existing.hiddenBugsJson) as HiddenPrBug[];
    } catch {}

    const evaluation = await evaluateCandidateCodeReview({
      title: existing.title,
      diffText: existing.diffText,
      hiddenBugs,
      candidateReviewText: text,
    });

    const deductRes = await deductCredits({
      userId: user.id,
      amount: cost,
      action: "CODE_REVIEW_SIM",
      description: `Graded PR Code Review (${existing.title})`,
    });

    const updated = await prisma.codeReviewSim.update({
      where: { id: existing.id },
      data: {
        candidateReviewText: text,
        evaluationJson: JSON.stringify(evaluation),
        score: evaluation.overallScore,
        status: "REVIEWED",
      },
    });

    revalidatePath("/coach/reviews");
    return {
      success: true,
      sim: serializeCodeReviewSim(updated) || undefined,
      creditBalance: deductRes.balanceAfter ?? 0,
    };
  } catch (error) {
    console.error("Error submitting PR code review:", error);
    return { success: false, error: "Failed to evaluate PR review comments." };
  }
}

/**
 * Deletes a saved CodeReviewSim record.
 */
export async function deleteCodeReviewSimAction(id: string): Promise<{
  success: boolean;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) return { success: false, error: "Unauthorized" };

    const existing = await prisma.codeReviewSim.findUnique({ where: { id } });
    if (!existing || existing.userId !== user.id) {
      return { success: false, error: "Code review simulation not found" };
    }

    await prisma.codeReviewSim.delete({ where: { id } });
    revalidatePath("/coach/reviews");
    return { success: true };
  } catch (error) {
    console.error("Error deleting code review simulation:", error);
    return { success: false, error: "Failed to delete code review simulation." };
  }
}
