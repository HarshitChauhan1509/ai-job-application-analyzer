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
  EYE_SCAN_PRESETS,
  EyeScanReport,
  ResumeTrackTarget,
  runRecruiterEyeScan,
} from "@/lib/ai/eye-scan-auditor";

export interface ResumeEyeScanItem {
  id: string;
  targetRoleTrack: string;
  companyTarget: string | null;
  resumeSnapshotText: string;
  scanScore: number;
  firstImpressionVerdict: string;
  report: EyeScanReport;
  createdAt: string;
  updatedAt: string;
}

export interface TailoredImportOption {
  id: string;
  title: string;
  targetCompany: string;
  targetRole: string;
  formattedText: string;
}

function serializeEyeScan(record: {
  id: string;
  targetRoleTrack: string;
  companyTarget: string | null;
  resumeSnapshotText: string;
  scanScore: number;
  firstImpressionVerdict: string;
  reportJson: string;
  createdAt: Date;
  updatedAt: Date;
}): ResumeEyeScanItem | null {
  try {
    return {
      id: record.id,
      targetRoleTrack: record.targetRoleTrack,
      companyTarget: record.companyTarget,
      resumeSnapshotText: record.resumeSnapshotText,
      scanScore: record.scanScore,
      firstImpressionVerdict: record.firstImpressionVerdict,
      report: JSON.parse(record.reportJson) as EyeScanReport,
      createdAt: record.createdAt.toISOString(),
      updatedAt: record.updatedAt.toISOString(),
    };
  } catch {
    return null;
  }
}

function formatTailoredResumeToText(tr: {
  targetRole: string;
  tailoredSummary: string;
  tailoredExperience: string;
}): string {
  const lines: string[] = [
    tr.targetRole.toUpperCase(),
    `SUMMARY: ${tr.tailoredSummary}`,
    "",
    "EXPERIENCE:",
  ];
  try {
    const exp = JSON.parse(tr.tailoredExperience) as {
      company?: string;
      title?: string;
      duration?: string;
      bullets?: string[];
    }[];
    if (Array.isArray(exp)) {
      for (const item of exp.slice(0, 4)) {
        lines.push(`${item.title || "Engineer"}, ${item.company || "Company"} (${item.duration || ""})`);
        for (const b of item.bullets || []) {
          lines.push(`- ${b}`);
        }
      }
    }
  } catch {}
  return lines.join("\n");
}

/**
 * Loads saved 6-Second Eye-Scans, importable Tailored Resumes, and AI credit balance.
 */
export async function getEyeScansOverviewAction(): Promise<{
  success: boolean;
  scans?: ResumeEyeScanItem[];
  tailoredOptions?: TailoredImportOption[];
  creditBalance: number;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return { success: false, error: "Unauthorized", creditBalance: 0 };
    }

    const [creditSummary, rawScans, rawTailored] = await Promise.all([
      getOrCreateUserCredit(user.id),
      prisma.resumeEyeScan.findMany({
        where: { userId: user.id },
        orderBy: { updatedAt: "desc" },
      }),
      prisma.tailoredResume.findMany({
        where: { userId: user.id },
        select: {
          id: true,
          title: true,
          targetCompany: true,
          targetRole: true,
          tailoredSummary: true,
          tailoredExperience: true,
        },
        orderBy: { updatedAt: "desc" },
        take: 15,
      }),
    ]);

    const scans: ResumeEyeScanItem[] = [];
    for (const r of rawScans) {
      const item = serializeEyeScan(r);
      if (item) scans.push(item);
    }

    const tailoredOptions: TailoredImportOption[] = rawTailored.map((tr) => ({
      id: tr.id,
      title: tr.title,
      targetCompany: tr.targetCompany,
      targetRole: tr.targetRole,
      formattedText: formatTailoredResumeToText(tr),
    }));

    return {
      success: true,
      scans,
      tailoredOptions,
      creditBalance: creditSummary.balance,
    };
  } catch (error) {
    console.error("Error loading eye-scans overview:", error);
    return {
      success: false,
      error: "Failed to load recruiter eye-scan audits",
      creditBalance: 0,
    };
  }
}

