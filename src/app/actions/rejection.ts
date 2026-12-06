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
  generateRejectionPostMortem,
  RejectionPostMortemAnalysis,
  RejectionStageReached,
  REJECTION_PRESETS,
} from "@/lib/ai/rejection-generator";
import { sendGmailMessage } from "@/lib/email-sync/gmail-sender";

export interface RejectionPostMortemItem {
  id: string;
  applicationId: string | null;
  company: string;
  role: string;
  stageReached: string;
  suspectedReason: string | null;
  rejectionEmailText: string | null;
  analysis: RejectionPostMortemAnalysis;
  reapplyEligibleAt: string | null;
  status: string;
  createdAt: string;
  updatedAt: string;
}

/**
 * Returns verified sample rejection post-mortem scenarios for quick preview/testing.
 */
export async function getRejectionPresetsAction() {
  return {
    success: true,
    presets: Object.entries(REJECTION_PRESETS).map(([key, val]) => ({
      key,
      ...val,
    })),
  };
}

/**
 * Loads saved rejection post-mortem records plus credit balance & Gmail connection state.
 */
export async function getRejectionPostMortemsAction(params?: {
  applicationId?: string;
  company?: string;
}): Promise<{
  success: boolean;
  postMortems?: RejectionPostMortemItem[];
  creditBalance: number;
  hasConnectedGmail: boolean;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return {
        success: false,
        error: "Unauthorized",
        creditBalance: 0,
        hasConnectedGmail: false,
      };
    }

    const creditSummary = await getOrCreateUserCredit(user.id);
    const emailConn = await prisma.emailConnection.findUnique({
      where: { userId: user.id },
      select: { syncStatus: true },
    });

    const whereClause: Record<string, unknown> = { userId: user.id };
    if (params?.applicationId) {
      whereClause.applicationId = params.applicationId;
    } else if (params?.company) {
      whereClause.company = {
        contains: params.company.trim(),
        mode: "insensitive",
      };
    }

    const records = await prisma.rejectionPostMortem.findMany({
      where: whereClause,
      orderBy: { createdAt: "desc" },
    });

    const postMortems: RejectionPostMortemItem[] = [];
    for (const r of records) {
      try {
        const parsed = JSON.parse(r.analysis) as RejectionPostMortemAnalysis;
        postMortems.push({
          id: r.id,
          applicationId: r.applicationId,
          company: r.company,
          role: r.role,
          stageReached: r.stageReached,
          suspectedReason: r.suspectedReason,
          rejectionEmailText: r.rejectionEmailText,
          analysis: parsed,
          reapplyEligibleAt: r.reapplyEligibleAt ? r.reapplyEligibleAt.toISOString() : null,
          status: r.status,
          createdAt: r.createdAt.toISOString(),
          updatedAt: r.updatedAt.toISOString(),
        });
      } catch {}
    }

    return {
      success: true,
      postMortems,
      creditBalance: creditSummary.balance,
      hasConnectedGmail: emailConn?.syncStatus === "CONNECTED",
    };
  } catch (error) {
    console.error("Error loading rejection post-mortems:", error);
    return {
      success: false,
      error: "Failed to load rejection post-mortems",
      creditBalance: 0,
      hasConnectedGmail: false,
    };
  }
}

/**
 * Generates an AI rejection diagnosis, calculates cooldown date, and logs application milestone (1 Credit).
 */
