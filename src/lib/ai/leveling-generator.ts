/**
 * AI Engineering Leveling Calibration & Down-Level Risk Auditor Engine
 *
 * Evaluates a candidate's CareerPilot dossier (experience timeline, STAR Story vault,
 * RFC Case Studies, Technical Screen Drill scores, and Primary Resume) against
 * L5 Senior, L6 Staff, L7 Principal, and M1 EM hiring-committee calibration bars.
 */

import { openai } from "./client";

export type TargetEngineeringLevel =
  | "L5_SENIOR"
  | "L6_STAFF"
  | "L7_PRINCIPAL"
  | "M1_EM";

export const LEVELING_TRACKS: {
  value: TargetEngineeringLevel;
  label: string;
  barSummary: string;
}[] = [
  {
    value: "L5_SENIOR",
    label: "L5 Senior Engineer",
    barSummary: "Autonomous subsystem execution & solid mentoring",
  },
  {
    value: "L6_STAFF",
    label: "L6 Staff Engineer",
    barSummary: "Multi-team RFCs, ambiguity framing & org-wide scale",
  },
  {
    value: "L7_PRINCIPAL",
    label: "L7 Principal Architect",
    barSummary: "Company-wide technical bet setting & strategic multipliers",
  },
  {
    value: "M1_EM",
    label: "Engineering Manager",
    barSummary: "Org velocity, hiring bar, retention & roadmap delivery",
  },
];

export interface LevelingAxisScore {
  axis: string;
  score: number; // 0-100
  evidenceObserved: string;
  gapToTarget: string;
}

export interface LevelingRemediationItem {
  title: string;
  whyItRaisesLevel: string;
  actionUrl: string;
}

export interface LevelingAuditReport {
  targetLevel: TargetEngineeringLevel;
  calibratedLevel: string;
  readinessScore: number;
  verdictHeadline: string;
  executiveAssessment: string;
  axisBreakdown: LevelingAxisScore[];
  downLevelRisks: string[];
  remediationPlan: LevelingRemediationItem[];
}

export interface LevelingDossierSignals {
  candidateHeadline?: string | null;
  experienceCount: number;
  experienceSummary: string[];
  storiesCount: number;
  avgStoryScore: number | null;
  storyCompetenciesCovered: string[];
  caseStudiesCount: number;
  publishedStudiesCount: number;
  drillsCount: number;
  avgDrillScore: number | null;
  resumeKeywordsCount: number;
}

export interface LevelingPreset {
  id: string;
  label: string;
  report: LevelingAuditReport;
}

