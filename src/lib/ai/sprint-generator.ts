/**
 * AI Weekly Search Sprint & Execution Velocity Coach Engine
 *
 * Computes real 7-day execution leading indicators across Applications, Warm Networking,
 * Technical/Interview Practice, and Proof Artifacts, then diagnoses pacing bottlenecks
 * and prescribes top high-ROI actions tied directly into CareerPilot tools.
 */

import { openai } from "./client";

export type SprintFocusTheme =
  | "BALANCED_STAFF"
  | "WARM_NETWORK_PUSH"
  | "INTERVIEW_LOOP_PREP"
  | "CLOSING_OFFERS";

export interface SprintCommitmentItem {
  id: string;
  title: string;
  done: boolean;
  actionUrl?: string;
}

export const SPRINT_THEMES: {
  value: SprintFocusTheme;
  label: string;
  description: string;
  recommendedTargets: {
    targetApps: number;
    targetOutreach: number;
    targetPractice: number;
    targetArtifacts: number;
  };
  defaultCommitments: SprintCommitmentItem[];
}[] = [
  {
    value: "BALANCED_STAFF",
    label: "Balanced Staff Search",
    description: "Steady warm referrals, targeted apps, drills & proof",
    recommendedTargets: {
      targetApps: 4,
      targetOutreach: 5,
      targetPractice: 3,
      targetArtifacts: 2,
    },
    defaultCommitments: [
      {
        id: "c-1",
        title: "Reach out to 3+ warm contacts from Target Company Radar orgs",
        done: false,
        actionUrl: "/network",
      },
      {
        id: "c-2",
        title: "Polish 1 quantized STAR Story & sync across 7 leadership pillars",
        done: false,
        actionUrl: "/coach/stories",
      },
      {
        id: "c-3",
        title: "Complete 2 timed Tech Screen Debugging Drills",
        done: false,
        actionUrl: "/coach/drills",
      },
      {
        id: "c-4",
        title: "Tailor resume bullets before applying to any Tier-1 role",
        done: false,
        actionUrl: "/resumes",
      },
    ],
  },
  {
    value: "WARM_NETWORK_PUSH",
    label: "Backchannel & Referral Blitz",
    description: "Heavy warm outreach, Radar targets & founder notes",
    recommendedTargets: {
      targetApps: 3,
      targetOutreach: 10,
      targetPractice: 2,
      targetArtifacts: 2,
    },
    defaultCommitments: [
      {
        id: "c-1",
        title: "Seed & verify top Tier-1 companies on Dream Radar",
        done: false,
        actionUrl: "/radar",
      },
      {
        id: "c-2",
        title: "Publish at least 1 RFC Engineering Case Study live to portfolio",
        done: false,
        actionUrl: "/studies",
      },
      {
        id: "c-3",
        title: "Follow up on all overdue active outreach threads",
        done: false,
        actionUrl: "/network",
      },
    ],
  },
  {
    value: "INTERVIEW_LOOP_PREP",
    label: "Active Loop Conversion",
    description: "Zero-collision panel mapping, drills & screen pitches",
    recommendedTargets: {
      targetApps: 1,
      targetOutreach: 2,
      targetPractice: 5,
      targetArtifacts: 2,
    },
    defaultCommitments: [
      {
        id: "c-1",
        title: "Map every upcoming onsite panelist inside Interview Loop Strategist",
        done: false,
        actionUrl: "/coach/loop",
      },
      {
        id: "c-2",
        title: "Rehearse 45s/90s/3m Screen Pitch & Comp Deflection scripts",
        done: false,
        actionUrl: "/coach/pitches",
      },
      {
        id: "c-3",
        title: "Log Post-Round Debrief within 2 hours of every interview",
        done: false,
        actionUrl: "/applications",
      },
    ],
  },
  {
    value: "CLOSING_OFFERS",
    label: "Offer Close & Ramp-Up",
    description: "Multi-offer comparison, referees & 90-day onboarding",
    recommendedTargets: {
      targetApps: 0,
      targetOutreach: 3,
      targetPractice: 1,
      targetArtifacts: 2,
    },
    defaultCommitments: [
      {
        id: "c-1",
        title: "Run 4-Yr 0.25x/1x/3x Equity Comparator on competing offers",
        done: false,
        actionUrl: "/offers/compare",
      },
      {
        id: "c-2",
        title: "Brief 3 calibrated Referees with tailored role cheat sheets",
        done: false,
        actionUrl: "/references",
      },
      {
        id: "c-3",
        title: "Generate Week-1 30-60-90 Day Ramp-Up Playbook for top offer",
        done: false,
        actionUrl: "/onboarding",
      },
    ],
  },
];

