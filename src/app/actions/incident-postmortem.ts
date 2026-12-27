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
  CURATED_INCIDENTS,
  IncidentDomainTag,
  IncidentPostMortemEval,
  IncidentScenarioSpec,
  evaluateIncidentPostMortem,
  generateCustomIncidentScenario,
} from "@/lib/ai/incident-postmortem";

export interface IncidentPostMortemItem {
  id: string;
  title: string;
  severity: string;
  domainTag: string;
  scenario: IncidentScenarioSpec;
  candidateWriteupText: string | null;
  evaluation: IncidentPostMortemEval | null;
  score: number | null;
  status: string;
  createdAt: string;
  updatedAt: string;
}

function serializePostMortem(record: {
  id: string;
  title: string;
  severity: string;
  domainTag: string;
  scenarioJson: string;
  candidateWriteupText: string | null;
  evaluationJson: string | null;
  score: number | null;
  status: string;
  createdAt: Date;
  updatedAt: Date;
}): IncidentPostMortemItem | null {
  try {
    let evaluation: IncidentPostMortemEval | null = null;
    if (record.evaluationJson) {
      try {
        evaluation = JSON.parse(record.evaluationJson) as IncidentPostMortemEval;
      } catch {}
    }

    return {
      id: record.id,
      title: record.title,
      severity: record.severity,
      domainTag: record.domainTag,
      scenario: JSON.parse(record.scenarioJson) as IncidentScenarioSpec,
      candidateWriteupText: record.candidateWriteupText,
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
 * Loads saved Production Incident Post-Mortem simulations and credit balance.
 */
export async function getIncidentPostMortemsOverviewAction(): Promise<{
  success: boolean;
  sims?: IncidentPostMortemItem[];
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
      prisma.incidentPostMortemSim.findMany({
        where: { userId: user.id },
        orderBy: { updatedAt: "desc" },
      }),
    ]);

    const sims: IncidentPostMortemItem[] = [];
    for (const r of rawSims) {
      const item = serializePostMortem(r);
      if (item) sims.push(item);
    }

    return {
      success: true,
      sims,
      creditBalance: creditSummary.balance,
    };
  } catch (error) {
    console.error("Error loading incident post-mortems:", error);
    return {
      success: false,
      error: "Failed to load incident post-mortem scenarios",
      creditBalance: 0,
    };
  }
}

/**
 * Starts one of the curated 0-credit SEV-1/SEV-2 outage simulations.
 */
export async function startCuratedIncidentAction(presetId: string): Promise<{
  success: boolean;
  sim?: IncidentPostMortemItem;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) return { success: false, error: "Unauthorized" };

    const preset = CURATED_INCIDENTS[presetId];
    if (!preset) return { success: false, error: "Unknown incident scenario" };

    const record = await prisma.incidentPostMortemSim.create({
      data: {
        userId: user.id,
        title: preset.title,
        severity: preset.severity,
        domainTag: preset.domainTag,
        scenarioJson: JSON.stringify(preset),
        status: "OPEN",
      },
    });

    revalidatePath("/coach/postmortem");
    return { success: true, sim: serializePostMortem(record) || undefined };
  } catch (error) {
    console.error("Error starting curated incident:", error);
    return { success: false, error: "Failed to launch outage scenario." };
  }
}

/**
 * Synthesizes a custom SEV-1 outage scenario (1 Credit).
 */
