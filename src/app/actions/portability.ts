"use server";

import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import {
  ExportApplicationRecord,
  ImportApplicationRecord,
  CsvPreviewResult,
  exportApplicationsToCsv,
  parseAndNormalizeApplicationsCsv,
  generateSampleCsvTemplate,
} from "@/lib/data-portability";

/**
 * Fetches all applications for the current user and serializes them
 * into both RFC 4180 CSV and full structured JSON backup formats.
 */
export async function exportApplicationsDataAction(): Promise<{
  success: boolean;
  error?: string;
  count?: number;
  csvData?: string;
  jsonData?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return { success: false, error: "Unauthorized" };
    }

    // 1. Fetch all user applications with rich relations
    const applications = await prisma.application.findMany({
      where: { userId: user.id },
      include: {
        job: {
          include: {
            jobMatches: {
              orderBy: { overallScore: "desc" },
              take: 1,
              select: { overallScore: true },
            },
          },
        },
        events: {
          orderBy: { createdAt: "desc" },
          take: 5,
        },
      },
      orderBy: { updatedAt: "desc" },
    });

    // 2. Fetch full career ecosystem for comprehensive JSON backup
    const [profile, offers, assignments, interviewSessions] = await Promise.all([
      prisma.profile.findUnique({
        where: { userId: user.id },
      }),
      prisma.jobOffer.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: "desc" },
      }),
      prisma.technicalAssignment.findMany({
        where: { userId: user.id },
        orderBy: { updatedAt: "desc" },
      }),
      prisma.interviewSession.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: "desc" },
        take: 20,
      }),
    ]);

    // 3. Format CSV records
    const exportRecords: ExportApplicationRecord[] = applications.map((app) => ({
      id: app.id,
      company: app.job?.company || "Unknown Company",
      position: app.job?.position || "Software Engineer",
      location: app.job?.location || "Remote",
      status: app.status,
      matchScore: app.job?.jobMatches?.[0]?.overallScore ?? null,
      appliedDate: app.createdAt.toISOString().split("T")[0],
      lastUpdated: app.updatedAt.toISOString().split("T")[0],
      followUpDueAt: app.followUpDueAt ? app.followUpDueAt.toISOString().split("T")[0] : null,
      recruiterEmail: app.outreachRecipientEmail || null,
      recruiterName: app.outreachRecipientName || null,
      jobUrl: app.job?.url || null,
      notes: app.notes || null,
    }));

    const csvData = exportApplicationsToCsv(exportRecords);

    // 4. Construct comprehensive JSON backup
    const fullBackup = {
      version: "1.0",
      exportedAt: new Date().toISOString(),
      platform: "CareerPilot (AI Job Application Analyzer)",
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
      },
      profile: profile
        ? {
            ...profile,
            experience: profile.experience ? JSON.parse(profile.experience) : [],
            githubProjects: profile.githubProjects ? JSON.parse(profile.githubProjects) : [],
          }
        : null,
      applications: applications.map((app) => ({
        id: app.id,
        status: app.status,
        notes: app.notes,
        outreachRecipientEmail: app.outreachRecipientEmail,
        outreachRecipientName: app.outreachRecipientName,
        followUpDueAt: app.followUpDueAt,
        followUpStatus: app.followUpStatus,
        followUpCount: app.followUpCount,
        outreachSequence: app.outreachSequence ? JSON.parse(app.outreachSequence) : null,
        createdAt: app.createdAt,
        updatedAt: app.updatedAt,
        job: app.job,
        recentEvents: app.events,
      })),
      offers,
      technicalAssignments: assignments.map((a: { id: string; title: string; company: string; role: string | null; techStack: string | null; strategy: string | null; createdAt: Date }) => ({
        id: a.id,
        title: a.title,
        company: a.company,
        role: a.role,
        techStack: a.techStack,
        strategy: a.strategy ? JSON.parse(a.strategy) : null,
        createdAt: a.createdAt,
      })),
      interviewPracticeSessions: interviewSessions.map((s: { id: string; role: string; difficulty: string; overallScore: number | null; feedback: string | null; createdAt: Date }) => ({
        id: s.id,
        role: s.role,
        difficulty: s.difficulty,
        overallScore: s.overallScore,
        feedback: s.feedback,
        createdAt: s.createdAt,
      })),
    };

    const jsonData = JSON.stringify(fullBackup, null, 2);

    return {
      success: true,
      count: applications.length,
      csvData,
      jsonData,
    };
  } catch (error) {
    console.error("Error exporting application data:", error);
    return { success: false, error: "Failed to export application data" };
  }
}

/**
 * Previews a raw CSV string: parses headers, auto-detects column mapping,
 * identifies existing duplicates, and extracts sample records.
 */
