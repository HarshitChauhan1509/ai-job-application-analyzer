"use server";

import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import { getOrCreateUserCredit, deductCredits } from "@/lib/credits";
import {
  CareerArchetype,
  TrajectoryAnalysisResult,
  TRAJECTORY_PRESETS,
  generateCareerTrajectoryRoadmap,
} from "@/lib/ai/trajectory-generator";

/**
 * Loads the user's latest career trajectory roadmap and credit balance.
 */
export async function getUserCareerTrajectoryAction(): Promise<{
  success: boolean;
  trajectory?: TrajectoryAnalysisResult | null;
  savedRecord?: {
    id: string;
    targetRole: string;
    targetArchetype: string;
    currentLevel: string;
    updatedAt: Date;
  } | null;
  creditBalance: number;
  profileSummary?: {
    headline?: string | null;
    bio?: string | null;
    skills?: string[];
  };
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return {
        success: false,
        error: "Unauthorized",
        creditBalance: 0,
      };
    }

    const [userCredit, profile, primaryResume, savedTrajectory] = await Promise.all([
      getOrCreateUserCredit(user.id),
      prisma.profile.findUnique({ where: { userId: user.id } }),
      prisma.resume.findFirst({
        where: { userId: user.id },
        orderBy: [{ isPrimary: "desc" }, { createdAt: "desc" }],
        select: { tags: true },
      }),
      prisma.careerTrajectory.findFirst({
        where: { userId: user.id },
        orderBy: { updatedAt: "desc" },
      }),
    ]);

    let parsedTrajectory: TrajectoryAnalysisResult | null = null;
    if (savedTrajectory?.roadmap) {
      try {
        parsedTrajectory = JSON.parse(savedTrajectory.roadmap) as TrajectoryAnalysisResult;
      } catch {}
    }

    // Default to verified Staff Systems Architect preset if none saved yet
    if (!parsedTrajectory) {
      parsedTrajectory = TRAJECTORY_PRESETS.STAFF_SYSTEMS_ARCHITECT;
    }

    let parsedSkills: string[] = [];
    if (primaryResume?.tags) {
      try {
        parsedSkills = JSON.parse(primaryResume.tags);
      } catch {}
    }

    return {
      success: true,
      trajectory: parsedTrajectory,
      savedRecord: savedTrajectory
        ? {
            id: savedTrajectory.id,
            targetRole: savedTrajectory.targetRole,
            targetArchetype: savedTrajectory.targetArchetype,
            currentLevel: savedTrajectory.currentLevel,
            updatedAt: savedTrajectory.updatedAt,
          }
        : null,
      creditBalance: userCredit.balance,
      profileSummary: {
        headline: profile?.headline,
        bio: profile?.bio,
        skills: parsedSkills,
      },
    };
  } catch (error) {
    console.error("Error fetching career trajectory:", error);
    return { success: false, error: "Failed to load career trajectory", creditBalance: 0 };
  }
}

/**
 * Generates an exhaustive Career Trajectory & Skill Gap Roadmap,
 * deducting 2 credits and storing the result in PostgreSQL.
 */
export async function generateCareerTrajectoryAction(
  targetArchetype: CareerArchetype,
  targetRole?: string
): Promise<{
  success: boolean;
  trajectory?: TrajectoryAnalysisResult;
  recordId?: string;
  creditBalance?: number;
  error?: string;
  lowCredits?: boolean;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return { success: false, error: "Please log in to generate your career roadmap" };
    }

    const userCredit = await getOrCreateUserCredit(user.id);
    if (userCredit.balance < 2) {
      return {
        success: false,
        error: "You need at least 2 credits to synthesize a personalized Career Trajectory & Skill Gap Roadmap.",
        lowCredits: true,
        creditBalance: userCredit.balance,
      };
    }

    // Deduct 2 credits
    const deductRes = await deductCredits({
      userId: user.id,
      amount: 2,
      action: "CAREER_TRAJECTORY",
      description: `Synthesized 4-Quarter Career Trajectory & Skill Gap Roadmap for ${targetArchetype}`,
    });

    if (!deductRes.success) {
      return {
        success: false,
        error: deductRes.error || "Failed to process credits",
        lowCredits: true,
      };
    }

    // Fetch user context
    const [profile, primaryResume] = await Promise.all([
      prisma.profile.findUnique({ where: { userId: user.id } }),
      prisma.resume.findFirst({
        where: { userId: user.id },
        orderBy: [{ isPrimary: "desc" }, { createdAt: "desc" }],
        select: { tags: true },
      }),
    ]);

    let parsedSkills: string[] = [];
    if (primaryResume?.tags) {
      try {
        parsedSkills = JSON.parse(primaryResume.tags);
      } catch {}
    }

    // Synthesize roadmap
    const trajectory = await generateCareerTrajectoryRoadmap(targetArchetype, targetRole, {
      headline: profile?.headline,
      bio: profile?.bio,
      skills: parsedSkills,
      experience: profile?.experience,
    });

    // Save in database
    const saved = await prisma.careerTrajectory.create({
      data: {
        userId: user.id,
        targetRole: trajectory.candidateSummary.targetRole,
        targetArchetype,
        currentLevel: trajectory.candidateSummary.detectedCurrentLevel,
        roadmap: JSON.stringify(trajectory),
      },
    });

    revalidatePath("/trajectory");
    revalidatePath("/profile");
    revalidatePath("/dashboard");

    return {
      success: true,
      trajectory,
      recordId: saved.id,
      creditBalance: deductRes.balanceAfter,
    };
  } catch (error) {
    console.error("Error generating career trajectory:", error);
    return { success: false, error: "Failed to synthesize career roadmap" };
  }
}

/**
 * Deletes a saved career trajectory record.
 */
export async function deleteCareerTrajectoryAction(trajectoryId: string): Promise<{
  success: boolean;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) return { success: false, error: "Unauthorized" };

    const record = await prisma.careerTrajectory.findFirst({
      where: { id: trajectoryId, userId: user.id },
    });

    if (!record) return { success: false, error: "Record not found" };

    await prisma.careerTrajectory.delete({ where: { id: trajectoryId } });

    revalidatePath("/trajectory");
    return { success: true };
  } catch (error) {
    console.error("Error deleting career trajectory:", error);
    return { success: false, error: "Failed to delete trajectory record" };
  }
}
