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
  generateReferencePrepAssets,
  ReferencePrepAssets,
  REFERENCE_PRESETS,
  RefereeRelationship,
} from "@/lib/ai/reference-generator";
import { sendGmailMessage } from "@/lib/email-sync/gmail-sender";

export interface ReferenceContactItem {
  id: string;
  applicationId: string | null;
  applicationCompany: string | null;
  applicationRole: string | null;
  name: string;
  role: string;
  company: string;
  relationship: string;
  workedTogetherAt: string | null;
  workedTogetherYears: string | null;
  email: string | null;
  phone: string | null;
  linkedinUrl: string | null;
  status: string;
  projectsShared: string | null;
  superpowers: string | null;
  prepAssets: ReferencePrepAssets | null;
  lastContactedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ReferenceApplicationOption {
  id: string;
  company: string;
  position: string;
  status: string;
}

/**
 * Loads user's reference contacts, linkable applications, credit balance, and Gmail status.
 */
export async function getReferencesOverviewAction(): Promise<{
  success: boolean;
  references?: ReferenceContactItem[];
  applications?: ReferenceApplicationOption[];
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

    const [creditSummary, emailConn, rawRefs, rawApps] = await Promise.all([
      getOrCreateUserCredit(user.id),
      prisma.emailConnection.findUnique({
        where: { userId: user.id },
        select: { syncStatus: true },
      }),
      prisma.referenceContact.findMany({
        where: { userId: user.id },
        include: {
          application: {
            include: {
              job: { select: { company: true, position: true } },
            },
          },
        },
        orderBy: { updatedAt: "desc" },
      }),
      prisma.application.findMany({
        where: { userId: user.id },
        include: {
          job: { select: { company: true, position: true } },
        },
        orderBy: { updatedAt: "desc" },
        take: 40,
      }),
    ]);

    const references: ReferenceContactItem[] = rawRefs.map((r) => {
      let parsedAssets: ReferencePrepAssets | null = null;
      if (r.prepAssets) {
        try {
          parsedAssets = JSON.parse(r.prepAssets) as ReferencePrepAssets;
        } catch {}
      }

      return {
        id: r.id,
        applicationId: r.applicationId,
        applicationCompany: r.application?.job?.company || null,
        applicationRole: r.application?.job?.position || null,
        name: r.name,
        role: r.role,
        company: r.company,
        relationship: r.relationship,
        workedTogetherAt: r.workedTogetherAt,
        workedTogetherYears: r.workedTogetherYears,
        email: r.email,
        phone: r.phone,
        linkedinUrl: r.linkedinUrl,
        status: r.status,
        projectsShared: r.projectsShared,
        superpowers: r.superpowers,
        prepAssets: parsedAssets,
        lastContactedAt: r.lastContactedAt ? r.lastContactedAt.toISOString() : null,
        createdAt: r.createdAt.toISOString(),
        updatedAt: r.updatedAt.toISOString(),
      };
    });

    const applications: ReferenceApplicationOption[] = rawApps.map((a) => ({
      id: a.id,
      company: a.job.company,
      position: a.job.position,
      status: a.status,
    }));

    return {
      success: true,
      references,
      applications,
      creditBalance: creditSummary.balance,
      hasConnectedGmail: emailConn?.syncStatus === "CONNECTED",
    };
  } catch (error) {
    console.error("Error fetching references overview:", error);
    return {
      success: false,
      error: "Failed to load reference contacts",
      creditBalance: 0,
      hasConnectedGmail: false,
    };
  }
}

/**
 * Adds a new reference contact to the user's vault.
 */
export async function createReferenceContactAction(params: {
  name: string;
  role: string;
  company: string;
  relationship?: RefereeRelationship;
  workedTogetherAt?: string;
  workedTogetherYears?: string;
  email?: string;
  phone?: string;
  linkedinUrl?: string;
  applicationId?: string;
  projectsShared?: string;
  superpowers?: string;
}): Promise<{
  success: boolean;
  reference?: ReferenceContactItem;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return { success: false, error: "Unauthorized" };
    }

    if (!params.name.trim() || !params.role.trim() || !params.company.trim()) {
      return { success: false, error: "Referee name, role, and company are required." };
    }

    let validAppId: string | null = null;
    if (params.applicationId) {
      const app = await prisma.application.findUnique({
        where: { id: params.applicationId },
        select: { id: true, userId: true },
      });
      if (app && app.userId === user.id) {
        validAppId = app.id;
      }
    }

    const record = await prisma.referenceContact.create({
      data: {
        userId: user.id,
        applicationId: validAppId,
        name: params.name.trim(),
        role: params.role.trim(),
        company: params.company.trim(),
        relationship: params.relationship || "FORMER_MANAGER",
        workedTogetherAt: params.workedTogetherAt?.trim() || null,
        workedTogetherYears: params.workedTogetherYears?.trim() || null,
        email: params.email?.trim() || null,
        phone: params.phone?.trim() || null,
        linkedinUrl: params.linkedinUrl?.trim() || null,
        projectsShared: params.projectsShared?.trim() || null,
        superpowers: params.superpowers?.trim() || null,
        status: "READY",
      },
      include: {
        application: {
          include: {
            job: { select: { company: true, position: true } },
          },
        },
      },
    });

    revalidatePath("/references");
    if (validAppId) revalidatePath(`/applications/${validAppId}`);

    return {
      success: true,
      reference: {
        id: record.id,
        applicationId: record.applicationId,
        applicationCompany: record.application?.job?.company || null,
        applicationRole: record.application?.job?.position || null,
        name: record.name,
        role: record.role,
        company: record.company,
        relationship: record.relationship,
        workedTogetherAt: record.workedTogetherAt,
        workedTogetherYears: record.workedTogetherYears,
        email: record.email,
        phone: record.phone,
        linkedinUrl: record.linkedinUrl,
        status: record.status,
        projectsShared: record.projectsShared,
        superpowers: record.superpowers,
        prepAssets: null,
        lastContactedAt: null,
        createdAt: record.createdAt.toISOString(),
        updatedAt: record.updatedAt.toISOString(),
      },
    };
  } catch (error) {
    console.error("Error creating reference contact:", error);
    return { success: false, error: "Failed to save reference contact" };
  }
}