export async function previewApplicationsCsvImportAction(
  csvContent: string
): Promise<{
  success: boolean;
  error?: string;
  preview?: CsvPreviewResult;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return { success: false, error: "Unauthorized" };
    }

    if (!csvContent || !csvContent.trim()) {
      return { success: false, error: "CSV content cannot be empty" };
    }

    // Fetch existing user applications to flag potential duplicates
    const existing = await prisma.application.findMany({
      where: { userId: user.id },
      select: {
        job: {
          select: { company: true, position: true },
        },
      },
    });

    const existingApps = existing.map((a) => ({
      company: a.job?.company || "",
      position: a.job?.position || "",
    }));

    const preview = parseAndNormalizeApplicationsCsv(csvContent, existingApps);

    return { success: true, preview };
  } catch (error) {
    console.error("Error previewing CSV import:", error);
    return { success: false, error: "Failed to parse CSV file format" };
  }
}

/**
 * Executes batch application import from parsed CSV records.
 */
export async function executeApplicationsImportAction(
  records: ImportApplicationRecord[],
  strategy: "skip_duplicates" | "update_existing" | "import_all" = "skip_duplicates"
): Promise<{
  success: boolean;
  error?: string;
  importedCount?: number;
  updatedCount?: number;
  skippedCount?: number;
  totalProcessed?: number;
}> {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return { success: false, error: "Unauthorized" };
    }

    if (!records || records.length === 0) {
      return { success: false, error: "No records to import" };
    }

    let importedCount = 0;
    let updatedCount = 0;
    let skippedCount = 0;

    // Get default primary resume if exists
    const primaryResume = await prisma.resume.findFirst({
      where: { userId: user.id },
      orderBy: [{ isPrimary: "desc" }, { createdAt: "desc" }],
      select: { id: true },
    });

    for (const record of records) {
      const companyTrimmed = record.company.trim();
      const positionTrimmed = record.position.trim();

      if (!companyTrimmed) continue;

      // Check if user is already tracking this company + role
      const existingApplication = await prisma.application.findFirst({
        where: {
          userId: user.id,
          job: {
            company: { equals: companyTrimmed, mode: "insensitive" },
            position: { equals: positionTrimmed, mode: "insensitive" },
          },
        },
        include: { job: true },
      });

      if (existingApplication) {
        if (strategy === "skip_duplicates") {
          skippedCount++;
          continue;
        } else if (strategy === "update_existing") {
          await prisma.application.update({
            where: { id: existingApplication.id },
            data: {
              status: record.status,
              notes: record.notes ? `${existingApplication.notes ? existingApplication.notes + "\n" : ""}${record.notes}` : existingApplication.notes,
              outreachRecipientEmail: record.recruiterEmail || existingApplication.outreachRecipientEmail,
              outreachRecipientName: record.recruiterName || existingApplication.outreachRecipientName,
            },
          });

          await prisma.applicationEvent.create({
            data: {
              applicationId: existingApplication.id,
              type: "STATUS_CHANGE",
              description: `Updated status to ${record.status} via CSV import sync`,
            },
          });

          updatedCount++;
          continue;
        }
      }

      // Find or create Job record
      let job = await prisma.job.findFirst({
        where: {
          company: { equals: companyTrimmed, mode: "insensitive" },
          position: { equals: positionTrimmed, mode: "insensitive" },
        },
      });

      if (!job) {
        job = await prisma.job.create({
          data: {
            company: companyTrimmed,
            position: positionTrimmed,
            location: record.location || "Remote",
            url: record.jobUrl || null,
            description: `${positionTrimmed} at ${companyTrimmed}. Imported via CareerPilot universal CSV migration engine.`,
          },
        });
      }

      // Create new Application
      const application = await prisma.application.create({
        data: {
          userId: user.id,
          jobId: job.id,
          resumeId: primaryResume?.id || null,
          status: record.status,
          notes: record.notes || null,
          outreachRecipientEmail: record.recruiterEmail || null,
          outreachRecipientName: record.recruiterName || null,
        },
      });

      // Create initial timeline event
      await prisma.applicationEvent.create({
        data: {
          applicationId: application.id,
          type: "CREATED",
          description: `Imported application from CSV archive (${record.status} stage)`,
        },
      });

      if (record.notes) {
        await prisma.applicationEvent.create({
          data: {
            applicationId: application.id,
            type: "NOTE_ADDED",
            description: record.notes,
          },
        });
      }

      importedCount++;
    }

    revalidatePath("/applications");
    revalidatePath("/dashboard");
    revalidatePath("/analytics");

    return {
      success: true,
      importedCount,
      updatedCount,
      skippedCount,
      totalProcessed: records.length,
    };
  } catch (error) {
    console.error("Error executing application import:", error);
    return { success: false, error: "Failed to import applications" };
  }
}

/**
 * Returns a cleanly formatted sample CSV template.
 */
export async function downloadSampleCsvTemplateAction(): Promise<{
  success: boolean;
  csvData: string;
}> {
  return {
    success: true,
    csvData: generateSampleCsvTemplate(),
  };
}
