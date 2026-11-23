"use server";

import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import {
  generateOutreachSequence,
  SequenceStepDraft,
} from "@/lib/ai/sequence-generator";
import { sendGmailMessage } from "@/lib/email-sync/gmail-sender";

export interface OutreachSequenceStep {
  stepNumber: 1 | 2 | 3;
  dayOffset: number;
  stepName: string;
  subject: string;
  body: string;
  purpose: string;
  talkingPoints: string[];
  status: "DRAFT" | "READY" | "SENT" | "SKIPPED";
  scheduledFor?: string | null;
  sentAt?: string | null;
  messageId?: string | null;
}

export interface OutreachSequenceData {
  status: "IDLE" | "IN_PROGRESS" | "COMPLETED" | "PAUSED";
  recipientEmail: string;
  recipientName?: string;
  recipientRole?: string;
  currentStep: number;
  companyMissionPitch?: string;
  steps: OutreachSequenceStep[];
  startedAt?: string | null;
  completedAt?: string | null;
}

async function getAuthenticatedUser() {
  const user = await getCurrentUser();
  if (user) return user;

  let demoUser = await prisma.user.findFirst();
  if (!demoUser) {
    demoUser = await prisma.user.create({
      data: {
        name: "Demo Candidate",
        email: "candidate@careerpilot.local",
        password: "democandidate123",
      },
    });
  }
  return demoUser;
}

export async function getOutreachSequenceAction(applicationId: string): Promise<{
  success: boolean;
  sequence?: OutreachSequenceData | null;
  company?: string;
  position?: string;
  recipientEmail?: string | null;
  recipientName?: string | null;
  candidateName?: string;
  connectedEmail?: string | null;
  error?: string;
}> {
  try {
    const user = await getAuthenticatedUser();

    const application = await prisma.application.findUnique({
      where: { id: applicationId },
      include: {
        job: true,
      },
    });

    if (!application || application.userId !== user.id) {
      return { success: false, error: "Application not found or unauthorized" };
    }

    const connection = await prisma.emailConnection.findUnique({
      where: { userId: user.id },
      select: { email: true, syncStatus: true, accessToken: true },
    });

    const hasActiveMailbox = Boolean(connection && connection.accessToken && connection.syncStatus !== "DISCONNECTED");

    let sequence: OutreachSequenceData | null = null;
    if (application.outreachSequence) {
      try {
        sequence = JSON.parse(application.outreachSequence);
      } catch {}
    }

    return {
      success: true,
      sequence,
      company: application.job.company,
      position: application.job.position,
      recipientEmail: application.outreachRecipientEmail,
      recipientName: application.outreachRecipientName,
      candidateName: user.name || "Candidate",
      connectedEmail: hasActiveMailbox ? connection?.email : null,
    };
  } catch (error) {
    console.error("[getOutreachSequenceAction] Error:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to load outreach sequence",
    };
  }
}

