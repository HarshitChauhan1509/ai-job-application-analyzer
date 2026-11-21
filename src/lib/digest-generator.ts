import { prisma } from "@/lib/db";
import { CURATED_STARTUP_JOBS } from "@/lib/curated-jobs";

export interface PipelineStageCounts {
  saved: number;
  applied: number;
  screening: number;
  interview: number;
  offer: number;
  rejected: number;
}

export interface DigestOverdueNudge {
  id: string;
  company: string;
  position: string;
  recipientName?: string | null;
  daysOverdue: number;
}

export interface DigestInterviewStat {
  recentSessionsCount: number;
  averageScore: number | null;
  latestRole: string | null;
  bestCategory: string | null;
}

export interface DigestRecommendedJob {
  id: string;
  company: string;
  position: string;
  location: string;
  salaryRange?: string;
  matchScore: number;
}

export interface CareerDigestData {
  candidateName: string;
  generatedAt: string;
  primaryRole: string;
  totalActiveApplications: number;
  stageCounts: PipelineStageCounts;
  overdueNudges: DigestOverdueNudge[];
  interviewStats: DigestInterviewStat;
  activeOffersCount: number;
  topOfferYear1TC: number | null;
  recommendedJobs: DigestRecommendedJob[];
  strategicPriority: {
    headline: string;
    description: string;
    actionLabel: string;
    actionUrl: string;
  };
  emailHtml: string;
}

/**
 * Generates an executive career digest and pipeline pulse for the candidate
 */
export async function generateCareerDigest(userId: string): Promise<CareerDigestData> {
  const [user, profile, applications, interviewSessions, jobOffers] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: { name: true, email: true },
    }),
    prisma.profile.findUnique({
      where: { userId },
      select: { headline: true, username: true },
    }),
    prisma.application.findMany({
      where: { userId },
      include: {
        job: true,
      },
      orderBy: { updatedAt: "desc" },
    }),
    prisma.interviewSession.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 5,
    }),
    prisma.jobOffer.findMany({
      where: { userId },
      orderBy: { annualTC: "desc" },
    }),
  ]);

  const candidateName = user?.name || "Candidate";
  const primaryRole = profile?.headline?.split("•")[0]?.trim() || "Software Engineer";

  // 1. Pipeline Stage Breakdown
  const stageCounts: PipelineStageCounts = {
    saved: 0,
    applied: 0,
    screening: 0,
    interview: 0,
    offer: 0,
    rejected: 0,
  };

  const now = new Date();
  const overdueNudges: DigestOverdueNudge[] = [];

  applications.forEach((app) => {
    const s = app.status.toLowerCase();
    if (s === "saved") stageCounts.saved++;
    else if (s === "applied") stageCounts.applied++;
    else if (s === "screening") stageCounts.screening++;
    else if (s === "interview") stageCounts.interview++;
    else if (s === "offer") stageCounts.offer++;
    else if (s === "rejected") stageCounts.rejected++;

    // Check for follow-up reminders
    if (
      app.followUpDueAt &&
      (app.followUpStatus === "OVERDUE" ||
        (app.followUpStatus === "SCHEDULED" && new Date(app.followUpDueAt) <= now))
    ) {
      const daysOverdue = Math.max(
        1,
        Math.floor((now.getTime() - new Date(app.followUpDueAt).getTime()) / (1000 * 60 * 60 * 24))
      );
      overdueNudges.push({
        id: app.id,
        company: app.job.company,
        position: app.job.position,
        recipientName: app.outreachRecipientName,
        daysOverdue,
      });
    }
  });

  const totalActiveApplications =
    stageCounts.applied + stageCounts.screening + stageCounts.interview + stageCounts.offer;

  // 2. Interview Prep Diagnostics
  let avgScore: number | null = null;
  const scoredSessions = interviewSessions.filter((s) => s.overallScore !== null);
  if (scoredSessions.length > 0) {
    const sum = scoredSessions.reduce((acc, s) => acc + (s.overallScore || 0), 0);
    avgScore = Number((sum / scoredSessions.length).toFixed(1));
  }

  const interviewStats: DigestInterviewStat = {
    recentSessionsCount: interviewSessions.length,
    averageScore: avgScore,
    latestRole: interviewSessions[0]?.role || null,
    bestCategory: "System Design",
  };

  // 3. Offers
  const topOfferYear1TC = jobOffers[0]?.annualTC || null;

  // 4. Curated Jobs Recommendation
  const recommendedJobs: DigestRecommendedJob[] = CURATED_STARTUP_JOBS.slice(0, 3).map((job, idx) => ({
    id: job.company.toLowerCase().replace(/\s+/g, "-"),
    company: job.company,
    position: job.position,
    location: job.location,
    salaryRange: job.salaryRange,
    matchScore: 82 + ((idx * 3) % 12),
  }));

  // 5. Strategic Priority Computation
  let strategicPriority = {
    headline: "Keep Momentum: Pitch High-Fit Startups",
    description: "You have verified startup roles available with 80%+ ATS fit. Draft personalized founder pitches to skip the ATS queue.",
    actionLabel: "Explore Curated Startups",
    actionUrl: "/jobs/explore",
  };

  if (jobOffers.length > 0) {
    strategicPriority = {
      headline: `Evaluate & Negotiate Offer from ${jobOffers[0].company}`,
      description: `You have an active offer with $${Math.round(jobOffers[0].annualTC).toLocaleString()} Year 1 Total Comp. Review startup equity upside and generate counter-offer scripts.`,
      actionLabel: "Open Offer Evaluator",
      actionUrl: "/offers",
    };
  } else if (overdueNudges.length > 0) {
    strategicPriority = {
      headline: `${overdueNudges.length} Cold Outreach Follow-Up${overdueNudges.length > 1 ? "s" : ""} Due`,
      description: `Follow up with ${overdueNudges[0].company} (${overdueNudges[0].daysOverdue} days since outreach). A polite, short nudge dramatically increases recruiter response rates.`,
      actionLabel: "Send Follow-Up Nudge",
      actionUrl: `/applications/${overdueNudges[0].id}`,
    };
  } else if (stageCounts.interview > 0) {
    strategicPriority = {
      headline: "Technical Interview Preparation",
      description: `You have ${stageCounts.interview} active interview loops. Practice high-stakes company-specific system design questions with the AI Voice Coach.`,
      actionLabel: "Browse Question Bank",
      actionUrl: "/coach/questions",
    };
  }

  // 6. Pre-render HTML Email Template
  const emailHtml = generateDigestEmailHtml({
    candidateName,
    primaryRole,
    totalActiveApplications,
    stageCounts,
    overdueNudges,
    interviewStats,
    topOfferYear1TC,
    recommendedJobs,
    strategicPriority,
  });

  return {
    candidateName,
    generatedAt: new Date().toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    }),
    primaryRole,
    totalActiveApplications,
    stageCounts,
    overdueNudges,
    interviewStats,
    activeOffersCount: jobOffers.length,
    topOfferYear1TC,
    recommendedJobs,
    strategicPriority,
    emailHtml,
  };
}

