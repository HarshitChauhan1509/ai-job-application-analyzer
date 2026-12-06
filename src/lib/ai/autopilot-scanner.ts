/**
 * Daily Autopilot Signal Scanner & AI Battle Plan Engine
 * 
 * Scans the candidate's live pipeline across PostgreSQL models (Applications, Debriefs,
 * Warm Referrals, Job Offers) to surface high-signal, time-sensitive actions and synthesize
 * an executive daily battle plan.
 */

import { prisma } from "@/lib/db";
import { openai } from "./client";

export type SignalPriority = "URGENT" | "HIGH" | "MEDIUM" | "LOW";
export type TaskCategory =
  | "THANK_YOU"
  | "FOLLOW_UP"
  | "INTERVIEW_PREP"
  | "REFERRAL"
  | "OFFER"
  | "APPLICATION"
  | "CUSTOM";

export interface AutopilotSignalItem {
  id: string;
  title: string;
  description: string;
  priority: SignalPriority;
  category: TaskCategory;
  actionUrl: string;
  actionLabel: string;
  applicationId?: string | null;
  badgeText: string;
}

export interface PipelineTelemetrySummary {
  savedCount: number;
  appliedCount: number;
  interviewCount: number;
  offerCount: number;
  pendingThankYous: number;
  overdueFollowUps: number;
  warmContactsWaiting: number;
}

export interface DailyBattlePlanResult {
  executiveBrief: string;
  focusTheme: string;
  recommendedTasks: Array<{
    title: string;
    description: string;
    priority: SignalPriority;
    category: TaskCategory;
    actionUrl: string;
    applicationId?: string | null;
  }>;
}

/**
 * Queries live user records across tables and produces sorted, prioritized action signals.
 */
