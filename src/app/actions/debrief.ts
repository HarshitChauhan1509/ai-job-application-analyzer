"use server";

import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import {
  hasEnoughCredits,
  deductCredits,
  CREDIT_COSTS,
  getOrCreateUserCredit,
} from "@/lib/credits";
import {
  generateInterviewDebrief,
  InterviewDebriefAnalysis,
  INTERVIEW_DEBRIEF_PRESETS,
  DebriefQuestionItem,
  DebriefThankYouEmail,
} from "@/lib/ai/debrief-generator";
import { sendGmailMessage } from "@/lib/email-sync/gmail-sender";

export interface DebriefRecordResponse {
  id: string;
  applicationId: string | null;
  company: string;
  role: string;
  roundName: string;
  interviewDate: string;
  rawNotes: string;
  overallScore: number | null;
  status: string;
  questions: DebriefQuestionItem[];
  keyStrengths: string[];
  areasToImprove: string[];
  thankYouEmail: DebriefThankYouEmail | null;
  createdAt: string;
}

/**
 * Returns preset interview debrief configurations for instant preview and testing.
 */
export async function getDebriefPresetsAction() {
  return {
    success: true,
    presets: Object.entries(INTERVIEW_DEBRIEF_PRESETS).map(([key, data]) => ({
      key,
      company: data.company,
      role: data.role,
      roundName: data.roundName,
      interviewerName: data.interviewerName,
      rawNotes: data.rawNotes,
    })),
  };
}

/**
 * Fetches all interview debriefs for the logged in user, optionally filtered by application or company.
 */
export async function getApplicationDebriefsAction(params?: {
  applicationId?: string;
  company?: string;
}): Promise<{
  success: boolean;
  debriefs?: DebriefRecordResponse[];
  creditBalance?: number;
  hasConnectedGmail?: boolean;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return { success: false, error: "Unauthorized" };
    }

    const creditSummary = await getOrCreateUserCredit(user.id);
    const emailConn = await prisma.emailConnection.findUnique({
      where: { userId: user.id },
      select: { syncStatus: true, email: true },
    });
    const hasConnectedGmail = emailConn?.syncStatus === "CONNECTED";

    const whereClause: any = { userId: user.id };
    if (params?.applicationId) {
      whereClause.applicationId = params.applicationId;
    } else if (params?.company) {
      whereClause.company = {
        contains: params.company.trim(),
        mode: "insensitive",
      };
    }

    const records = await prisma.interviewDebrief.findMany({
      where: whereClause,
      orderBy: { createdAt: "desc" },
    });

    const debriefs: DebriefRecordResponse[] = records.map((record) => {
      let questions: DebriefQuestionItem[] = [];
      let keyStrengths: string[] = [];
      let areasToImprove: string[] = [];
      let thankYouEmail: DebriefThankYouEmail | null = null;

      try {
        questions = JSON.parse(record.questionsEncountered);
      } catch {}

      try {
        keyStrengths = JSON.parse(record.keyStrengths);
      } catch {}

      try {
        areasToImprove = JSON.parse(record.areasToImprove);
      } catch {}

      if (record.thankYouEmailDraft) {
        try {
          thankYouEmail = JSON.parse(record.thankYouEmailDraft);
        } catch {}
      }

      return {
        id: record.id,
        applicationId: record.applicationId,
        company: record.company,
        role: record.role,
        roundName: record.roundName,
        interviewDate: record.interviewDate.toISOString(),
        rawNotes: record.rawNotes,
        overallScore: record.overallScore,
        status: record.status,
        questions,
        keyStrengths,
        areasToImprove,
        thankYouEmail,
        createdAt: record.createdAt.toISOString(),
      };
    });

    return {
      success: true,
      debriefs,
      creditBalance: creditSummary.balance,
      hasConnectedGmail,
    };
  } catch (error) {
    console.error("Error fetching debriefs:", error);
    return { success: false, error: "Failed to fetch interview debriefs" };
  }
}

