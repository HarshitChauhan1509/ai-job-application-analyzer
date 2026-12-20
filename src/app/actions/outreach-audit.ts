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
  OUTREACH_AUDIT_PRESETS,
  OutreachAuditReport,
  OutreachChannel,
  runOutreachStressTest,
} from "@/lib/ai/outreach-auditor";

export interface OutreachAuditItem {
  id: string;
  networkContactId: string | null;
  channel: string;
  recipientRole: string;
  companyTarget: string | null;
  subjectLine: string | null;
  draftText: string;
  replyProbabilityScore: number;
  verdictLabel: string;
  report: OutreachAuditReport;
  createdAt: string;
  updatedAt: string;
}

export interface NetworkContactImportOption {
  id: string;
  name: string;
  role: string;
  company: string;
  relationship: string;
  sampleDraft: string;
}

function serializeAudit(record: {
  id: string;
  networkContactId: string | null;
  channel: string;
  recipientRole: string;
  companyTarget: string | null;
  subjectLine: string | null;
  draftText: string;
  replyProbabilityScore: number;
  verdictLabel: string;
  reportJson: string;
  createdAt: Date;
  updatedAt: Date;
}): OutreachAuditItem | null {
  try {
    return {
      id: record.id,
      networkContactId: record.networkContactId,
      channel: record.channel,
      recipientRole: record.recipientRole,
      companyTarget: record.companyTarget,
      subjectLine: record.subjectLine,
      draftText: record.draftText,
      replyProbabilityScore: record.replyProbabilityScore,
      verdictLabel: record.verdictLabel,
      report: JSON.parse(record.reportJson) as OutreachAuditReport,
      createdAt: record.createdAt.toISOString(),
      updatedAt: record.updatedAt.toISOString(),
    };
  } catch {
    return null;
  }
}

function extractDraftFromContact(contact: {
  name: string;
  role: string;
  company: string;
  generatedAssets: string | null;
  notes: string | null;
}): string {
  if (contact.generatedAssets) {
    try {
      const assets = JSON.parse(contact.generatedAssets) as {
        initialPitch?: string;
        linkedinNote?: string;
        forwardableBlurb?: string;
      };
      if (assets.initialPitch) return assets.initialPitch;
      if (assets.linkedinNote) return assets.linkedinNote;
      if (assets.forwardableBlurb) return assets.forwardableBlurb;
    } catch {}
  }
  return `Hi ${contact.name} — saw your work as ${contact.role} at ${contact.company}. I recently shipped high-throughput platform improvements and wanted to connect regarding upcoming engineering roles on your team.${contact.notes ? ` (${contact.notes})` : ""}`;
}

/**
 * Loads saved outreach stress-tests, importable CRM contacts, and AI credit balance.
 */
export async function getOutreachAuditsOverviewAction(): Promise<{
  success: boolean;
  audits?: OutreachAuditItem[];
  contactOptions?: NetworkContactImportOption[];
  creditBalance: number;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return { success: false, error: "Unauthorized", creditBalance: 0 };
    }

    const [creditSummary, rawAudits, rawContacts] = await Promise.all([
      getOrCreateUserCredit(user.id),
      prisma.outreachAudit.findMany({
        where: { userId: user.id },
        orderBy: { updatedAt: "desc" },
      }),
      prisma.networkContact.findMany({
        where: { userId: user.id },
        select: {
          id: true,
          name: true,
          role: true,
          company: true,
          relationship: true,
          notes: true,
          generatedAssets: true,
        },
        orderBy: { updatedAt: "desc" },
        take: 20,
      }),
    ]);

    const audits: OutreachAuditItem[] = [];
    for (const r of rawAudits) {
      const item = serializeAudit(r);
      if (item) audits.push(item);
    }

    const contactOptions: NetworkContactImportOption[] = rawContacts.map((c) => ({
      id: c.id,
      name: c.name,
      role: c.role,
      company: c.company,
      relationship: c.relationship,
      sampleDraft: extractDraftFromContact(c),
    }));

    return {
      success: true,
      audits,
      contactOptions,
      creditBalance: creditSummary.balance,
    };
  } catch (error) {
    console.error("Error loading outreach audits overview:", error);
    return {
      success: false,
      error: "Failed to load outreach stress-test audits",
      creditBalance: 0,
    };
  }
}

/**
 * Stress-tests a cold outreach DM or referral email draft (1 Credit).
 */
