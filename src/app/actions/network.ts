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
  generateReferralOutreachAssets,
  ReferralOutreachAssets,
  REFERRAL_PRESETS,
  RelationshipType,
} from "@/lib/ai/referral-generator";
import { sendGmailMessage } from "@/lib/email-sync/gmail-sender";

export interface NetworkContactItem {
  id: string;
  applicationId: string | null;
  applicationRole: string | null;
  applicationCompany: string | null;
  applicationStatus: string | null;
  name: string;
  role: string;
  company: string;
  email: string | null;
  linkedinUrl: string | null;
  relationship: string;
  warmthScore: number;
  status: string;
  notes: string | null;
  generatedAssets: ReferralOutreachAssets | null;
  lastContactedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface NetworkApplicationOption {
  id: string;
  company: string;
  position: string;
  status: string;
}

/**
 * Loads the candidate's warm network contacts, linkable applications, credits, and Gmail sync status.
 */
export async function getNetworkOverviewAction(): Promise<{
  success: boolean;
  contacts?: NetworkContactItem[];
  applications?: NetworkApplicationOption[];
  creditBalance: number;
  hasConnectedGmail: boolean;
  portfolioUrl: string | null;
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
        portfolioUrl: null,
      };
    }

    const [creditSummary, emailConn, profile, rawContacts, rawApplications] =
      await Promise.all([
        getOrCreateUserCredit(user.id),
        prisma.emailConnection.findUnique({
          where: { userId: user.id },
          select: { syncStatus: true },
        }),
        prisma.profile.findUnique({
          where: { userId: user.id },
          select: { id: true, username: true },
        }),
        prisma.networkContact.findMany({
          where: { userId: user.id },
          include: {
            application: {
              include: {
                job: { select: { company: true, position: true } },
              },
            },
          },
          orderBy: [{ warmthScore: "desc" }, { updatedAt: "desc" }],
        }),
        prisma.application.findMany({
          where: { userId: user.id },
          include: {
            job: { select: { company: true, position: true } },
          },
          orderBy: { updatedAt: "desc" },
          take: 50,
        }),
      ]);

    const appUrl =
      process.env.NEXT_PUBLIC_APP_URL ||
      process.env.APP_URL ||
      "http://localhost:3000";
    const portfolioHandle = profile?.username || profile?.id;
    const portfolioUrl = portfolioHandle ? `${appUrl}/p/${portfolioHandle}` : null;

    const contacts: NetworkContactItem[] = rawContacts.map((c) => {
      let parsedAssets: ReferralOutreachAssets | null = null;
      if (c.generatedAssets) {
        try {
          parsedAssets = JSON.parse(c.generatedAssets) as ReferralOutreachAssets;
        } catch {}
      }

      return {
        id: c.id,
        applicationId: c.applicationId,
        applicationRole: c.application?.job?.position || null,
        applicationCompany: c.application?.job?.company || null,
        applicationStatus: c.application?.status || null,
        name: c.name,
        role: c.role,
        company: c.company,
        email: c.email,
        linkedinUrl: c.linkedinUrl,
        relationship: c.relationship,
        warmthScore: c.warmthScore,
        status: c.status,
        notes: c.notes,
        generatedAssets: parsedAssets,
        lastContactedAt: c.lastContactedAt ? c.lastContactedAt.toISOString() : null,
        createdAt: c.createdAt.toISOString(),
        updatedAt: c.updatedAt.toISOString(),
      };
    });

    const applications: NetworkApplicationOption[] = rawApplications.map((a) => ({
      id: a.id,
      company: a.job.company,
      position: a.job.position,
      status: a.status,
    }));

    return {
      success: true,
      contacts,
      applications,
      creditBalance: creditSummary.balance,
      hasConnectedGmail: emailConn?.syncStatus === "CONNECTED",
      portfolioUrl,
    };
  } catch (error) {
    console.error("Error loading network overview:", error);
    return {
      success: false,
      error: "Failed to load network contacts",
      creditBalance: 0,
      hasConnectedGmail: false,
      portfolioUrl: null,
    };
  }
}

