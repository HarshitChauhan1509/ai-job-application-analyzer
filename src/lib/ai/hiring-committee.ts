/**
 * AI Hiring Committee Packet & Bar-Raiser Verdict Simulator
 *
 * Synthesizes an adversarial 4-person Hiring Committee / Bar-Raiser calibration packet
 * from the candidate's live CareerPilot interview & engineering telemetry
 * (STAR stories, Technical Drills, PR Code Reviews, SEV-1 Post-Mortems, Case Studies, Mock Loops).
 */

import { openai } from "./client";

export type CommitteeTargetBar =
  | "L5_SENIOR"
  | "L6_STAFF"
  | "L7_PRINCIPAL"
  | "FOUNDING_ENGINEER";

export const COMMITTEE_TARGET_BARS: {
  value: CommitteeTargetBar;
  label: string;
  calibrationNote: string;
}[] = [
  {
    value: "L6_STAFF",
    label: "L6 Staff Engineer",
    calibrationNote: "Requires org-wide RFC influence, reliability foresight & zero uncalibrated variance",
  },
  {
    value: "FOUNDING_ENGINEER",
    label: "Founding Engineer",
    calibrationNote: "Balances extreme 0-to-1 shipping velocity with durable schema/infra instincts",
  },
  {
    value: "L5_SENIOR",
    label: "L5 Senior Engineer",
    calibrationNote: "Independent subsystem delivery, crisp PR mentorship & low-regression code quality",
  },
  {
    value: "L7_PRINCIPAL",
    label: "L7 Principal Architect",
    calibrationNote: "Multi-year technical vision, cross-org failure containment & executive clarity",
  },
];

export interface CommitteeTelemetrySnapshot {
  storiesCount: number;
  avgStoryScore: number | null;
  drillsCount: number;
  avgDrillScore: number | null;
  codeReviewsCount: number;
  avgCodeReviewScore: number | null;
  postMortemsCount: number;
  avgPostMortemScore: number | null;
  debriefsCount: number;
  avgDebriefScore: number | null;
  publishedStudiesCount: number;
}

export interface PanelistDebriefCard {
  panelistRole: string;
  vote: "STRONG_HIRE" | "HIRE" | "LEAN_HIRE" | "NO_HIRE";
  focusAxis: string;
  writtenRationale: string;
  concernFlag: string;
}

export interface CommitteeGapAction {
  priority: "BLOCKING" | "HIGH" | "MEDIUM";
  gapTitle: string;
  barRaiserNote: string;
  actionLabel: string;
  targetUrl: string;
}

export interface HiringCommitteeReport {
  confidenceScore: number;
  packetVerdict:
    | "STRONG_HIRE_AT_LEVEL"
    | "HIRE_WITH_CAVEATS"
    | "DOWNLEVEL_RISK"
    | "NO_HIRE_VARIANCE";
  executiveSummary: string;
  telemetrySnapshot: CommitteeTelemetrySnapshot;
  panelists: PanelistDebriefCard[];
  varianceRisks: string[];
  gapActions: CommitteeGapAction[];
}