/**
 * Analyzes interview notes, deducts 1 credit, saves to PostgreSQL, and logs application timeline event.
 */
export async function generateInterviewDebriefAction(params: {
  applicationId?: string;
  company: string;
  role: string;
  roundName: string;
  rawNotes: string;
  interviewerName?: string;
}): Promise<{
  success: boolean;
  debrief?: DebriefRecordResponse;
  analysis?: InterviewDebriefAnalysis;
  creditBalance?: number;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return { success: false, error: "Unauthorized" };
    }

    const { company, role, roundName, rawNotes, interviewerName, applicationId } = params;
    if (!company?.trim() || !role?.trim() || !roundName?.trim() || !rawNotes?.trim()) {
      return { success: false, error: "Company, role, round name, and raw notes are required." };
    }

    // 1. Credit check
    const cost = CREDIT_COSTS.INTERVIEW_DEBRIEF || 1;
    const creditCheck = await hasEnoughCredits(user.id, cost);
    if (!creditCheck.hasEnough) {
      return {
        success: false,
        error: `Insufficient AI credits (${creditCheck.currentBalance} left). Generating an Interview Debrief requires ${cost} credit. Please upgrade or top up.`,
        creditBalance: creditCheck.currentBalance,
      };
    }

    // 2. Synthesize AI Debrief
    const analysis = await generateInterviewDebrief({
      company: company.trim(),
      role: role.trim(),
      roundName: roundName.trim(),
      rawNotes: rawNotes.trim(),
      interviewerName: interviewerName?.trim(),
    });

    // 3. Deduct credit
    const deductRes = await deductCredits({
      userId: user.id,
      amount: cost,
      action: "INTERVIEW_DEBRIEF",
      description: `Analyzed ${roundName} interview debrief for ${company}`,
    });

    // 4. Save to PostgreSQL
    const record = await prisma.interviewDebrief.create({
      data: {
        userId: user.id,
        applicationId: applicationId || null,
        company: company.trim(),
        role: role.trim(),
        roundName: roundName.trim(),
        rawNotes: rawNotes.trim(),
        questionsEncountered: JSON.stringify(analysis.questions),
        keyStrengths: JSON.stringify(analysis.keyStrengths),
        areasToImprove: JSON.stringify(analysis.areasToImprove),
        overallScore: analysis.overallScore,
        thankYouEmailDraft: JSON.stringify(analysis.thankYouEmail),
        status: "ANALYZED",
      },
    });

    // 5. If associated with an application, log event and advance status if appropriate
    if (applicationId) {
      await prisma.applicationEvent.create({
        data: {
          applicationId,
          type: "NOTE_ADDED",
          description: `Logged ${roundName} debrief (Estimated Score: ${analysis.overallScore}/100, Verdict: ${analysis.confidenceVerdict})`,
        },
      });

      // Optionally update status to INTERVIEW if it was SAVED or APPLIED
      const app = await prisma.application.findUnique({
        where: { id: applicationId },
        select: { status: true },
      });

      if (app && (app.status === "SAVED" || app.status === "APPLIED")) {
        await prisma.application.update({
          where: { id: applicationId },
          data: { status: "INTERVIEW" },
        });
      }

      revalidatePath(`/applications/${applicationId}`);
    }

    revalidatePath("/applications");
    revalidatePath("/coach/questions");

    const debriefResponse: DebriefRecordResponse = {
      id: record.id,
      applicationId: record.applicationId,
      company: record.company,
      role: record.role,
      roundName: record.roundName,
      interviewDate: record.interviewDate.toISOString(),
      rawNotes: record.rawNotes,
      overallScore: record.overallScore,
      status: record.status,
      questions: analysis.questions,
      keyStrengths: analysis.keyStrengths,
      areasToImprove: analysis.areasToImprove,
      thankYouEmail: analysis.thankYouEmail,
      createdAt: record.createdAt.toISOString(),
    };

    return {
      success: true,
      debrief: debriefResponse,
      analysis,
      creditBalance: deductRes.balanceAfter ?? 0,
    };
  } catch (error) {
    console.error("Error generating interview debrief:", error);
    return { success: false, error: "Failed to generate interview debrief analysis" };
  }
}

