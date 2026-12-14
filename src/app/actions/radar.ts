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
  CompanyEntryStrategy,
  DREAM_COMPANY_PRESETS,
  TargetCompanyTier,
  TargetWindowStatus,
  generateCompanyEntryStrategy,
} from "@/lib/ai/radar-generator";

export interface TargetCompanySignals {
  activeAppsCount: number;
  highestStage: string | null;
  warmContactsCount: number;
  hasDossier: boolean;
  hasScreenPitch: boolean;
}

export interface TargetCompanyItem {
  id: string;
  company: string;
  targetRole: string;
  careersUrl: string | null;
  tier: string;
  windowStatus: string;
  notes: string | null;
  strategy: CompanyEntryStrategy;
  lastCheckedAt: string | null;
  createdAt: string;
  updatedAt: string;
  signals: TargetCompanySignals;
}

const STAGE_ORDER = ["SAVED", "APPLIED", "SCREENING", "INTERVIEW", "OFFER", "REJECTED"];

function computeCompanySignals(
  companyName: string,
  apps: { status: string; job: { company: string } }[],
  contacts: { company: string }[],
  dossiers: { company: string }[],
  pitches: { companyContext: string }[]
): TargetCompanySignals {
  const clean = companyName.trim().toLowerCase();
  const matchedApps = apps.filter((a) =>
    a.job.company.toLowerCase().includes(clean) || clean.includes(a.job.company.toLowerCase())
  );

  let highestStage: string | null = null;
  let bestRank = -1;
  for (const app of matchedApps) {
    const rank = STAGE_ORDER.indexOf(app.status);
    if (rank > bestRank) {
      bestRank = rank;
      highestStage = app.status;
    }
  }

  const warmContactsCount = contacts.filter(
    (c) =>
      c.company.toLowerCase().includes(clean) || clean.includes(c.company.toLowerCase())
  ).length;

  const hasDossier = dossiers.some((d) => d.company.toLowerCase() === clean);
  const hasScreenPitch = pitches.some((p) =>
    p.companyContext.toLowerCase().includes(clean)
  );

  return {
    activeAppsCount: matchedApps.length,
    highestStage,
    warmContactsCount,
    hasDossier,
    hasScreenPitch,
  };
}

/**
 * Loads user's Target Company Radar list enriched with cross-module readiness signals.
 */
export async function getRadarOverviewAction(): Promise<{
  success: boolean;
  companies?: TargetCompanyItem[];
  creditBalance: number;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return { success: false, error: "Unauthorized", creditBalance: 0 };
    }

    const [creditSummary, rawTargets, apps, contacts, dossiers, pitches] =
      await Promise.all([
        getOrCreateUserCredit(user.id),
        prisma.targetCompany.findMany({
          where: { userId: user.id },
          orderBy: [{ tier: "asc" }, { updatedAt: "desc" }],
        }),
        prisma.application.findMany({
          where: { userId: user.id },
          select: { status: true, job: { select: { company: true } } },
        }),
        prisma.networkContact.findMany({
          where: { userId: user.id },
          select: { company: true },
        }),
        prisma.companyDossier.findMany({
          select: { company: true },
        }),
        prisma.screenPitch.findMany({
          where: { userId: user.id },
          select: { companyContext: true },
        }),
      ]);

    const companies: TargetCompanyItem[] = [];
    for (const t of rawTargets) {
      try {
        const strategy = JSON.parse(t.strategyJson) as CompanyEntryStrategy;
        companies.push({
          id: t.id,
          company: t.company,
          targetRole: t.targetRole,
          careersUrl: t.careersUrl,
          tier: t.tier,
          windowStatus: t.windowStatus,
          notes: t.notes,
          strategy,
          lastCheckedAt: t.lastCheckedAt ? t.lastCheckedAt.toISOString() : null,
          createdAt: t.createdAt.toISOString(),
          updatedAt: t.updatedAt.toISOString(),
          signals: computeCompanySignals(t.company, apps, contacts, dossiers, pitches),
        });
      } catch {}
    }

    return {
      success: true,
      companies,
      creditBalance: creditSummary.balance,
    };
  } catch (error) {
    console.error("Error loading target company radar:", error);
    return {
      success: false,
      error: "Failed to load Dream Company Radar",
      creditBalance: 0,
    };
  }
}

/**
 * Adds a Dream Company to the Radar and synthesizes a backchannel Entry Plan (1 Credit).
 */
