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
  JOB_DECODER_PRESETS,
  JobDecoderReport,
  decodeJobDescriptionSignals,
} from "@/lib/ai/job-decoder";

export interface JobSignalDecodeItem {
  id: string;
  jobId: string | null;
  company: string;
  position: string;
  rawJdText: string;
  clarityScore: number;
  applyVerdict: string;
  inferredRealLevel: string;
  report: JobDecoderReport;
  createdAt: string;
  updatedAt: string;
}

export interface SavedJobDecodeOption {
  id: string;
  company: string;
  position: string;
  description: string;
  salaryRange: string | null;
}

function serializeJobDecode(record: {
  id: string;
  jobId: string | null;
  company: string;
  position: string;
  rawJdText: string;
  clarityScore: number;
  applyVerdict: string;
  inferredRealLevel: string;
  reportJson: string;
  createdAt: Date;
  updatedAt: Date;
}): JobSignalDecodeItem | null {
  try {
    return {
      id: record.id,
      jobId: record.jobId,
      company: record.company,
      position: record.position,
      rawJdText: record.rawJdText,
      clarityScore: record.clarityScore,
      applyVerdict: record.applyVerdict,
      inferredRealLevel: record.inferredRealLevel,
      report: JSON.parse(record.reportJson) as JobDecoderReport,
      createdAt: record.createdAt.toISOString(),
      updatedAt: record.updatedAt.toISOString(),
    };
  } catch {
    return null;
  }
}

/**
 * Loads saved JD signal decodes, linkable saved Jobs, and AI credit balance.
 */
export async function getJobDecodesOverviewAction(): Promise<{
  success: boolean;
  decodes?: JobSignalDecodeItem[];
  savedJobs?: SavedJobDecodeOption[];
  creditBalance: number;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return { success: false, error: "Unauthorized", creditBalance: 0 };
    }

    const [creditSummary, rawDecodes, rawJobs] = await Promise.all([
      getOrCreateUserCredit(user.id),
      prisma.jobSignalDecode.findMany({
        where: { userId: user.id },
        orderBy: { updatedAt: "desc" },
      }),
      prisma.job.findMany({
        where: { userId: user.id },
        select: {
          id: true,
          company: true,
          position: true,
          description: true,
          salaryRange: true,
        },
        orderBy: { updatedAt: "desc" },
        take: 20,
      }),
    ]);

    const decodes: JobSignalDecodeItem[] = [];
    for (const r of rawDecodes) {
      const item = serializeJobDecode(r);
      if (item) decodes.push(item);
    }

    return {
      success: true,
      decodes,
      savedJobs: rawJobs,
      creditBalance: creditSummary.balance,
    };
  } catch (error) {
    console.error("Error loading job decodes overview:", error);
    return {
      success: false,
      error: "Failed to load JD signal decodes",
      creditBalance: 0,
    };
  }
}

/**
 * Decodes hidden red flags, vague euphemisms, and leveling signals in a JD (1 Credit).
 */
export async function runJobSignalDecodeAction(params: {
  jobId?: string;
  company: string;
  position: string;
  rawJdText: string;
}): Promise<{
  success: boolean;
  decode?: JobSignalDecodeItem;
  creditBalance?: number;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) return { success: false, error: "Unauthorized" };

    const company = params.company.trim() || "Target Company";
    const position = params.position.trim() || "Engineering Role";
    const rawText = params.rawJdText.trim();

    if (rawText.length < 40) {
      return {
        success: false,
        error: "Please paste a realistic Job Description excerpt (at least 40 characters).",
      };
    }

    const cost = CREDIT_COSTS.JOB_DECODE || 1;
    const creditCheck = await hasEnoughCredits(user.id, cost);
    if (!creditCheck.hasEnough) {
      return {
        success: false,
        error: `Insufficient AI credits (${creditCheck.currentBalance} left). Decoding a JD requires ${cost} credit.`,
        creditBalance: creditCheck.currentBalance,
      };
    }

    let validJobId: string | null = null;
    if (params.jobId) {
      const job = await prisma.job.findUnique({
        where: { id: params.jobId },
        select: { id: true, userId: true },
      });
      if (job && job.userId === user.id) {
        validJobId = job.id;
      }
    }

    const report = await decodeJobDescriptionSignals({
      company,
      position,
      rawJdText: rawText,
    });

    const deductRes = await deductCredits({
      userId: user.id,
      amount: cost,
      action: "JOB_DECODE",
      description: `Decoded JD red flags (${company} — ${position})`,
    });

    const record = await prisma.jobSignalDecode.create({
      data: {
        userId: user.id,
        jobId: validJobId,
        company,
        position,
        rawJdText: rawText,
        clarityScore: report.clarityScore,
        applyVerdict: report.applyVerdict,
        inferredRealLevel: report.inferredRealLevel,
        reportJson: JSON.stringify(report),
      },
    });

    revalidatePath("/jobs/decoder");
    return {
      success: true,
      decode: serializeJobDecode(record) || undefined,
      creditBalance: deductRes.balanceAfter ?? 0,
    };
  } catch (error) {
    console.error("Error decoding JD signals:", error);
    return { success: false, error: "Failed to decode job description signals." };
  }
}

/**
 * Loads one of the curated 0-credit JD Red-Flag Decoder presets.
 */
export async function loadPresetJobDecodeAction(presetId: string): Promise<{
  success: boolean;
  decode?: JobSignalDecodeItem;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) return { success: false, error: "Unauthorized" };

    const preset = JOB_DECODER_PRESETS[presetId];
    if (!preset) return { success: false, error: "Unknown preset JD sample" };

    const record = await prisma.jobSignalDecode.create({
      data: {
        userId: user.id,
        company: preset.company,
        position: preset.position,
        rawJdText: preset.rawJdText,
        clarityScore: preset.report.clarityScore,
        applyVerdict: preset.report.applyVerdict,
        inferredRealLevel: preset.report.inferredRealLevel,
        reportJson: JSON.stringify(preset.report),
      },
    });

    revalidatePath("/jobs/decoder");
    return { success: true, decode: serializeJobDecode(record) || undefined };
  } catch (error) {
    console.error("Error loading JD decoder preset:", error);
    return { success: false, error: "Failed to load preset JD decode." };
  }
}

/**
 * Deletes a saved JobSignalDecode.
 */
export async function deleteJobSignalDecodeAction(id: string): Promise<{
  success: boolean;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) return { success: false, error: "Unauthorized" };

    const existing = await prisma.jobSignalDecode.findUnique({ where: { id } });
    if (!existing || existing.userId !== user.id) {
      return { success: false, error: "JD decode not found" };
    }

    await prisma.jobSignalDecode.delete({ where: { id } });
    revalidatePath("/jobs/decoder");
    return { success: true };
  } catch (error) {
    console.error("Error deleting JD decode:", error);
    return { success: false, error: "Failed to delete JD decode." };
  }
}