export async function scanUserCareerSignals(userId: string): Promise<{
  signals: AutopilotSignalItem[];
  telemetry: PipelineTelemetrySummary;
}> {
  const now = new Date();
  const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

  const [applications, pendingDebriefs, warmContacts, evaluatingOffers, recentRejections] = await Promise.all([
    prisma.application.findMany({
      where: {
        userId,
        status: { notIn: ["REJECTED"] },
      },
      include: {
        job: { select: { company: true, position: true } },
        _count: {
          select: {
            interviewDebriefs: true,
            applicationEssays: true,
            networkContacts: true,
            referenceContacts: true,
          },
        },
      },
      orderBy: { updatedAt: "desc" },
      take: 40,
    }),
    prisma.interviewDebrief.findMany({
      where: {
        userId,
        status: "ANALYZED", // Analyzed but thank-you note not yet marked sent
      },
      orderBy: { createdAt: "desc" },
      take: 10,
    }),
    prisma.networkContact.findMany({
      where: {
        userId,
        status: "IDENTIFIED",
      },
      orderBy: [{ warmthScore: "desc" }, { updatedAt: "desc" }],
      take: 10,
    }),
    prisma.jobOffer.findMany({
      where: {
        userId,
        status: "EVALUATING",
      },
      orderBy: { createdAt: "desc" },
      take: 5,
    }),
    prisma.application.findMany({
      where: {
        userId,
        status: "REJECTED",
        rejectionPostMortems: { none: {} },
      },
      include: {
        job: { select: { company: true, position: true } },
      },
      orderBy: { updatedAt: "desc" },
      take: 3,
    }),
  ]);

  const signals: AutopilotSignalItem[] = [];
  let overdueFollowUps = 0;

  // 1. URGENT: Pending Post-Interview Thank-You Emails
  for (const debrief of pendingDebriefs) {
    signals.push({
      id: `sig-thankyou-${debrief.id}`,
      title: `Send post-round Thank-You to ${debrief.company}`,
      description: `You logged your "${debrief.roundName}" debrief (${debrief.overallScore ?? "—"}/100) for ${debrief.role}. Dispatching within 24h boosts committee alignment.`,
      priority: "URGENT",
      category: "THANK_YOU",
      actionUrl: debrief.applicationId ? `/applications/${debrief.applicationId}` : `/applications`,
      actionLabel: "Open & Send Note",
      applicationId: debrief.applicationId,
      badgeText: "24h Window",
    });
  }

  // 2. URGENT / HIGH: Offers Under Evaluation
  for (const offer of evaluatingOffers) {
    const deadlineText = offer.deadline
      ? `Decision deadline: ${offer.deadline.toLocaleDateString()}.`
      : "Model equity upside & counter-offer script before negotiating.";
    signals.push({
      id: `sig-offer-${offer.id}`,
      title: `Evaluate & Counter ${offer.company} Offer ($${Math.round(offer.annualTC / 1000)}k TC)`,
      description: `${offer.role}. ${deadlineText}`,
      priority: "URGENT",
      category: "OFFER",
      actionUrl: "/offers",
      actionLabel: "Open Offer Studio",
      badgeText: "Offer Active",
    });
  }

  // 3. URGENT / HIGH: Follow-up Nudges Due or Stale Applications
  for (const app of applications) {
    const isDueFollowUp =
      app.followUpStatus === "OVERDUE" ||
      (app.followUpDueAt && app.followUpDueAt <= now && app.followUpStatus !== "COMPLETED");

    const isStaleApplied =
      (app.status === "APPLIED" || app.status === "SCREENING") && app.updatedAt <= sevenDaysAgo;

    if (isDueFollowUp || isStaleApplied) {
      overdueFollowUps++;
      signals.push({
        id: `sig-followup-${app.id}`,
        title: `Follow up with ${app.job.company} — ${app.job.position}`,
        description: isDueFollowUp
          ? `Scheduled follow-up nudge is due. Send a concise value-add bump via Gmail or Sequence.`
          : `Application has been in ${app.status} for 7+ days without movement. Ping hiring lead directly.`,
        priority: isDueFollowUp ? "URGENT" : "HIGH",
        category: "FOLLOW_UP",
        actionUrl: `/applications/${app.id}`,
        actionLabel: "Send Bump",
        applicationId: app.id,
        badgeText: isDueFollowUp ? "Overdue Nudge" : "Stale 7d+",
      });
    }
  }

  // 4. HIGH: Active Interviews Needing Prep / Company Intel
  for (const app of applications.filter((a) => a.status === "INTERVIEW" || a.status === "SCREENING")) {
    if (app._count.interviewDebriefs === 0) {
      signals.push({
        id: `sig-interview-${app.id}`,
        title: `Prep & Decode Loop for ${app.job.company} (${app.status})`,
        description: `Review ${app.job.company}'s interview stage breakdown, run a voice mock session, or log notes for ${app.job.position}.`,
        priority: "HIGH",
        category: "INTERVIEW_PREP",
        actionUrl: `/applications/${app.id}`,
        actionLabel: "Open Prep Workspace",
        applicationId: app.id,
        badgeText: "Interview Stage",
      });
    }
  }

  // 5. HIGH / MEDIUM: High-Warmth Contacts Waiting for First Outreach
  for (const contact of warmContacts) {
    if (contact.warmthScore >= 3) {
      signals.push({
        id: `sig-referral-${contact.id}`,
        title: `Activate warm referral: ${contact.name} @ ${contact.company}`,
        description: `${contact.role} (${contact.warmthScore}/5 warmth). Send a low-friction referral email + forwardable blurb.`,
        priority: contact.warmthScore >= 4 ? "HIGH" : "MEDIUM",
        category: "REFERRAL",
        actionUrl: `/network?company=${encodeURIComponent(contact.company)}`,
        actionLabel: "Draft Referral Ask",
        applicationId: contact.applicationId,
        badgeText: `Warmth ${contact.warmthScore}/5`,
      });
    }
  }

  // 6. HIGH: Offer Stage Applications Without Briefed References
  for (const app of applications.filter((a) => a.status === "OFFER")) {
    if (app._count.referenceContacts === 0) {
      signals.push({
        id: `sig-ref-${app.id}`,
        title: `Prep 2–3 References for ${app.job.company} Final Verification`,
        description: `Send consent asks and 1-page Prep Briefs to former managers/leads before ${app.job.company}'s reference check kicks off.`,
        priority: "HIGH",
        category: "OFFER",
        actionUrl: `/references?company=${encodeURIComponent(app.job.company)}&applicationId=${app.id}`,
        actionLabel: "Open Reference Vault",
        applicationId: app.id,
        badgeText: "Reference Check",
      });
    }
  }

  // 7. MEDIUM: Saved Jobs Ready for Essays & Outreach Launch
  for (const app of applications.filter((a) => a.status === "SAVED").slice(0, 4)) {
    const needsEssays = app._count.applicationEssays === 0;
    const needsReferral = app._count.networkContacts === 0;
    if (needsEssays || needsReferral) {
      signals.push({
        id: `sig-saved-${app.id}`,
        title: `Convert Saved Role: ${app.job.position} @ ${app.job.company}`,
        description: `Generate a 3-in-1 Cover Letter pack, find a warm referral, or send a direct founder pitch to submit today.`,
        priority: "MEDIUM",
        category: "APPLICATION",
        actionUrl: `/applications/${app.id}`,
        actionLabel: "Launch Application",
        applicationId: app.id,
        badgeText: "Ready to Apply",
      });
    }
  }

  // 8. MEDIUM: Rejected Applications Without Post-Mortem & Keep-Warm Logged
  for (const rejApp of recentRejections) {
    signals.push({
      id: `sig-rej-${rejApp.id}`,
      title: `Run Post-Mortem & Keep-Warm for ${rejApp.job.company}`,
      description: `Diagnose drop-off signals, set 3–6 month cooldown date, and send a calibration feedback ask for ${rejApp.job.position}.`,
      priority: "MEDIUM",
      category: "FOLLOW_UP",
      actionUrl: `/applications/${rejApp.id}`,
      actionLabel: "Run Post-Mortem",
      applicationId: rejApp.id,
      badgeText: "Pipeline Recovery",
    });
  }

  // Sort by priority rank
  const priorityOrder: Record<SignalPriority, number> = {
    URGENT: 0,
    HIGH: 1,
    MEDIUM: 2,
    LOW: 3,
  };
  signals.sort((a, b) => priorityOrder[a.priority] - priorityOrder[b.priority]);

  const telemetry: PipelineTelemetrySummary = {
    savedCount: applications.filter((a) => a.status === "SAVED").length,
    appliedCount: applications.filter((a) => a.status === "APPLIED" || a.status === "SCREENING").length,
    interviewCount: applications.filter((a) => a.status === "INTERVIEW").length,
    offerCount: evaluatingOffers.length,
    pendingThankYous: pendingDebriefs.length,
    overdueFollowUps,
    warmContactsWaiting: warmContacts.length,
  };

  return { signals: signals.slice(0, 12), telemetry };
}

