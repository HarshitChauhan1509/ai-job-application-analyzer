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
  scanUserCareerSignals,
  generateDailyBattlePlan,
  AutopilotSignalItem,
  PipelineTelemetrySummary,
  SignalPriority,
  TaskCategory,
} from "@/lib/ai/autopilot-scanner";

export interface CareerTaskItem {
  id: string;
  applicationId: string | null;
  title: string;
  description: string | null;
  priority: string;
  category: string;
  actionUrl: string | null;
  source: string;
  isCompleted: boolean;
  dueAt: string | null;
  completedAt: string | null;
  createdAt: string;
}

export interface AutopilotOverviewPayload {
  success: boolean;
  signals: AutopilotSignalItem[];
  telemetry: PipelineTelemetrySummary;
  tasks: CareerTaskItem[];
  creditBalance: number;
  error?: string;
}

/**
 * Compiles live pipeline signals and persistent CareerTask items for the Dashboard Command Center.
 */
export async function getAutopilotCommandCenterAction(): Promise<AutopilotOverviewPayload> {
  const emptyTelemetry: PipelineTelemetrySummary = {
    savedCount: 0,
    appliedCount: 0,
    interviewCount: 0,
    offerCount: 0,
    pendingThankYous: 0,
    overdueFollowUps: 0,
    warmContactsWaiting: 0,
  };

  try {
    const user = await getCurrentUser();
    if (!user) {
      return {
        success: false,
        signals: [],
        telemetry: emptyTelemetry,
        tasks: [],
        creditBalance: 0,
        error: "Unauthorized",
      };
    }

    const [{ signals, telemetry }, rawTasks, creditSummary] = await Promise.all([
      scanUserCareerSignals(user.id),
      prisma.careerTask.findMany({
        where: { userId: user.id },
        orderBy: [{ isCompleted: "asc" }, { createdAt: "desc" }],
        take: 30,
      }),
      getOrCreateUserCredit(user.id),
    ]);

    const priorityRank: Record<string, number> = {
      URGENT: 0,
      HIGH: 1,
      MEDIUM: 2,
      LOW: 3,
    };

    const tasks: CareerTaskItem[] = rawTasks
      .map((t) => ({
        id: t.id,
        applicationId: t.applicationId,
        title: t.title,
        description: t.description,
        priority: t.priority,
        category: t.category,
        actionUrl: t.actionUrl,
        source: t.source,
        isCompleted: t.isCompleted,
        dueAt: t.dueAt ? t.dueAt.toISOString() : null,
        completedAt: t.completedAt ? t.completedAt.toISOString() : null,
        createdAt: t.createdAt.toISOString(),
      }))
      .sort((a, b) => {
        if (a.isCompleted !== b.isCompleted) return a.isCompleted ? 1 : -1;
        return (priorityRank[a.priority] ?? 2) - (priorityRank[b.priority] ?? 2);
      });

    return {
      success: true,
      signals,
      telemetry,
      tasks,
      creditBalance: creditSummary.balance,
    };
  } catch (error) {
    console.error("Error loading autopilot command center:", error);
    return {
      success: false,
      signals: [],
      telemetry: emptyTelemetry,
      tasks: [],
      creditBalance: 0,
      error: "Failed to load autopilot telemetry",
    };
  }
}

/**
 * Creates a new CareerTask (either custom user entry or pinned from a live signal).
 */
export async function createCareerTaskAction(params: {
  title: string;
  description?: string;
  priority?: SignalPriority;
  category?: TaskCategory;
  actionUrl?: string;
  applicationId?: string | null;
  source?: "MANUAL" | "AI_PLAN" | "SYSTEM";
}): Promise<{
  success: boolean;
  task?: CareerTaskItem;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return { success: false, error: "Unauthorized" };
    }

    if (!params.title?.trim()) {
      return { success: false, error: "Task title is required." };
    }

    let validApplicationId: string | null = null;
    if (params.applicationId) {
      const app = await prisma.application.findUnique({
        where: { id: params.applicationId },
        select: { id: true, userId: true },
      });
      if (app && app.userId === user.id) {
        validApplicationId = app.id;
      }
    }

    const record = await prisma.careerTask.create({
      data: {
        userId: user.id,
        applicationId: validApplicationId,
        title: params.title.trim(),
        description: params.description?.trim() || null,
        priority: params.priority || "HIGH",
        category: params.category || "CUSTOM",
        actionUrl: params.actionUrl?.trim() || null,
        source: params.source || "MANUAL",
      },
    });

    revalidatePath("/dashboard");

    return {
      success: true,
      task: {
        id: record.id,
        applicationId: record.applicationId,
        title: record.title,
        description: record.description,
        priority: record.priority,
        category: record.category,
        actionUrl: record.actionUrl,
        source: record.source,
        isCompleted: record.isCompleted,
        dueAt: record.dueAt ? record.dueAt.toISOString() : null,
        completedAt: record.completedAt ? record.completedAt.toISOString() : null,
        createdAt: record.createdAt.toISOString(),
      },
    };
  } catch (error) {
    console.error("Error creating career task:", error);
    return { success: false, error: "Failed to create task" };
  }
}

