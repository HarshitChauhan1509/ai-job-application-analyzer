"use server";

import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import { getOrCreateUserCredit, deductCredits } from "@/lib/credits";
import {
  CompanyIntelligenceDossier,
  COMPANY_DOSSIER_PRESETS,
  generateCompanyIntelligenceDossier,
} from "@/lib/ai/company-dossier-generator";

/**
 * Fetches an existing cached company dossier from PostgreSQL or preset library.
 */
export async function getCompanyDossierAction(
  company: string,
  targetRole?: string
): Promise<{
  success: boolean;
  dossier?: CompanyIntelligenceDossier | null;
  isCached?: boolean;
  creditBalance?: number;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    const userCredit = user ? await getOrCreateUserCredit(user.id) : null;
    const creditBalance = userCredit?.balance ?? 0;

    const normalizedCompany = company.trim().toLowerCase();
    if (!normalizedCompany) {
      return { success: false, error: "Company name is required", creditBalance };
    }

    // 1. Check PostgreSQL cached record
    const cachedRecord = await prisma.companyDossier.findUnique({
      where: { company: normalizedCompany },
    });

    if (cachedRecord && cachedRecord.dossier) {
      try {
        const parsed = JSON.parse(cachedRecord.dossier) as CompanyIntelligenceDossier;
        return {
          success: true,
          dossier: parsed,
          isCached: true,
          creditBalance,
        };
      } catch {}
    }

    // 2. Check instant verified preset library
    for (const [key, preset] of Object.entries(COMPANY_DOSSIER_PRESETS)) {
      if (normalizedCompany.includes(key) || key.includes(normalizedCompany)) {
        return {
          success: true,
          dossier: preset,
          isCached: true,
          creditBalance,
        };
      }
    }

    return {
      success: true,
      dossier: null,
      isCached: false,
      creditBalance,
    };
  } catch (error) {
    console.error("Error fetching company dossier:", error);
    return { success: false, error: "Failed to fetch company dossier" };
  }
}

/**
 * Synthesizes an exhaustive Company Intelligence Dossier & Interview Stages Decoder,
 * deducting 1 credit from user balance and caching the result in PostgreSQL.
 */
export async function generateCompanyDossierAction(
  company: string,
  targetRole: string = "Senior Software Engineer"
): Promise<{
  success: boolean;
  dossier?: CompanyIntelligenceDossier;
  creditBalance?: number;
  error?: string;
  lowCredits?: boolean;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return { success: false, error: "Please log in to generate company dossiers" };
    }

    const trimmedCompany = company.trim();
    if (!trimmedCompany) {
      return { success: false, error: "Company name is required" };
    }

    // Check credit balance
    const userCredit = await getOrCreateUserCredit(user.id);
    if (userCredit.balance < 1) {
      return {
        success: false,
        error: "You need at least 1 credit to generate a Company Intelligence Dossier",
        lowCredits: true,
        creditBalance: userCredit.balance,
      };
    }

    // Deduct 1 credit
    const deductRes = await deductCredits({
      userId: user.id,
      amount: 1,
      action: "COMPANY_DOSSIER",
      description: `Synthesized intelligence dossier & interview stages for ${trimmedCompany}`,
    });

    if (!deductRes.success) {
      return {
        success: false,
        error: deductRes.error || "Failed to deduct credits",
        lowCredits: true,
      };
    }

    // Generate comprehensive dossier
    const dossier = await generateCompanyIntelligenceDossier(trimmedCompany, targetRole);

    // Cache in PostgreSQL
    const normalizedKey = dossier.company.toLowerCase().trim();
    await prisma.companyDossier.upsert({
      where: { company: normalizedKey },
      update: {
        industry: dossier.industry,
        stage: dossier.stage,
        headquarters: dossier.headquarters,
        website: dossier.website,
        dossier: JSON.stringify(dossier),
      },
      create: {
        company: normalizedKey,
        industry: dossier.industry,
        stage: dossier.stage,
        headquarters: dossier.headquarters,
        website: dossier.website,
        dossier: JSON.stringify(dossier),
      },
    });

    revalidatePath("/applications");
    revalidatePath("/coach/questions");

    return {
      success: true,
      dossier,
      creditBalance: deductRes.balanceAfter,
    };
  } catch (error) {
    console.error("Error generating company dossier:", error);
    return { success: false, error: "Failed to generate company dossier" };
  }
}

/**
 * Returns list of verified company intelligence presets.
 */
export async function getCompanyPresetsAction(): Promise<
  Array<{ key: string; name: string; tagline: string; industry: string }>
> {
  return [
    {
      key: "stripe",
      name: "Stripe",
      tagline: "Financial infrastructure for the internet",
      industry: "FinTech & Payments",
    },
    {
      key: "linear",
      name: "Linear",
      tagline: "The purpose-built tool for high-performing product teams",
      industry: "Developer Tooling",
    },
    {
      key: "supabase",
      name: "Supabase",
      tagline: "The open source Firebase alternative",
      industry: "Database & Cloud Infrastructure",
    },
  ];
}
