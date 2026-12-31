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
  BRAG_DOC_PRESETS,
  BragDocBundle,
  BragImpactCategory,
  distillBragDocEntry,
} from "@/lib/ai/brag-doc";

export interface BragDocEntryItem {
  id: string;
  title: string;
  companyName: string;
  quarterLabel: string;
  impactCategory: string;
  scopeTier: string;
  impactScore: number;
  rawNotes: string;
  bundle: BragDocBundle;
  createdAt: string;
  updatedAt: string;
}

export interface ProfileExperienceSeed {
  company: string;
  title: string;
  duration: string;
  snippet: string;
}

function serializeBragEntry(record: {
  id: string;
  title: string;
  companyName: string;
  quarterLabel: string;
  impactCategory: string;
  scopeTier: string;
  impactScore: number;
  rawNotes: string;
  bundleJson: string;
  createdAt: Date;
  updatedAt: Date;
}): BragDocEntryItem | null {
  try {
    return {
      id: record.id,
      title: record.title,
      companyName: record.companyName,
      quarterLabel: record.quarterLabel,
      impactCategory: record.impactCategory,
      scopeTier: record.scopeTier,
      impactScore: record.impactScore,
      rawNotes: record.rawNotes,
      bundle: JSON.parse(record.bundleJson) as BragDocBundle,
      createdAt: record.createdAt.toISOString(),
      updatedAt: record.updatedAt.toISOString(),
    };
  } catch {
    return null;
  }
}

/**
 * Loads saved BragDocEntry wins, importable profile experience snippets, and credits.
 */
export async function getBragDocOverviewAction(): Promise<{
  success: boolean;
  entries?: BragDocEntryItem[];
  experienceSeeds?: ProfileExperienceSeed[];
  creditBalance: number;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return { success: false, error: "Unauthorized", creditBalance: 0 };
    }

    const [creditSummary, rawEntries, profile] = await Promise.all([
      getOrCreateUserCredit(user.id),
      prisma.bragDocEntry.findMany({
        where: { userId: user.id },
        orderBy: { updatedAt: "desc" },
      }),
      prisma.profile.findUnique({
        where: { userId: user.id },
        select: { experience: true },
      }),
    ]);

    const entries: BragDocEntryItem[] = [];
    for (const r of rawEntries) {
      const item = serializeBragEntry(r);
      if (item) entries.push(item);
    }

    const experienceSeeds: ProfileExperienceSeed[] = [];
    if (profile?.experience) {
      try {
        const parsed = JSON.parse(profile.experience);
        if (Array.isArray(parsed)) {
          for (const exp of parsed.slice(0, 6)) {
            const company = String(exp.company || "").trim();
            const title = String(exp.title || exp.role || "").trim();
            const duration = String(exp.duration || exp.period || "").trim();
            const bullets = Array.isArray(exp.highlights)
              ? exp.highlights.join(" ")
              : Array.isArray(exp.bullets)
              ? exp.bullets.join(" ")
              : String(exp.description || "");
            if (company && bullets.trim().length > 10) {
              experienceSeeds.push({
                company,
                title: title || "Software Engineer",
                duration: duration || "Recent",
                snippet: bullets.trim().slice(0, 800),
              });
            }
          }
        }
      } catch {
        // Ignore malformed profile experience JSON
      }
    }

    return {
      success: true,
      entries,
      experienceSeeds,
      creditBalance: creditSummary.balance,
    };
  } catch (error) {
    console.error("Error loading brag doc overview:", error);
    return {
      success: false,
      error: "Failed to load Brag Doc vault",
      creditBalance: 0,
    };
  }
}

/**
 * Compiles raw work logs into a Staff-calibrated Brag Doc win bundle (1 Credit).
 */
