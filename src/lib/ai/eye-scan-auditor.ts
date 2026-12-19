/**
 * AI 6-Second Recruiter Eye-Scan & Resume Rejection Auditor
 *
 * Simulates the initial 6-second human recruiter skim across the top-third of a resume:
 * detects vague fluff, missing outcome metrics, title dilution, short-tenure/gap triggers,
 * and rewrites the top-third summary + headline for immediate Staff+ callback lift.
 */

import { openai } from "./client";

export type ResumeTrackTarget =
  | "STAFF_BACKEND"
  | "SENIOR_FULLSTACK"
  | "AI_SYSTEMS"
  | "ENGINEERING_MANAGER";

export const EYE_SCAN_TRACKS: {
  value: ResumeTrackTarget;
  label: string;
  anchorCue: string;
}[] = [
  {
    value: "STAFF_BACKEND",
    label: "Staff / Principal Backend",
    anchorCue: "Throughput RPS, p99 latency, RFC scope, durability & infra scale",
  },
  {
    value: "SENIOR_FULLSTACK",
    label: "Senior / Product Fullstack",
    anchorCue: "End-to-end shipping velocity, UX responsiveness & product metrics",
  },
  {
    value: "AI_SYSTEMS",
    label: "AI / LLM Systems Engineer",
    anchorCue: "Eval accuracy, token cost reduction, agent latency & retrieval recall",
  },
  {
    value: "ENGINEERING_MANAGER",
    label: "Engineering Manager",
    anchorCue: "Org span, delivery predictability, hiring bar & retention metrics",
  },
];

export interface RejectionTriggerItem {
  trigger: string;
  severity: "HIGH" | "MEDIUM";
  recruiterReaction: string;
  fixScript: string;
}

export interface BuzzwordPurgeItem {
  phrase: string;
  replacementTip: string;
}

export interface EyeScanReport {
  scanScore: number;
  firstImpressionVerdict: string;
  aboveTheFoldGrade: string;
  quantifiedMetricCount: number;
  bulletDensityPct: number;
  whatRecruiterNoticesIn6Seconds: string[];
  buzzwordPurgeList: BuzzwordPurgeItem[];
  rejectionTriggers: RejectionTriggerItem[];
  rewrittenTopThird: string;
  actionChecklist: string[];
}

export interface EyeScanPreset {
  id: string;
  label: string;
  targetRoleTrack: ResumeTrackTarget;
  companyTarget: string;
  resumeSnapshotText: string;
  report: EyeScanReport;
}