/**
 * Adds a new contact to the user's warm referral CRM (free CRM action).
 */
export async function createNetworkContactAction(params: {
  name: string;
  role: string;
  company: string;
  email?: string;
  linkedinUrl?: string;
  relationship?: RelationshipType;
  warmthScore?: number;
  applicationId?: string;
  notes?: string;
}): Promise<{
  success: boolean;
  contact?: NetworkContactItem;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return { success: false, error: "Unauthorized" };
    }

    if (!params.name.trim() || !params.role.trim() || !params.company.trim()) {
      return { success: false, error: "Name, role, and company are required." };
    }

    let validApplicationId: string | null = null;
    if (params.applicationId) {
      const app = await prisma.application.findUnique({
        where: { id: params.applicationId },
        select: { id: true, userId: true },
      });
      if (app && app.userId === user.id) {
        validApplicationId = app.id;
      }
    }

    const record = await prisma.networkContact.create({
      data: {
        userId: user.id,
        applicationId: validApplicationId,
        name: params.name.trim(),
        role: params.role.trim(),
        company: params.company.trim(),
        email: params.email?.trim() || null,
        linkedinUrl: params.linkedinUrl?.trim() || null,
        relationship: params.relationship || "MUTUAL",
        warmthScore: Math.min(5, Math.max(1, params.warmthScore ?? 3)),
        status: "IDENTIFIED",
        notes: params.notes?.trim() || null,
      },
      include: {
        application: {
          include: {
            job: { select: { company: true, position: true } },
          },
        },
      },
    });

    revalidatePath("/network");
    if (validApplicationId) {
      revalidatePath(`/applications/${validApplicationId}`);
    }

    return {
      success: true,
      contact: {
        id: record.id,
        applicationId: record.applicationId,
        applicationRole: record.application?.job?.position || null,
        applicationCompany: record.application?.job?.company || null,
        applicationStatus: record.application?.status || null,
        name: record.name,
        role: record.role,
        company: record.company,
        email: record.email,
        linkedinUrl: record.linkedinUrl,
        relationship: record.relationship,
        warmthScore: record.warmthScore,
        status: record.status,
        notes: record.notes,
        generatedAssets: null,
        lastContactedAt: null,
        createdAt: record.createdAt.toISOString(),
        updatedAt: record.updatedAt.toISOString(),
      },
    };
  } catch (error) {
    console.error("Error creating network contact:", error);
    return { success: false, error: "Failed to create contact" };
  }
}

/**
 * Seeds verified sample warm contacts & assets so candidates can immediately explore the CRM.
 */
export async function seedDemoNetworkContactsAction(): Promise<{
  success: boolean;
  addedCount?: number;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return { success: false, error: "Unauthorized" };
    }

    const existing = await prisma.networkContact.findMany({
      where: { userId: user.id },
      select: { name: true, company: true },
    });
    const existingKeys = new Set(existing.map((e) => `${e.name.toLowerCase()}::${e.company.toLowerCase()}`));

    let addedCount = 0;
    for (const preset of REFERRAL_PRESETS) {
      const key = `${preset.name.toLowerCase()}::${preset.company.toLowerCase()}`;
      if (existingKeys.has(key)) continue;

      await prisma.networkContact.create({
        data: {
          userId: user.id,
          name: preset.name,
          role: preset.role,
          company: preset.company,
          email: preset.email,
          linkedinUrl: preset.linkedinUrl,
          relationship: preset.relationship,
          warmthScore: preset.warmthScore,
          status: preset.status,
          notes: preset.notes,
          generatedAssets: JSON.stringify(preset.assets),
        },
      });
      addedCount++;
    }

    revalidatePath("/network");
    return { success: true, addedCount };
  } catch (error) {
    console.error("Error seeding demo contacts:", error);
    return { success: false, error: "Failed to seed sample contacts" };
  }
}