export async function createBragDocEntryAction(params: {
  companyName: string;
  quarterLabel: string;
  impactCategory: BragImpactCategory;
  projectTitleHint?: string;
  rawNotes: string;
}): Promise<{
  success: boolean;
  entry?: BragDocEntryItem;
  creditBalance?: number;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) return { success: false, error: "Unauthorized" };

    const rawNotes = params.rawNotes.trim();
    if (rawNotes.length < 20) {
      return {
        success: false,
        error: "Please enter at least 20 characters describing what you built or improved.",
      };
    }

    const companyName = params.companyName.trim() || "Current Org";
    const quarterLabel = params.quarterLabel.trim() || "Recent Cycle";

    const cost = CREDIT_COSTS.BRAG_DOC_ENTRY || 1;
    const creditCheck = await hasEnoughCredits(user.id, cost);
    if (!creditCheck.hasEnough) {
      return {
        success: false,
        error: `Insufficient AI credits (${creditCheck.currentBalance} left). Compiling a Brag Doc win requires ${cost} credit.`,
        creditBalance: creditCheck.currentBalance,
      };
    }

    const bundle = await distillBragDocEntry({
      companyName,
      quarterLabel,
      impactCategory: params.impactCategory,
      projectTitleHint: params.projectTitleHint?.trim() || undefined,
      rawNotes,
    });

    const deductRes = await deductCredits({
      userId: user.id,
      amount: cost,
      action: "BRAG_DOC_ENTRY",
      description: `Compiled Brag Doc Win (${companyName} — ${bundle.headlineTitle})`,
    });

    const record = await prisma.bragDocEntry.create({
      data: {
        userId: user.id,
        title: bundle.headlineTitle,
        companyName,
        quarterLabel,
        impactCategory: params.impactCategory,
        scopeTier: bundle.scopeTier,
        impactScore: bundle.impactScore,
        rawNotes,
        bundleJson: JSON.stringify(bundle),
      },
    });

    revalidatePath("/profile/brag-doc");
    return {
      success: true,
      entry: serializeBragEntry(record) || undefined,
      creditBalance: deductRes.balanceAfter ?? 0,
    };
  } catch (error) {
    console.error("Error compiling brag doc entry:", error);
    return { success: false, error: "Failed to compile Brag Doc entry." };
  }
}

/**
 * Loads one of the curated 0-credit Brag Doc benchmark wins.
 */
export async function loadPresetBragDocAction(presetId: string): Promise<{
  success: boolean;
  entry?: BragDocEntryItem;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) return { success: false, error: "Unauthorized" };

    const preset = BRAG_DOC_PRESETS[presetId];
    if (!preset) return { success: false, error: "Unknown preset brag doc entry" };

    const record = await prisma.bragDocEntry.create({
      data: {
        userId: user.id,
        title: preset.bundle.headlineTitle,
        companyName: preset.companyName,
        quarterLabel: preset.quarterLabel,
        impactCategory: preset.impactCategory,
        scopeTier: preset.bundle.scopeTier,
        impactScore: preset.bundle.impactScore,
        rawNotes: preset.rawNotes,
        bundleJson: JSON.stringify(preset.bundle),
      },
    });

    revalidatePath("/profile/brag-doc");
    return { success: true, entry: serializeBragEntry(record) || undefined };
  } catch (error) {
    console.error("Error loading brag doc preset:", error);
    return { success: false, error: "Failed to load preset win." };
  }
}

/**
 * Deletes a saved BragDocEntry record.
 */
export async function deleteBragDocEntryAction(id: string): Promise<{
  success: boolean;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) return { success: false, error: "Unauthorized" };

    const existing = await prisma.bragDocEntry.findUnique({ where: { id } });
    if (!existing || existing.userId !== user.id) {
      return { success: false, error: "Brag Doc win not found" };
    }

    await prisma.bragDocEntry.delete({ where: { id } });
    revalidatePath("/profile/brag-doc");
    return { success: true };
  } catch (error) {
    console.error("Error deleting brag doc entry:", error);
    return { success: false, error: "Failed to delete Brag Doc entry." };
  }
}
