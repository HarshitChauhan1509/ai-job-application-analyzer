"use server";

import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import {
  generateCareerDigest,
  CareerDigestData,
} from "@/lib/digest-generator";
import { sendGmailMessage } from "@/lib/email-sync/gmail-sender";

async function getAuthenticatedUser() {
  const user = await getCurrentUser();
  if (user) return user;

  // Fallback for demo/development mode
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

export async function getCareerDigestAction(): Promise<{
  success: boolean;
  digest?: CareerDigestData;
  connectedEmail?: string | null;
  userEmail?: string | null;
  error?: string;
}> {
  try {
    const user = await getAuthenticatedUser();
    const digest = await generateCareerDigest(user.id);

    const connection = await prisma.emailConnection.findUnique({
      where: { userId: user.id },
      select: { email: true, syncStatus: true, accessToken: true },
    });

    const hasActiveConnection = Boolean(connection && connection.accessToken && connection.syncStatus !== "ERROR");

    return {
      success: true,
      digest,
      connectedEmail: hasActiveConnection ? connection?.email : null,
      userEmail: user.email,
    };
  } catch (error) {
    console.error("[getCareerDigestAction] Error:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to load career digest",
    };
  }
}

export async function sendCareerDigestEmailAction(recipientEmail?: string): Promise<{
  success: boolean;
  sentTo?: string;
  isSimulated?: boolean;
  error?: string;
}> {
  try {
    const user = await getAuthenticatedUser();
    const digest = await generateCareerDigest(user.id);
    const htmlBody = digest.emailHtml;

    const connection = await prisma.emailConnection.findUnique({
      where: { userId: user.id },
    });

    const targetEmail = recipientEmail?.trim() || connection?.email || user.email;

    if (!targetEmail || !targetEmail.includes("@")) {
      return {
        success: false,
        error: "No valid recipient email address found. Please connect your Gmail or provide an email.",
      };
    }

    const subject = `Weekly Career Executive Digest: ${digest.totalActiveApplications} Active Applications & Top Opportunities`;

    // Dispatch via connected Gmail if active, or via development simulator
    const result = await sendGmailMessage({
      accessToken: connection?.accessToken || "mock_digest_token",
      refreshToken: connection?.refreshToken || undefined,
      fromEmail: connection?.email || "digest@careerpilot.ai",
      to: targetEmail,
      subject,
      body: htmlBody,
      candidateName: digest.candidateName,
      isHtml: true,
    });

    if (!result.success) {
      return {
        success: false,
        error: result.error || "Failed to dispatch digest email",
      };
    }

    return {
      success: true,
      sentTo: targetEmail,
      isSimulated: result.isSimulated,
    };
  } catch (error) {
    console.error("[sendCareerDigestEmailAction] Error:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to send digest email",
    };
  }
}