export async function generateOutreachSequenceAction(params: {
  applicationId: string;
  recipientEmail: string;
  recipientName?: string;
  recipientRole?: string;
}): Promise<{
  success: boolean;
  sequence?: OutreachSequenceData;
  error?: string;
}> {
  try {
    const user = await getAuthenticatedUser();
    const { applicationId, recipientEmail, recipientName, recipientRole } = params;

    if (!recipientEmail || !recipientEmail.includes("@")) {
      return { success: false, error: "Please enter a valid recipient email address." };
    }

    const application = await prisma.application.findUnique({
      where: { id: applicationId },
      include: {
        job: { include: { analysis: true } },
        resume: { include: { analysis: true } },
      },
    });

    if (!application || application.userId !== user.id) {
      return { success: false, error: "Application not found or unauthorized" };
    }

    const profile = await prisma.profile.findUnique({
      where: { userId: user.id },
    });

    // Parse candidate skills
    let candidateSkills: string[] = [];
    if (application.resume?.tags) {
      try {
        const parsed = JSON.parse(application.resume.tags);
        if (Array.isArray(parsed)) candidateSkills.push(...parsed);
      } catch {}
    }
    if (candidateSkills.length === 0) {
      candidateSkills = ["TypeScript", "React", "Next.js", "Node.js", "PostgreSQL"];
    }

    // Parse top project
    let topProject: { name: string; description?: string; url?: string } | undefined;
    if (profile?.githubProjects) {
      try {
        const projects = JSON.parse(profile.githubProjects);
        if (Array.isArray(projects) && projects[0]) {
          topProject = {
            name: projects[0].name || projects[0].repoName,
            description: projects[0].description,
            url: projects[0].html_url || projects[0].url,
          };
        }
      } catch {}
    }

    const publicPortfolioUrl = profile?.username
      ? `https://careerpilot.app/p/${profile.username}`
      : undefined;

    const result = await generateOutreachSequence({
      company: application.job.company,
      position: application.job.position,
      jobDescription: application.job.description,
      recipientName,
      recipientRole,
      candidateName: user.name || "Candidate",
      candidateSkills,
      topProject,
      publicPortfolioUrl,
    });

    const sequenceSteps: OutreachSequenceStep[] = result.steps.map((s) => ({
      stepNumber: s.stepNumber,
      dayOffset: s.dayOffset,
      stepName: s.stepName,
      subject: s.subject,
      body: s.body,
      purpose: s.purpose,
      talkingPoints: s.talkingPoints,
      status: "READY",
      scheduledFor: s.stepNumber === 1 ? new Date().toISOString() : null,
      sentAt: null,
      messageId: null,
    }));

    const sequenceData: OutreachSequenceData = {
      status: "IDLE",
      recipientEmail: recipientEmail.trim(),
      recipientName: recipientName?.trim(),
      recipientRole: recipientRole?.trim(),
      currentStep: 1,
      companyMissionPitch: result.companyMissionPitch,
      steps: sequenceSteps,
      startedAt: null,
      completedAt: null,
    };

    await prisma.application.update({
      where: { id: applicationId },
      data: {
        outreachRecipientEmail: recipientEmail.trim(),
        outreachRecipientName: recipientName?.trim() || null,
        outreachSequence: JSON.stringify(sequenceData),
      },
    });

    revalidatePath(`/applications/${applicationId}`);
    revalidatePath("/applications");

    return {
      success: true,
      sequence: sequenceData,
    };
  } catch (error) {
    console.error("[generateOutreachSequenceAction] Error:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to synthesize outreach sequence",
    };
  }
}