/**
 * Dispatches the thank-you email via connected Gmail or formats a mailto link.
 */
export async function sendThankYouEmailAction(params: {
  debriefId: string;
  recipientEmail: string;
  subject: string;
  body: string;
  includePortfolioLink?: boolean;
}): Promise<{
  success: boolean;
  sentViaGmail?: boolean;
  messageId?: string;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return { success: false, error: "Unauthorized" };
    }

    const { debriefId, recipientEmail, subject, body, includePortfolioLink } = params;
    if (!recipientEmail || !recipientEmail.includes("@")) {
      return { success: false, error: "Please enter a valid recipient email address." };
    }

    const debrief = await prisma.interviewDebrief.findUnique({
      where: { id: debriefId },
    });

    if (!debrief || debrief.userId !== user.id) {
      return { success: false, error: "Debrief record not found or unauthorized." };
    }

    const connection = await prisma.emailConnection.findUnique({
      where: { userId: user.id },
    });

    let finalBody = body.trim();
    if (includePortfolioLink) {
      const profile = await prisma.profile.findUnique({
        where: { userId: user.id },
      });
      const appUrl =
        process.env.NEXT_PUBLIC_APP_URL ||
        process.env.APP_URL ||
        "http://localhost:3000";
      const portfolioHandle = profile?.username || profile?.id;
      if (portfolioHandle) {
        finalBody += `\n\n---\nPortfolio & Proof-of-Work: ${appUrl}/p/${portfolioHandle}`;
      }
    }

    let sentViaGmail = false;
    let messageId: string | undefined;

    if (connection && connection.syncStatus === "CONNECTED" && connection.accessToken) {
      const candidateDisplayName = user.name || "Candidate";
      const sendRes = await sendGmailMessage({
        accessToken: connection.accessToken,
        refreshToken: connection.refreshToken || undefined,
        fromEmail: connection.email,
        to: recipientEmail,
        subject,
        body: finalBody,
        candidateName: candidateDisplayName,
      });

      if (!sendRes.success) {
        return {
          success: false,
          error: sendRes.error || "Failed to dispatch email via Gmail API.",
        };
      }

      sentViaGmail = true;
      messageId = sendRes.messageId;
    }

    // Update debrief status
    await prisma.interviewDebrief.update({
      where: { id: debriefId },
      data: {
        status: "THANK_YOU_SENT",
      },
    });

    // If linked to application, log event
    if (debrief.applicationId) {
      await prisma.applicationEvent.create({
        data: {
          applicationId: debrief.applicationId,
          type: "OUTREACH_SENT",
          description: `Dispatched post-${debrief.roundName} thank-you note to ${recipientEmail}${
            sentViaGmail ? " via connected Gmail" : ""
          }`,
        },
      });
      revalidatePath(`/applications/${debrief.applicationId}`);
    }

    return {
      success: true,
      sentViaGmail,
      messageId,
    };
  } catch (error) {
    console.error("Error sending thank-you email:", error);
    return { success: false, error: "Failed to dispatch thank-you email." };
  }
}

/**
 * Deletes an interview debrief record.
 */
export async function deleteInterviewDebriefAction(debriefId: string): Promise<{
  success: boolean;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return { success: false, error: "Unauthorized" };
    }

    const debrief = await prisma.interviewDebrief.findUnique({
      where: { id: debriefId },
    });

    if (!debrief || debrief.userId !== user.id) {
      return { success: false, error: "Debrief not found or unauthorized." };
    }

    await prisma.interviewDebrief.delete({
      where: { id: debriefId },
    });

    if (debrief.applicationId) {
      revalidatePath(`/applications/${debrief.applicationId}`);
    }

    return { success: true };
  } catch (error) {
    console.error("Error deleting interview debrief:", error);
    return { success: false, error: "Failed to delete debrief" };
  }
}