export async function createCustomIncidentAction(params: {
  domainTag: IncidentDomainTag;
  severity: "SEV-1" | "SEV-2";
  topic?: string;
}): Promise<{
  success: boolean;
  sim?: IncidentPostMortemItem;
  creditBalance?: number;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) return { success: false, error: "Unauthorized" };

    const cost = CREDIT_COSTS.INCIDENT_POSTMORTEM || 1;
    const creditCheck = await hasEnoughCredits(user.id, cost);
    if (!creditCheck.hasEnough) {
      return {
        success: false,
        error: `Insufficient AI credits (${creditCheck.currentBalance} left). Generating a custom outage costs ${cost} credit.`,
        creditBalance: creditCheck.currentBalance,
      };
    }

    const scenario = await generateCustomIncidentScenario(params);

    const deductRes = await deductCredits({
      userId: user.id,
      amount: cost,
      action: "INCIDENT_POSTMORTEM",
      description: `Generated incident scenario (${scenario.title})`,
    });

    const record = await prisma.incidentPostMortemSim.create({
      data: {
        userId: user.id,
        title: scenario.title,
        severity: scenario.severity,
        domainTag: scenario.domainTag,
        scenarioJson: JSON.stringify(scenario),
        status: "OPEN",
      },
    });

    revalidatePath("/coach/postmortem");
    return {
      success: true,
      sim: serializePostMortem(record) || undefined,
      creditBalance: deductRes.balanceAfter ?? 0,
    };
  } catch (error) {
    console.error("Error creating custom incident:", error);
    return { success: false, error: "Failed to generate custom outage scenario." };
  }
}

/**
 * Grades a candidate's blameless SEV-1 post-mortem RCA & guardrails (1 Credit).
 */
export async function submitIncidentPostMortemAction(params: {
  simId: string;
  writeupText: string;
}): Promise<{
  success: boolean;
  sim?: IncidentPostMortemItem;
  creditBalance?: number;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) return { success: false, error: "Unauthorized" };

    const text = params.writeupText.trim();
    if (text.length < 30) {
      return {
        success: false,
        error: "Write out your root cause, immediate mitigation, and automated guardrails (30+ chars).",
      };
    }

    const existing = await prisma.incidentPostMortemSim.findUnique({
      where: { id: params.simId },
    });
    if (!existing || existing.userId !== user.id) {
      return { success: false, error: "Incident scenario not found" };
    }

    const cost = CREDIT_COSTS.INCIDENT_POSTMORTEM || 1;
    const creditCheck = await hasEnoughCredits(user.id, cost);
    if (!creditCheck.hasEnough) {
      return {
        success: false,
        error: `Insufficient AI credits (${creditCheck.currentBalance} left). Grading your post-mortem requires ${cost} credit.`,
        creditBalance: creditCheck.currentBalance,
      };
    }

    const scenario = JSON.parse(existing.scenarioJson) as IncidentScenarioSpec;
    const evaluation = await evaluateIncidentPostMortem({
      scenario,
      candidateWriteupText: text,
    });

    const deductRes = await deductCredits({
      userId: user.id,
      amount: cost,
      action: "INCIDENT_POSTMORTEM",
      description: `Graded Incident Post-Mortem (${existing.title})`,
    });

    const updated = await prisma.incidentPostMortemSim.update({
      where: { id: existing.id },
      data: {
        candidateWriteupText: text,
        evaluationJson: JSON.stringify(evaluation),
        score: evaluation.overallScore,
        status: "GRADED",
      },
    });

    revalidatePath("/coach/postmortem");
    return {
      success: true,
      sim: serializePostMortem(updated) || undefined,
      creditBalance: deductRes.balanceAfter ?? 0,
    };
  } catch (error) {
    console.error("Error submitting incident post-mortem:", error);
    return { success: false, error: "Failed to grade post-mortem write-up." };
  }
}

/**
 * Deletes a saved IncidentPostMortemSim record.
 */
export async function deleteIncidentPostMortemAction(id: string): Promise<{
  success: boolean;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) return { success: false, error: "Unauthorized" };

    const existing = await prisma.incidentPostMortemSim.findUnique({ where: { id } });
    if (!existing || existing.userId !== user.id) {
      return { success: false, error: "Incident simulation not found" };
    }

    await prisma.incidentPostMortemSim.delete({ where: { id } });
    revalidatePath("/coach/postmortem");
    return { success: true };
  } catch (error) {
    console.error("Error deleting incident simulation:", error);
    return { success: false, error: "Failed to delete incident simulation." };
  }
}