/**
 * Runs a 6-second recruiter skim audit against pasted resume text (1 Credit).
 */
export async function runResumeEyeScanAction(params: {
  targetRoleTrack: ResumeTrackTarget;
  companyTarget?: string;
  resumeSnapshotText: string;
}): Promise<{
  success: boolean;
  scan?: ResumeEyeScanItem;
  creditBalance?: number;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) return { success: false, error: "Unauthorized" };

    const text = params.resumeSnapshotText.trim();
    if (text.length < 40) {
      return {
        success: false,
        error: "Please paste at least your resume header, summary, and top experience bullets (40+ chars).",
      };
    }

    const cost = CREDIT_COSTS.RESUME_EYE_SCAN || 1;
    const creditCheck = await hasEnoughCredits(user.id, cost);
    if (!creditCheck.hasEnough) {
      return {
        success: false,
        error: `Insufficient AI credits (${creditCheck.currentBalance} left). Running a 6-Second Eye-Scan requires ${cost} credit.`,
        creditBalance: creditCheck.currentBalance,
      };
    }

    const report = await runRecruiterEyeScan({
      targetRoleTrack: params.targetRoleTrack,
      companyTarget: params.companyTarget?.trim() || undefined,
      resumeSnapshotText: text,
    });

    const deductRes = await deductCredits({
      userId: user.id,
      amount: cost,
      action: "RESUME_EYE_SCAN",
      description: `Ran 6-Second Recruiter Eye-Scan (${params.targetRoleTrack})`,
    });

    const record = await prisma.resumeEyeScan.create({
      data: {
        userId: user.id,
        targetRoleTrack: params.targetRoleTrack,
        companyTarget: params.companyTarget?.trim() || null,
        resumeSnapshotText: text,
        scanScore: report.scanScore,
        firstImpressionVerdict: report.firstImpressionVerdict,
        reportJson: JSON.stringify(report),
      },
    });

    revalidatePath("/resumes/audit");

    return {
      success: true,
      scan: serializeEyeScan(record) || undefined,
      creditBalance: deductRes.balanceAfter ?? 0,
    };
  } catch (error) {
    console.error("Error running resume eye-scan:", error);
    return { success: false, error: "Failed to run 6-second eye-scan audit." };
  }
}

/**
 * Loads one of the curated 6-Second Eye-Scan presets (0 credits).
 */
export async function loadPresetEyeScanAction(presetId: string): Promise<{
  success: boolean;
  scan?: ResumeEyeScanItem;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) return { success: false, error: "Unauthorized" };

    const preset = EYE_SCAN_PRESETS[presetId];
    if (!preset) return { success: false, error: "Unknown preset scan" };

    const record = await prisma.resumeEyeScan.create({
      data: {
        userId: user.id,
        targetRoleTrack: preset.targetRoleTrack,
        companyTarget: preset.companyTarget,
        resumeSnapshotText: preset.resumeSnapshotText,
        scanScore: preset.report.scanScore,
        firstImpressionVerdict: preset.report.firstImpressionVerdict,
        reportJson: JSON.stringify(preset.report),
      },
    });

    revalidatePath("/resumes/audit");
    return { success: true, scan: serializeEyeScan(record) || undefined };
  } catch (error) {
    console.error("Error loading eye-scan preset:", error);
    return { success: false, error: "Failed to load preset eye-scan." };
  }
}

/**
 * Deletes a saved Resume Eye-Scan.
 */
export async function deleteEyeScanAction(id: string): Promise<{
  success: boolean;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) return { success: false, error: "Unauthorized" };

    const existing = await prisma.resumeEyeScan.findUnique({ where: { id } });
    if (!existing || existing.userId !== user.id) {
      return { success: false, error: "Eye-scan audit not found" };
    }

    await prisma.resumeEyeScan.delete({ where: { id } });
    revalidatePath("/resumes/audit");
    return { success: true };
  } catch (error) {
    console.error("Error deleting eye-scan:", error);
    return { success: false, error: "Failed to delete eye-scan audit." };
  }
}
