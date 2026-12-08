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
  generateInterviewWarRoom,
  InterviewWarRoomBrief,
  WarRoomRoundType,
} from "@/lib/ai/war-room-generator";

export interface WarRoomRecordItem {
  id: string;
  applicationId: string | null;
  company: string;
  role: string;
  roundType: string;
  brief: InterviewWarRoomBrief;
  createdAt: string;
  updatedAt: string;
}

export interface WarRoomContextSignals {
  hasJobDescription: boolean;
  priorDebriefsCount: number;
  hasCompanyDossier: boolean;
  resumeName: string | null;
}

/**
 * Loads saved War Room briefing sheets plus available DB context signals for an application/company.
 */
export async function getWarRoomsAction(params?: {
  applicationId?: string;
  company?: string;
}): Promise<{
  success: boolean;
  warRooms?: WarRoomRecordItem[];
  signals?: WarRoomContextSignals;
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

    const [records, application, priorDebriefsCount, cachedDossier, fallbackResume] =
      await Promise.all([
        prisma.interviewWarRoom.findMany({
          where: whereClause,
          orderBy: { createdAt: "desc" },
        }),
        params?.applicationId
          ? prisma.application.findUnique({
              where: { id: params.applicationId },
              include: {
                job: { select: { description: true } },
                resume: { select: { name: true } },
              },
            })
          : Promise.resolve(null),
        prisma.interviewDebrief.count({
          where: {
            userId: user.id,
            ...(params?.applicationId
              ? { applicationId: params.applicationId }
              : params?.company
              ? { company: { contains: params.company.trim(), mode: "insensitive" } }
              : {}),
          },
        }),
        params?.company
          ? prisma.companyDossier.findUnique({
              where: { company: params.company.trim().toLowerCase() },
              select: { id: true },
            })
          : Promise.resolve(null),
        prisma.resume.findFirst({
          where: { userId: user.id },
          orderBy: [{ isPrimary: "desc" }, { createdAt: "desc" }],
          select: { name: true },
        }),
      ]);

    const warRooms: WarRoomRecordItem[] = [];
    for (const r of records) {
      try {
        const parsed = JSON.parse(r.brief) as InterviewWarRoomBrief;
        warRooms.push({
          id: r.id,
          applicationId: r.applicationId,
          company: r.company,
          role: r.role,
          roundType: r.roundType,
          brief: parsed,
          createdAt: r.createdAt.toISOString(),
          updatedAt: r.updatedAt.toISOString(),
        });
      } catch {}
    }

    const signals: WarRoomContextSignals = {
      hasJobDescription: Boolean(application?.job?.description),
      priorDebriefsCount,
      hasCompanyDossier: Boolean(cachedDossier),
      resumeName: application?.resume?.name || fallbackResume?.name || null,
    };

    return {
      success: true,
      warRooms,
      signals,
      creditBalance: creditSummary.balance,
    };
  } catch (error) {
    console.error("Error loading war rooms:", error);
    return { success: false, error: "Failed to load interview war rooms", creditBalance: 0 };
  }
}

/**
 * Fuses JD, Resume, Company Dossier, and Prior Debrief Blind Spots into a War Room Cheat Sheet (1 Credit).
 */