export async function generateRejectionPostMortemAction(params: {
  applicationId?: string;
  company: string;
  role: string;
  stageReached: RejectionStageReached;
  rejectionEmailText?: string;
  suspectedReason?: string;
}): Promise<{
  success: boolean;
  postMortem?: RejectionPostMortemItem;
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

    const cost = CREDIT_COSTS.REJECTION_POSTMORTEM || 1;
    const creditCheck = await hasEnoughCredits(user.id, cost);
    if (!creditCheck.hasEnough) {
      return {
        success: false,
        error: `Insufficient AI credits (${creditCheck.currentBalance} left). Running a Rejection Post-Mortem requires ${cost} credit.`,
        creditBalance: creditCheck.currentBalance,
      };
    }

    // Fuse JobMatch and prior InterviewDebrief blind spots if linked
    let matchScore: number | null = null;
    const priorDebriefBlindSpots: string[] = [];

    if (params.applicationId) {
      const [app, debriefs] = await Promise.all([
        prisma.application.findUnique({
          where: { id: params.applicationId },
          include: {
            job: {
              include: {
                jobMatches: {
                  orderBy: { overallScore: "desc" },
                  take: 1,
                  select: { overallScore: true },
                },
              },
            },
          },
        }),
        prisma.interviewDebrief.findMany({
          where: { userId: user.id, applicationId: params.applicationId },
          orderBy: { createdAt: "desc" },
          take: 3,
          select: { areasToImprove: true },
        }),
      ]);

      matchScore = app?.job?.jobMatches?.[0]?.overallScore ?? null;
      for (const d of debriefs) {
        try {
          const parsed = JSON.parse(d.areasToImprove) as string[];
          priorDebriefBlindSpots.push(...parsed);
        } catch {}
      }
    }

    const analysis = await generateRejectionPostMortem({
      company,
      role,
      stageReached: params.stageReached,
      rejectionEmailText: params.rejectionEmailText?.trim() || undefined,
      suspectedReason: params.suspectedReason?.trim() || undefined,
      candidateName: user.name || undefined,
      matchScore,
      priorDebriefBlindSpots: priorDebriefBlindSpots.slice(0, 4),
    });

    const deductRes = await deductCredits({
      userId: user.id,
      amount: cost,
      action: "REJECTION_POSTMORTEM",
      description: `Ran Rejection Post-Mortem for ${company} (${params.stageReached})`,
    });

    const cooldownDate = new Date();
    cooldownDate.setMonth(cooldownDate.getMonth() + (analysis.cooldownMonths || 6));

    const record = await prisma.rejectionPostMortem.create({
      data: {
        userId: user.id,
        applicationId: params.applicationId || null,
        company,
        role,
        stageReached: params.stageReached,
        suspectedReason: params.suspectedReason?.trim() || null,
        rejectionEmailText: params.rejectionEmailText?.trim() || null,
        analysis: JSON.stringify(analysis),
        reapplyEligibleAt: cooldownDate,
        status: "ANALYZED",
      },
    });

    if (params.applicationId) {
      const app = await prisma.application.findUnique({
        where: { id: params.applicationId },
        select: { status: true },
      });

      if (app && app.status !== "REJECTED") {
        await prisma.application.update({
          where: { id: params.applicationId },
          data: { status: "REJECTED" },
        });
      }

      await prisma.applicationEvent.create({
        data: {
          applicationId: params.applicationId,
          type: "NOTE_ADDED",
          description: `Logged Rejection Post-Mortem (${analysis.headlineDiagnosis}). Eligible to reapply after ${cooldownDate.toLocaleDateString()}.`,
        },
      });
      revalidatePath(`/applications/${params.applicationId}`);
    }

    revalidatePath("/applications");
    revalidatePath("/dashboard");

    return {
      success: true,
      postMortem: {
        id: record.id,
        applicationId: record.applicationId,
        company: record.company,
        role: record.role,
        stageReached: record.stageReached,
        suspectedReason: record.suspectedReason,
        rejectionEmailText: record.rejectionEmailText,
        analysis,
        reapplyEligibleAt: record.reapplyEligibleAt ? record.reapplyEligibleAt.toISOString() : null,
        status: record.status,
        createdAt: record.createdAt.toISOString(),
        updatedAt: record.updatedAt.toISOString(),
      },
      creditBalance: deductRes.balanceAfter ?? 0,
    };
  } catch (error) {
    console.error("Error generating rejection post-mortem:", error);
    return { success: false, error: "Failed to analyze rejection post-mortem" };
  }
}

/**
 * Dispatches Feedback Request or 6-Month Keep-Warm email via connected Gmail and updates status.
 */
export async function sendRejectionFollowupEmailAction(params: {
  postMortemId: string;
  recipientEmail: string;
  emailType: "FEEDBACK_ASK" | "KEEP_WARM";
  subject: string;
  body: string;
}): Promise<{
  success: boolean;
  sentViaGmail?: boolean;
  nextStatus?: string;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return { success: false, error: "Unauthorized" };
    }

    if (!params.recipientEmail || !params.recipientEmail.includes("@")) {
      return { success: false, error: "Please enter a valid recruiter or hiring manager email." };
    }

    const record = await prisma.rejectionPostMortem.findUnique({
      where: { id: params.postMortemId },
    });

    if (!record || record.userId !== user.id) {
      return { success: false, error: "Post-mortem record not found or unauthorized." };
    }

    const connection = await prisma.emailConnection.findUnique({
      where: { userId: user.id },
    });

    let sentViaGmail = false;
    if (connection && connection.syncStatus === "CONNECTED" && connection.accessToken) {
      const sendRes = await sendGmailMessage({
        accessToken: connection.accessToken,
        refreshToken: connection.refreshToken || undefined,
        fromEmail: connection.email,
        to: params.recipientEmail,
        subject: params.subject,
        body: params.body.trim(),
        candidateName: user.name || "Candidate",
      });

      if (!sendRes.success) {
        return {
          success: false,
          error: sendRes.error || "Failed to dispatch email via Gmail API.",
        };
      }
      sentViaGmail = true;
    }

    const nextStatus =
      params.emailType === "FEEDBACK_ASK" ? "FEEDBACK_ASKED" : "KEEP_WARM_ACTIVE";

    await prisma.rejectionPostMortem.update({
      where: { id: record.id },
      data: { status: nextStatus },
    });

    if (record.applicationId) {
      await prisma.applicationEvent.create({
        data: {
          applicationId: record.applicationId,
          type: "OUTREACH_SENT",
          description: `Sent gracious ${
            params.emailType === "FEEDBACK_ASK" ? "calibration feedback request" : "keep-warm check-in"
          } to ${params.recipientEmail}${sentViaGmail ? " via Gmail" : ""}`,
        },
      });
      revalidatePath(`/applications/${record.applicationId}`);
    }

    return { success: true, sentViaGmail, nextStatus };
  } catch (error) {
    console.error("Error sending rejection follow-up email:", error);
    return { success: false, error: "Failed to send email" };
  }
}

/**
 * Deletes a rejection post-mortem record.
 */
export async function deleteRejectionPostMortemAction(id: string): Promise<{
  success: boolean;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return { success: false, error: "Unauthorized" };
    }

    const existing = await prisma.rejectionPostMortem.findUnique({
      where: { id },
    });

    if (!existing || existing.userId !== user.id) {
      return { success: false, error: "Record not found or unauthorized." };
    }

    await prisma.rejectionPostMortem.delete({ where: { id } });

    if (existing.applicationId) {
      revalidatePath(`/applications/${existing.applicationId}`);
    }

    return { success: true };
  } catch (error) {
    console.error("Error deleting rejection post-mortem:", error);
    return { success: false, error: "Failed to delete record" };
  }
}