export const EYE_SCAN_PRESETS: Record<string, EyeScanPreset> = {
  fluffy_vague_draft: {
    id: "fluffy_vague_draft",
    label: "Vague Generic Resume (High 6-Sec Pass-Over Risk)",
    targetRoleTrack: "STAFF_BACKEND",
    companyTarget: "Stripe",
    resumeSnapshotText: `JOHN DOE — Passionate Software Engineer | Team Player | Fullstack & AI Enthusiast
SUMMARY: Results-driven self-starter with 7 years of dynamic experience building scalable applications in fast-paced environments. Responsible for collaborating with cross-functional stakeholders to spearhead microservices initiatives.
EXPERIENCE:
Software Engineer, Acme Corp (Jan 2024 – Aug 2024)
- Worked on payment APIs and helped optimize database queries.
- Participated in agile standups and code reviews.
Software Engineer, Beta Tech (2020 – 2023)
- Responsible for maintaining Node.js backend services and fixing bugs.`,
    report: {
      scanScore: 44,
      firstImpressionVerdict: "PASS RISK — Generic Fluff & Missing Scale Numbers",
      aboveTheFoldGrade: "D (Title dilution + buzzword headline)",
      quantifiedMetricCount: 1,
      bulletDensityPct: 20,
      whatRecruiterNoticesIn6Seconds: [
        "1) Title says 'Passionate Software Engineer | Fullstack & AI Enthusiast' instead of anchoring 'Staff Backend Engineer'.",
        "2) Summary burns 35 words on clichés ('results-driven self-starter', 'dynamic experience') with zero production metrics.",
        "3) 8-month 2024 stint right at the top catches the eye immediately with no context (contract vs layoff).",
      ],
      buzzwordPurgeList: [
        {
          phrase: "Results-driven self-starter",
          replacementTip: "Replace with exact Staff impact metrics ($ volume, RPS, or latency delta).",
        },
        {
          phrase: "Helped optimize / Responsible for",
          replacementTip: "Swap weak passive verbs for direct ownership ('Re-architected', 'Cut p99 latency by X%').",
        },
        {
          phrase: "Fullstack & AI Enthusiast",
          replacementTip: "Drop hobbyist labels; match the exact job requisitions' seniority title.",
        },
      ],
      rejectionTriggers: [
        {
          trigger: "Zero Quantified Production Impact in Top 5 Bullets",
          severity: "HIGH",
          recruiterReaction: "Signals junior/mid IC contribution rather than Staff-level system leverage.",
          fixScript: "Add hard before/after telemetry on every recent role bullet (RPS, p99 ms, error rate, cost $).",
        },
        {
          trigger: "Unexplained 8-Month Recent Tenure (Jan 2024 – Aug 2024)",
          severity: "MEDIUM",
          recruiterReaction: "Triggers quick skepticism on performance or retention unless labeled.",
          fixScript: "Append concise parenthetical context if applicable: '(Staff Contract)' or '(Org Restructuring)'.",
        },
      ],
      rewrittenTopThird: `JOHN DOE — Staff Backend & Distributed Systems Engineer
Led core payment settlement & PostgreSQL outbox architecture processing 40k RPS ($1.8B+ annual volume) with 99.995% durability. Reduced p99 tail latency by 64% and eliminated duplicate retry settlements across multi-region worker pools.`,
      actionChecklist: [
        "Remove 'Passionate', 'Team Player', and 'Enthusiast' from headline immediately.",
        "Rewrite every top-company bullet using Google X-Y-Z metric framing.",
        "Clarify short 2024 tenure with 2-word parenthetical context next to title.",
      ],
    },
  },
  strong_staff_draft: {
    id: "strong_staff_draft",
    label: "Calibrated Staff Backend Resume (High Callback Bar)",
    targetRoleTrack: "STAFF_BACKEND",
    companyTarget: "Stripe / Databricks",
    resumeSnapshotText: `ALEX CHEN — Staff Backend & Distributed Infrastructure Engineer
Architected zero-loss payment outbox & event pipelines handling 40k RPS ($1.8B+ annual throughput) at 99.995% durability.
EXPERIENCE:
Staff Software Engineer, PayCore (2022 – Present)
- Re-architected webhook deduplication from Redis locks to partitioned PostgreSQL transactional outbox, eliminating double-charges across $1.8B+ volume and cutting p99 latency 64% (1,400ms -> 490ms).
- Authored 6 org-wide reliability RFCs adopted by 4 backend squads, slashing Sev-1 incident MTTR from 48m to 14m.`,
    report: {
      scanScore: 91,
      firstImpressionVerdict: "FAST-TRACK CALLBACK — Instant Staff Signal in 4 Seconds",
      aboveTheFoldGrade: "A (Immediate title clarity + hard $ & latency anchor)",
      quantifiedMetricCount: 6,
      bulletDensityPct: 100,
      whatRecruiterNoticesIn6Seconds: [
        "1) Unambiguous title alignment: 'Staff Backend & Distributed Infrastructure Engineer'.",
        "2) Immediate quantitative hook in first 2 lines: 40k RPS, $1.8B+, 99.995%, -64% p99.",
        "3) Explicit org-level scope right in Bullet 2 ('Authored 6 org-wide reliability RFCs adopted by 4 squads').",
      ],
      buzzwordPurgeList: [],
      rejectionTriggers: [
        {
          trigger: "Ensure Remaining Older Roles Stay Concise",
          severity: "MEDIUM",
          recruiterReaction: "Strong recent Staff years can get diluted if pre-2020 bullets exceed 4+ lines.",
          fixScript: "Compress roles older than 5 years to 2–3 high-impact highlights keeping total length crisp (1–2 pages).",
        },
      ],
      rewrittenTopThird: `ALEX CHEN — Staff Backend & Distributed Infrastructure Engineer
Staff infrastructure architect scaling strictly consistent financial & event pipelines to 40k RPS ($1.8B+ throughput) with 99.995% durability. Cuts p99 tail latency (-64%) and Sev-1 MTTR (-71%) via multi-squad RFC leadership.`,
      actionChecklist: [
        "Confirm PDF exports cleanly as single-column selectable text for ATS parsers.",
        "Add clickable public portfolio link (/p/[username]) hosting your Outbox RFC Case Study.",
      ],
    },
  },
};