/**
 * Seeds verified sample referees so candidates can inspect prep briefs and calibration flows.
 */
export async function seedDemoReferencesAction(): Promise<{
  success: boolean;
  addedCount?: number;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return { success: false, error: "Unauthorized" };
    }

    const existing = await prisma.referenceContact.findMany({
      where: { userId: user.id },
      select: { name: true, company: true },
    });
    const existingSet = new Set(existing.map((e) => `${e.name.toLowerCase()}::${e.company.toLowerCase()}`));

    let addedCount = 0;
    for (const preset of REFERENCE_PRESETS) {
      const key = `${preset.name.toLowerCase()}::${preset.company.toLowerCase()}`;
      if (existingSet.has(key)) continue;

      await prisma.referenceContact.create({
        data: {
          userId: user.id,
          name: preset.name,
          role: preset.role,
          company: preset.company,
          relationship: preset.relationship,
          workedTogetherAt: preset.workedTogetherAt,
          workedTogetherYears: preset.workedTogetherYears,
          email: preset.email,
          phone: preset.phone,
          linkedinUrl: preset.linkedinUrl,
          status: preset.status,
          projectsShared: preset.projectsShared,
          superpowers: preset.superpowers,
          prepAssets: JSON.stringify(preset.assets),
        },
      });
      addedCount++;
    }

    revalidatePath("/references");
    return { success: true, addedCount };
  } catch (error) {
    console.error("Error seeding demo references:", error);
    return { success: false, error: "Failed to seed sample referees" };
  }
}

/**
 * Synthesizes Permission Email, 1-Page Referee Prep Brief & Predicted Questions (1 Credit).
 */
export async function generateReferencePrepAction(params: {
  referenceId: string;
  targetCompany?: string;
  targetRole?: string;
  projectsShared?: string;
}): Promise<{
  success: boolean;
  assets?: ReferencePrepAssets;
  creditBalance?: number;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return { success: false, error: "Unauthorized" };
    }

    const ref = await prisma.referenceContact.findUnique({
      where: { id: params.referenceId },
      include: {
        application: {
          include: {
            job: { select: { company: true, position: true } },
          },
        },
      },
    });

    if (!ref || ref.userId !== user.id) {
      return { success: false, error: "Reference contact not found or unauthorized." };
    }

    const cost = CREDIT_COSTS.REFERENCE_PREP || 1;
    const creditCheck = await hasEnoughCredits(user.id, cost);
    if (!creditCheck.hasEnough) {
      return {
        success: false,
        error: `Insufficient AI credits (${creditCheck.currentBalance} left). Synthesizing a Referee Prep Kit requires ${cost} credit.`,
        creditBalance: creditCheck.currentBalance,
      };
    }

    const profile = await prisma.profile.findUnique({
      where: { userId: user.id },
      select: { headline: true },
    });

    const targetCompany =
      params.targetCompany?.trim() ||
      ref.application?.job?.company ||
      "target company";
    const targetRole =
      params.targetRole?.trim() ||
      ref.application?.job?.position ||
      "Senior/Staff Software Engineer";

    const assets = await generateReferencePrepAssets({
      refereeName: ref.name,
      refereeRole: ref.role,
      refereeCompany: ref.company,
      relationship: ref.relationship,
      workedTogetherAt: ref.workedTogetherAt || undefined,
      workedTogetherYears: ref.workedTogetherYears || undefined,
      projectsShared: params.projectsShared?.trim() || ref.projectsShared || undefined,
      superpowers: ref.superpowers || undefined,
      targetCompany,
      targetRole,
      candidateName: user.name || undefined,
      candidateHeadline: profile?.headline || undefined,
    });

    const deductRes = await deductCredits({
      userId: user.id,
      amount: cost,
      action: "REFERENCE_PREP",
      description: `Synthesized Referee Prep Brief for ${ref.name} (${targetCompany})`,
    });

    await prisma.referenceContact.update({
      where: { id: ref.id },
      data: {
        projectsShared: params.projectsShared?.trim() || ref.projectsShared,
        prepAssets: JSON.stringify(assets),
      },
    });

    revalidatePath("/references");

    return {
      success: true,
      assets,
      creditBalance: deductRes.balanceAfter ?? 0,
    };
  } catch (error) {
    console.error("Error generating reference prep kit:", error);
    return { success: false, error: "Failed to synthesize referee prep brief" };
  }
}