/**
 * Generates a concise AI Daily Battle Plan & Top-3 execution moves from live pipeline telemetry.
 */
export async function generateDailyBattlePlan(params: {
  candidateName?: string;
  signals: AutopilotSignalItem[];
  telemetry: PipelineTelemetrySummary;
}): Promise<DailyBattlePlanResult> {
  const { signals, telemetry, candidateName } = params;

  if (process.env.OPENAI_API_KEY && signals.length > 0) {
    try {
      const response = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [
          {
            role: "system",
            content: `You are an elite Executive Career Autopilot Strategist.
Given a candidate's live job search telemetry and detected action signals, write:
1. "focusTheme": A punchy 3-6 word strategic theme for today (e.g. "Close Late-Stage Loops & Referrals").
2. "executiveBrief": A sharp 2-3 sentence briefing explaining today's highest-ROI career leverage.
3. "recommendedTasks": Exactly 3 concrete, actionable tasks ordered from highest to lowest impact, grounded in the real signals provided (preserving exact actionUrl and applicationId if available).

Respond ONLY with valid JSON:
{
  "focusTheme": "string",
  "executiveBrief": "string",
  "recommendedTasks": [
    {
      "title": "string",
      "description": "string",
      "priority": "URGENT",
      "category": "THANK_YOU",
      "actionUrl": "string",
      "applicationId": null
    }
  ]
}`,
          },
          {
            role: "user",
            content: `Candidate: ${candidateName || "Candidate"}
Pipeline Telemetry:
- Saved: ${telemetry.savedCount}, Applied/Screening: ${telemetry.appliedCount}, Interviews: ${telemetry.interviewCount}, Active Offers: ${telemetry.offerCount}
- Pending Thank-Yous: ${telemetry.pendingThankYous}, Overdue/Stale Follow-ups: ${telemetry.overdueFollowUps}, Warm Contacts Waiting: ${telemetry.warmContactsWaiting}

Top Live Signals:
${signals
  .slice(0, 8)
  .map(
    (s, i) =>
      `${i + 1}. [${s.priority}] (${s.category}) ${s.title} — ${s.description} | actionUrl=${s.actionUrl} | applicationId=${
        s.applicationId || "null"
      }`
  )
  .join("\n")}`,
          },
        ],
        response_format: { type: "json_object" },
        temperature: 0.3,
      });

      const content = response.choices[0]?.message?.content;
      if (content) {
        const parsed = JSON.parse(content) as DailyBattlePlanResult;
        if (parsed.recommendedTasks && parsed.recommendedTasks.length > 0) {
          return parsed;
        }
      }
    } catch (error) {
      console.warn("OpenAI daily battle plan synthesis failed, falling back to heuristic planner:", error);
    }
  }

  return generateHeuristicBattlePlan(signals, telemetry);
}

