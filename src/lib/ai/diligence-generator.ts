/**
 * AI Reverse-Interview & Engineering Culture Due-Diligence Engine
 *
 * Detects hidden organizational, technical-debt, promotion-ceiling, and runway traps
 * from interviewer observations and equips candidates with diagnostic questions
 * that cannot easily be answered with generic PR fluff.
 */

import { openai } from "./client";

export type DiligenceStage =
  | "SEED_SERIES_A"
  | "GROWTH_UNICORN"
  | "PUBLIC_TECH"
  | "AI_STARTUP";

export const DILIGENCE_STAGES: {
  value: DiligenceStage;
  label: string;
  keyRiskFocus: string;
}[] = [
  {
    value: "AI_STARTUP",
    label: "Seed / Series A AI",
    keyRiskFocus: "Runway, PMF stability, wrapper risk, equity dilution",
  },
  {
    value: "SEED_SERIES_A",
    label: "Early SaaS / Series A-B",
    keyRiskFocus: "On-call firefighting, founder micromanagement, 409A fair value",
  },
  {
    value: "GROWTH_UNICORN",
    label: "Growth Unicorn / Pre-IPO",
    keyRiskFocus: "Re-orgs, promo freezes, middle-management bloat, secondary liquidity",
  },
  {
    value: "PUBLIC_TECH",
    label: "Established Public Tech",
    keyRiskFocus: "PIP quotas, Staff bar inflation, quarterly refresh cliffs, bureaucracy",
  },
];

export interface DiligenceQuestion {
  audience: "STAFF_IC" | "HIRING_MANAGER" | "VP_FOUNDER" | "RECRUITER";
  question: string;
  whatItUnlocks: string;
  greenFlagAnswer: string;
  redFlagAnswer: string;
}

export interface DiligencePillarScore {
  pillar: string;
  score: number;
  status: "GREEN" | "YELLOW" | "RED";
  evidence: string;
}

export interface CompanyDiligenceReport {
  healthScore: number;
  verdictLabel: string;
  executiveTakeaway: string;
  pillarScores: DiligencePillarScore[];
  redFlagsDetected: string[];
  reverseQuestions: DiligenceQuestion[];
  preSignVerifications: string[];
}

export interface DiligencePreset {
  id: string;
  label: string;
  company: string;
  role: string;
  companyStage: DiligenceStage;
  interviewerNotes: string;
  report: CompanyDiligenceReport;
}

