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
  CASE_STUDY_PRESETS,
  CaseStudyDomain,
  CaseStudyTradeoff,
  generateTechnicalCaseStudy,
} from "@/lib/ai/case-study-generator";

export interface TechnicalCaseStudyItem {
  id: string;
  title: string;
  slug: string;
  domainTag: string;
  companyContext: string | null;
  headlineMetric: string | null;
  problemStatement: string;
  architectureSummary: string;
  mermaidDiagram: string;
  tradeoffs: CaseStudyTradeoff[];
  impactMetrics: string[];
  lessonsAndNextScale: string;
  techStack: string[];
  rawNotes: string | null;
  isPublished: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CaseStudyStoryImportOption {
  id: string;
  title: string;
  companyContext: string | null;
  situation: string;
  action: string;
  result: string;
}

function serializeCaseStudy(record: {
  id: string;
  title: string;
  slug: string;
  domainTag: string;
  companyContext: string | null;
  headlineMetric: string | null;
  problemStatement: string;
  architectureSummary: string;
  mermaidDiagram: string;
  tradeoffsJson: string;
  impactMetricsJson: string;
  lessonsAndNextScale: string;
  techStack: string | null;
  rawNotes: string | null;
  isPublished: boolean;
  createdAt: Date;
  updatedAt: Date;
}): TechnicalCaseStudyItem {
  let tradeoffs: CaseStudyTradeoff[] = [];
  let impactMetrics: string[] = [];
  let techStack: string[] = [];

  try {
    tradeoffs = JSON.parse(record.tradeoffsJson);
  } catch {}
  try {
    impactMetrics = JSON.parse(record.impactMetricsJson);
  } catch {}
  if (record.techStack) {
    try {
      techStack = JSON.parse(record.techStack);
    } catch {}
  }

  return {
    id: record.id,
    title: record.title,
    slug: record.slug,
    domainTag: record.domainTag,
    companyContext: record.companyContext,
    headlineMetric: record.headlineMetric,
    problemStatement: record.problemStatement,
    architectureSummary: record.architectureSummary,
    mermaidDiagram: record.mermaidDiagram,
    tradeoffs,
    impactMetrics,
    lessonsAndNextScale: record.lessonsAndNextScale,
    techStack,
    rawNotes: record.rawNotes,
    isPublished: record.isPublished,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}

/**
 * Loads user's saved Engineering Case Studies, importable STAR stories, profile handle, and AI credits.
 */
export async function getCaseStudiesOverviewAction(): Promise<{
  success: boolean;
  studies?: TechnicalCaseStudyItem[];
  importableStories?: CaseStudyStoryImportOption[];
  publicUsername?: string | null;
  creditBalance: number;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return { success: false, error: "Unauthorized", creditBalance: 0 };
    }

    const [creditSummary, records, profile, stories] = await Promise.all([
      getOrCreateUserCredit(user.id),
      prisma.technicalCaseStudy.findMany({
        where: { userId: user.id },
        orderBy: [{ isPublished: "desc" }, { updatedAt: "desc" }],
      }),
      prisma.profile.findUnique({
        where: { userId: user.id },
        select: { username: true },
      }),
      prisma.behavioralStory.findMany({
        where: { userId: user.id },
        select: {
          id: true,
          title: true,
          companyContext: true,
          situation: true,
          action: true,
          result: true,
        },
        orderBy: { updatedAt: "desc" },
        take: 15,
      }),
    ]);

    return {
      success: true,
      studies: records.map(serializeCaseStudy),
      importableStories: stories,
      publicUsername: profile?.username || null,
      creditBalance: creditSummary.balance,
    };
  } catch (error) {
    console.error("Error loading case studies overview:", error);
    return {
      success: false,
      error: "Failed to load engineering case studies",
      creditBalance: 0,
    };
  }
}

/**
 * Generates an RFC-style Technical Case Study (1 Credit) and persists to PostgreSQL.
 */
