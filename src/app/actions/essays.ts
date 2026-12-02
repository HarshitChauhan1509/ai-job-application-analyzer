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
  generateApplicationEssay,
  ESSAY_PRESETS,
  EssayCategory,
  EssayTone,
  countWords,
} from "@/lib/ai/essay-generator";

export interface ApplicationEssayItem {
  id: string;
  applicationId: string | null;
  company: string;
  role: string;
  question: string;
  category: string;
  tone: string;
  wordLimit: number | null;
  answer: string;
  talkingPoints: string[];
  wordCount: number;
  createdAt: string;
  updatedAt: string;
}

/**
 * Returns preset prompts and verified examples for quick testing.
 */
export async function getEssayPresetsAction() {
  return {
    success: true,
    presets: ESSAY_PRESETS.map((p) => ({
      key: p.key,
      company: p.company,
      role: p.role,
      question: p.question,
      category: p.category,
      tone: p.tone,
      wordLimit: p.wordLimit,
    })),
  };
}

/**
 * Loads saved cover letters & application form answers for an application or company.
 */
export async function getApplicationEssaysAction(params?: {
  applicationId?: string;
  company?: string;
}): Promise<{
  success: boolean;
  essays?: ApplicationEssayItem[];
  creditBalance: number;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return { success: false, error: "Unauthorized", creditBalance: 0 };
    }

    const creditSummary = await getOrCreateUserCredit(user.id);

    const whereClause: Record<string, unknown> = { userId: user.id };
    if (params?.applicationId) {
      whereClause.applicationId = params.applicationId;
    } else if (params?.company) {
      whereClause.company = {
        contains: params.company.trim(),
        mode: "insensitive",
      };
    }

    const records = await prisma.applicationEssay.findMany({
      where: whereClause,
      orderBy: { updatedAt: "desc" },
    });

    const essays: ApplicationEssayItem[] = records.map((r) => {
      let talkingPoints: string[] = [];
      if (r.talkingPoints) {
        try {
          talkingPoints = JSON.parse(r.talkingPoints);
        } catch {}
      }

      return {
        id: r.id,
        applicationId: r.applicationId,
        company: r.company,
        role: r.role,
        question: r.question,
        category: r.category,
        tone: r.tone,
        wordLimit: r.wordLimit,
        answer: r.answer,
        talkingPoints,
        wordCount: r.wordCount || countWords(r.answer),
        createdAt: r.createdAt.toISOString(),
        updatedAt: r.updatedAt.toISOString(),
      };
    });

    return {
      success: true,
      essays,
      creditBalance: creditSummary.balance,
    };
  } catch (error) {
    console.error("Error fetching application essays:", error);
    return {
      success: false,
      error: "Failed to load application essays",
      creditBalance: 0,
    };
  }
}

/**
 * Helper to pull candidate context (Profile, Primary/Attached Resume, Job Description).
 */
async function resolveCandidateContext(userId: string, applicationId?: string) {
  const [profile, application] = await Promise.all([
    prisma.profile.findUnique({ where: { userId } }),
    applicationId
      ? prisma.application.findUnique({
          where: { id: applicationId },
          include: {
            job: true,
            resume: { include: { analysis: true } },
          },
        })
      : Promise.resolve(null),
  ]);

  let resume = application?.resume || null;
  if (!resume) {
    resume = await prisma.resume.findFirst({
      where: { userId },
      include: { analysis: true },
      orderBy: [{ isPrimary: "desc" }, { createdAt: "desc" }],
    });
  }

  let topSkills: string[] = [];
  if (resume?.tags) {
    try {
      topSkills = JSON.parse(resume.tags);
    } catch {}
  }

  let resumeHighlights = "";
  if (resume?.analysis?.strengths) {
    try {
      const strengths = JSON.parse(resume.analysis.strengths) as string[];
      resumeHighlights = strengths.slice(0, 5).join("; ");
    } catch {}
  }
  if (profile?.githubProjects) {
    try {
      const projects = JSON.parse(profile.githubProjects) as Array<{
        name?: string;
        description?: string;
      }>;
      const projStr = projects
        .slice(0, 3)
        .map((p) => `${p.name || "Project"}: ${p.description || ""}`)
        .join(" | ");
      if (projStr) {
        resumeHighlights = resumeHighlights
          ? `${resumeHighlights}\nGitHub Projects: ${projStr}`
          : `GitHub Projects: ${projStr}`;
      }
    } catch {}
  }

  const appUrl =
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.APP_URL ||
    "http://localhost:3000";
  const portfolioHandle = profile?.username || profile?.id;
  const portfolioUrl = portfolioHandle ? `${appUrl}/p/${portfolioHandle}` : undefined;

  return {
    jobDescription: application?.job?.description || undefined,
    candidateHeadline: profile?.headline || undefined,
    candidateBio: profile?.bio || undefined,
    topSkills,
    resumeHighlights: resumeHighlights || undefined,
    portfolioUrl,
  };
}