function generateHeuristicBattlePlan(
  signals: AutopilotSignalItem[],
  telemetry: PipelineTelemetrySummary
): DailyBattlePlanResult {
  if (signals.length > 0) {
    const topThree = signals.slice(0, 3).map((s) => ({
      title: s.title,
      description: s.description,
      priority: s.priority,
      category: s.category,
      actionUrl: s.actionUrl,
      applicationId: s.applicationId ?? null,
    }));

    const focusTheme =
      telemetry.pendingThankYous > 0 || telemetry.offerCount > 0
        ? "Close High-Leverage Active Loops"
        : telemetry.warmContactsWaiting > 0
        ? "Activate Warm Referrals & Follow-Ups"
        : "Accelerate Pipeline Conversion Velocity";

    const executiveBrief = `Today's priority is converting momentum already inside your funnel: you have ${
      telemetry.interviewCount
    } active interview loop(s), ${telemetry.overdueFollowUps} follow-up(s) ripe for a nudge, and ${
      telemetry.warmContactsWaiting
    } warm connection(s) ready to activate. Knock out these top ${topThree.length} moves before browsing new job boards.`;

    return {
      focusTheme,
      executiveBrief,
      recommendedTasks: topThree,
    };
  }

  return {
    focusTheme: "Build Fresh Top-of-Funnel Pipeline",
    executiveBrief:
      "Your active queues are clear! Focus today on adding 2–3 high-conviction target roles from Curated Startups, identifying one warm alumni/colleague champion per company, and tailoring your primary proof-of-work.",
    recommendedTasks: [
      {
        title: "Explore & Clip 2 High-Signal Startup Roles",
        description: "Browse verified engineering roles with transparent salary & equity bands and add top fits to Kanban.",
        priority: "HIGH",
        category: "APPLICATION",
        actionUrl: "/jobs/explore",
        applicationId: null,
      },
      {
        title: "Add 2 Warm Contacts in Referral CRM",
        description: "Map former colleagues, alumni, or open-source peers at your dream companies to bypass cold ATS queues.",
        priority: "HIGH",
        category: "REFERRAL",
        actionUrl: "/network",
        applicationId: null,
      },
      {
        title: "Run a 15-Minute AI Voice Coach Simulation",
        description: "Keep system design and behavioral STAR sharpness warm for upcoming recruiter screens.",
        priority: "MEDIUM",
        category: "INTERVIEW_PREP",
        actionUrl: "/coach",
        applicationId: null,
      },
    ],
  };
}
