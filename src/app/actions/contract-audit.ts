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
  CONTRACT_AUDIT_PRESETS,
  ContractAuditReport,
  EquityVehicleType,
  auditOfferContractTerms,
} from "@/lib/ai/contract-auditor";

export interface OfferContractAuditItem {
  id: string;
  jobOfferId: string | null;
  company: string;
  role: string;
  equityVehicle: string;
  rawTermsText: string;
  safetyScore: number;
  verdictLabel: string;
  report: ContractAuditReport;
  createdAt: string;
  updatedAt: string;
}

export interface ContractOfferOption {
  id: string;
  company: string;
  role: string;
  equityType: string;
}

function serializeContractAudit(record: {
  id: string;
  jobOfferId: string | null;
  company: string;
  role: string;
  equityVehicle: string;
  rawTermsText: string;
  safetyScore: number;
  verdictLabel: string;
  reportJson: string;
  createdAt: Date;
  updatedAt: Date;
}): OfferContractAuditItem | null {
  try {
    return {
      id: record.id,
      jobOfferId: record.jobOfferId,
      company: record.company,
      role: record.role,
      equityVehicle: record.equityVehicle,
      rawTermsText: record.rawTermsText,
      safetyScore: record.safetyScore,
      verdictLabel: record.verdictLabel,
      report: JSON.parse(record.reportJson) as ContractAuditReport,
      createdAt: record.createdAt.toISOString(),
      updatedAt: record.updatedAt.toISOString(),
    };
  } catch {
    return null;
  }
}

/**
 * Loads saved Offer Contract Audits, linkable logged offers from /offers, and credit balance.
 */
export async function getContractAuditsOverviewAction(): Promise<{
  success: boolean;
  audits?: OfferContractAuditItem[];
  loggedOffers?: ContractOfferOption[];
  creditBalance: number;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return { success: false, error: "Unauthorized", creditBalance: 0 };
    }

    const [creditSummary, rawAudits, rawOffers] = await Promise.all([
      getOrCreateUserCredit(user.id),
      prisma.offerContractAudit.findMany({
        where: { userId: user.id },
        orderBy: { updatedAt: "desc" },
      }),
      prisma.jobOffer.findMany({
        where: { userId: user.id },
        select: { id: true, company: true, role: true, equityType: true },
        orderBy: { updatedAt: "desc" },
        take: 20,
      }),
    ]);

    const audits: OfferContractAuditItem[] = [];
    for (const r of rawAudits) {
      const item = serializeContractAudit(r);
      if (item) audits.push(item);
    }

    return {
      success: true,
      audits,
      loggedOffers: rawOffers,
      creditBalance: creditSummary.balance,
    };
  } catch (error) {
    console.error("Error loading contract audits overview:", error);
    return {
      success: false,
      error: "Failed to load offer contract audits",
      creditBalance: 0,
    };
  }
}

/**
 * Scans offer terms & equity clauses for traps and synthesizes recruiter redline emails (1 Credit).
 */
export async function runContractAuditAction(params: {
  jobOfferId?: string;
  company: string;
  role: string;
  equityVehicle: EquityVehicleType;
  rawTermsText: string;
}): Promise<{
  success: boolean;
  audit?: OfferContractAuditItem;
  creditBalance?: number;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) return { success: false, error: "Unauthorized" };

    const company = params.company.trim();
    const role = params.role.trim();
    const rawTermsText = params.rawTermsText.trim();
    if (!company || !role || rawTermsText.length < 20) {
      return {
        success: false,
        error: "Company, role, and at least a short offer snippet (20+ chars) are required.",
      };
    }

    const cost = CREDIT_COSTS.CONTRACT_AUDIT || 1;
    const creditCheck = await hasEnoughCredits(user.id, cost);
    if (!creditCheck.hasEnough) {
      return {
        success: false,
        error: `Insufficient AI credits (${creditCheck.currentBalance} left). Auditing offer terms requires ${cost} credit.`,
        creditBalance: creditCheck.currentBalance,
      };
    }

    let validOfferId: string | null = null;
    if (params.jobOfferId) {
      const jo = await prisma.jobOffer.findUnique({ where: { id: params.jobOfferId } });
      if (jo && jo.userId === user.id) {
        validOfferId = jo.id;
      }
    }

    const report = await auditOfferContractTerms({
      company,
      role,
      equityVehicle: params.equityVehicle,
      rawTermsText,
    });

    const deductRes = await deductCredits({
      userId: user.id,
      amount: cost,
      action: "CONTRACT_AUDIT",
      description: `Audited Offer Terms & Equity Clauses for ${company} (${role})`,
    });

    const record = await prisma.offerContractAudit.create({
      data: {
        userId: user.id,
        jobOfferId: validOfferId,
        company,
        role,
        equityVehicle: params.equityVehicle,
        rawTermsText,
        safetyScore: report.safetyScore,
        verdictLabel: report.verdictLabel,
        reportJson: JSON.stringify(report),
      },
    });

    revalidatePath("/offers/contracts");

    return {
      success: true,
      audit: serializeContractAudit(record) || undefined,
      creditBalance: deductRes.balanceAfter ?? 0,
    };
  } catch (error) {
    console.error("Error running contract audit:", error);
    return { success: false, error: "Failed to audit offer contract terms." };
  }
}

/**
 * Loads one of the curated Offer Contract Trap preset samples (0 credits).
 */
export async function loadPresetContractAuditAction(presetId: string): Promise<{
  success: boolean;
  audit?: OfferContractAuditItem;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) return { success: false, error: "Unauthorized" };

    const preset = CONTRACT_AUDIT_PRESETS[presetId];
    if (!preset) return { success: false, error: "Unknown contract preset" };

    const record = await prisma.offerContractAudit.create({
      data: {
        userId: user.id,
        jobOfferId: null,
        company: preset.company,
        role: preset.role,
        equityVehicle: preset.equityVehicle,
        rawTermsText: preset.rawTermsText,
        safetyScore: preset.report.safetyScore,
        verdictLabel: preset.report.verdictLabel,
        reportJson: JSON.stringify(preset.report),
      },
    });

    revalidatePath("/offers/contracts");
    return { success: true, audit: serializeContractAudit(record) || undefined };
  } catch (error) {
    console.error("Error loading preset contract audit:", error);
    return { success: false, error: "Failed to load preset contract audit." };
  }
}

/**
 * Deletes a saved Offer Contract Audit.
 */
export async function deleteContractAuditAction(id: string): Promise<{
  success: boolean;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) return { success: false, error: "Unauthorized" };

    const existing = await prisma.offerContractAudit.findUnique({ where: { id } });
    if (!existing || existing.userId !== user.id) {
      return { success: false, error: "Contract audit not found" };
    }

    await prisma.offerContractAudit.delete({ where: { id } });
    revalidatePath("/offers/contracts");
    return { success: true };
  } catch (error) {
    console.error("Error deleting contract audit:", error);
    return { success: false, error: "Failed to delete contract audit." };
  }
}