export async function sendSequenceStepAction(params: {
  applicationId: string;
  stepNumber: number;
  customSubject?: string;
  customBody?: string;
}): Promise<{
  success: boolean;
  messageId?: string;
  sentTo?: string;
  isSimulated?: boolean;
  nextStepDueAt?: string | null;
  error?: string;
}> {
  try {
    const user = await getAuthenticatedUser();
    const { applicationId, stepNumber, customSubject, customBody } = params;

    const application = await prisma.application.findUnique({
      where: { id: applicationId },
      include: { job: true },
    });

    if (!application || application.userId !== user.id) {
      return { success: false, error: "Application not found or unauthorized" };
    }

    if (!application.outreachSequence) {
      return { success: false, error: "No outreach sequence found. Generate a sequence first." };
    }

    const sequenceData: OutreachSequenceData = JSON.parse(application.outreachSequence);
    const targetStep = sequenceData.steps.find((s) => s.stepNumber === stepNumber);

    if (!targetStep) {
      return { success: false, error: `Step ${stepNumber} does not exist in the sequence.` };
    }

    const finalSubject = customSubject?.trim() || targetStep.subject;
    const finalBody = customBody?.trim() || targetStep.body;
    const recipientEmail = sequenceData.recipientEmail;

    const connection = await prisma.emailConnection.findUnique({
      where: { userId: user.id },
    });

    const isConnected = Boolean(connection && connection.accessToken && connection.syncStatus !== "DISCONNECTED");

    // Dispatch via connected Gmail or developer simulator
    const sendRes = await sendGmailMessage({
      accessToken: connection?.accessToken || "mock_sequence_token",
      refreshToken: connection?.refreshToken || undefined,
      fromEmail: connection?.email || "candidate@careerpilot.mail",
      to: recipientEmail,
      subject: finalSubject,
      body: finalBody,
      candidateName: user.name || undefined,
    });

    if (!sendRes.success) {
      return {
        success: false,
        error: sendRes.error || "Failed to dispatch email via Gmail API.",
      };
    }

    // Update step record
    targetStep.status = "SENT";
    targetStep.sentAt = new Date().toISOString();
    targetStep.messageId = sendRes.messageId || null;
    targetStep.subject = finalSubject;
    targetStep.body = finalBody;

    // Schedule next step or complete sequence
    let nextFollowUpDueAt: Date | null = null;
    let sequenceStatus = sequenceData.status;

    if (stepNumber === 1) {
      sequenceData.status = "IN_PROGRESS";
      sequenceData.startedAt = new Date().toISOString();
      sequenceData.currentStep = 2;
      // Step 2 is due in 4 days
      nextFollowUpDueAt = new Date(Date.now() + 4 * 86400000);
      const step2 = sequenceData.steps.find((s) => s.stepNumber === 2);
      if (step2) step2.scheduledFor = nextFollowUpDueAt.toISOString();
    } else if (stepNumber === 2) {
      sequenceData.currentStep = 3;
      // Step 3 is due in 5 days (total 9 days)
      nextFollowUpDueAt = new Date(Date.now() + 5 * 86400000);
      const step3 = sequenceData.steps.find((s) => s.stepNumber === 3);
      if (step3) step3.scheduledFor = nextFollowUpDueAt.toISOString();
    } else if (stepNumber === 3) {
      sequenceData.status = "COMPLETED";
      sequenceData.completedAt = new Date().toISOString();
      nextFollowUpDueAt = null;
    }

    // Automatically update Application state & log timeline events
    const updateData: any = {
      outreachSequence: JSON.stringify(sequenceData),
      lastOutreachAt: new Date(),
      lastPitchSubject: finalSubject,
      followUpCount: { increment: 1 },
      followUpStatus: nextFollowUpDueAt ? "SCHEDULED" : "COMPLETED",
      followUpDueAt: nextFollowUpDueAt,
    };

    // Promote to APPLIED if still in SAVED
    if (application.status === "SAVED") {
      updateData.status = "APPLIED";
    }

    await prisma.application.update({
      where: { id: applicationId },
      data: updateData,
    });

    // Record ApplicationEvent
    await prisma.applicationEvent.create({
      data: {
        applicationId,
        type: "OUTREACH_SENT",
        description: `Sequence Step ${stepNumber} (${targetStep.stepName}) sent to ${recipientEmail} via ${isConnected ? "connected Gmail" : "development simulator"}.`,
      },
    });

    if (application.status === "SAVED") {
      await prisma.applicationEvent.create({
        data: {
          applicationId,
          type: "STATUS_CHANGE",
          description: "Status automatically promoted from SAVED to APPLIED upon sequence step 1 dispatch.",
        },
      });
    }

    revalidatePath(`/applications/${applicationId}`);
    revalidatePath("/applications");

    return {
      success: true,
      messageId: sendRes.messageId,
      sentTo: recipientEmail,
      isSimulated: sendRes.isSimulated,
      nextStepDueAt: nextFollowUpDueAt?.toISOString() || null,
    };
  } catch (error) {
    console.error("[sendSequenceStepAction] Error:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to execute sequence step dispatch",
    };
  }
}

export async function updateSequenceStepDraftAction(params: {
  applicationId: string;
  stepNumber: number;
  subject: string;
  body: string;
}): Promise<{
  success: boolean;
  error?: string;
}> {
  try {
    const user = await getAuthenticatedUser();
    const { applicationId, stepNumber, subject, body } = params;

    const application = await prisma.application.findUnique({
      where: { id: applicationId },
    });

    if (!application || application.userId !== user.id) {
      return { success: false, error: "Unauthorized or application not found" };
    }

    if (!application.outreachSequence) {
      return { success: false, error: "No sequence found" };
    }

    const sequenceData: OutreachSequenceData = JSON.parse(application.outreachSequence);
    const step = sequenceData.steps.find((s) => s.stepNumber === stepNumber);
    if (!step) {
      return { success: false, error: `Step ${stepNumber} not found` };
    }

    step.subject = subject.trim();
    step.body = body.trim();

    await prisma.application.update({
      where: { id: applicationId },
      data: {
        outreachSequence: JSON.stringify(sequenceData),
      },
    });

    revalidatePath(`/applications/${applicationId}`);
    return { success: true };
  } catch (error) {
    console.error("[updateSequenceStepDraftAction] Error:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to update step draft",
    };
  }
}
