"use server";

import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import {
  generatePersonalBrandStrategy,
  PersonalBrandStrategy,
  BrandGeneratorInput,
} from "@/lib/ai/brand-generator";
import { hasEnoughCredits, deductCredits, getOrCreateUserCredit, CREDIT_COSTS } from "@/lib/credits";

async function getAuthenticatedUser() {
  const user = await getCurrentUser();
  if (user) return user;

  // Demo fallback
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

export interface BrandPageData {
  candidateName: string;
  email: string;
  currentHeadline: string | null;
  currentBio: string | null;
  username: string | null;
  linkedin: string | null;
  github: string | null;
  targetRole: string;
  extractedSkills: string[];
  experienceHighlights: string[];
  githubProjects: {
    name: string;
    description?: string | null;
    language?: string | null;
    stars?: number;
    url?: string | null;
  }[];
  creditBalance: number;
}

export async function getPersonalBrandDataAction(): Promise<{
  success: boolean;
  data?: BrandPageData;
  error?: string;
}> {
  try {
    const user = await getAuthenticatedUser();

    // 1. Fetch Profile
    const profile = await prisma.profile.findUnique({
      where: { userId: user.id },
    });

    // 2. Fetch Primary Resume & Analysis
    const primaryResume = await prisma.resume.findFirst({
      where: { userId: user.id },
      orderBy: [{ isPrimary: "desc" }, { createdAt: "desc" }],
      include: { analysis: true },
    });

    // 3. Parse Skills
    let skills: string[] = [];
    if (primaryResume?.tags) {
      try {
        const parsed = JSON.parse(primaryResume.tags);
        if (Array.isArray(parsed)) skills.push(...parsed);
      } catch {}
    }
    if (primaryResume?.analysis?.missingKeywords) {
      try {
        const parsed = JSON.parse(primaryResume.analysis.missingKeywords);
        if (Array.isArray(parsed)) skills.push(...parsed.slice(0, 5));
      } catch {}
    }
    if (skills.length === 0) {
      skills = ["TypeScript", "React", "Next.js", "Node.js", "PostgreSQL", "System Design"];
    }

    // 4. Parse Experience Highlights
    const experienceHighlights: string[] = [];
    if (profile?.experience) {
      try {
        const expList = JSON.parse(profile.experience);
        if (Array.isArray(expList)) {
          expList.forEach((exp: any) => {
            if (exp.role && exp.company) {
              experienceHighlights.push(`${exp.role} at ${exp.company}${exp.description ? `: ${exp.description}` : ""}`);
            }
          });
        }
      } catch {}
    }

    // 5. Parse GitHub Projects
    const githubProjects: {
      name: string;
      description?: string | null;
      language?: string | null;
      stars?: number;
      url?: string | null;
    }[] = [];
    if (profile?.githubProjects) {
      try {
        const projects = JSON.parse(profile.githubProjects);
        if (Array.isArray(projects)) {
          projects.forEach((p: any) => {
            githubProjects.push({
              name: p.name || p.repoName || "Project",
              description: p.description || null,
              language: p.language || null,
              stars: p.stars || p.stargazers_count || 0,
              url: p.html_url || p.url || null,
            });
          });
        }
      } catch {}
    }

    // 6. User Credits
    const userCredit = await getOrCreateUserCredit(user.id);

    return {
      success: true,
      data: {
        candidateName: user.name || "Candidate",
        email: user.email || "",
        currentHeadline: profile?.headline || null,
        currentBio: profile?.bio || null,
        username: profile?.username || null,
        linkedin: profile?.linkedin || null,
        github: profile?.github || null,
        targetRole: primaryResume?.targetRole || "Senior Fullstack Engineer",
        extractedSkills: Array.from(new Set(skills)).slice(0, 15),
        experienceHighlights,
        githubProjects,
        creditBalance: userCredit.balance,
      },
    };
  } catch (error) {
    console.error("[getPersonalBrandDataAction] Error:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to load brand profile data",
    };
  }
}

export async function generatePersonalBrandAction(params?: {
  targetRole?: string;
}): Promise<{
  success: boolean;
  strategy?: PersonalBrandStrategy;
  remainingCredits?: number;
  lowCredits?: boolean;
  error?: string;
}> {
  try {
    const user = await getAuthenticatedUser();

    // Check credits (2 credits)
    const cost = CREDIT_COSTS.BRAND_STRATEGY || 2;
    const creditCheck = await hasEnoughCredits(user.id, cost);
    if (!creditCheck.hasEnough) {
      return {
        success: false,
        lowCredits: true,
        error: `Insufficient AI credits. You need ${cost} credits to generate a brand strategy. (Current balance: ${creditCheck.currentBalance})`,
      };
    }

    const dataRes = await getPersonalBrandDataAction();
    if (!dataRes.success || !dataRes.data) {
      return { success: false, error: dataRes.error || "Could not retrieve candidate data" };
    }

    const candidateData = dataRes.data;
    const input: BrandGeneratorInput = {
      name: candidateData.candidateName,
      targetRole: params?.targetRole || candidateData.targetRole,
      currentHeadline: candidateData.currentHeadline,
      currentBio: candidateData.currentBio,
      skills: candidateData.extractedSkills,
      experienceHighlights: candidateData.experienceHighlights,
      githubProjects: candidateData.githubProjects,
    };

    const strategy = await generatePersonalBrandStrategy(input);

    // Deduct credits
    const deduction = await deductCredits({
      userId: user.id,
      amount: cost,
      action: "BRAND_STRATEGY",
      description: `AI LinkedIn Profile Strategy for ${input.targetRole}`,
    });

    return {
      success: true,
      strategy,
      remainingCredits: deduction.balanceAfter,
    };
  } catch (error) {
    console.error("[generatePersonalBrandAction] Error:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to generate personal brand strategy",
    };
  }
}

export async function applyBrandToProfileAction(payload: {
  headline?: string;
  bio?: string;
}): Promise<{
  success: boolean;
  headline?: string;
  bio?: string;
  error?: string;
}> {
  try {
    const user = await getAuthenticatedUser();

    const existingProfile = await prisma.profile.findUnique({
      where: { userId: user.id },
    });

    const updateData: { headline?: string; bio?: string } = {};
    if (payload.headline !== undefined) updateData.headline = payload.headline.trim();
    if (payload.bio !== undefined) updateData.bio = payload.bio.trim();

    const updatedProfile = await prisma.profile.upsert({
      where: { userId: user.id },
      create: {
        userId: user.id,
        isPublic: true,
        ...updateData,
      },
      update: updateData,
    });

    revalidatePath("/profile");
    revalidatePath("/brand");
    if (existingProfile?.username) {
      revalidatePath(`/p/${existingProfile.username}`);
    }

    return {
      success: true,
      headline: updatedProfile.headline || undefined,
      bio: updatedProfile.bio || undefined,
    };
  } catch (error) {
    console.error("[applyBrandToProfileAction] Error:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to sync brand to profile",
    };
  }
}