export const DILIGENCE_PRESETS: Record<string, DiligencePreset> = {
  growth_unicorn_audit: {
    id: "growth_unicorn_audit",
    label: "Series C Scaleup • Post-Reorg Caution Audit",
    company: "ScalePay Technologies",
    role: "Staff Infrastructure Engineer",
    companyStage: "GROWTH_UNICORN",
    interviewerNotes:
      "Hiring manager seemed great and transparent, though mentioned they had two leadership re-orgs this year. Staff IC admitted on-call alerts spike around Monday deploys and CI takes 35 mins. Recruiter dodged sharing exact Staff promo counts over the last 12 months.",
    report: {
      healthScore: 68,
      verdictLabel: "YELLOW — High Scope, Probe Stability & Promo Bar",
      executiveTakeaway:
        "ScalePay offers compelling infrastructure complexity, yet two recent re-orgs, slow CI cycles (35m), and vague Staff promotion metrics suggest possible organizational churn and tech-debt drag. Press directly on EM stability and explicit L6 promotion rates before signing.",
      pillarScores: [
        {
          pillar: "Deploy Velocity & On-Call Load",
          score: 54,
          status: "RED",
          evidence: "35-minute CI pipeline and recurring Monday deploy alert spikes.",
        },
        {
          pillar: "Engineering Autonomy & RFCs",
          score: 76,
          status: "GREEN",
          evidence: "HM appears candid and supportive of technical modernization.",
        },
        {
          pillar: "Scope & Promotion Ceiling",
          score: 62,
          status: "YELLOW",
          evidence: "Recruiter hesitated on trailing 12-month Staff+ promotion stats.",
        },
        {
          pillar: "Runway & Equity Hygiene",
          score: 75,
          status: "YELLOW",
          evidence: "Late-stage private valuation requires checking secondary liquidity & 409A.",
        },
        {
          pillar: "Leadership Clarity & Churn",
          score: 58,
          status: "RED",
          evidence: "Two executive/org re-orgs within the past 12 months.",
        },
        {
          pillar: "Work Sustainability",
          score: 72,
          status: "YELLOW",
          evidence: "Manageable day-to-day outside on-call release regressions.",
        },
      ],
      redFlagsDetected: [
        "Two re-orgs in 12 months often indicates shifting roadmap accountability or executive turnover.",
        "35-minute CI paired with deploy-window pager spikes drains senior IC focus into reactive maintenance.",
        "Recruiter dodging historical Staff promotion counts frequently signals an informal promo freeze.",
      ],
      reverseQuestions: [
        {
          audience: "HIRING_MANAGER",
          question:
            "Looking specifically at the last two org transitions, what roadmap commitment stayed intact versus what got discarded mid-quarter?",
          whatItUnlocks:
            "Tests whether leadership protects team focus or repeatedly whipsaws engineering.",
          greenFlagAnswer:
            "Gives concrete examples of deprecated bets with blameless retrospectives and stable pod ownership.",
          redFlagAnswer:
            "Vague defensive answers ('hypergrowth shifts fast') without naming concrete stability.",
        },
        {
          audience: "STAFF_IC",
          question:
            "When was the last time an IC proposed stopping feature launches for 2 weeks to fix CI or flaky deploys—and did leadership fund it?",
          whatItUnlocks:
            "Separates real engineering autonomy from cosmetic 'we care about tech debt' slogans.",
          greenFlagAnswer:
            "Points to an actual funded reliability sprint and measured p95 CI improvement.",
          redFlagAnswer:
            "'We squeeze cleanup in on Fridays if tickets finish early.'",
        },
        {
          audience: "RECRUITER",
          question:
            "Out of the current Staff/Principal ICs on Payments Core, roughly what share were promoted internally vs hired externally in the last year?",
          whatItUnlocks:
            "Reveals whether top levels have a realistic growth ceiling after joining.",
          greenFlagAnswer:
            "Transparent mix of internal Staff promos alongside external domain hires.",
          redFlagAnswer:
            "Declines to answer or notes everyone above L5 came externally.",
        },
        {
          audience: "VP_FOUNDER",
          question:
            "Where is the board pressing Engineering hardest right now: gross-margin/infra cost optimization or net-new enterprise SKUs?",
          whatItUnlocks:
            "Exposes hidden cost-cutting pressure or impending headcount constraints.",
          greenFlagAnswer:
            "Crisp articulation of unit economics and multi-quarter hiring conviction.",
          redFlagAnswer:
            "Mixed signals claiming 'both at maximum speed with flat team size.'",
        },
      ],
      preSignVerifications: [
        "Request last 409A strike price, preferred shares outstanding, and exact fully-diluted ownership %.",
        "Confirm in writing which squad, EM, and charter you join on Day 1.",
        "Conduct 1 backchannel call with a former engineer who departed within 12 months.",
      ],
    },
  },
  seed_ai_diligence: {
    id: "seed_ai_diligence",
    label: "Series A AI • Founding Equity & Autonomy Check",
    company: "VectorFlow AI",
    role: "Founding Systems Engineer",
    companyStage: "AI_STARTUP",
    interviewerNotes:
      "Founders shipped strong growth from $0 to $2.4M ARR in 11 months with 9 engineers and ~28 months cash runway. Engineers deploy continuously 15x/day and own customer Slack channels directly. Zero formal promo ladder yet.",
    report: {
      healthScore: 86,
      verdictLabel: "GREEN — High-Trust Builder Culture (Verify Dilution Caps)",
      executiveTakeaway:
        "VectorFlow displays unusually strong early fundamentals: 28 months of runway, fast $0->$2.4M ARR traction, high deployment tempo, and low bureaucratic friction. Primary diligence centers on equity refreshers, option exercise windows, and founding customer concentration.",
      pillarScores: [
        {
          pillar: "Deploy Velocity & On-Call Load",
          score: 92,
          status: "GREEN",
          evidence: "Continuous 15x/day deploy tempo with tight customer feedback loops.",
        },
        {
          pillar: "Engineering Autonomy & RFCs",
          score: 90,
          status: "GREEN",
          evidence: "Direct design-partner ownership without slow middle-management layers.",
        },
        {
          pillar: "Scope & Promotion Ceiling",
          score: 84,
          status: "GREEN",
          evidence: "Uncapped foundational architecture ownership at sub-10-engineer scale.",
        },
        {
          pillar: "Runway & Equity Hygiene",
          score: 85,
          status: "GREEN",
          evidence: "~28 months runway + strong ARR inflection; verify 10-yr post-termination exercise.",
        },
        {
          pillar: "Leadership Clarity & Churn",
          score: 86,
          status: "GREEN",
          evidence: "Cohesive 9-person founding execution cadence.",
        },
        {
          pillar: "Work Sustainability",
          score: 76,
          status: "YELLOW",
          evidence: "Early-stage intensity expected around enterprise onboarding bursts.",
        },
      ],
      redFlagsDetected: [
        "Revenue concentration check needed: ensure $2.4M ARR isn't 60%+ reliant on 1–2 pilot contracts.",
        "Absence of formal career ladders is normal at 9 engineers—clarify how Founding -> Staff/Head-of paths evolve.",
      ],
      reverseQuestions: [
        {
          audience: "VP_FOUNDER",
          question:
            "Of the $2.4M ARR today, what percentage comes from annual self-renewing contracts vs short-term design-partner pilots?",
          whatItUnlocks:
            "Distinguishes durable product-market fit from founder-sold services.",
          greenFlagAnswer:
            "High multi-customer cohort retention and expanding usage metrics.",
          redFlagAnswer:
            "Refuses to share cohort retention or relies on one friendly investor customer.",
        },
        {
          audience: "STAFF_IC",
          question:
            "When an urgent enterprise customer request conflicts with platform stability or eval coverage, how has the CTO historically resolved it?",
          whatItUnlocks:
            "Tests whether engineering quality survives early sales urgency.",
          greenFlagAnswer:
            "Gives examples of saying 'no' cleanly or scoping safe prototypes behind feature flags.",
          redFlagAnswer:
            "'We hardcode customer hacks onto main over the weekend and clean it up never.'",
        },
      ],
      preSignVerifications: [
        "Verify post-termination option exercise window (aim for 5–10 years vs strict 90-day cliff).",
        "Confirm 83(b) early-exercise eligibility if strike price is still low.",
        "Ask about Series B fundraising milestones targeted over next 12 months.",
      ],
    },
  },
};

