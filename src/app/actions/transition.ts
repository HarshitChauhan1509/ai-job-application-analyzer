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
  ExitPosture,
  OfferTransitionKit,
  TRANSITION_KIT_PRESETS,
  TransitionInputParams,
  generateOfferTransitionKit,
} from "@/lib/ai/transition-generator";

export interface TransitionKitItem {
  id: string;
  jobOfferId: string | null;
  acceptedCompany: string;
  acceptedRole: string;
  currentCompany: string | null;
  runnerUpCompanies: string | null;
  noticeDays: number;
  exitPosture: string;
  completedTasks: string[];
  kit: OfferTransitionKit;
  createdAt: string;
  updatedAt: string;
}

export interface TransitionOfferOption {
  id: string;
  company: string;
  role: string;
  status: string;
}

function serializeTransitionKit(record: {
  id: string;
  jobOfferId: string | null;
  acceptedCompany: string;
  acceptedRole: string;
  currentCompany: string | null;
  runnerUpCompanies: string | null;
  noticeDays: number;
  exitPosture: string;
  completedTasksJson: string;
  kitJson: string;
  createdAt: Date;
  updatedAt: Date;
}): TransitionKitItem | null {
  try {
    let completedTasks: string[] = [];
    try {
      const parsedTasks = JSON.parse(record.completedTasksJson);
      if (Array.isArray(parsedTasks)) {
        completedTasks = parsedTasks.filter((t): t is string => typeof t === "string");
      }
    } catch {}

    return {
      id: record.id,
      jobOfferId: record.jobOfferId,
      acceptedCompany: record.acceptedCompany,
      acceptedRole: record.acceptedRole,
      currentCompany: record.currentCompany,
      runnerUpCompanies: record.runnerUpCompanies,
      noticeDays: record.noticeDays,
      exitPosture: record.exitPosture,
      completedTasks,
      kit: JSON.parse(record.kitJson) as OfferTransitionKit,
      createdAt: record.createdAt.toISOString(),
      updatedAt: record.updatedAt.toISOString(),
    };
  } catch {
    return null;
  }
}

/**
 * Loads saved Offer Transition & Resignation Kits, logged offers from /offers, and credit balance.
 */
export async function getTransitionKitsOverviewAction(): Promise<{
  success: boolean;
  kits?: TransitionKitItem[];
  loggedOffers?: TransitionOfferOption[];
  creditBalance: number;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return { success: false, error: "Unauthorized", creditBalance: 0 };
    }

    const [creditSummary, rawKits, rawOffers] = await Promise.all([
      getOrCreateUserCredit(user.id),
      prisma.transitionKit.findMany({
        where: { userId: user.id },
        orderBy: { updatedAt: "desc" },
      }),
      prisma.jobOffer.findMany({
        where: { userId: user.id },
        select: { id: true, company: true, role: true, status: true },
        orderBy: { updatedAt: "desc" },
        take: 15,
      }),
    ]);

    const kits: TransitionKitItem[] = [];
    for (const r of rawKits) {
      const item = serializeTransitionKit(r);
      if (item) kits.push(item);
    }

    return {
      success: true,
      kits,
      loggedOffers: rawOffers,
      creditBalance: creditSummary.balance,
    };
  } catch (error) {
    console.error("Error loading transition kits overview:", error);
    return {
      success: false,
      error: "Failed to load transition kits",
      creditBalance: 0,
    };
  }
}

/**
 * Generates an Offer Acceptance, Counter-Offer Defense & Resignation Kit (1 Credit).
 */