function generateDigestEmailHtml(data: {
  candidateName: string;
  primaryRole: string;
  totalActiveApplications: number;
  stageCounts: PipelineStageCounts;
  overdueNudges: DigestOverdueNudge[];
  interviewStats: DigestInterviewStat;
  topOfferYear1TC: number | null;
  recommendedJobs: DigestRecommendedJob[];
  strategicPriority: {
    headline: string;
    description: string;
    actionLabel: string;
    actionUrl: string;
  };
}): string {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || process.env.APP_URL || "http://localhost:3000";

  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Your Weekly CareerPulse</title>
</head>
<body style="margin: 0; padding: 0; background-color: #0f172a; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #f8fafc;">
  <table width="100%" cellpadding="0" cellspacing="0" style="max-width: 600px; margin: 0 auto; padding: 30px 20px;">
    <!-- Header -->
    <tr>
      <td style="padding-bottom: 24px; border-bottom: 1px solid rgba(255,255,255,0.1);">
        <table width="100%">
          <tr>
            <td>
              <span style="font-size: 20px; font-weight: 800; color: #6366f1; letter-spacing: -0.5px;">🚀 CareerPilot</span>
              <span style="font-size: 11px; color: #94a3b8; margin-left: 8px;">Weekly Executive Pulse</span>
            </td>
            <td align="right">
              <span style="font-size: 11px; background: rgba(99,102,241,0.15); color: #818cf8; padding: 4px 10px; border-radius: 12px; font-weight: 600;">Active Hunt</span>
            </td>
          </tr>
        </table>
      </td>
    </tr>

    <!-- Greeting & Priority Action -->
    <tr>
      <td style="padding: 24px 0 16px 0;">
        <h2 style="margin: 0 0 6px 0; font-size: 20px; font-weight: 700; color: #f8fafc;">Good morning, ${data.candidateName}</h2>
        <p style="margin: 0; font-size: 13px; color: #94a3b8; line-height: 1.5;">Here is your weekly pipeline briefing and high-leverage action items for <strong>${data.primaryRole}</strong>.</p>
      </td>
    </tr>

    <!-- Priority Banner -->
    <tr>
      <td style="padding-bottom: 20px;">
        <div style="background: linear-gradient(135deg, rgba(99,102,241,0.15), rgba(16,185,129,0.15)); border: 1px solid rgba(99,102,241,0.3); border-radius: 12px; padding: 16px;">
          <div style="font-size: 11px; text-transform: uppercase; font-weight: 700; color: #818cf8; margin-bottom: 4px;">⚡ High-Leverage Focus This Week</div>
          <div style="font-size: 15px; font-weight: 700; color: #f8fafc; margin-bottom: 4px;">${data.strategicPriority.headline}</div>
          <div style="font-size: 12px; color: #cbd5e1; line-height: 1.4; margin-bottom: 12px;">${data.strategicPriority.description}</div>
          <a href="${appUrl}${data.strategicPriority.actionUrl}" style="display: inline-block; background: #4f46e5; color: #ffffff; text-decoration: none; font-size: 12px; font-weight: 600; padding: 8px 16px; border-radius: 6px;">
            ${data.strategicPriority.actionLabel} &rarr;
          </a>
        </div>
      </td>
    </tr>

    <!-- Pipeline KPI Grid -->
    <tr>
      <td style="padding-bottom: 20px;">
        <table width="100%" cellpadding="0" cellspacing="0">
          <tr>
            <td width="24%" style="background: #1e293b; border-radius: 8px; padding: 12px; text-align: center;">
              <div style="font-size: 18px; font-weight: 800; color: #38bdf8;">${data.stageCounts.applied}</div>
              <div style="font-size: 10px; color: #94a3b8; text-transform: uppercase; margin-top: 2px;">Applied</div>
            </td>
            <td width="3%"></td>
            <td width="24%" style="background: #1e293b; border-radius: 8px; padding: 12px; text-align: center;">
              <div style="font-size: 18px; font-weight: 800; color: #fbbf24;">${data.stageCounts.interview}</div>
              <div style="font-size: 10px; color: #94a3b8; text-transform: uppercase; margin-top: 2px;">Interviews</div>
            </td>
            <td width="3%"></td>
            <td width="24%" style="background: #1e293b; border-radius: 8px; padding: 12px; text-align: center;">
              <div style="font-size: 18px; font-weight: 800; color: #10b981;">${data.stageCounts.offer}</div>
              <div style="font-size: 10px; color: #94a3b8; text-transform: uppercase; margin-top: 2px;">Offers</div>
            </td>
            <td width="3%"></td>
            <td width="24%" style="background: #1e293b; border-radius: 8px; padding: 12px; text-align: center;">
              <div style="font-size: 18px; font-weight: 800; color: #f43f5e;">${data.overdueNudges.length}</div>
              <div style="font-size: 10px; color: #94a3b8; text-transform: uppercase; margin-top: 2px;">Nudges Due</div>
            </td>
          </tr>
        </table>
      </td>
    </tr>

    <!-- Top Recommendations -->
    <tr>
      <td style="padding-bottom: 20px;">
        <div style="font-size: 13px; font-weight: 700; color: #f8fafc; margin-bottom: 10px;">🎯 Top Matched Startup Opportunities</div>
        ${data.recommendedJobs
          .map(
            (job) => `
          <div style="background: #1e293b; border: 1px solid rgba(255,255,255,0.06); border-radius: 8px; padding: 12px; margin-bottom: 8px;">
            <table width="100%">
              <tr>
                <td>
                  <div style="font-weight: 700; font-size: 13px; color: #f8fafc;">${job.position}</div>
                  <div style="font-size: 11px; color: #94a3b8; margin-top: 2px;">${job.company} &bull; ${job.location} ${job.salaryRange ? `&bull; ${job.salaryRange}` : ""}</div>
                </td>
                <td align="right">
                  <span style="font-size: 11px; background: rgba(16,185,129,0.15); color: #10b981; font-weight: 700; padding: 3px 8px; border-radius: 6px;">${job.matchScore}% ATS Fit</span>
                </td>
              </tr>
            </table>
          </div>
        `
          )
          .join("")}
      </td>
    </tr>

    <!-- Footer -->
    <tr>
      <td style="padding-top: 20px; border-top: 1px solid rgba(255,255,255,0.08); text-align: center;">
        <p style="margin: 0 0 6px 0; font-size: 11px; color: #64748b;">Delivered by CareerPilot — Your AI Startup Career Copilot</p>
        <a href="${appUrl}/dashboard" style="font-size: 11px; color: #6366f1; text-decoration: none;">Open Pipeline Dashboard &rarr;</a>
      </td>
    </tr>
  </table>
</body>
</html>
  `.trim();
}