function buildHeuristicCommitteePacket(params: {
  companyTarget: string;
  roleTarget: string;
  targetBar: CommitteeTargetBar;
  telemetry: CommitteeTelemetrySnapshot;
  candidateNotes?: string;
}): HiringCommitteeReport {
  const t = params.telemetry;
  const company = params.companyTarget.trim() || "Target Tech";

  const axisScores: number[] = [];
  if (typeof t.avgStoryScore === "number") axisScores.push(t.avgStoryScore);
  if (typeof t.avgDrillScore === "number") axisScores.push(t.avgDrillScore);
  if (typeof t.avgCodeReviewScore === "number") axisScores.push(t.avgCodeReviewScore);
  if (typeof t.avgPostMortemScore === "number") axisScores.push(t.avgPostMortemScore);
  if (typeof t.avgDebriefScore === "number") axisScores.push(t.avgDebriefScore);

  const avgAxis =
    axisScores.length > 0
      ? Math.round(axisScores.reduce((a, b) => a + b, 0) / axisScores.length)
      : 54;

  const missingAxes: string[] = [];
  if (t.storiesCount < 3) missingAxes.push("STAR behavioral pillar coverage");
  if (t.drillsCount === 0) missingAxes.push("Timed debugging drill evidence");
  if (t.codeReviewsCount === 0) missingAxes.push("PR review craft & mentorship evidence");
  if (t.postMortemsCount === 0) missingAxes.push("SEV-1 incident post-mortem evidence");
  if (t.publishedStudiesCount === 0) missingAxes.push("Public architectural RFC case studies");

  const coverageBonus = (5 - missingAxes.length) * 6;
  const penalty = missingAxes.length >= 3 ? 14 : 0;
  const confidenceScore = Math.max(24, Math.min(96, Math.round(avgAxis * 0.72 + coverageBonus + 8 - penalty)));

  const packetVerdict: HiringCommitteeReport["packetVerdict"] =
    confidenceScore >= 82 && missingAxes.length <= 1
      ? "STRONG_HIRE_AT_LEVEL"
      : confidenceScore >= 66
      ? "HIRE_WITH_CAVEATS"
      : missingAxes.length >= 3
      ? "DOWNLEVEL_RISK"
      : "NO_HIRE_VARIANCE";

  const codeVote: PanelistDebriefCard["vote"] =
    (t.avgDrillScore ?? 0) >= 80 || (t.avgCodeReviewScore ?? 0) >= 80
      ? "STRONG_HIRE"
      : t.drillsCount + t.codeReviewsCount > 0
      ? "HIRE"
      : "LEAN_HIRE";

  const reliabilityVote: PanelistDebriefCard["vote"] =
    (t.avgPostMortemScore ?? 0) >= 80
      ? "STRONG_HIRE"
      : t.postMortemsCount > 0 || t.publishedStudiesCount > 0
      ? "HIRE"
      : "LEAN_HIRE";

  const behaviorVote: PanelistDebriefCard["vote"] =
    t.storiesCount >= 4 && (t.avgStoryScore ?? 0) >= 78
      ? "STRONG_HIRE"
      : t.storiesCount >= 2
      ? "HIRE"
      : "LEAN_HIRE";

  const barRaiserVote: PanelistDebriefCard["vote"] =
    packetVerdict === "STRONG_HIRE_AT_LEVEL"
      ? "STRONG_HIRE"
      : packetVerdict === "HIRE_WITH_CAVEATS"
      ? "HIRE"
      : "LEAN_HIRE";

  const panelists: PanelistDebriefCard[] = [
    {
      panelistRole: "Staff Craft & Code Reviewer",
      vote: codeVote,
      focusAxis: "Invariant Bug Detection & PR Mentorship",
      writtenRationale:
        t.codeReviewsCount + t.drillsCount > 0
          ? `Verified ${t.codeReviewsCount} PR review(s) and ${t.drillsCount} timed drill(s) (${t.avgCodeReviewScore ?? t.avgDrillScore ?? 75}/100 avg).`
          : "No graded PR code review or debugging drill telemetry logged yet — committee cannot verify production craft under pressure.",
      concernFlag:
        t.codeReviewsCount === 0
          ? "Complete at least 1 PR Review simulation to confirm [Blocker] vs [Nit] calibration."
          : "Keep validating edge-case concurrency invariants under time caps.",
    },
    {
      panelistRole: "Principal Systems & Reliability Lead",
      vote: reliabilityVote,
      focusAxis: "Scale Architecture & Incident Post-Mortems",
      writtenRationale:
        t.postMortemsCount + t.publishedStudiesCount > 0
          ? `Packet includes ${t.publishedStudiesCount} published architecture case study(ies) and ${t.postMortemsCount} SEV-1 RCA run(s).`
          : "Thin systemic failure evidence — lacks blameless post-mortem or published RFC tradeoff artifact.",
      concernFlag:
        t.postMortemsCount === 0
          ? "Practice a SEV-1 Retry Storm or Migration Lock post-mortem to show automated guardrail rigor."
          : "Ensure capacity numbers (QPS/shards/failover SLOs) are crisp on whiteboards.",
    },
    {
      panelistRole: "Hiring Manager (Leadership & Scope)",
      vote: behaviorVote,
      focusAxis: "STAR Conflict, Ownership & Ambiguity",
      writtenRationale:
        t.storiesCount >= 3
          ? `${t.storiesCount} calibrated STAR stories available (avg Staff score ${t.avgStoryScore ?? 76}/100).`
          : `Only ${t.storiesCount} STAR story(ies) logged — thin coverage across cross-org conflict and ambiguity prompts.`,
      concernFlag:
        t.storiesCount < 3
          ? "Build at least 3 high-metric STAR stories so you don't repeat examples across panelists."
          : "Assign unique stories per panel round in Loop Strategist to avoid debrief collisions.",
    },
    {
      panelistRole: `Bar Raiser (${company} Calibration)`,
      vote: barRaiserVote,
      focusAxis: `Level Consistency (${params.targetBar.replace(/_/g, " ")})`,
      writtenRationale:
        missingAxes.length === 0
          ? `Full-packet signal consistency supports hiring cleanly at ${params.targetBar.replace(/_/g, " ")} with minimal variance risk.`
          : `Missing calibration data across ${missingAxes.slice(0, 3).join(", ")} triggers borderline down-level debate in committee.`,
      concernFlag:
        missingAxes.length > 0
          ? `Close ${missingAxes[0]} before final ${company} onsite loops.`
          : "Focus final prep on reverse-interview diligence and executive compensation framing.",
    },
  ];

  const gapActions: CommitteeGapAction[] = [];
  if (t.codeReviewsCount === 0) {
    gapActions.push({
      priority: "BLOCKING",
      gapTitle: "Zero PR Code Review Simulations Recorded",
      barRaiserNote: "Committees weight real bug-catching & mentorship tone heavily for L5/L6.",
      actionLabel: "Open PR Review Arena",
      targetUrl: "/coach/reviews",
    });
  }
  if (t.postMortemsCount === 0) {
    gapActions.push({
      priority: "HIGH",
      gapTitle: "No Blameless SEV-1 Incident Post-Mortems Logged",
      barRaiserNote: "Staff engineers prove operational maturity via automated guardrails.",
      actionLabel: "Run SEV-1 Post-Mortem",
      targetUrl: "/coach/postmortem",
    });
  }
  if (t.storiesCount < 3) {
    gapActions.push({
      priority: "BLOCKING",
      gapTitle: "Behavioral STAR Story Coverage Too Thin (< 3 stories)",
      barRaiserNote: "Repetition across 4 panelists triggers immediate 'lack of scope' flags.",
      actionLabel: "Build STAR Story Bank",
      targetUrl: "/coach/stories",
    });
  }
  if (t.drillsCount === 0) {
    gapActions.push({
      priority: "HIGH",
      gapTitle: "No Timed Debugging Drills Graded",
      barRaiserNote: "Timed incident log diagnosis eliminates interview rust.",
      actionLabel: "Practice Tech Drills",
      targetUrl: "/coach/drills",
    });
  }
  if (t.publishedStudiesCount === 0) {
    gapActions.push({
      priority: "MEDIUM",
      gapTitle: "No Public Engineering Case Studies Published",
      barRaiserNote: "Async RFC links tip borderline hiring committees into Strong Hire.",
      actionLabel: "Publish Case Study",
      targetUrl: "/studies",
    });
  }

  return {
    confidenceScore,
    packetVerdict,
    executiveSummary:
      packetVerdict === "STRONG_HIRE_AT_LEVEL"
        ? `Hiring Committee packet projects STRONG HIRE at ${params.targetBar.replace(/_/g, " ")} for ${company} — strong multi-axis proof with minimal variance.`
        : packetVerdict === "HIRE_WITH_CAVEATS"
        ? `Leaning HIRE for ${company} (${params.roleTarget}), though closing ${gapActions.length} calibration gap(s) will safeguard your target level.`
        : `High risk of committee DOWN-LEVEL or variance follow-up at ${company} due to ${missingAxes.length} unverified evaluation axis(es).`,
    telemetrySnapshot: t,
    panelists,
    varianceRisks:
      missingAxes.length > 0
        ? missingAxes.map((m) => `Unverified packet signal: ${m}`)
        : ["Balanced packet across code craft, incident reliability, architecture & behavioral scope."],
    gapActions:
      gapActions.length > 0
        ? gapActions
        : [
            {
              priority: "MEDIUM",
              gapTitle: "Map Panelist Rounds to Prevent Story Collisions",
              barRaiserNote: "All core signals look green — lock zero-collision story assignments next.",
              actionLabel: "Open Loop Strategist",
              targetUrl: "/coach/loop",
            },
          ],
  };
}