export interface SprintActualMetrics {
  actualApps: number;
  actualOutreach: number;
  actualPractice: number;
  actualArtifacts: number;
  overdueFollowUps: number;
  activeInterviewsCount: number;
  watchedTier1Count: number;
}

export interface SprintNextAction {
  title: string;
  reason: string;
  actionUrl: string;
}

export interface SprintRetroVerdict {
  velocityScore: number;
  pacingStatus: string;
  diagnosisSummary: string;
  highRoiNextActions: SprintNextAction[];
  bottleneckAlert: string;
  nextWeekTargets: {
    targetApps: number;
    targetOutreach: number;
    targetPractice: number;
    targetArtifacts: number;
  };
}

export interface GenerateSprintRetroInput {
  weekLabel: string;
  focusTheme: SprintFocusTheme;
  targets: {
    targetApps: number;
    targetOutreach: number;
    targetPractice: number;
    targetArtifacts: number;
  };
  actuals: SprintActualMetrics;
  commitmentsCompleted: number;
  commitmentsTotal: number;
}

function ratioPct(actual: number, target: number): number {
  if (target <= 0) return 1;
  return Math.min(1.15, actual / target);
}

function buildHeuristicSprintRetro(
  input: GenerateSprintRetroInput
): SprintRetroVerdict {
  const weightedProgress =
    (ratioPct(input.actuals.actualApps, input.targets.targetApps) +
      ratioPct(input.actuals.actualOutreach, input.targets.targetOutreach) +
      ratioPct(input.actuals.actualPractice, input.targets.targetPractice) +
      ratioPct(input.actuals.actualArtifacts, input.targets.targetArtifacts)) /
    4;

  const commitmentFactor =
    input.commitmentsTotal > 0
      ? input.commitmentsCompleted / input.commitmentsTotal
      : 0.7;

  const velocityScore = Math.max(
    18,
    Math.min(100, Math.round(weightedProgress * 75 + commitmentFactor * 25))
  );

  const pacingStatus =
    velocityScore >= 80
      ? "Ahead of Pace (High-Signal Execution)"
      : velocityScore >= 55
        ? "On Track — Sharpen Leading Ratio"
        : "Under-Paced — Shift to Warm Leverage";

  const highRoiNextActions: SprintNextAction[] = [];

  if (input.actuals.overdueFollowUps > 0) {
    highRoiNextActions.push({
      title: `Clear ${input.actuals.overdueFollowUps} overdue application follow-up nudge(s)`,
      reason: "Resurfacing warm threads converts 3x better than cold ATS submissions.",
      actionUrl: "/applications",
    });
  }

  if (input.actuals.actualOutreach < input.targets.targetOutreach) {
    highRoiNextActions.push({
      title: "Send 2-3 warm intro notes targeting Tier-1 Radar companies",
      reason: `Warm outreach (${input.actuals.actualOutreach}/${input.targets.targetOutreach}) is currently trailing weekly sprint quota.`,
      actionUrl: "/network",
    });
  }

  if (input.actuals.actualPractice < input.targets.targetPractice) {
    highRoiNextActions.push({
      title: "Run 1 timed Technical Screen Debugging Drill or Loop simulation",
      reason: `Practice volume (${input.actuals.actualPractice}/${input.targets.targetPractice}) prevents avoidable screen misses.`,
      actionUrl: "/coach/drills",
    });
  }

  if (highRoiNextActions.length < 3) {
    highRoiNextActions.push({
      title: "Publish or refine a Staff Case Study / STAR Story proof asset",
      reason: "Strong published proof links lift cold founder reply rates sharply.",
      actionUrl: "/studies",
    });
  }

  const bottleneckAlert =
    input.actuals.actualApps > 5 && input.actuals.actualOutreach === 0
      ? "Spray-and-Pray Trap: Heavy cold applications with 0 warm referrals logged—rebalance toward /network intros."
      : input.actuals.activeInterviewsCount > 0 && input.actuals.actualPractice === 0
        ? "Interview Risk: Active interview loops in flight with 0 recent drills/practice logged this sprint."
        : input.actuals.overdueFollowUps > 2
          ? "Pipeline Decay: Multiple overdue follow-ups need immediate triage before adding new cold roles."
          : "Healthy execution balance across discovery, warm intros, and interview prep.";

  return {
    velocityScore,
    pacingStatus,
    diagnosisSummary: `For ${input.weekLabel} (${input.focusTheme.replace(/_/g, " ")}), your overall sprint velocity sits at ${velocityScore}/100 across ${input.actuals.actualApps} applications, ${input.actuals.actualOutreach} warm outreach contacts, ${input.actuals.actualPractice} practice drills/sessions, and ${input.actuals.actualArtifacts} tailored/proof artifacts.`,
    highRoiNextActions: highRoiNextActions.slice(0, 3),
    bottleneckAlert,
    nextWeekTargets: {
      targetApps: Math.max(1, input.targets.targetApps),
      targetOutreach:
        input.actuals.actualOutreach >= input.targets.targetOutreach
          ? input.targets.targetOutreach + 1
          : input.targets.targetOutreach,
      targetPractice:
        input.actuals.activeInterviewsCount > 0
          ? Math.max(3, input.targets.targetPractice)
          : input.targets.targetPractice,
      targetArtifacts: input.targets.targetArtifacts,
    },
  };
}

