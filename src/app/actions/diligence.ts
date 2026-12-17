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
  CompanyDiligenceReport,
  DILIGENCE_PRESETS,
  DiligenceStage,
  generateCompanyDiligenceReport,
} from "@/lib/ai/diligence-generator";

export interface CompanyDiligenceItem {
  id: string;
  applicationId: string | null;
  company: string;
  role: string;
  companyStage: string;
  interviewerNotes: string | null;
  report: CompanyDiligenceReport;
  healthScore: number;
  verdictLabel: string;
  createdAt: string;
  updatedAt: string;
}

export interface DiligenceAppOption {
  id: string;
  company: string;
  position: string;
  status: string;
}

function serializeDiligence(record: {
  id: string;
  applicationId: string | null;
  company: string;
  role: string;
  companyStage: string;
  interviewerNotes: string | null;
  reportJson: string;
  healthScore: number;
  verdictLabel: string;
  createdAt: Date;
  updatedAt: Date;
}): CompanyDiligenceItem | null {
  try {
    return {
      id: record.id,
      applicationId: record.applicationId,
      company: record.company,
      role: record.role,
      companyStage: record.companyStage,
      interviewerNotes: record.interviewerNotes,
      report: JSON.parse(record.reportJson) as CompanyDiligenceReport,
      healthScore: record.healthScore,
      verdictLabel: record.verdictLabel,
      createdAt: record.createdAt.toISOString(),
      updatedAt: record.updatedAt.toISOString(),
    };
  } catch {
    return null;
  }
}

/**
 * Loads saved Company Diligence audits, linkable applications, and AI credit balance.
 */
export async function getDiligenceOverviewAction(): Promise<{
  success: boolean;
  audits?: CompanyDiligenceItem[];
  applications?: DiligenceAppOption[];
  creditBalance: number;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return { success: false, error: "Unauthorized", creditBalance: 0 };
    }

    const [creditSummary, rawAudits, rawApps] = await Promise.all([
      getOrCreateUserCredit(user.id),
      prisma.companyDiligence.findMany({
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

    const audits: CompanyDiligenceItem[] = [];
    for (const r of rawAudits) {
      const item = serializeDiligence(r);
      if (item) audits.push(item);
    }

    const applications: DiligenceAppOption[] = rawApps.map((a) => ({
      id: a.id,
      company: a.job.company,
      position: a.job.position,
      status: a.status,
    }));

    return {
      success: true,
      audits,
      applications,
      creditBalance: creditSummary.balance,
    };
  } catch (error) {
    console.error("Error loading company diligence overview:", error);
    return {
      success: false,
      error: "Failed to load reverse-interview diligence audits",
      creditBalance: 0,
    };
  }
}

/**
 * Synthesizes an org health & reverse-interview due-diligence report (1 Credit).
 */
export async function runCompanyDiligenceAction(params: {
  applicationId?: string;
  company: string;
  role: string;
  companyStage: DiligenceStage;
  interviewerNotes?: string;
}): Promise<{
  success: boolean;
  audit?: CompanyDiligenceItem;
  creditBalance?: number;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) return { success: false, error: "Unauthorized" };

    const company = params.company.trim();
    const role = params.role.trim();
    if (!company || !role) {
      return { success: false, error: "Company and role are required." };
    }

    const cost = CREDIT_COSTS.COMPANY_DILIGENCE || 1;
    const creditCheck = await hasEnoughCredits(user.id, cost);
    if (!creditCheck.hasEnough) {
      return {
        success: false,
        error: `Insufficient AI credits (${creditCheck.currentBalance} left). Running a Reverse-Interview Diligence Audit requires ${cost} credit.`,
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

    const [cachedDossier, recentDebriefs] = await Promise.all([
      prisma.companyDossier.findUnique({
        where: { company: company.toLowerCase() },
        select: { dossier: true },
      }),
      prisma.interviewDebrief.findMany({
        where: {
          userId: user.id,
          company: { contains: company, mode: "insensitive" },
        },
        select: { roundName: true, rawNotes: true },
        orderBy: { interviewDate: "desc" },
        take: 4,
      }),
    ]);

    const debriefRedFlags = recentDebriefs.map(
      (d) => `[${d.roundName}] ${d.rawNotes.slice(0, 180)}`
    );

    const report = await generateCompanyDiligenceReport({
      company,
      role,
      companyStage: params.companyStage,
      interviewerNotes: params.interviewerNotes,
      jobDescription,
      dossierSummary: cachedDossier?.dossier?.slice(0, 600),
      debriefRedFlags,
    });

    const deductRes = await deductCredits({
      userId: user.id,
      amount: cost,
      action: "COMPANY_DILIGENCE",
      description: `Ran Reverse-Interview Org Diligence Audit for ${company} (${role})`,
    });

    const record = await prisma.companyDiligence.create({
      data: {
        userId: user.id,
        applicationId: validAppId,
        company,
        role,
        companyStage: params.companyStage,
        interviewerNotes: params.interviewerNotes?.trim() || null,
        reportJson: JSON.stringify(report),
        healthScore: report.healthScore,
        verdictLabel: report.verdictLabel,
      },
    });

    if (validAppId) {
      await prisma.applicationEvent.create({
        data: {
          applicationId: validAppId,
          type: "NOTE_ADDED",
          description: `Completed Reverse-Interview Org Diligence for ${company}: ${report.verdictLabel} (${report.healthScore}/100)`,
        },
      });
      revalidatePath(`/applications/${validAppId}`);
    }

    revalidatePath("/coach/diligence");

    return {
      success: true,
      audit: serializeDiligence(record) || undefined,
      creditBalance: deductRes.balanceAfter ?? 0,
    };
  } catch (error) {
    console.error("Error running company diligence:", error);
    return { success: false, error: "Failed to run company diligence audit." };
  }
}

/**
 * Loads one of the curated Reverse-Interview Diligence preset audits (0 credits).
 */
export async function loadPresetDiligenceAction(presetId: string): Promise<{
  success: boolean;
  audit?: CompanyDiligenceItem;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) return { success: false, error: "Unauthorized" };

    const preset = DILIGENCE_PRESETS[presetId];
    if (!preset) return { success: false, error: "Unknown diligence preset" };

    const record = await prisma.companyDiligence.create({
      data: {
        userId: user.id,
        applicationId: null,
        company: preset.company,
        role: preset.role,
        companyStage: preset.companyStage,
        interviewerNotes: preset.interviewerNotes,
        reportJson: JSON.stringify(preset.report),
        healthScore: preset.report.healthScore,
        verdictLabel: preset.report.verdictLabel,
      },
    });

    revalidatePath("/coach/diligence");
    return { success: true, audit: serializeDiligence(record) || undefined };
  } catch (error) {
    console.error("Error loading diligence preset:", error);
    return { success: false, error: "Failed to load diligence preset." };
  }
}

/**
 * Deletes a saved Company Diligence Audit.
 */
export async function deleteCompanyDiligenceAction(id: string): Promise<{
  success: boolean;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) return { success: false, error: "Unauthorized" };

    const existing = await prisma.companyDiligence.findUnique({ where: { id } });
    if (!existing || existing.userId !== user.id) {
      return { success: false, error: "Diligence audit not found" };
    }

    await prisma.companyDiligence.delete({ where: { id } });
    revalidatePath("/coach/diligence");
    return { success: true };
  } catch (error) {
    console.error("Error deleting diligence audit:", error);
    return { success: false, error: "Failed to delete diligence audit." };
  }
}