export async function generateInterviewWarRoomAction(params: {
  applicationId?: string;
  company: string;
  role: string;
  roundType: WarRoomRoundType;
}): Promise<{
  success: boolean;
  warRoom?: WarRoomRecordItem;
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

    const cost = CREDIT_COSTS.INTERVIEW_WAR_ROOM || 1;
    const creditCheck = await hasEnoughCredits(user.id, cost);
    if (!creditCheck.hasEnough) {
      return {
        success: false,
        error: `Insufficient AI credits (${creditCheck.currentBalance} left). Synthesizing a Pre-Interview War Room requires ${cost} credit.`,
        creditBalance: creditCheck.currentBalance,
      };
    }

    // Gather live PostgreSQL signals cleanly
    const [profile, application, priorDebriefs, companyDossier, savedStories] = await Promise.all([
      prisma.profile.findUnique({ where: { userId: user.id } }),
      params.applicationId
        ? prisma.application.findUnique({
            where: { id: params.applicationId },
            include: {
              job: { include: { analysis: true } },
              resume: { include: { analysis: true } },
            },
          })
        : Promise.resolve(null),
      prisma.interviewDebrief.findMany({
        where: {
          userId: user.id,
          ...(params.applicationId
            ? { applicationId: params.applicationId }
            : { company: { contains: company, mode: "insensitive" } }),
        },
        orderBy: { createdAt: "desc" },
        take: 3,
        select: { areasToImprove: true },
      }),
      prisma.companyDossier.findUnique({
        where: { company: company.toLowerCase() },
        select: { dossier: true },
      }),
      prisma.behavioralStory.findMany({
        where: { userId: user.id },
        orderBy: [{ staffLevelScore: "desc" }, { updatedAt: "desc" }],
        take: 4,
        select: { title: true, competency: true, quantifiedMetric: true },
      }),
    ]);

    let resume = application?.resume || null;
    if (!resume) {
      resume = await prisma.resume.findFirst({
        where: { userId: user.id },
        include: { analysis: true },
        orderBy: [{ isPrimary: "desc" }, { createdAt: "desc" }],
      });
    }

    let candidateSkills: string[] = [];
    if (resume?.tags) {
      try {
        candidateSkills = JSON.parse(resume.tags);
      } catch {}
    }

    let resumeStrengths: string[] = [];
    if (resume?.analysis?.strengths) {
      try {
        resumeStrengths = JSON.parse(resume.analysis.strengths);
      } catch {}
    }
    for (const st of savedStories) {
      resumeStrengths.push(
        `STAR Story (${st.competency}): ${st.title}${st.quantifiedMetric ? ` [${st.quantifiedMetric}]` : ""}`
      );
    }

    let requiredSkills: string[] = [];
    if (application?.job?.analysis?.requiredSkills) {
      try {
        requiredSkills = JSON.parse(application.job.analysis.requiredSkills);
      } catch {}
    }

    const pastBlindSpots: string[] = [];
    for (const d of priorDebriefs) {
      try {
        const parsed = JSON.parse(d.areasToImprove) as string[];
        for (const item of parsed) {
          if (item && !pastBlindSpots.includes(item)) pastBlindSpots.push(item);
        }
      } catch {}
    }

    const dossierTips: string[] = [];
    if (companyDossier?.dossier) {
      try {
        const parsedDossier = JSON.parse(companyDossier.dossier) as {
          interviewStages?: Array<{ tipsToAce?: string[] }>;
        };
        if (parsedDossier.interviewStages) {
          for (const st of parsedDossier.interviewStages) {
            if (st.tipsToAce) {
              dossierTips.push(...st.tipsToAce.slice(0, 2));
            }
          }
        }
      } catch {}
    }

    const brief = await generateInterviewWarRoom({
      company,
      role,
      roundType: params.roundType,
      jobDescription: application?.job?.description || undefined,
      requiredSkills,
      candidateName: user.name || undefined,
      candidateHeadline: profile?.headline || undefined,
      candidateSkills,
      resumeStrengths,
      pastBlindSpots: pastBlindSpots.slice(0, 4),
      dossierTips: dossierTips.slice(0, 5),
    });

    const deductRes = await deductCredits({
      userId: user.id,
      amount: cost,
      action: "INTERVIEW_WAR_ROOM",
      description: `Synthesized ${params.roundType} Pre-Interview War Room for ${company}`,
    });

    const record = await prisma.interviewWarRoom.create({
      data: {
        userId: user.id,
        applicationId: application?.id || null,
        company,
        role,
        roundType: params.roundType,
        brief: JSON.stringify(brief),
      },
    });

    if (application?.id) {
      await prisma.applicationEvent.create({
        data: {
          applicationId: application.id,
          type: "NOTE_ADDED",
          description: `Generated ${params.roundType.replace("_", " ")} Pre-Interview War Room Cheat Sheet`,
        },
      });
      revalidatePath(`/applications/${application.id}`);
    }

    return {
      success: true,
      warRoom: {
        id: record.id,
        applicationId: record.applicationId,
        company: record.company,
        role: record.role,
        roundType: record.roundType,
        brief,
        createdAt: record.createdAt.toISOString(),
        updatedAt: record.updatedAt.toISOString(),
      },
      creditBalance: deductRes.balanceAfter ?? 0,
    };
  } catch (error) {
    console.error("Error generating interview war room:", error);
    return { success: false, error: "Failed to synthesize Pre-Interview War Room" };
  }
}

/**
 * Deletes an Interview War Room record.
 */
export async function deleteInterviewWarRoomAction(warRoomId: string): Promise<{
  success: boolean;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return { success: false, error: "Unauthorized" };
    }

    const existing = await prisma.interviewWarRoom.findUnique({
      where: { id: warRoomId },
    });

    if (!existing || existing.userId !== user.id) {
      return { success: false, error: "War room brief not found or unauthorized." };
    }

    await prisma.interviewWarRoom.delete({ where: { id: warRoomId } });

    if (existing.applicationId) {
      revalidatePath(`/applications/${existing.applicationId}`);
    }

    return { success: true };
  } catch (error) {
    console.error("Error deleting war room:", error);
    return { success: false, error: "Failed to delete war room brief" };
  }
}