export const LEVELING_PRESETS: Record<string, LevelingPreset> = {
  staff_l6_audit: {
    id: "staff_l6_audit",
    label: "L6 Staff Calibration Benchmark Audit",
    report: {
      targetLevel: "L6_STAFF",
      calibratedLevel: "Strong L5+ / Borderline L6 Staff",
      readinessScore: 81,
      verdictHeadline: "Strong Distributed Systems Depth — Needs Multi-Team Influence Artifacts",
      executiveAssessment:
        "Your technical architecture metrics and incident ownership sit squarely at L6 Staff calibration, with quantified p99 and throughput wins. However, hiring committees down-level strong individual contributors to L5 when behavioral loops lack multi-squad conflict resolution or cross-org RFC adoption evidence.",
      axisBreakdown: [
        {
          axis: "Technical Scope & RFC Depth",
          score: 88,
          evidenceObserved: "Quantified outbox & distributed ledger architectures with explicit tradeoffs.",
          gapToTarget: "Document at least one cross-team RFC signed off by 3+ peer squads.",
        },
        {
          axis: "Quantified Impact & Scale",
          score: 86,
          evidenceObserved: "Clear production latency (-64% p99) and throughput (40k RPS) benchmarks.",
          gapToTarget: "Tie infrastructure savings directly to gross margin or revenue conversion metrics.",
        },
        {
          axis: "Ambiguity & Problem Framing",
          score: 79,
          evidenceObserved: "Solid crisis mitigation & sync scoping across core workflows.",
          gapToTarget: "Highlight an initiative where YOU discovered and scoped the problem from zero PRD.",
        },
        {
          axis: "Cross-Org Influence & Alignment",
          score: 72,
          evidenceObserved: "PM partnership examples present, limited executive/compliance conflict loops.",
          gapToTarget: "Add 1 Staff STAR story under CONFLICT_INFLUENCE resolving Product vs Infra disagreement.",
        },
        {
          axis: "Operational & Production Rigor",
          score: 85,
          evidenceObserved: "Strong concurrency & PostgreSQL deadlock triage scores in live screen drills.",
          gapToTarget: "Ensure observability/SLO rollout steps appear in every system design walkthrough.",
        },
        {
          axis: "Mentorship & Force Multiplication",
          score: 74,
          evidenceObserved: "Code reviews and junior pairing mentioned briefly.",
          gapToTarget: "Frame mentorship around raising team hiring bars, RFC templates, and multiplying 4+ seniors.",
        },
      ],
      downLevelRisks: [
        "Using 'I implemented' without articulating how you aligned skeptical PM/Security/Partner stakeholders triggers an L5 downgrade.",
        "Zero published Engineering Case Studies on /p/[username] misses an easy asynchronous L6 scope proof.",
      ],
      remediationPlan: [
        {
          title: "Add a Cross-Org Conflict & Alignment Story in STAR Story Bank",
          whyItRaisesLevel: "Directly neutralizes the #1 Staff hiring committee down-level signal.",
          actionUrl: "/coach/stories",
        },
        {
          title: "Publish 1 RFC Case Study onto Public Portfolio",
          whyItRaisesLevel: "Gives Hiring Managers verifiable pre-read evidence of L6 architectural judgment.",
          actionUrl: "/studies",
        },
        {
          title: "Map Zero-Collision Panel Stories Before Onsite",
          whyItRaisesLevel: "Prevents repeating the same implementation anecdote across VP and Principal slots.",
          actionUrl: "/coach/loop",
        },
      ],
    },
  },
  principal_l7_audit: {
    id: "principal_l7_audit",
    label: "L7 Principal Architect Readiness Audit",
    report: {
      targetLevel: "L7_PRINCIPAL",
      calibratedLevel: "L6 Staff (74% Ready for L7 Principal)",
      readinessScore: 74,
      verdictHeadline: "Proven Execution Leader — Missing Multi-Quarter Company-Wide Strategy",
      executiveAssessment:
        "You demonstrate high reliability and Staff-grade delivery on complex backend/AI systems. Stepping into L7 Principal calibration requires shifting framing from single-platform execution to org-wide multi-year technical bets, build-vs-buy M&A diligence, and executive VP communication.",
      axisBreakdown: [
        {
          axis: "Technical Scope & RFC Depth",
          score: 82,
          evidenceObserved: "High-leverage architectural specs across systems and AI evaluation pipelines.",
          gapToTarget: "Show platform consolidation across multiple independent business units.",
        },
        {
          axis: "Quantified Impact & Scale",
          score: 80,
          evidenceObserved: "Strong cost optimization (-58% LLM spend) and latency metrics.",
          gapToTarget: "Frame ROI at multi-million ARR or multi-quarter org headcount leverage.",
        },
        {
          axis: "Ambiguity & Strategy",
          score: 71,
          evidenceObserved: "Strong tactical architecture bets within scoped domains.",
          gapToTarget: "Lead with a 12-month technical vision doc adopted by CTO/VP Engineering.",
        },
        {
          axis: "Cross-Org Influence",
          score: 68,
          evidenceObserved: "Squad-level and direct PM alignment covered cleanly.",
          gapToTarget: "Demonstrate consensus building across 3+ orthogonal engineering departments.",
        },
        {
          axis: "Operational Rigor",
          score: 84,
          evidenceObserved: "Systematic deadlock & concurrency diagnosis fluency.",
          gapToTarget: "Highlight org-wide chaos engineering or SLA governance standards.",
        },
        {
          axis: "Mentorship & Hiring Bar",
          score: 66,
          evidenceObserved: "Direct IC mentorship noted.",
          gapToTarget: "Articulate how you calibrated Staff promotions and company-wide engineering rubrics.",
        },
      ],
      downLevelRisks: [
        "Getting pulled into low-level code details with a VP or CTO immediately anchors calibration down to L6.",
        "Lack of explicit strategic bets that failed/reversed shows insufficient executive judgment.",
      ],
      remediationPlan: [
        {
          title: "Calibrate Executive 3-Min Scope Narrative in Screen Pitch Vault",
          whyItRaisesLevel: "Eliminates low-level IC framing during VP/CTO conversations.",
          actionUrl: "/coach/pitches",
        },
        {
          title: "Model 4-Quarter Principal Proof Roadmap in Career Trajectory",
          whyItRaisesLevel: "Identifies org-wide RFC artifacts to ship over the next 2 quarters.",
          actionUrl: "/trajectory",
        },
      ],
    },
  },
};

