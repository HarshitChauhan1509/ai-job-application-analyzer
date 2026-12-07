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
  generateOnboardingPlan,
  OnboardingPlaybook,
  FocusTrackType,
} from "@/lib/ai/onboarding-generator";

export interface OnboardingPlanItem {
  id: string;
  applicationId: string | null;
  company: string;
  role: string;
  focusTrack: string;
  plan: OnboardingPlaybook;
  completedMilestones: string[];
  createdAt: string;
  updatedAt: string;
}

export interface OnboardingAppOption {
  id: string;
  company: string;
  position: string;
  status: string;
}

/**
 * Loads user's saved 30-60-90 Day Onboarding Plans, linkable applications, and credit balance.
 */
export async function getOnboardingOverviewAction(): Promise<{
  success: boolean;
  plans?: OnboardingPlanItem[];
  applications?: OnboardingAppOption[];
  creditBalance: number;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return { success: false, error: "Unauthorized", creditBalance: 0 };
    }

    const [creditSummary, rawPlans, rawApps] = await Promise.all([
      getOrCreateUserCredit(user.id),
      prisma.onboardingPlan.findMany({
        where: { userId: user.id },
        orderBy: { updatedAt: "desc" },
      }),
      prisma.application.findMany({
        where: { userId: user.id },
        include: { job: { select: { company: true, position: true } } },
        orderBy: { updatedAt: "desc" },
        take: 40,
      }),
    ]);

    const plans: OnboardingPlanItem[] = [];
    for (const p of rawPlans) {
      try {
        const parsedPlan = JSON.parse(p.plan) as OnboardingPlaybook;
        let completed: string[] = [];
        try {
          completed = JSON.parse(p.completedMilestones || "[]");
        } catch {}

        plans.push({
          id: p.id,
          applicationId: p.applicationId,
          company: p.company,
          role: p.role,
          focusTrack: p.focusTrack,
          plan: parsedPlan,
          completedMilestones: completed,
          createdAt: p.createdAt.toISOString(),
          updatedAt: p.updatedAt.toISOString(),
        });
      } catch {}
    }

    const applications: OnboardingAppOption[] = rawApps.map((a) => ({
      id: a.id,
      company: a.job.company,
      position: a.job.position,
      status: a.status,
    }));

    return {
      success: true,
      plans,
      applications,
      creditBalance: creditSummary.balance,
    };
  } catch (error) {
    console.error("Error loading onboarding overview:", error);
    return { success: false, error: "Failed to load onboarding plans", creditBalance: 0 };
  }
}

/**
 * Synthesizes a customized 30-60-90 Day Onboarding Playbook (1 Credit) and persists to PostgreSQL.
 */