/**
 * Generates a Hiring Committee Bar-Raiser calibration packet via OpenAI (or telemetry fallback).
 */
export async function simulateHiringCommitteePacket(params: {
  companyTarget: string;
  roleTarget: string;
  targetBar: CommitteeTargetBar;
  telemetry: CommitteeTelemetrySnapshot;
  candidateNotes?: string;
}): Promise<HiringCommitteeReport> {
  const heuristic = buildHeuristicCommitteePacket(params);

  if (!process.env.OPENAI_API_KEY || process.env.OPENAI_API_KEY === "dummy-key-for-build") {
    return heuristic;
  }

  try {
    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      temperature: 0.35,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content: `You are an Amazon/Stripe/Google Hiring Committee Bar Raiser synthesizing a candidate's full interview readiness packet.
Be brutally honest about variance risks and missing evidence, referencing the exact telemetry numbers provided.
Respond strictly in JSON matching this schema:
{
  "confidenceScore": number (0-100),
  "packetVerdict": "STRONG_HIRE_AT_LEVEL" | "HIRE_WITH_CAVEATS" | "DOWNLEVEL_RISK" | "NO_HIRE_VARIANCE",
  "executiveSummary": string,
  "panelists": [{
    "panelistRole": string,
    "vote": "STRONG_HIRE" | "HIRE" | "LEAN_HIRE" | "NO_HIRE",
    "focusAxis": string,
    "writtenRationale": string,
    "concernFlag": string
  }] (exact 4 panelists),
  "varianceRisks": string[]
}`,
        },
        {
          role: "user",
          content: `Target Company: ${params.companyTarget}
Target Role: ${params.roleTarget}
Calibration Level: ${params.targetBar}
Telemetry Snapshot: ${JSON.stringify(params.telemetry)}
Candidate Context Notes: ${params.candidateNotes || "Preparing for upcoming final loop"}`,
        },
      ],
    });

    const content = completion.choices[0]?.message?.content;
    if (!content) return heuristic;

    const parsed = JSON.parse(content) as Partial<HiringCommitteeReport>;
    return {
      confidenceScore:
        typeof parsed.confidenceScore === "number"
          ? Math.max(10, Math.min(99, Math.round(parsed.confidenceScore)))
          : heuristic.confidenceScore,
      packetVerdict:
        parsed.packetVerdict === "STRONG_HIRE_AT_LEVEL" ||
        parsed.packetVerdict === "HIRE_WITH_CAVEATS" ||
        parsed.packetVerdict === "DOWNLEVEL_RISK" ||
        parsed.packetVerdict === "NO_HIRE_VARIANCE"
          ? parsed.packetVerdict
          : heuristic.packetVerdict,
      executiveSummary: parsed.executiveSummary || heuristic.executiveSummary,
      telemetrySnapshot: params.telemetry,
      panelists:
        Array.isArray(parsed.panelists) && parsed.panelists.length >= 3
          ? parsed.panelists
          : heuristic.panelists,
      varianceRisks:
        Array.isArray(parsed.varianceRisks) && parsed.varianceRisks.length > 0
          ? parsed.varianceRisks
          : heuristic.varianceRisks,
      gapActions: heuristic.gapActions,
    };
  } catch (error) {
    console.error("Error simulating Hiring Committee packet, using heuristic:", error);
    return heuristic;
  }
}