function buildHeuristicLevelingAudit(
  targetLevel: TargetEngineeringLevel,
  signals: LevelingDossierSignals,
  extraContext?: string
): LevelingAuditReport {
  const expScore = Math.min(92, 48 + signals.experienceCount * 10);
  const storyBase = signals.avgStoryScore ?? (signals.storiesCount > 0 ? 74 : 52);
  const studyScore = Math.min(95, 45 + signals.caseStudiesCount * 16 + signals.publishedStudiesCount * 10);
  const drillBase = signals.avgDrillScore ?? (signals.drillsCount > 0 ? 75 : 54);
  const coverageBonus = Math.min(20, signals.storyCompetenciesCovered.length * 3);

  const axisBreakdown: LevelingAxisScore[] = [
    {
      axis: "Technical Scope & RFC Depth",
      score: Math.round((studyScore + drillBase) / 2),
      evidenceObserved:
        signals.caseStudiesCount > 0
          ? `${signals.caseStudiesCount} Engineering Case Study artifact(s) documented (${signals.publishedStudiesCount} published).`
          : "No RFC Case Studies drafted in /studies yet.",
      gapToTarget:
        signals.publishedStudiesCount > 0
          ? "Highlight explicit cross-squad architecture tradeoffs."
          : "Publish 1 RFC Engineering Case Study in /studies to demonstrate written Staff scope.",
    },
    {
      axis: "Quantified Impact & Scale",
      score: Math.min(94, Math.round(storyBase * 0.65 + expScore * 0.35)),
      evidenceObserved: `${signals.storiesCount} STAR stories saved; ${signals.resumeKeywordsCount} indexed resume skill signals.`,
      gapToTarget: "Ensure every headline project cites a concrete before/after business or latency metric.",
    },
    {
      axis: "Ambiguity & Problem Framing",
      score: Math.min(92, Math.round(45 + coverageBonus + (signals.storiesCount > 2 ? 18 : 6))),
      evidenceObserved: `Covered ${signals.storyCompetenciesCovered.length}/7 leadership pillars (${signals.storyCompetenciesCovered.slice(0, 3).join(", ") || "None yet"}).`,
      gapToTarget: signals.storyCompetenciesCovered.includes("AMBIGUITY")
        ? "Sharpen problem discovery framing prior to solutioning."
        : "Add a behavioral story tagged AMBIGUITY showing 0-to-1 problem framing.",
    },
    {
      axis: "Cross-Org Influence & Alignment",
      score: Math.min(90, Math.round(44 + coverageBonus + (signals.storyCompetenciesCovered.includes("CONFLICT_INFLUENCE") ? 20 : 0))),
      evidenceObserved: signals.storyCompetenciesCovered.includes("CONFLICT_INFLUENCE")
        ? "Cross-functional conflict resolution story present in STAR Story Bank."
        : "No CONFLICT_INFLUENCE story detected in vault yet.",
      gapToTarget: "Prepare 1 high-signal example aligning skeptical PM/Security/Executive peers.",
    },
    {
      axis: "Operational & Production Rigor",
      score: drillBase,
      evidenceObserved:
        signals.drillsCount > 0
          ? `${signals.drillsCount} Technical Screen Drill(s) logged (Avg score: ${signals.avgDrillScore ?? "Pending"}).`
          : "0 live debugging drills attempted yet in /coach/drills.",
      gapToTarget: "Complete concurrency & database deadlock drills cleanly under timed conditions.",
    },
    {
      axis: "Mentorship & Force Multiplication",
      score: Math.min(90, Math.round(46 + (signals.storyCompetenciesCovered.includes("MENTORSHIP") ? 26 : 6) + expScore * 0.15)),
      evidenceObserved: signals.storyCompetenciesCovered.includes("MENTORSHIP")
        ? "Mentorship story logged in STAR vault."
        : "No dedicated MENTORSHIP / bar-raising story logged yet.",
      gapToTarget: "Document how you leveled up peer engineers through RFCs, standards, or hiring calibration.",
    },
  ];

  const readinessScore = Math.round(
    axisBreakdown.reduce((sum, a) => sum + a.score, 0) / axisBreakdown.length
  );

  const calibratedLevel =
    readinessScore >= 84
      ? targetLevel.replace("_", " ")
      : targetLevel === "L7_PRINCIPAL"
        ? "L6 Staff (Approaching Principal)"
        : targetLevel === "L6_STAFF"
          ? "Strong L5+ Senior / Borderline L6 Staff"
          : "Mid / Emerging Senior IC";

  const downLevelRisks: string[] = [];
  if (signals.storiesCount < 3) {
    downLevelRisks.push(
      `Only ${signals.storiesCount} STAR stories in vault—thin behavioral coverage risks repeating anecdotes across onsite rounds.`
    );
  }
  if (!signals.storyCompetenciesCovered.includes("CONFLICT_INFLUENCE")) {
    downLevelRisks.push(
      "Missing a Cross-Org Conflict story—a frequent trigger for down-leveling Staff candidates to Senior IC."
    );
  }
  if (signals.publishedStudiesCount === 0) {
    downLevelRisks.push(
      "Zero published Engineering Case Studies on /p/[username] leaves architectural depth unverified prior to live screens."
    );
  }
  if (downLevelRisks.length === 0) {
    downLevelRisks.push(
      "Maintain strict 90-second STAR conciseness and avoid drifting into 'we did' passive ownership framing."
    );
  }

  return {
    targetLevel,
    calibratedLevel,
    readinessScore,
    verdictHeadline:
      readinessScore >= 82
        ? `Strong Alignment for ${targetLevel.replace(/_/g, " ")} Calibration`
        : `Targeted Proof Gaps Identified Ahead of ${targetLevel.replace(/_/g, " ")} Panels`,
    executiveAssessment: `Based on ${signals.experienceCount} experience timeline role(s), ${signals.storiesCount} STAR story entries, ${signals.caseStudiesCount} engineering case study RFC(s), and ${signals.drillsCount} technical drill(s)${extraContext ? ` plus your submitted context` : ""}, your current dossier calibrates around ${calibratedLevel} (${readinessScore}/100 readiness).`,
    axisBreakdown,
    downLevelRisks,
    remediationPlan: [
      {
        title: "Cover All 7 Pillars Inside STAR Story Bank",
        whyItRaisesLevel: "Eliminates down-leveling on Conflict, Ambiguity, and Mentorship debrief rubrics.",
        actionUrl: "/coach/stories",
      },
      {
        title: "Publish a Staff RFC Case Study to Public Portfolio",
        whyItRaisesLevel: "Gives Hiring Managers verifiable asynchronous system design proof.",
        actionUrl: "/studies",
      },
      {
        title: "Sharpen Concurrency & SQL Signals in Tech Screen Drills",
        whyItRaisesLevel: "Prevents subtle invariant misses during live senior/staff coding & triage screens.",
        actionUrl: "/coach/drills",
      },
    ],
  };
}