export async function runOutreachAuditAction(params: {
  networkContactId?: string;
  channel: OutreachChannel;
  recipientRole: string;
  companyTarget?: string;
  subjectLine?: string;
  draftText: string;
}): Promise<{
  success: boolean;
  audit?: OutreachAuditItem;
  creditBalance?: number;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) return { success: false, error: "Unauthorized" };

    const draft = params.draftText.trim();
    if (draft.length < 20) {
      return {
        success: false,
        error: "Please paste a realistic outreach message draft (at least 20 characters).",
      };
    }

    const recipientRole = params.recipientRole.trim() || "Engineering Manager";
    const cost = CREDIT_COSTS.OUTREACH_AUDIT || 1;
    const creditCheck = await hasEnoughCredits(user.id, cost);
    if (!creditCheck.hasEnough) {
      return {
        success: false,
        error: `Insufficient AI credits (${creditCheck.currentBalance} left). Running an Outreach Stress-Test requires ${cost} credit.`,
        creditBalance: creditCheck.currentBalance,
      };
    }

    let validContactId: string | null = null;
    if (params.networkContactId) {
      const contact = await prisma.networkContact.findUnique({
        where: { id: params.networkContactId },
        select: { id: true, userId: true },
      });
      if (contact && contact.userId === user.id) {
        validContactId = contact.id;
      }
    }

    const report = await runOutreachStressTest({
      channel: params.channel,
      recipientRole,
      companyTarget: params.companyTarget?.trim() || undefined,
      subjectLine: params.subjectLine?.trim() || undefined,
      draftText: draft,
    });

    const deductRes = await deductCredits({
      userId: user.id,
      amount: cost,
      action: "OUTREACH_AUDIT",
      description: `Stress-tested ${params.channel} outreach (${params.companyTarget || recipientRole})`,
    });

    const record = await prisma.outreachAudit.create({
      data: {
        userId: user.id,
        networkContactId: validContactId,
        channel: params.channel,
        recipientRole,
        companyTarget: params.companyTarget?.trim() || null,
        subjectLine: params.subjectLine?.trim() || null,
        draftText: draft,
        replyProbabilityScore: report.replyProbabilityScore,
        verdictLabel: report.verdictLabel,
        reportJson: JSON.stringify(report),
      },
    });

    revalidatePath("/network/auditor");

    return {
      success: true,
      audit: serializeAudit(record) || undefined,
      creditBalance: deductRes.balanceAfter ?? 0,
    };
  } catch (error) {
    console.error("Error running outreach stress-test:", error);
    return { success: false, error: "Failed to run outreach stress-test audit." };
  }
}

/**
 * Loads one of the curated 0-credit outreach stress-test presets.
 */
export async function loadPresetOutreachAuditAction(presetId: string): Promise<{
  success: boolean;
  audit?: OutreachAuditItem;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) return { success: false, error: "Unauthorized" };

    const preset = OUTREACH_AUDIT_PRESETS[presetId];
    if (!preset) return { success: false, error: "Unknown preset draft" };

    const record = await prisma.outreachAudit.create({
      data: {
        userId: user.id,
        channel: preset.channel,
        recipientRole: preset.recipientRole,
        companyTarget: preset.companyTarget,
        subjectLine: preset.subjectLine || null,
        draftText: preset.draftText,
        replyProbabilityScore: preset.report.replyProbabilityScore,
        verdictLabel: preset.report.verdictLabel,
        reportJson: JSON.stringify(preset.report),
      },
    });

    revalidatePath("/network/auditor");
    return { success: true, audit: serializeAudit(record) || undefined };
  } catch (error) {
    console.error("Error loading outreach preset:", error);
    return { success: false, error: "Failed to load preset outreach audit." };
  }
}

/**
 * Deletes a saved OutreachAudit record.
 */
export async function deleteOutreachAuditAction(id: string): Promise<{
  success: boolean;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) return { success: false, error: "Unauthorized" };

    const existing = await prisma.outreachAudit.findUnique({ where: { id } });
    if (!existing || existing.userId !== user.id) {
      return { success: false, error: "Outreach audit not found" };
    }

    await prisma.outreachAudit.delete({ where: { id } });
    revalidatePath("/network/auditor");
    return { success: true };
  } catch (error) {
    console.error("Error deleting outreach audit:", error);
    return { success: false, error: "Failed to delete outreach audit." };
  }
}
