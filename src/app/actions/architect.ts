"use server";

import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import {
  generateArchitectStrategy,
  ArchitectStrategyResult,
  ArchitectGeneratorInput,
  ARCHITECT_PRESETS,
} from "@/lib/ai/architect-generator";
import { hasEnoughCredits, deductCredits, getOrCreateUserCredit, CREDIT_COSTS } from "@/lib/credits";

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

export async function getUserTechnicalAssignmentsAction(): Promise<{
  success: boolean;
  assignments: any[];
  creditBalance: number;
  error?: string;
}> {
  try {
    const user = await getAuthenticatedUser();

    const [assignments, userCredit] = await Promise.all([
      prisma.technicalAssignment.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: "desc" },
      }),
      getOrCreateUserCredit(user.id),
    ]);

    return {
      success: true,
      assignments,
      creditBalance: userCredit.balance,
    };
  } catch (error) {
    console.error("[getUserTechnicalAssignmentsAction] Error:", error);
    return {
      success: false,
      assignments: [],
      creditBalance: 0,
      error: error instanceof Error ? error.message : "Failed to load assignments",
    };
  }
}

export async function getTechnicalAssignmentDetailAction(id: string): Promise<{
  success: boolean;
  assignment?: any;
  parsedStrategy?: ArchitectStrategyResult | null;
  error?: string;
}> {
  try {
    const user = await getAuthenticatedUser();
    const assignment = await prisma.technicalAssignment.findUnique({
      where: { id },
    });

    if (!assignment || assignment.userId !== user.id) {
      return { success: false, error: "Assignment not found or unauthorized" };
    }

    let parsedStrategy: ArchitectStrategyResult | null = null;
    if (assignment.strategy) {
      try {
        parsedStrategy = JSON.parse(assignment.strategy);
      } catch {}
    }

    return {
      success: true,
      assignment,
      parsedStrategy,
    };
  } catch (error) {
    console.error("[getTechnicalAssignmentDetailAction] Error:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to fetch assignment details",
    };
  }
}

export async function generateTechnicalStrategyAction(params: {
  id?: string;
  title: string;
  company: string;
  role?: string;
  prompt: string;
  techStack?: string;
  applicationId?: string;
}): Promise<{
  success: boolean;
  assignment?: any;
  strategy?: ArchitectStrategyResult;
  remainingCredits?: number;
  lowCredits?: boolean;
  error?: string;
}> {
  try {
    const user = await getAuthenticatedUser();
    const cost = 2; // 2 credits for full architecture decomposition & README generation

    // Check credits
    const creditCheck = await hasEnoughCredits(user.id, cost);
    if (!creditCheck.hasEnough) {
      return {
        success: false,
        lowCredits: true,
        error: `Insufficient AI credits. You need ${cost} credits to generate an architectural breakdown. (Balance: ${creditCheck.currentBalance})`,
      };
    }

    const { id, title, company, role, prompt, techStack, applicationId } = params;

    const input: ArchitectGeneratorInput = {
      title: title.trim(),
      company: company.trim(),
      role: role?.trim(),
      prompt: prompt.trim(),
      techStack: techStack?.trim(),
    };

    const strategy = await generateArchitectStrategy(input);

    let assignment;
    if (id) {
      assignment = await prisma.technicalAssignment.update({
        where: { id },
        data: {
          title: input.title,
          company: input.company || "Company",
          role: input.role,
          prompt: input.prompt,
          techStack: input.techStack,
          strategy: JSON.stringify(strategy),
        },
      });
    } else {
      assignment = await prisma.technicalAssignment.create({
        data: {
          userId: user.id,
          applicationId: applicationId || null,
          title: input.title,
          company: input.company || "Company",
          role: input.role,
          prompt: input.prompt,
          techStack: input.techStack,
          strategy: JSON.stringify(strategy),
        },
      });
    }

    // Deduct credits
    const deduction = await deductCredits({
      userId: user.id,
      amount: cost,
      action: "JOB_MATCH",
      description: `AI Architecture Breakdown for ${input.title} (${input.company})`,
    });

    revalidatePath("/architect");
    if (applicationId) {
      revalidatePath(`/applications/${applicationId}`);
    }

    return {
      success: true,
      assignment,
      strategy,
      remainingCredits: deduction.balanceAfter,
    };
  } catch (error) {
    console.error("[generateTechnicalStrategyAction] Error:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to synthesize technical strategy",
    };
  }
}

export async function deleteTechnicalAssignmentAction(id: string): Promise<{
  success: boolean;
  error?: string;
}> {
  try {
    const user = await getAuthenticatedUser();
    const assignment = await prisma.technicalAssignment.findUnique({
      where: { id },
    });

    if (!assignment || assignment.userId !== user.id) {
      return { success: false, error: "Unauthorized or assignment not found" };
    }

    await prisma.technicalAssignment.delete({
      where: { id },
    });

    revalidatePath("/architect");
    return { success: true };
  } catch (error) {
    console.error("[deleteTechnicalAssignmentAction] Error:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to delete assignment",
    };
  }
}