/**
 * Generates referral pitch, forwardable blurb, LinkedIn note & coffee chat agenda (1 Credit).
 */
export async function generateReferralAssetsAction(
  contactId: string,
  customContext?: string
): Promise<{
  success: boolean;
  assets?: ReferralOutreachAssets;
  creditBalance?: number;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return { success: false, error: "Unauthorized" };
    }

    const contact = await prisma.networkContact.findUnique({
      where: { id: contactId },
      include: {
        application: {
          include: {
            job: { select: { position: true, company: true } },
          },
        },
      },
    });

    if (!contact || contact.userId !== user.id) {
      return { success: false, error: "Contact not found or unauthorized." };
    }

    const cost = CREDIT_COSTS.REFERRAL_OUTREACH || 1;
    const creditCheck = await hasEnoughCredits(user.id, cost);
    if (!creditCheck.hasEnough) {
      return {
        success: false,
        error: `Insufficient AI credits (${creditCheck.currentBalance} left). Synthesizing referral collateral requires ${cost} credit.`,
        creditBalance: creditCheck.currentBalance,
      };
    }

    const [profile, primaryResume] = await Promise.all([
      prisma.profile.findUnique({ where: { userId: user.id } }),
      prisma.resume.findFirst({
        where: { userId: user.id },
        orderBy: [{ isPrimary: "desc" }, { createdAt: "desc" }],
        select: { tags: true },
      }),
    ]);

    let topSkills: string[] = [];
    if (primaryResume?.tags) {
      try {
        topSkills = JSON.parse(primaryResume.tags);
      } catch {}
    }

    const appUrl =
      process.env.NEXT_PUBLIC_APP_URL ||
      process.env.APP_URL ||
      "http://localhost:3000";
    const portfolioHandle = profile?.username || profile?.id;
    const portfolioUrl = portfolioHandle ? `${appUrl}/p/${portfolioHandle}` : undefined;

    const assets = await generateReferralOutreachAssets({
      contactName: contact.name,
      contactRole: contact.role,
      company: contact.company,
      relationship: contact.relationship,
      warmthScore: contact.warmthScore,
      targetRole: contact.application?.job?.position || undefined,
      candidateName: user.name || undefined,
      candidateHeadline: profile?.headline || undefined,
      candidateBio: profile?.bio || undefined,
      portfolioUrl,
      topSkills,
      customContext: customContext || contact.notes || undefined,
    });

    const deductRes = await deductCredits({
      userId: user.id,
      amount: cost,
      action: "REFERRAL_OUTREACH",
      description: `Synthesized referral outreach kit for ${contact.name} (${contact.company})`,
    });

    await prisma.networkContact.update({
      where: { id: contact.id },
      data: {
        generatedAssets: JSON.stringify(assets),
      },
    });

    revalidatePath("/network");

    return {
      success: true,
      assets,
      creditBalance: deductRes.balanceAfter ?? 0,
    };
  } catch (error) {
    console.error("Error generating referral assets:", error);
    return { success: false, error: "Failed to synthesize referral outreach kit" };
  }
}

/**
 * Updates contact stage, warmth rating, or notes and logs milestone if linked to an application.
 */
export async function updateNetworkContactAction(params: {
  contactId: string;
  status?: string;
  warmthScore?: number;
  notes?: string;
  applicationId?: string | null;
}): Promise<{
  success: boolean;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return { success: false, error: "Unauthorized" };
    }

    const existing = await prisma.networkContact.findUnique({
      where: { id: params.contactId },
    });

    if (!existing || existing.userId !== user.id) {
      return { success: false, error: "Contact not found or unauthorized." };
    }

    const data: Record<string, unknown> = {};
    if (params.status) data.status = params.status;
    if (params.warmthScore !== undefined) {
      data.warmthScore = Math.min(5, Math.max(1, params.warmthScore));
    }
    if (params.notes !== undefined) data.notes = params.notes;
    if (params.applicationId !== undefined) {
      data.applicationId = params.applicationId || null;
    }

    const updated = await prisma.networkContact.update({
      where: { id: existing.id },
      data,
    });

    // Log timeline milestone when a referral is secured!
    if (
      params.status === "REFERRED" &&
      existing.status !== "REFERRED" &&
      updated.applicationId
    ) {
      await prisma.applicationEvent.create({
        data: {
          applicationId: updated.applicationId,
          type: "NOTE_ADDED",
          description: `Internal referral submitted by ${existing.name} (${existing.role} @ ${existing.company})`,
        },
      });
      revalidatePath(`/applications/${updated.applicationId}`);
    }

    revalidatePath("/network");
    return { success: true };
  } catch (error) {
    console.error("Error updating network contact:", error);
    return { success: false, error: "Failed to update contact" };
  }
}