/**
 * Updates referee status or linked application, logging milestone when reference completes.
 */
export async function updateReferenceContactAction(params: {
  referenceId: string;
  status?: string;
  applicationId?: string | null;
  projectsShared?: string;
  superpowers?: string;
}): Promise<{
  success: boolean;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return { success: false, error: "Unauthorized" };
    }

    const existing = await prisma.referenceContact.findUnique({
      where: { id: params.referenceId },
    });

    if (!existing || existing.userId !== user.id) {
      return { success: false, error: "Reference not found or unauthorized." };
    }

    const data: Record<string, unknown> = {};
    if (params.status) data.status = params.status;
    if (params.applicationId !== undefined) data.applicationId = params.applicationId || null;
    if (params.projectsShared !== undefined) data.projectsShared = params.projectsShared;
    if (params.superpowers !== undefined) data.superpowers = params.superpowers;

    const updated = await prisma.referenceContact.update({
      where: { id: existing.id },
      data,
    });

    if (
      params.status === "COMPLETED" &&
      existing.status !== "COMPLETED" &&
      updated.applicationId
    ) {
      await prisma.applicationEvent.create({
        data: {
          applicationId: updated.applicationId,
          type: "NOTE_ADDED",
          description: `Reference check completed with ${existing.name} (${existing.role} @ ${existing.company})`,
        },
      });
      revalidatePath(`/applications/${updated.applicationId}`);
    }

    revalidatePath("/references");
    return { success: true };
  } catch (error) {
    console.error("Error updating reference contact:", error);
    return { success: false, error: "Failed to update reference" };
  }
}

/**
 * Dispatches either the Permission Ask or 1-Page Prep Brief via connected Gmail and advances status.
 */
export async function sendReferenceEmailAction(params: {
  referenceId: string;
  emailType: "PERMISSION_ASK" | "PREP_BRIEF" | "THANK_YOU";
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

    const ref = await prisma.referenceContact.findUnique({
      where: { id: params.referenceId },
    });

    if (!ref || ref.userId !== user.id) {
      return { success: false, error: "Reference not found or unauthorized." };
    }

    if (!ref.email || !ref.email.includes("@")) {
      return { success: false, error: "No valid referee email address saved." };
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
        to: ref.email,
        subject: params.subject,
        body: params.body.trim(),
        candidateName: user.name || "Candidate",
      });

      if (!sendRes.success) {
        return {
          success: false,
          error: sendRes.error || "Failed to send via Gmail API.",
        };
      }
      sentViaGmail = true;
    }

    let nextStatus = ref.status;
    if (params.emailType === "PERMISSION_ASK" && ref.status === "READY") {
      nextStatus = "ASKED_PERMISSION";
    } else if (params.emailType === "PREP_BRIEF") {
      nextStatus = "BRIEF_SENT";
    }

    await prisma.referenceContact.update({
      where: { id: ref.id },
      data: {
        status: nextStatus,
        lastContactedAt: new Date(),
      },
    });

    if (ref.applicationId) {
      await prisma.applicationEvent.create({
        data: {
          applicationId: ref.applicationId,
          type: "OUTREACH_SENT",
          description: `Sent ${params.emailType.replace("_", " ").toLowerCase()} to referee ${ref.name}${
            sentViaGmail ? " via Gmail" : ""
          }`,
        },
      });
      revalidatePath(`/applications/${ref.applicationId}`);
    }

    revalidatePath("/references");
    return { success: true, sentViaGmail, nextStatus };
  } catch (error) {
    console.error("Error dispatching reference email:", error);
    return { success: false, error: "Failed to dispatch email" };
  }
}

/**
 * Deletes a reference contact.
 */
export async function deleteReferenceContactAction(referenceId: string): Promise<{
  success: boolean;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return { success: false, error: "Unauthorized" };
    }

    const existing = await prisma.referenceContact.findUnique({
      where: { id: referenceId },
    });

    if (!existing || existing.userId !== user.id) {
      return { success: false, error: "Reference not found or unauthorized." };
    }

    await prisma.referenceContact.delete({ where: { id: referenceId } });
    revalidatePath("/references");
    return { success: true };
  } catch (error) {
    console.error("Error deleting reference contact:", error);
    return { success: false, error: "Failed to delete reference" };
  }
}