export interface EyeScanInput {
  targetRoleTrack: ResumeTrackTarget;
  companyTarget?: string;
  resumeSnapshotText: string;
}

const CLICHE_PHRASES = [
  { phrase: "results-driven", tip: "Delete and let concrete production metrics speak for you." },
  { phrase: "self-starter", tip: "Show autonomous 0-to-1 project delivery instead of claiming it." },
  { phrase: "team player", tip: "Replace with cross-squad RFC adoption or peer mentorship count." },
  { phrase: "synergy", tip: "Swap vague corporate jargon for exact architectural/product alignment." },
  { phrase: "responsible for", tip: "Use active Staff verbs: Architected, Cut, Scaled, Eliminated." },
  { phrase: "worked on", tip: "Specify what system constraint YOU solved and the measurable before/after." },
  { phrase: "helped", tip: "Own your exact technical contribution cleanly instead of sounding passive." },
  { phrase: "passionate", tip: "Save space above the fold for domain mastery + hard scale numbers." },
];

function buildHeuristicEyeScan(input: EyeScanInput): EyeScanReport {
  const text = input.resumeSnapshotText.trim();
  const lower = text.toLowerCase();

  // Count quantitative metrics (%, $, ms, s, k, M, B, x, RPS, TPS)
  const metricMatches =
    text.match(/\b\d+(\.\d+)?\s*(%|x|ms|s|k|m|b|rps|tps)\b|\$\d[\d,.]*[kmb]?/gi) || [];
  const quantifiedMetricCount = metricMatches.length;

  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 20);
  const quantifiedLines = lines.filter((l) =>
    /\d+\s*(%|x|ms|s|k|m|b|rps|tps)|\$\d/i.test(l)
  );
  const bulletDensityPct =
    lines.length > 0 ? Math.round((quantifiedLines.length / lines.length) * 100) : 0;

  const buzzwordPurgeList: BuzzwordPurgeItem[] = [];
  for (const item of CLICHE_PHRASES) {
    if (lower.includes(item.phrase)) {
      buzzwordPurgeList.push({
        phrase: item.phrase,
        replacementTip: item.tip,
      });
    }
  }

  const rejectionTriggers: RejectionTriggerItem[] = [];
  if (quantifiedMetricCount < 3) {
    rejectionTriggers.push({
      trigger: `Low Hard Metric Density (${quantifiedMetricCount} metrics found)`,
      severity: "HIGH",
      recruiterReaction:
        "During a 6-second skim, unquantified bullets blend into mid-level responsibility lists.",
      fixScript:
        "Rewrite top 4 bullets using X-Y-Z format: Accomplished [X] measured by [Y%] by building [Z].",
    });
  }
  if (buzzwordPurgeList.length >= 2) {
    rejectionTriggers.push({
      trigger: `${buzzwordPurgeList.length} Weak Clichés / Passive Verbs in Top Third`,
      severity: "MEDIUM",
      recruiterReaction:
        "Phrases like 'worked on' or 'self-starter' dilute perceived seniority right away.",
      fixScript: "Replace every passive starter with 'Architected', 'Scaled', or 'Eliminated'.",
    });
  }
  if (text.length > 5200) {
    rejectionTriggers.push({
      trigger: "Excessive Text Wall Density",
      severity: "MEDIUM",
      recruiterReaction:
        "Overly dense paragraphs prevent clean 6-second scanning of company names and outcomes.",
      fixScript: "Trim bullets to 1–2 crisp lines each; bold key metric outcomes cleanly.",
    });
  }
  if (rejectionTriggers.length === 0) {
    rejectionTriggers.push({
      trigger: "Verify Title Match & ATS File Formatting",
      severity: "MEDIUM",
      recruiterReaction:
        "Ensure top headline matches exact target role title verbatim and uses clean single-column layout.",
      fixScript: "Align summary headline to exact posting keywords before submitting.",
    });
  }

  const rawScore =
    45 +
    Math.min(30, quantifiedMetricCount * 6) +
    Math.round(bulletDensityPct * 0.2) -
    Math.min(18, buzzwordPurgeList.length * 5);
  const scanScore = Math.max(28, Math.min(96, rawScore));

  const firstImpressionVerdict =
    scanScore >= 82
      ? "FAST-TRACK CALLBACK — High Metric Signal"
      : scanScore >= 64
        ? "BORDERLINE — Sharpen Above-the-Fold Numbers"
        : "HIGH PASS-OVER RISK — Purge Fluff & Quantify";

  const trackLabel =
    EYE_SCAN_TRACKS.find((t) => t.value === input.targetRoleTrack)?.label ||
    "Staff Software Engineer";

  return {
    scanScore,
    firstImpressionVerdict,
    aboveTheFoldGrade:
      scanScore >= 82
        ? "A- / Clear Anchor"
        : scanScore >= 64
          ? "B- / Needs Tighter Proof"
          : "C- / Vague Opening",
    quantifiedMetricCount,
    bulletDensityPct,
    whatRecruiterNoticesIn6Seconds: [
      `1) Detected ${quantifiedMetricCount} concrete numerical metrics across ${lines.length} scanned lines (${bulletDensityPct}% quantified density).`,
      buzzwordPurgeList.length > 0
        ? `2) Flagged ${buzzwordPurgeList.length} filler phrase(s) (${buzzwordPurgeList.map((b) => `'${b.phrase}'`).join(", ")}) above the fold.`
        : "2) Clean verb choices — zero generic resume clichés triggered.",
      `3) Checked against ${trackLabel} 6-second rubric${input.companyTarget ? ` for ${input.companyTarget}` : ""}.`,
    ],
    buzzwordPurgeList,
    rejectionTriggers,
    rewrittenTopThird: `TARGET HEADLINE — ${trackLabel}\nResilient ${trackLabel} delivering high-reliability architecture, quantified production latency/throughput wins, and cross-functional RFC leadership${input.companyTarget ? ` calibrated for ${input.companyTarget}` : ""}.`,
    actionChecklist: [
      "Put exact target role title directly under your name above the fold.",
      "Front-load your 2 highest-impact numbers inside the top 5 lines.",
      "Purge passive openers ('helped', 'worked on', 'responsible for') before applying.",
    ],
  };
}