/**
 * Dispatches a referral request email directly via connected Gmail and advances contact stage.
 */
export async function sendReferralEmailAction(params: {
  contactId: string;
  subject: string;
  body: string;
  includeForwardableBlurb?: boolean;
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

    const contact = await prisma.networkContact.findUnique({
      where: { id: params.contactId },
    });

    if (!contact || contact.userId !== user.id) {
      return { success: false, error: "Contact not found or unauthorized." };
    }

    if (!contact.email || !contact.email.includes("@")) {
      return { success: false, error: "Contact does not have a valid email address saved." };
    }

    const connection = await prisma.emailConnection.findUnique({
      where: { userId: user.id },
    });

    let finalBody = params.body.trim();
    if (params.includeForwardableBlurb && contact.generatedAssets) {
      try {
        const parsed = JSON.parse(contact.generatedAssets) as ReferralOutreachAssets;
        if (parsed.forwardableBlurb && !finalBody.includes(parsed.forwardableBlurb)) {
          finalBody += `\n\n---\nForwardable Summary:\n${parsed.forwardableBlurb}`;
        }
      } catch {}
    }

    let sentViaGmail = false;
    let messageId: string | undefined;

    if (connection && connection.syncStatus === "CONNECTED" && connection.accessToken) {
      const sendRes = await sendGmailMessage({
        accessToken: connection.accessToken,
        refreshToken: connection.refreshToken || undefined,
        fromEmail: connection.email,
        to: contact.email,
        subject: params.subject,
        body: finalBody,
        candidateName: user.name || "Candidate",
      });

      if (!sendRes.success) {
        return {
          success: false,
          error: sendRes.error || "Failed to send via Gmail API.",
        };
      }

      sentViaGmail = true;
      messageId = sendRes.messageId;
    }

    await prisma.networkContact.update({
      where: { id: contact.id },
      data: {
        status: contact.status === "IDENTIFIED" ? "OUTREACH_SENT" : contact.status,
        lastContactedAt: new Date(),
      },
    });

    if (contact.applicationId) {
      await prisma.applicationEvent.create({
        data: {
          applicationId: contact.applicationId,
          type: "OUTREACH_SENT",
          description: `Sent warm referral outreach to ${contact.name} (${contact.role})${
            sentViaGmail ? " via connected Gmail" : ""
          }`,
        },
      });
      revalidatePath(`/applications/${contact.applicationId}`);
    }

    revalidatePath("/network");
    return { success: true, sentViaGmail, messageId };
  } catch (error) {
    console.error("Error dispatching referral email:", error);
    return { success: false, error: "Failed to dispatch referral email" };
  }
}

/**
 * Deletes a network contact.
 */
export async function deleteNetworkContactAction(contactId: string): Promise<{
  success: boolean;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return { success: false, error: "Unauthorized" };
    }

    const existing = await prisma.networkContact.findUnique({
      where: { id: contactId },
    });

    if (!existing || existing.userId !== user.id) {
      return { success: false, error: "Contact not found or unauthorized." };
    }

    await prisma.networkContact.delete({ where: { id: contactId } });
    revalidatePath("/network");
    return { success: true };
  } catch (error) {
    console.error("Error deleting network contact:", error);
    return { success: false, error: "Failed to delete contact" };
  }
}