/**
 * Generates a single tailored Cover Letter or ATS application essay answer (1 Credit).
 */
export async function generateApplicationEssayAction(params: {
  applicationId?: string;
  company: string;
  role: string;
  question: string;
  category?: EssayCategory;
  tone?: EssayTone;
  wordLimit?: number | null;
  jobDescription?: string;
}): Promise<{
  success: boolean;
  essay?: ApplicationEssayItem;
  creditBalance?: number;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return { success: false, error: "Unauthorized" };
    }

    if (!params.company.trim() || !params.role.trim() || !params.question.trim()) {
      return { success: false, error: "Company, role, and prompt question are required." };
    }

    const cost = CREDIT_COSTS.APPLICATION_ESSAY || 1;
    const creditCheck = await hasEnoughCredits(user.id, cost);
    if (!creditCheck.hasEnough) {
      return {
        success: false,
        error: `Insufficient AI credits (${creditCheck.currentBalance} left). Drafting an application essay requires ${cost} credit.`,
        creditBalance: creditCheck.currentBalance,
      };
    }

    const context = await resolveCandidateContext(user.id, params.applicationId);
    const category: EssayCategory = params.category || "CUSTOM";
    const tone: EssayTone = params.tone || "TECHNICAL_BUILDER";

    const generated = await generateApplicationEssay({
      company: params.company.trim(),
      role: params.role.trim(),
      question: params.question.trim(),
      category,
      tone,
      wordLimit: params.wordLimit,
      jobDescription: params.jobDescription || context.jobDescription,
      candidateName: user.name || undefined,
      candidateHeadline: context.candidateHeadline,
      candidateBio: context.candidateBio,
      topSkills: context.topSkills,
      resumeHighlights: context.resumeHighlights,
      portfolioUrl: context.portfolioUrl,
    });

    const deductRes = await deductCredits({
      userId: user.id,
      amount: cost,
      action: "APPLICATION_ESSAY",
      description: `Drafted ${category} response for ${params.company} (${params.role})`,
    });

    const record = await prisma.applicationEssay.create({
      data: {
        userId: user.id,
        applicationId: params.applicationId || null,
        company: params.company.trim(),
        role: params.role.trim(),
        question: params.question.trim(),
        category,
        tone,
        wordLimit: params.wordLimit || null,
        answer: generated.answer,
        talkingPoints: JSON.stringify(generated.talkingPoints),
        wordCount: generated.wordCount,
      },
    });

    if (params.applicationId) {
      await prisma.applicationEvent.create({
        data: {
          applicationId: params.applicationId,
          type: "NOTE_ADDED",
          description: `Generated ${category.replace("_", " ")} draft for "${params.question.slice(0, 60)}${
            params.question.length > 60 ? "..." : ""
          }" (${generated.wordCount} words)`,
        },
      });
      revalidatePath(`/applications/${params.applicationId}`);
    }

    return {
      success: true,
      essay: {
        id: record.id,
        applicationId: record.applicationId,
        company: record.company,
        role: record.role,
        question: record.question,
        category: record.category,
        tone: record.tone,
        wordLimit: record.wordLimit,
        answer: record.answer,
        talkingPoints: generated.talkingPoints,
        wordCount: record.wordCount,
        createdAt: record.createdAt.toISOString(),
        updatedAt: record.updatedAt.toISOString(),
      },
      creditBalance: deductRes.balanceAfter ?? 0,
    };
  } catch (error) {
    console.error("Error generating application essay:", error);
    return { success: false, error: "Failed to draft application answer" };
  }
}

/**
 * Generates a 3-in-1 Starter Pack (Cover Letter + Why Company + Proudest Technical Project) for 2 Credits.
 */