export interface CommitteePresetSample {
  id: string;
  label: string;
  companyTarget: string;
  roleTarget: string;
  targetBar: CommitteeTargetBar;
  report: HiringCommitteeReport;
}

export const HIRING_COMMITTEE_PRESETS: Record<string, CommitteePresetSample> = {
  "downlevel-trap": {
    id: "downlevel-trap",
    label: "Down-Level Variance Trap (Missing Reliability & Stories)",
    companyTarget: "Stripe",
    roleTarget: "Staff Backend Engineer (L6)",
    targetBar: "L6_STAFF",
    report: buildHeuristicCommitteePacket({
      companyTarget: "Stripe",
      roleTarget: "Staff Backend Engineer (L6)",
      targetBar: "L6_STAFF",
      telemetry: {
        storiesCount: 1,
        avgStoryScore: 72,
        drillsCount: 2,
        avgDrillScore: 86,
        codeReviewsCount: 0,
        avgCodeReviewScore: null,
        postMortemsCount: 0,
        avgPostMortemScore: null,
        debriefsCount: 1,
        avgDebriefScore: 74,
        publishedStudiesCount: 0,
      },
    }),
  },
  "staff-greenlight": {
    id: "staff-greenlight",
    label: "Strong-Hire L6 Calibration Packet (Full Coverage)",
    companyTarget: "Linear",
    roleTarget: "Staff Systems Engineer",
    targetBar: "L6_STAFF",
    report: buildHeuristicCommitteePacket({
      companyTarget: "Linear",
      roleTarget: "Staff Systems Engineer",
      targetBar: "L6_STAFF",
      telemetry: {
        storiesCount: 5,
        avgStoryScore: 88,
        drillsCount: 3,
        avgDrillScore: 90,
        codeReviewsCount: 2,
        avgCodeReviewScore: 87,
        postMortemsCount: 2,
        avgPostMortemScore: 89,
        debriefsCount: 2,
        avgDebriefScore: 85,
        publishedStudiesCount: 2,
      },
    }),
  },
};