/**
 * Generates an executive Leveling Calibration & Down-Level Risk Report from live user dossier data.
 */
export async function generateLevelingAuditReport(params: {
  targetLevel: TargetEngineeringLevel;
  signals: LevelingDossierSignals;
  extraContext?: string;
}): Promise<LevelingAuditReport> {
  const baseline = buildHeuristicLevelingAudit(
    params.targetLevel,
    params.signals,
    params.extraContext
  );

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey || apiKey === "dummy-key-for-build") {
    return baseline;
  }

  try {
    const prompt = `Audit this engineering candidate's CareerPilot dossier against Big Tech & Unicorn leveling rubrics (${params.targetLevel}).

Candidate Signals:
- Headline: ${params.signals.candidateHeadline || "Software Engineer"}
- Experience Roles (${params.signals.experienceCount}): ${params.signals.experienceSummary.join(" | ") || "Not detailed"}
- STAR Story Bank: ${params.signals.storiesCount} stories (Avg Score: ${params.signals.avgStoryScore ?? "N/A"}), Pillars covered: ${params.signals.storyCompetenciesCovered.join(", ") || "None"}
- Engineering Case Studies: ${params.signals.caseStudiesCount} total (${params.signals.publishedStudiesCount} published live)
- Technical Screen Drills: ${params.signals.drillsCount} sessions (Avg Score: ${params.signals.avgDrillScore ?? "N/A"})
- Primary Resume Skill Signals: ${params.signals.resumeKeywordsCount}
- Candidate Self-Submitted Calibration Notes: ${params.extraContext || "None"}

Return strict JSON matching:
{
  "calibratedLevel": "honest calibrated level assessment e.g. 'Strong L5+ / Borderline L6 Staff'",
  "readinessScore": ${baseline.readinessScore},
  "verdictHeadline": "crisp 7-10 word calibration headline",
  "executiveAssessment": "3 direct sentences evaluating readiness vs target level",
  "axisBreakdown": [
    {
      "axis": "Technical Scope & RFC Depth",
      "score": 82,
      "evidenceObserved": "specific evidence",
      "gapToTarget": "specific gap"
    }
  ],
  "downLevelRisks": ["specific risk trigger 1", "risk trigger 2"],
  "remediationPlan": [
    {
      "title": "concrete action",
      "whyItRaisesLevel": "rationale",
      "actionUrl": "/coach/stories"
    }
  ]
}
Include 6 axes in axisBreakdown. Allowed actionUrl values: "/coach/stories", "/studies", "/coach/drills", "/coach/pitches", "/coach/loop", "/trajectory", "/resumes".`;

    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "system",
          content:
            "You are a Principal Engineering Hiring Committee bar raiser who calibrates Staff, Senior, Principal, and EM candidates fairly and flags down-leveling traps. Always return strict valid JSON.",
        },
        { role: "user", content: prompt },
      ],
      response_format: { type: "json_object" },
      temperature: 0.35,
    });

    const raw = completion.choices[0]?.message?.content;
    if (!raw) return baseline;

    const parsed = JSON.parse(raw) as Partial<LevelingAuditReport>;

    return {
      targetLevel: params.targetLevel,
      calibratedLevel: parsed.calibratedLevel?.trim() || baseline.calibratedLevel,
      readinessScore:
        typeof parsed.readinessScore === "number"
          ? Math.max(15, Math.min(100, Math.round(parsed.readinessScore)))
          : baseline.readinessScore,
      verdictHeadline: parsed.verdictHeadline?.trim() || baseline.verdictHeadline,
      executiveAssessment:
        parsed.executiveAssessment?.trim() || baseline.executiveAssessment,
      axisBreakdown:
        Array.isArray(parsed.axisBreakdown) && parsed.axisBreakdown.length >= 4
          ? parsed.axisBreakdown.slice(0, 6)
          : baseline.axisBreakdown,
      downLevelRisks:
        Array.isArray(parsed.downLevelRisks) && parsed.downLevelRisks.length > 0
          ? parsed.downLevelRisks.slice(0, 4)
          : baseline.downLevelRisks,
      remediationPlan:
        Array.isArray(parsed.remediationPlan) && parsed.remediationPlan.length > 0
          ? parsed.remediationPlan.slice(0, 4)
          : baseline.remediationPlan,
    };
  } catch (error) {
    console.warn("[leveling-generator] Falling back to heuristic calibration:", error);
    return baseline;
  }
}