export async function generateStarterEssayPackAction(params: {
  applicationId?: string;
  company: string;
  role: string;
  tone?: EssayTone;
}): Promise<{
  success: boolean;
  essays?: ApplicationEssayItem[];
  creditBalance?: number;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return { success: false, error: "Unauthorized" };
    }

    const packCost = 2;
    const creditCheck = await hasEnoughCredits(user.id, packCost);
    if (!creditCheck.hasEnough) {
      return {
        success: false,
        error: `Insufficient AI credits (${creditCheck.currentBalance} left). The 3-in-1 Application Pack requires ${packCost} credits.`,
        creditBalance: creditCheck.currentBalance,
      };
    }

    const context = await resolveCandidateContext(user.id, params.applicationId);
    const tone: EssayTone = params.tone || "TECHNICAL_BUILDER";
    const company = params.company.trim();
    const role = params.role.trim();

    const prompts: Array<{
      question: string;
      category: EssayCategory;
      wordLimit: number;
    }> = [
      {
        question: `Executive Cover Letter for ${role} at ${company}`,
        category: "COVER_LETTER",
        wordLimit: 260,
      },
      {
        question: `Why do you want to join ${company}, and what draws you to this ${role} role?`,
        category: "WHY_COMPANY",
        wordLimit: 180,
      },
      {
        question: `Describe the most impressive technical system or product you have architected and its measurable impact.`,
        category: "PROUDEST_PROJECT",
        wordLimit: 200,
      },
    ];

    const generatedList = await Promise.all(
      prompts.map((p) =>
        generateApplicationEssay({
          company,
          role,
          question: p.question,
          category: p.category,
          tone,
          wordLimit: p.wordLimit,
          jobDescription: context.jobDescription,
          candidateName: user.name || undefined,
          candidateHeadline: context.candidateHeadline,
          candidateBio: context.candidateBio,
          topSkills: context.topSkills,
          resumeHighlights: context.resumeHighlights,
          portfolioUrl: context.portfolioUrl,
        })
      )
    );

    const deductRes = await deductCredits({
      userId: user.id,
      amount: packCost,
      action: "APPLICATION_ESSAY",
      description: `Generated 3-in-1 Application Essay & Cover Letter Pack for ${company}`,
    });

    const createdItems: ApplicationEssayItem[] = [];
    for (let i = 0; i < prompts.length; i++) {
      const p = prompts[i];
      const gen = generatedList[i];

      const rec = await prisma.applicationEssay.create({
        data: {
          userId: user.id,
          applicationId: params.applicationId || null,
          company,
          role,
          question: p.question,
          category: p.category,
          tone,
          wordLimit: p.wordLimit,
          answer: gen.answer,
          talkingPoints: JSON.stringify(gen.talkingPoints),
          wordCount: gen.wordCount,
        },
      });

      createdItems.push({
        id: rec.id,
        applicationId: rec.applicationId,
        company: rec.company,
        role: rec.role,
        question: rec.question,
        category: rec.category,
        tone: rec.tone,
        wordLimit: rec.wordLimit,
        answer: rec.answer,
        talkingPoints: gen.talkingPoints,
        wordCount: rec.wordCount,
        createdAt: rec.createdAt.toISOString(),
        updatedAt: rec.updatedAt.toISOString(),
      });
    }

    if (params.applicationId) {
      await prisma.applicationEvent.create({
        data: {
          applicationId: params.applicationId,
          type: "NOTE_ADDED",
          description: `Generated 3-in-1 Cover Letter & ATS Form Answer Pack for ${company}`,
        },
      });
      revalidatePath(`/applications/${params.applicationId}`);
    }

    return {
      success: true,
      essays: createdItems,
      creditBalance: deductRes.balanceAfter ?? 0,
    };
  } catch (error) {
    console.error("Error generating starter essay pack:", error);
    return { success: false, error: "Failed to generate 3-in-1 starter pack" };
  }
}

/**
 * Updates edited answer text and word count for an essay draft.
 */
export async function updateApplicationEssayAction(
  essayId: string,
  answer: string
): Promise<{
  success: boolean;
  wordCount?: number;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return { success: false, error: "Unauthorized" };
    }

    const existing = await prisma.applicationEssay.findUnique({
      where: { id: essayId },
    });

    if (!existing || existing.userId !== user.id) {
      return { success: false, error: "Essay draft not found or unauthorized." };
    }

    const wc = countWords(answer);
    await prisma.applicationEssay.update({
      where: { id: essayId },
      data: {
        answer: answer.trim(),
        wordCount: wc,
      },
    });

    if (existing.applicationId) {
      revalidatePath(`/applications/${existing.applicationId}`);
    }

    return { success: true, wordCount: wc };
  } catch (error) {
    console.error("Error updating essay draft:", error);
    return { success: false, error: "Failed to save edited answer" };
  }
}

/**
 * Deletes an application essay draft.
 */
export async function deleteApplicationEssayAction(essayId: string): Promise<{
  success: boolean;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return { success: false, error: "Unauthorized" };
    }

    const existing = await prisma.applicationEssay.findUnique({
      where: { id: essayId },
    });

    if (!existing || existing.userId !== user.id) {
      return { success: false, error: "Essay draft not found or unauthorized." };
    }

    await prisma.applicationEssay.delete({ where: { id: essayId } });

    if (existing.applicationId) {
      revalidatePath(`/applications/${existing.applicationId}`);
    }

    return { success: true };
  } catch (error) {
    console.error("Error deleting essay draft:", error);
    return { success: false, error: "Failed to delete essay draft" };
  }
}