export async function generateOnboardingPlanAction(params: {
  applicationId?: string;
  company: string;
  role: string;
  focusTrack: FocusTrackType;
}): Promise<{
  success: boolean;
  plan?: OnboardingPlanItem;
  creditBalance?: number;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return { success: false, error: "Unauthorized" };
    }

    const company = params.company.trim();
    const role = params.role.trim();
    if (!company || !role) {
      return { success: false, error: "Company and role are required." };
    }

    const cost = CREDIT_COSTS.ONBOARDING_PLAN || 1;
    const creditCheck = await hasEnoughCredits(user.id, cost);
    if (!creditCheck.hasEnough) {
      return {
        success: false,
        error: `Insufficient AI credits (${creditCheck.currentBalance} left). Building a 30-60-90 Day Plan requires ${cost} credit.`,
        creditBalance: creditCheck.currentBalance,
      };
    }

    let validAppId: string | null = null;
    let jobDescription: string | undefined;

    if (params.applicationId) {
      const app = await prisma.application.findUnique({
        where: { id: params.applicationId },
        include: { job: { select: { description: true } } },
      });
      if (app && app.userId === user.id) {
        validAppId = app.id;
        jobDescription = app.job.description;
      }
    }

    // Check cached Company Dossier for tech stack context
    const cachedDossier = await prisma.companyDossier.findUnique({
      where: { company: company.toLowerCase() },
      select: { dossier: true },
    });

    const techStackHints: string[] = [];
    if (cachedDossier?.dossier) {
      try {
        const parsed = JSON.parse(cachedDossier.dossier) as {
          techStackSummary?: {
            languages?: string[];
            frameworks?: string[];
            databases?: string[];
          };
        };
        if (parsed.techStackSummary) {
          techStackHints.push(
            ...(parsed.techStackSummary.languages || []),
            ...(parsed.techStackSummary.frameworks || []),
            ...(parsed.techStackSummary.databases || [])
          );
        }
      } catch {}
    }

    const playbook = await generateOnboardingPlan({
      company,
      role,
      focusTrack: params.focusTrack,
      jobDescription,
      techStackHints: techStackHints.slice(0, 8),
      candidateName: user.name || undefined,
    });

    const deductRes = await deductCredits({
      userId: user.id,
      amount: cost,
      action: "ONBOARDING_PLAN",
      description: `Synthesized 30-60-90 Day Onboarding Plan for ${company} (${role})`,
    });

    const record = await prisma.onboardingPlan.create({
      data: {
        userId: user.id,
        applicationId: validAppId,
        company,
        role,
        focusTrack: params.focusTrack,
        plan: JSON.stringify(playbook),
        completedMilestones: "[]",
      },
    });

    if (validAppId) {
      await prisma.applicationEvent.create({
        data: {
          applicationId: validAppId,
          type: "NOTE_ADDED",
          description: `Built 30-60-90 Day Ramp-Up Playbook for ${role} at ${company}`,
        },
      });
      revalidatePath(`/applications/${validAppId}`);
    }

    revalidatePath("/onboarding");

    return {
      success: true,
      plan: {
        id: record.id,
        applicationId: record.applicationId,
        company: record.company,
        role: record.role,
        focusTrack: record.focusTrack,
        plan: playbook,
        completedMilestones: [],
        createdAt: record.createdAt.toISOString(),
        updatedAt: record.updatedAt.toISOString(),
      },
      creditBalance: deductRes.balanceAfter ?? 0,
    };
  } catch (error) {
    console.error("Error generating onboarding plan:", error);
    return { success: false, error: "Failed to build 30-60-90 day plan" };
  }
}

/**
 * Toggles milestone deliverable completion inside an OnboardingPlan.
 */
export async function toggleOnboardingMilestoneAction(
  planId: string,
  milestoneId: string
): Promise<{
  success: boolean;
  completedMilestones?: string[];
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return { success: false, error: "Unauthorized" };
    }

    const existing = await prisma.onboardingPlan.findUnique({
      where: { id: planId },
    });

    if (!existing || existing.userId !== user.id) {
      return { success: false, error: "Onboarding plan not found or unauthorized." };
    }

    let current: string[] = [];
    try {
      current = JSON.parse(existing.completedMilestones || "[]");
    } catch {}

    const next = current.includes(milestoneId)
      ? current.filter((m) => m !== milestoneId)
      : [...current, milestoneId];

    await prisma.onboardingPlan.update({
      where: { id: planId },
      data: {
        completedMilestones: JSON.stringify(next),
      },
    });

    revalidatePath("/onboarding");
    return { success: true, completedMilestones: next };
  } catch (error) {
    console.error("Error toggling onboarding milestone:", error);
    return { success: false, error: "Failed to update milestone" };
  }
}

/**
 * Deletes an OnboardingPlan.
 */
export async function deleteOnboardingPlanAction(planId: string): Promise<{
  success: boolean;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return { success: false, error: "Unauthorized" };
    }

    const existing = await prisma.onboardingPlan.findUnique({
      where: { id: planId },
    });

    if (!existing || existing.userId !== user.id) {
      return { success: false, error: "Plan not found or unauthorized." };
    }

    await prisma.onboardingPlan.delete({ where: { id: planId } });
    revalidatePath("/onboarding");
    return { success: true };
  } catch (error) {
    console.error("Error deleting onboarding plan:", error);
    return { success: false, error: "Failed to delete plan" };
  }
}