export interface GenerateDiligenceInput {
  company: string;
  role: string;
  companyStage: DiligenceStage;
  interviewerNotes?: string;
  jobDescription?: string;
  dossierSummary?: string;
  debriefRedFlags?: string[];
}

function buildHeuristicDiligence(
  input: GenerateDiligenceInput
): CompanyDiligenceReport {
  const notes = `${input.interviewerNotes || ""} ${(input.debriefRedFlags || []).join(" ")}`.toLowerCase();

  let deployScore = 78;
  let autonomyScore = 80;
  let promoScore = 74;
  let runwayScore = input.companyStage === "PUBLIC_TECH" ? 86 : 72;
  let clarityScore = 78;
  let sustainScore = 76;

  const detectedFlags: string[] = [];

  if (notes.includes("reorg") || notes.includes("re-org") || notes.includes("churn") || notes.includes("turnover")) {
    clarityScore -= 22;
    detectedFlags.push("Recent org restructuring / leadership turnover observed — validate pod charter stability before accepting.");
  }
  if (notes.includes("oncall") || notes.includes("on-call") || notes.includes("pager") || notes.includes("slow ci") || notes.includes("tech debt")) {
    deployScore -= 22;
    sustainScore -= 14;
    detectedFlags.push("Elevated operational toil / CI bottlenecks surfaced — check dedicated reliability allocation.");
  }
  if (notes.includes("freeze") || notes.includes("dodged") || notes.includes("promo") || notes.includes("pip")) {
    promoScore -= 20;
    detectedFlags.push("Ambiguous leveling / promotion transparency — ask for historical Staff promo stats vs external hires.");
  }
  if (notes.includes("runway") || notes.includes("layoff") || notes.includes("burn")) {
    runwayScore -= 20;
    detectedFlags.push("Runway / headcount contraction cues present — confirm 18+ months funded runway and team profitability path.");
  }
  if (notes.includes("weekend") || notes.includes("burnout") || notes.includes("60 hr") || notes.includes("crunch")) {
    sustainScore -= 24;
    detectedFlags.push("Signals of recurring crunch expectations — probe post-incident boundaries and missed-deadline norms.");
  }

  if (detectedFlags.length === 0) {
    detectedFlags.push(
      `No acute red flags logged yet for ${input.company} — use the diagnostic reverse questions below during your next Hiring Manager & Staff IC rounds.`
    );
  }

  const toStatus = (score: number): "GREEN" | "YELLOW" | "RED" =>
    score >= 78 ? "GREEN" : score >= 64 ? "YELLOW" : "RED";

  const pillarScores: DiligencePillarScore[] = [
    {
      pillar: "Deploy Velocity & On-Call Load",
      score: deployScore,
      status: toStatus(deployScore),
      evidence: deployScore < 65 ? "Operational toil / slow CI signals noted." : "Healthy delivery hygiene assumed; verify deploy cadence.",
    },
    {
      pillar: "Engineering Autonomy & RFCs",
      score: autonomyScore,
      status: toStatus(autonomyScore),
      evidence: "Check whether ICs co-own RFC scope or passively execute top-down tickets.",
    },
    {
      pillar: "Scope & Promotion Ceiling",
      score: promoScore,
      status: toStatus(promoScore),
      evidence: promoScore < 65 ? "Promotion ambiguity or leveling friction flagged." : "Verify clear path from Senior to Staff+ within org.",
    },
    {
      pillar: "Runway & Equity Hygiene",
      score: runwayScore,
      status: toStatus(runwayScore),
      evidence:
        input.companyStage === "PUBLIC_TECH"
          ? "Liquid RSUs — verify annual refresher bands to avoid Year-4 cliff."
          : "Private equity — inspect 409A vs preferred price & runway months.",
    },
    {
      pillar: "Leadership Clarity & Churn",
      score: clarityScore,
      status: toStatus(clarityScore),
      evidence: clarityScore < 65 ? "Org churn / re-org instability mentioned." : "Verify EM tenure and cross-team roadmap stability.",
    },
    {
      pillar: "Work Sustainability",
      score: sustainScore,
      status: toStatus(sustainScore),
      evidence: sustainScore < 65 ? "Crunch or sustained urgency risks flagged." : "Probe evening/weekend norm outside major launches.",
    },
  ];

  const healthScore = Math.round(
    pillarScores.reduce((sum, p) => sum + p.score, 0) / pillarScores.length
  );

  const verdictLabel =
    healthScore >= 80
      ? "GREEN — Strong Org Health Signals"
      : healthScore >= 66
        ? "YELLOW — Probe Flagged Areas Before Signing"
        : "RED — Acute Org / Burnout / Stability Risks";

  return {
    healthScore,
    verdictLabel,
    executiveTakeaway: `${input.company} (${input.role}, ${input.companyStage.replace(/_/g, " ")}) scores ${healthScore}/100 on preliminary reverse-diligence signals. Deploy these targeted interviewer questions to validate autonomy, stability, and equity hygiene before committing.`,
    pillarScores,
    redFlagsDetected: detectedFlags,
    reverseQuestions: [
      {
        audience: "HIRING_MANAGER",
        question:
          "Tell me about the last time your team missed an aggressive roadmap commitment—how did leadership adjust scope, and what changed afterward?",
        whatItUnlocks: "Exposes psychological safety vs panic-crunch culture.",
        greenFlagAnswer: "Honest postmortem scope trim + clearer upfront estimation.",
        redFlagAnswer: "Blames individual engineers or implies everyone worked weekends.",
      },
      {
        audience: "STAFF_IC",
        question:
          "What percentage of your average week goes toward unplanned on-call interrupts vs planned architectural roadmap work?",
        whatItUnlocks: "Surfaces hidden operational tax and flaky infrastructure debt.",
        greenFlagAnswer: "Concrete metric (<15% interrupts) with funded reliability SLIs.",
        redFlagAnswer: "Laughs nervously or admits firefighting dominates most sprints.",
      },
      {
        audience: "RECRUITER",
        question:
          "How are annual equity refreshers and performance calibrations structured after Year 1 to prevent a total-comp drop?",
        whatItUnlocks: "Reveals Year-2 to Year-4 comp durability.",
        greenFlagAnswer: "Explains transparent refresher equity grants by rating band.",
        redFlagAnswer: "Dodges refreshers or states grants are strictly one-time sign-on.",
      },
      {
        audience: "VP_FOUNDER",
        question:
          "What top technical bottleneck is blocking the business from 3x'ing revenue or reliability over the next 12 months?",
        whatItUnlocks: "Tests executive technical clarity and where your seat actually matters.",
        greenFlagAnswer: "Sharp, data-backed bottleneck tying straight to this role.",
        redFlagAnswer: "Vague buzzwords with no concrete architectural diagnosis.",
      },
    ],
    preSignVerifications: [
      "Confirm exact squad, manager tenure, and L4/L5/L6 leveling band in writing.",
      input.companyStage === "PUBLIC_TECH"
        ? "Verify RSU vesting schedule, refresher cadence, and any bonus clawbacks."
        : "Ask for fully diluted share count, 409A strike price, and cash runway months.",
      "Do one quiet backchannel reference check on your future Hiring Manager.",
    ],
  };
}