/**
 * Toggles completion state of a CareerTask.
 */
export async function toggleCareerTaskAction(
  taskId: string,
  isCompleted: boolean
): Promise<{
  success: boolean;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return { success: false, error: "Unauthorized" };
    }

    const existing = await prisma.careerTask.findUnique({
      where: { id: taskId },
    });

    if (!existing || existing.userId !== user.id) {
      return { success: false, error: "Task not found or unauthorized." };
    }

    await prisma.careerTask.update({
      where: { id: taskId },
      data: {
        isCompleted,
        completedAt: isCompleted ? new Date() : null,
      },
    });

    revalidatePath("/dashboard");
    return { success: true };
  } catch (error) {
    console.error("Error toggling career task:", error);
    return { success: false, error: "Failed to update task" };
  }
}

/**
 * Deletes a CareerTask.
 */
export async function deleteCareerTaskAction(taskId: string): Promise<{
  success: boolean;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return { success: false, error: "Unauthorized" };
    }

    const existing = await prisma.careerTask.findUnique({
      where: { id: taskId },
    });

    if (!existing || existing.userId !== user.id) {
      return { success: false, error: "Task not found or unauthorized." };
    }

    await prisma.careerTask.delete({ where: { id: taskId } });
    revalidatePath("/dashboard");
    return { success: true };
  } catch (error) {
    console.error("Error deleting career task:", error);
    return { success: false, error: "Failed to delete task" };
  }
}

/**
 * Synthesizes an AI Daily Battle Plan (1 Credit) and persists Top-3 prioritized CareerTasks.
 */
export async function generateAiDailyBattlePlanAction(): Promise<{
  success: boolean;
  focusTheme?: string;
  executiveBrief?: string;
  createdTasks?: CareerTaskItem[];
  creditBalance?: number;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return { success: false, error: "Unauthorized" };
    }

    const cost = CREDIT_COSTS.DAILY_BATTLE_PLAN || 1;
    const creditCheck = await hasEnoughCredits(user.id, cost);
    if (!creditCheck.hasEnough) {
      return {
        success: false,
        error: `Insufficient AI credits (${creditCheck.currentBalance} left). Synthesizing an AI Daily Battle Plan requires ${cost} credit.`,
        creditBalance: creditCheck.currentBalance,
      };
    }

    const { signals, telemetry } = await scanUserCareerSignals(user.id);
    const plan = await generateDailyBattlePlan({
      candidateName: user.name || undefined,
      signals,
      telemetry,
    });

    const deductRes = await deductCredits({
      userId: user.id,
      amount: cost,
      action: "DAILY_BATTLE_PLAN",
      description: `Synthesized Daily Battle Plan: ${plan.focusTheme}`,
    });

    // Fetch open tasks to avoid duplicate inserts of identical titles
    const openTasks = await prisma.careerTask.findMany({
      where: { userId: user.id, isCompleted: false },
      select: { title: true },
    });
    const openTitleSet = new Set(openTasks.map((t) => t.title.toLowerCase().trim()));

    const createdTasks: CareerTaskItem[] = [];
    for (const item of plan.recommendedTasks) {
      const normalized = item.title.toLowerCase().trim();
      if (openTitleSet.has(normalized)) continue;
      openTitleSet.add(normalized);

      let validAppId: string | null = null;
      if (item.applicationId) {
        const app = await prisma.application.findUnique({
          where: { id: item.applicationId },
          select: { id: true, userId: true },
        });
        if (app && app.userId === user.id) validAppId = app.id;
      }

      const rec = await prisma.careerTask.create({
        data: {
          userId: user.id,
          applicationId: validAppId,
          title: item.title,
          description: item.description,
          priority: item.priority || "HIGH",
          category: item.category || "CUSTOM",
          actionUrl: item.actionUrl || null,
          source: "AI_PLAN",
        },
      });

      createdTasks.push({
        id: rec.id,
        applicationId: rec.applicationId,
        title: rec.title,
        description: rec.description,
        priority: rec.priority,
        category: rec.category,
        actionUrl: rec.actionUrl,
        source: rec.source,
        isCompleted: rec.isCompleted,
        dueAt: rec.dueAt ? rec.dueAt.toISOString() : null,
        completedAt: rec.completedAt ? rec.completedAt.toISOString() : null,
        createdAt: rec.createdAt.toISOString(),
      });
    }

    revalidatePath("/dashboard");

    return {
      success: true,
      focusTheme: plan.focusTheme,
      executiveBrief: plan.executiveBrief,
      createdTasks,
      creditBalance: deductRes.balanceAfter ?? 0,
    };
  } catch (error) {
    console.error("Error generating AI daily battle plan:", error);
    return { success: false, error: "Failed to synthesize AI Daily Battle Plan" };
  }
}