export async function addTargetCompanyAction(params: {
  company: string;
  targetRole: string;
  careersUrl?: string;
  tier: TargetCompanyTier;
  windowStatus: TargetWindowStatus;
  notes?: string;
}): Promise<{
  success: boolean;
  companyItem?: TargetCompanyItem;
  creditBalance?: number;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) return { success: false, error: "Unauthorized" };

    const company = params.company.trim();
    const targetRole = params.targetRole.trim();
    if (!company || !targetRole) {
      return { success: false, error: "Company name and target role are required." };
    }

    const cost = CREDIT_COSTS.COMPANY_RADAR || 1;
    const creditCheck = await hasEnoughCredits(user.id, cost);
    if (!creditCheck.hasEnough) {
      return {
        success: false,
        error: `Insufficient AI credits (${creditCheck.currentBalance} left). Building a Company Entry Plan requires ${cost} credit.`,
        creditBalance: creditCheck.currentBalance,
      };
    }

    const [profile, topCaseStudy, warmContacts] = await Promise.all([
      prisma.profile.findUnique({
        where: { userId: user.id },
        select: { headline: true },
      }),
      prisma.technicalCaseStudy.findFirst({
        where: { userId: user.id, isPublished: true },
        orderBy: { updatedAt: "desc" },
        select: { title: true },
      }),
      prisma.networkContact.count({
        where: {
          userId: user.id,
          company: { contains: company, mode: "insensitive" },
        },
      }),
    ]);

    const strategy = await generateCompanyEntryStrategy({
      company,
      targetRole,
      tier: params.tier,
      candidateHeadline: profile?.headline || undefined,
      topCaseStudyTitle: topCaseStudy?.title,
      warmContactsCount: warmContacts,
      notes: params.notes,
    });

    const deductRes = await deductCredits({
      userId: user.id,
      amount: cost,
      action: "COMPANY_RADAR",
      description: `Mapped Dream Company Entry Plan for ${company} (${targetRole})`,
    });

    const record = await prisma.targetCompany.create({
      data: {
        userId: user.id,
        company,
        targetRole,
        careersUrl: params.careersUrl?.trim() || null,
        tier: params.tier,
        windowStatus: params.windowStatus,
        notes: params.notes?.trim() || null,
        strategyJson: JSON.stringify(strategy),
        lastCheckedAt: new Date(),
      },
    });

    revalidatePath("/radar");

    const overview = await getRadarOverviewAction();
    const hydrated = overview.companies?.find((c) => c.id === record.id);

    return {
      success: true,
      companyItem: hydrated,
      creditBalance: deductRes.balanceAfter ?? 0,
    };
  } catch (error) {
    console.error("Error adding target company:", error);
    return { success: false, error: "Failed to map target company entry plan." };
  }
}

/**
 * Seeds curated Tier-1 Dream Companies (Stripe, Linear, Anthropic, Vercel) skipping existing ones (0 credits).
 */
export async function seedDreamCompaniesAction(): Promise<{
  success: boolean;
  addedCount?: number;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) return { success: false, error: "Unauthorized" };

    const existing = await prisma.targetCompany.findMany({
      where: { userId: user.id },
      select: { company: true },
    });
    const existingSet = new Set(existing.map((e) => e.company.toLowerCase()));

    let addedCount = 0;
    for (const preset of DREAM_COMPANY_PRESETS) {
      if (existingSet.has(preset.company.toLowerCase())) continue;
      await prisma.targetCompany.create({
        data: {
          userId: user.id,
          company: preset.company,
          targetRole: preset.targetRole,
          careersUrl: preset.careersUrl,
          tier: preset.tier,
          windowStatus: preset.windowStatus,
          notes: preset.notes,
          strategyJson: JSON.stringify(preset.strategy),
          lastCheckedAt: new Date(),
        },
      });
      addedCount++;
    }

    revalidatePath("/radar");
    return { success: true, addedCount };
  } catch (error) {
    console.error("Error seeding dream companies:", error);
    return { success: false, error: "Failed to seed dream company watchlist." };
  }
}

/**
 * Updates hiring window status or check-in timestamp for a watched company.
 */
export async function updateTargetCompanyWindowAction(
  id: string,
  windowStatus: TargetWindowStatus
): Promise<{
  success: boolean;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) return { success: false, error: "Unauthorized" };

    const existing = await prisma.targetCompany.findUnique({ where: { id } });
    if (!existing || existing.userId !== user.id) {
      return { success: false, error: "Target company not found" };
    }

    await prisma.targetCompany.update({
      where: { id },
      data: { windowStatus, lastCheckedAt: new Date() },
    });

    revalidatePath("/radar");
    return { success: true };
  } catch (error) {
    console.error("Error updating window status:", error);
    return { success: false, error: "Failed to update hiring window status." };
  }
}

/**
 * 1-Click converts a watched Dream Company into a tracked Job & Application inside the Kanban Pipeline.
 */
export async function promoteRadarToApplicationAction(id: string): Promise<{
  success: boolean;
  applicationId?: string;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) return { success: false, error: "Unauthorized" };

    const target = await prisma.targetCompany.findUnique({ where: { id } });
    if (!target || target.userId !== user.id) {
      return { success: false, error: "Target company not found" };
    }

    const job = await prisma.job.create({
      data: {
        userId: user.id,
        company: target.company,
        position: target.targetRole,
        description:
          target.notes ||
          `Promoted from Dream Company Radar watchlist (${target.tier}) for ${target.targetRole} at ${target.company}.`,
        url: target.careersUrl,
      },
    });

    const application = await prisma.application.create({
      data: {
        userId: user.id,
        jobId: job.id,
        status: "SAVED",
        notes: target.notes || `Targeted via Dream Company Radar (${target.tier}).`,
      },
    });

    await Promise.all([
      prisma.applicationEvent.create({
        data: {
          applicationId: application.id,
          type: "NOTE_ADDED",
          description: `Promoted ${target.company} (${target.targetRole}) from Target Company Radar to pipeline.`,
        },
      }),
      prisma.targetCompany.update({
        where: { id: target.id },
        data: { windowStatus: "IN_PIPELINE", lastCheckedAt: new Date() },
      }),
    ]);

    revalidatePath("/radar");
    revalidatePath("/applications");

    return { success: true, applicationId: application.id };
  } catch (error) {
    console.error("Error promoting radar company to pipeline:", error);
    return { success: false, error: "Failed to promote company to pipeline." };
  }
}

/**
 * Removes a company from the Radar Watchlist.
 */
export async function deleteTargetCompanyAction(id: string): Promise<{
  success: boolean;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) return { success: false, error: "Unauthorized" };

    const existing = await prisma.targetCompany.findUnique({ where: { id } });
    if (!existing || existing.userId !== user.id) {
      return { success: false, error: "Target company not found" };
    }

    await prisma.targetCompany.delete({ where: { id } });
    revalidatePath("/radar");
    return { success: true };
  } catch (error) {
    console.error("Error deleting target company:", error);
    return { success: false, error: "Failed to remove company from radar." };
  }
}