/**
 * Generates an engineering org health & reverse-interview due-diligence scorecard.
 */
export async function generateCompanyDiligenceReport(
  input: GenerateDiligenceInput
): Promise<CompanyDiligenceReport> {
  const baseline = buildHeuristicDiligence(input);
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey || apiKey === "dummy-key-for-build") {
    return baseline;
  }

  try {
    const prompt = `Conduct an uncompromising Engineering Culture & Offer Due-Diligence Audit for a candidate evaluating ${input.company} (${input.role}, Stage=${input.companyStage}).

Interviewer Observations / Candidate Notes:
${input.interviewerNotes || "Initial screening stage — craft high-signal probing questions."}

Prior Debrief Red Flags Observed:
${input.debriefRedFlags && input.debriefRedFlags.length > 0 ? input.debriefRedFlags.join("\n") : "None logged yet"}

Cached Company Context:
${input.dossierSummary ? input.dossierSummary.slice(0, 600) : "Not cached"}

Return strict JSON matching:
{
  "healthScore": 78,
  "verdictLabel": "GREEN | YELLOW | RED — short 4-6 word headline",
  "executiveTakeaway": "2-3 direct executive sentences grading org health, stability, and what remains unproven",
  "pillarScores": [
    {
      "pillar": "Deploy Velocity & On-Call Load",
      "score": 76,
      "status": "GREEN|YELLOW|RED",
      "evidence": "1 concise sentence"
    }
  ],
  "redFlagsDetected": ["flag or watch item 1", "flag 2"],
  "reverseQuestions": [
    {
      "audience": "HIRING_MANAGER|STAFF_IC|RECRUITER|VP_FOUNDER",
      "question": "sharp non-dodgeable reverse question",
      "whatItUnlocks": "what truth it forces out",
      "greenFlagAnswer": "credible good answer",
      "redFlagAnswer": "PR evasion or danger answer"
    }
  ],
  "preSignVerifications": ["concrete diligence check 1", "check 2", "check 3"]
}
Include 6 pillars in pillarScores and 4 audience-diverse reverseQuestions.`;

    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "system",
          content:
            "You are a cynical, deeply experienced Staff+ engineering career advisor protecting candidates from toxic re-orgs, fake Staff titles, operational burnout, and underwater startup equity. Always return strict valid JSON.",
        },
        { role: "user", content: prompt },
      ],
      response_format: { type: "json_object" },
      temperature: 0.4,
    });

    const raw = completion.choices[0]?.message?.content;
    if (!raw) return baseline;

    const parsed = JSON.parse(raw) as Partial<CompanyDiligenceReport>;

    return {
      healthScore:
        typeof parsed.healthScore === "number"
          ? Math.max(15, Math.min(100, Math.round(parsed.healthScore)))
          : baseline.healthScore,
      verdictLabel: parsed.verdictLabel?.trim() || baseline.verdictLabel,
      executiveTakeaway:
        parsed.executiveTakeaway?.trim() || baseline.executiveTakeaway,
      pillarScores:
        Array.isArray(parsed.pillarScores) && parsed.pillarScores.length >= 4
          ? parsed.pillarScores.slice(0, 6)
          : baseline.pillarScores,
      redFlagsDetected:
        Array.isArray(parsed.redFlagsDetected) && parsed.redFlagsDetected.length > 0
          ? parsed.redFlagsDetected.slice(0, 5)
          : baseline.redFlagsDetected,
      reverseQuestions:
        Array.isArray(parsed.reverseQuestions) && parsed.reverseQuestions.length > 0
          ? parsed.reverseQuestions.slice(0, 6)
          : baseline.reverseQuestions,
      preSignVerifications:
        Array.isArray(parsed.preSignVerifications) &&
        parsed.preSignVerifications.length > 0
          ? parsed.preSignVerifications.slice(0, 5)
          : baseline.preSignVerifications,
    };
  } catch (error) {
    console.warn("[diligence-generator] Falling back to heuristic diligence:", error);
    return baseline;
  }
}