/**
 * Simulates a 6-second recruiter skim and ATS rejection diagnosis on resume text.
 */
export async function runRecruiterEyeScan(
  input: EyeScanInput
): Promise<EyeScanReport> {
  const baseline = buildHeuristicEyeScan(input);
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey || apiKey === "dummy-key-for-build") {
    return baseline;
  }

  try {
    const prompt = `Simulate a tired Senior Tech Recruiter doing a strict 6-SECOND skim of this resume for a ${input.targetRoleTrack} role${input.companyTarget ? ` at ${input.companyTarget}` : ""}.

Resume Snapshot:
${input.resumeSnapshotText.slice(0, 4000)}

Return strict JSON matching:
{
  "scanScore": ${baseline.scanScore},
  "firstImpressionVerdict": "FAST-TRACK CALLBACK | BORDERLINE | PASS-OVER RISK — short tagline",
  "aboveTheFoldGrade": "letter grade + 3 word note",
  "quantifiedMetricCount": ${baseline.quantifiedMetricCount},
  "bulletDensityPct": ${baseline.bulletDensityPct},
  "whatRecruiterNoticesIn6Seconds": ["first 2-second eye catch", "second observation", "third observation"],
  "buzzwordPurgeList": [
    { "phrase": "exact cliché found", "replacementTip": "specific high-signal replacement" }
  ],
  "rejectionTriggers": [
    {
      "trigger": "short trigger name",
      "severity": "HIGH|MEDIUM",
      "recruiterReaction": "honest recruiter gut reaction",
      "fixScript": "exact fix"
    }
  ],
  "rewrittenTopThird": "crisp 3-line rewritten headline + metric-dense summary calibrated for ${input.targetRoleTrack}",
  "actionChecklist": ["step 1", "step 2", "step 3"]
}`;

    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "system",
          content:
            "You are a calibrated Principal Technical Recruiter at Stripe/Linear/Anthropic auditing resumes during a 6-second skim. Be blunt, constructive, and obsessively focused on impact clarity. Always output valid JSON.",
        },
        { role: "user", content: prompt },
      ],
      response_format: { type: "json_object" },
      temperature: 0.35,
    });

    const raw = completion.choices[0]?.message?.content;
    if (!raw) return baseline;

    const parsed = JSON.parse(raw) as Partial<EyeScanReport>;

    return {
      scanScore:
        typeof parsed.scanScore === "number"
          ? Math.max(15, Math.min(100, Math.round(parsed.scanScore)))
          : baseline.scanScore,
      firstImpressionVerdict:
        parsed.firstImpressionVerdict?.trim() || baseline.firstImpressionVerdict,
      aboveTheFoldGrade:
        parsed.aboveTheFoldGrade?.trim() || baseline.aboveTheFoldGrade,
      quantifiedMetricCount:
        typeof parsed.quantifiedMetricCount === "number"
          ? parsed.quantifiedMetricCount
          : baseline.quantifiedMetricCount,
      bulletDensityPct:
        typeof parsed.bulletDensityPct === "number"
          ? parsed.bulletDensityPct
          : baseline.bulletDensityPct,
      whatRecruiterNoticesIn6Seconds:
        Array.isArray(parsed.whatRecruiterNoticesIn6Seconds) &&
        parsed.whatRecruiterNoticesIn6Seconds.length > 0
          ? parsed.whatRecruiterNoticesIn6Seconds.slice(0, 4)
          : baseline.whatRecruiterNoticesIn6Seconds,
      buzzwordPurgeList: Array.isArray(parsed.buzzwordPurgeList)
        ? parsed.buzzwordPurgeList.slice(0, 6)
        : baseline.buzzwordPurgeList,
      rejectionTriggers:
        Array.isArray(parsed.rejectionTriggers) &&
        parsed.rejectionTriggers.length > 0
          ? parsed.rejectionTriggers.slice(0, 4)
          : baseline.rejectionTriggers,
      rewrittenTopThird:
        parsed.rewrittenTopThird?.trim() || baseline.rewrittenTopThird,
      actionChecklist:
        Array.isArray(parsed.actionChecklist) && parsed.actionChecklist.length > 0
          ? parsed.actionChecklist.slice(0, 4)
          : baseline.actionChecklist,
    };
  } catch (error) {
    console.warn("[eye-scan-auditor] Falling back to heuristic scan:", error);
    return baseline;
  }
}