/**
 * Generates an executive AI Weekly Sprint Retro & Velocity Coaching Verdict.
 */
export async function generateSprintCoachingRetro(
  input: GenerateSprintRetroInput
): Promise<SprintRetroVerdict> {
  const baseline = buildHeuristicSprintRetro(input);

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey || apiKey === "dummy-key-for-build") {
    return baseline;
  }

  try {
    const prompt = `Diagnose this candidate's weekly job search execution sprint and calibrate highest-ROI moves for the rest of the week / next sprint.

Week: ${input.weekLabel} | Theme: ${input.focusTheme}
Computed Baseline Velocity Score: ${baseline.velocityScore}/100
Targets vs 7-Day Actuals:
- Applications: ${input.actuals.actualApps} / ${input.targets.targetApps}
- Warm Outreach Contacts: ${input.actuals.actualOutreach} / ${input.targets.targetOutreach}
- Technical Drills & Coaching Practice: ${input.actuals.actualPractice} / ${input.targets.targetPractice}
- Stories / Case Studies / Tailored Resumes: ${input.actuals.actualArtifacts} / ${input.targets.targetArtifacts}
- Custom Commitments Checked: ${input.commitmentsCompleted} / ${input.commitmentsTotal}
Live Pipeline Signals:
- Active Interviews: ${input.actuals.activeInterviewsCount}
- Overdue Follow-Ups: ${input.actuals.overdueFollowUps}
- Tier-1 Dream Companies Watched: ${input.actuals.watchedTier1Count}

Return strict JSON matching:
{
  "velocityScore": ${baseline.velocityScore},
  "pacingStatus": "short 3-6 word status",
  "diagnosisSummary": "2-3 direct executive sentences analyzing leading indicators and ratio quality",
  "highRoiNextActions": [
    { "title": "specific action", "reason": "short ROI reason", "actionUrl": "/network" }
  ],
  "bottleneckAlert": "1 crisp warning or green signal regarding cold vs warm ratio / interview readiness",
  "nextWeekTargets": {
    "targetApps": 4,
    "targetOutreach": 6,
    "targetPractice": 3,
    "targetArtifacts": 2
  }
}
Allowed actionUrl routes: "/applications", "/radar", "/network", "/coach/drills", "/coach/stories", "/coach/loop", "/coach/pitches", "/studies", "/resumes", "/offers/compare".`;

    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "system",
          content:
            "You are an executive Staff+ job search accountability coach focused on leading indicators over vanity metrics. Always return strict valid JSON.",
        },
        { role: "user", content: prompt },
      ],
      response_format: { type: "json_object" },
      temperature: 0.35,
    });

    const raw = completion.choices[0]?.message?.content;
    if (!raw) return baseline;

    const parsed = JSON.parse(raw) as Partial<SprintRetroVerdict>;

    return {
      velocityScore:
        typeof parsed.velocityScore === "number"
          ? Math.max(10, Math.min(100, Math.round(parsed.velocityScore)))
          : baseline.velocityScore,
      pacingStatus: parsed.pacingStatus?.trim() || baseline.pacingStatus,
      diagnosisSummary: parsed.diagnosisSummary?.trim() || baseline.diagnosisSummary,
      highRoiNextActions:
        Array.isArray(parsed.highRoiNextActions) &&
        parsed.highRoiNextActions.length > 0
          ? parsed.highRoiNextActions.slice(0, 3)
          : baseline.highRoiNextActions,
      bottleneckAlert: parsed.bottleneckAlert?.trim() || baseline.bottleneckAlert,
      nextWeekTargets:
        parsed.nextWeekTargets &&
        typeof parsed.nextWeekTargets.targetApps === "number"
          ? parsed.nextWeekTargets
          : baseline.nextWeekTargets,
    };
  } catch (error) {
    console.warn("[sprint-generator] Falling back to heuristic sprint retro:", error);
    return baseline;
  }
}