export async function createOrSynthesizeCaseStudyAction(params: {
  title?: string;
  companyContext?: string;
  domainTag: CaseStudyDomain;
  rawNotes: string;
}): Promise<{
  success: boolean;
  study?: TechnicalCaseStudyItem;
  creditBalance?: number;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return { success: false, error: "Unauthorized" };
    }

    const rawNotes = params.rawNotes.trim();
    if (rawNotes.length < 20) {
      return {
        success: false,
        error: "Please share at least a sentence or two describing the problem and architecture.",
      };
    }

    const cost = CREDIT_COSTS.CASE_STUDY || 1;
    const creditCheck = await hasEnoughCredits(user.id, cost);
    if (!creditCheck.hasEnough) {
      return {
        success: false,
        error: `Insufficient AI credits (${creditCheck.currentBalance} left). Synthesizing a Case Study requires ${cost} credit.`,
        creditBalance: creditCheck.currentBalance,
      };
    }

    const generated = await generateTechnicalCaseStudy({
      title: params.title,
      companyContext: params.companyContext,
      domainTag: params.domainTag,
      rawNotes,
    });

    const deductRes = await deductCredits({
      userId: user.id,
      amount: cost,
      action: "CASE_STUDY",
      description: `Synthesized Engineering Case Study: ${generated.title}`,
    });

    const record = await prisma.technicalCaseStudy.create({
      data: {
        userId: user.id,
        title: generated.title,
        slug: generated.slug,
        domainTag: generated.domainTag,
        companyContext: generated.companyContext,
        headlineMetric: generated.headlineMetric,
        problemStatement: generated.problemStatement,
        architectureSummary: generated.architectureSummary,
        mermaidDiagram: generated.mermaidDiagram,
        tradeoffsJson: JSON.stringify(generated.tradeoffs),
        impactMetricsJson: JSON.stringify(generated.impactMetrics),
        lessonsAndNextScale: generated.lessonsAndNextScale,
        techStack: JSON.stringify(generated.techStack),
        rawNotes,
        isPublished: false,
      },
    });

    revalidatePath("/studies");

    return {
      success: true,
      study: serializeCaseStudy(record),
      creditBalance: deductRes.balanceAfter ?? 0,
    };
  } catch (error) {
    console.error("Error creating case study:", error);
    return { success: false, error: "Failed to synthesize engineering case study." };
  }
}

/**
 * Loads a curated Staff Engineering Case Study demo preset (0 credits).
 */
export async function loadPresetCaseStudyAction(presetId: string): Promise<{
  success: boolean;
  study?: TechnicalCaseStudyItem;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) return { success: false, error: "Unauthorized" };

    const preset = CASE_STUDY_PRESETS[presetId];
    if (!preset) return { success: false, error: "Unknown preset" };

    const record = await prisma.technicalCaseStudy.create({
      data: {
        userId: user.id,
        title: preset.title,
        slug: preset.slug,
        domainTag: preset.domainTag,
        companyContext: preset.companyContext,
        headlineMetric: preset.headlineMetric,
        problemStatement: preset.problemStatement,
        architectureSummary: preset.architectureSummary,
        mermaidDiagram: preset.mermaidDiagram,
        tradeoffsJson: JSON.stringify(preset.tradeoffs),
        impactMetricsJson: JSON.stringify(preset.impactMetrics),
        lessonsAndNextScale: preset.lessonsAndNextScale,
        techStack: JSON.stringify(preset.techStack),
        rawNotes: preset.rawNotes,
        isPublished: false,
      },
    });

    revalidatePath("/studies");

    return { success: true, study: serializeCaseStudy(record) };
  } catch (error) {
    console.error("Error loading preset case study:", error);
    return { success: false, error: "Failed to load preset case study." };
  }
}

/**
 * Toggles whether an Engineering Case Study appears on the user's Public Portfolio (/p/[username]).
 */
export async function toggleCaseStudyPublishAction(id: string): Promise<{
  success: boolean;
  isPublished?: boolean;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) return { success: false, error: "Unauthorized" };

    const existing = await prisma.technicalCaseStudy.findUnique({ where: { id } });
    if (!existing || existing.userId !== user.id) {
      return { success: false, error: "Case study not found" };
    }

    const updated = await prisma.technicalCaseStudy.update({
      where: { id },
      data: { isPublished: !existing.isPublished },
    });

    const profile = await prisma.profile.findUnique({
      where: { userId: user.id },
      select: { username: true },
    });

    revalidatePath("/studies");
    if (profile?.username) {
      revalidatePath(`/p/${profile.username}`);
    }

    return { success: true, isPublished: updated.isPublished };
  } catch (error) {
    console.error("Error toggling case study publish state:", error);
    return { success: false, error: "Failed to update publish status." };
  }
}

/**
 * Deletes an Engineering Case Study.
 */
export async function deleteCaseStudyAction(id: string): Promise<{
  success: boolean;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) return { success: false, error: "Unauthorized" };

    const existing = await prisma.technicalCaseStudy.findUnique({ where: { id } });
    if (!existing || existing.userId !== user.id) {
      return { success: false, error: "Case study not found" };
    }

    await prisma.technicalCaseStudy.delete({ where: { id } });

    const profile = await prisma.profile.findUnique({
      where: { userId: user.id },
      select: { username: true },
    });

    revalidatePath("/studies");
    if (profile?.username) {
      revalidatePath(`/p/${profile.username}`);
    }

    return { success: true };
  } catch (error) {
    console.error("Error deleting case study:", error);
    return { success: false, error: "Failed to delete case study." };
  }
}