export async function generateTransitionKitAction(params: {
  jobOfferId?: string;
  acceptedCompany: string;
  acceptedRole: string;
  currentCompany?: string;
  runnerUpCompanies?: string;
  noticeDays?: number;
  exitPosture: ExitPosture;
  startDateTarget?: string;
  contextNotes?: string;
}): Promise<{
  success: boolean;
  kit?: TransitionKitItem;
  creditBalance?: number;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) return { success: false, error: "Unauthorized" };

    const acceptedCompany = params.acceptedCompany.trim();
    const acceptedRole = params.acceptedRole.trim();
    if (acceptedCompany.length < 2 || acceptedRole.length < 2) {
      return {
        success: false,
        error: "Please enter both your accepted company and role title.",
      };
    }

    const cost = CREDIT_COSTS.TRANSITION_KIT || 1;
    const creditCheck = await hasEnoughCredits(user.id, cost);
    if (!creditCheck.hasEnough) {
      return {
        success: false,
        error: `Insufficient AI credits (${creditCheck.currentBalance} left). Building a Transition Kit requires ${cost} credit.`,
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

    const noticeDays = Math.max(1, Math.min(90, Math.round(params.noticeDays || 14)));

    const cleanInput: TransitionInputParams = {
      acceptedCompany,
      acceptedRole,
      currentCompany: params.currentCompany?.trim() || undefined,
      runnerUpCompanies: params.runnerUpCompanies?.trim() || undefined,
      noticeDays,
      exitPosture: params.exitPosture,
      startDateTarget: params.startDateTarget?.trim() || undefined,
      contextNotes: params.contextNotes?.trim() || undefined,
    };

    const kit = await generateOfferTransitionKit(cleanInput);

    const deductRes = await deductCredits({
      userId: user.id,
      amount: cost,
      action: "TRANSITION_KIT",
      description: `Built Offer Acceptance & Resignation Transition Kit (${acceptedCompany})`,
    });

    const record = await prisma.transitionKit.create({
      data: {
        userId: user.id,
        jobOfferId: validOfferId,
        acceptedCompany,
        acceptedRole,
        currentCompany: cleanInput.currentCompany || null,
        runnerUpCompanies: cleanInput.runnerUpCompanies || null,
        noticeDays,
        exitPosture: params.exitPosture,
        completedTasksJson: "[]",
        kitJson: JSON.stringify(kit),
      },
    });

    revalidatePath("/offers/transition");

    return {
      success: true,
      kit: serializeTransitionKit(record) || undefined,
      creditBalance: deductRes.balanceAfter ?? 0,
    };
  } catch (error) {
    console.error("Error generating transition kit:", error);
    return { success: false, error: "Failed to build offer transition kit." };
  }
}

/**
 * Loads one of the curated 0-credit Transition & Counter-Offer Defense presets.
 */
export async function loadPresetTransitionKitAction(presetId: string): Promise<{
  success: boolean;
  kit?: TransitionKitItem;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) return { success: false, error: "Unauthorized" };

    const preset = TRANSITION_KIT_PRESETS[presetId];
    if (!preset) return { success: false, error: "Unknown preset transition kit" };

    const record = await prisma.transitionKit.create({
      data: {
        userId: user.id,
        acceptedCompany: preset.input.acceptedCompany,
        acceptedRole: preset.input.acceptedRole,
        currentCompany: preset.input.currentCompany || null,
        runnerUpCompanies: preset.input.runnerUpCompanies || null,
        noticeDays: preset.input.noticeDays,
        exitPosture: preset.input.exitPosture,
        completedTasksJson: "[]",
        kitJson: JSON.stringify(preset.kit),
      },
    });

    revalidatePath("/offers/transition");
    return { success: true, kit: serializeTransitionKit(record) || undefined };
  } catch (error) {
    console.error("Error loading transition preset:", error);
    return { success: false, error: "Failed to load preset transition kit." };
  }
}

/**
 * Persists completion state of an exit handover checklist item.
 */
export async function toggleTransitionChecklistTaskAction(params: {
  kitId: string;
  taskId: string;
}): Promise<{
  success: boolean;
  completedTasks?: string[];
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) return { success: false, error: "Unauthorized" };

    const existing = await prisma.transitionKit.findUnique({
      where: { id: params.kitId },
    });
    if (!existing || existing.userId !== user.id) {
      return { success: false, error: "Transition kit not found" };
    }

    let tasks: string[] = [];
    try {
      const parsed = JSON.parse(existing.completedTasksJson);
      if (Array.isArray(parsed)) {
        tasks = parsed.filter((t): t is string => typeof t === "string");
      }
    } catch {}

    const nextTasks = tasks.includes(params.taskId)
      ? tasks.filter((t) => t !== params.taskId)
      : [...tasks, params.taskId];

    await prisma.transitionKit.update({
      where: { id: params.kitId },
      data: { completedTasksJson: JSON.stringify(nextTasks) },
    });

    revalidatePath("/offers/transition");
    return { success: true, completedTasks: nextTasks };
  } catch (error) {
    console.error("Error toggling handover task:", error);
    return { success: false, error: "Failed to update checklist item." };
  }
}

/**
 * Deletes a saved TransitionKit.
 */
export async function deleteTransitionKitAction(id: string): Promise<{
  success: boolean;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) return { success: false, error: "Unauthorized" };

    const existing = await prisma.transitionKit.findUnique({ where: { id } });
    if (!existing || existing.userId !== user.id) {
      return { success: false, error: "Transition kit not found" };
    }

    await prisma.transitionKit.delete({ where: { id } });
    revalidatePath("/offers/transition");
    return { success: true };
  } catch (error) {
    console.error("Error deleting transition kit:", error);
    return { success: false, error: "Failed to delete transition kit." };
  }
}
