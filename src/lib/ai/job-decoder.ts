/**
 * AI Job Description Red-Flag & Hidden-Signal Decoder
 *
 * Translates coded corporate & startup JD euphemisms ("fast-paced", "wear many hats",
 * "10x rockstar", vague comp, unicorn wishlist scope), calibrates actual seniority vs title,
 * and arms candidates with sharp screen verification questions + resume pitch hooks.
 */

import { openai } from "./client";

export interface DecodedJdSignal {
  severity: "RED_FLAG" | "YELLOW_SIGNAL" | "GREEN_FLAG";
  quotedPhrase: string;
  decodedTranslation: string;
  verificationQuestion: string;
}

export interface JobDecoderReport {
  clarityScore: number;
  applyVerdict: "HIGH_SIGNAL_PRIORITY" | "PROCEED_WITH_QUESTIONS" | "CHAOS_OR_GHOST_RISK";
  inferredRealLevel: string;
  summaryDiagnosis: string;
  greenFlags: string[];
  decodedSignals: DecodedJdSignal[];
  top3ResumeHooks: string[];
  hmScreenQuestions: string[];
}

interface HeuristicSignalRule {
  pattern: RegExp;
  severity: "RED_FLAG" | "YELLOW_SIGNAL" | "GREEN_FLAG";
  phrase: string;
  translation: string;
  question: string;
}

const DECODER_RULES: HeuristicSignalRule[] = [
  {
    pattern: /\b(rockstar|ninja|wizard|10x engineer|work hard,? play hard)\b/i,
    severity: "RED_FLAG",
    phrase: '"Rockstar / Ninja / Work hard play hard"',
    translation: "Signals immature engineering leadership expecting heroics over repeatable architecture and healthy boundaries.",
    question: "What did sprint planning and incident response look like over the past two weeks?",
  },
  {
    pattern: /\b(wear many hats|fast[- ]paced environment|hit the ground running|zero hand[- ]holding)\b/i,
    severity: "YELLOW_SIGNAL",
    phrase: '"Wear many hats / fast-paced / zero hand-holding"',
    translation: "Minimal onboarding docs, shifting roadmap priorities, and you will likely cover DevOps, QA, and support alongside feature work.",
    question: "Which 3 domains will this role own strictly in Months 1–3, and what is explicitly out of scope?",
  },
  {
    pattern: /\bcompetitive (?:salary|compensation|pay)\b/i,
    severity: "YELLOW_SIGNAL",
    phrase: '"Competitive salary / compensation" (omits numeric range)',
    translation: "Comp band is unanchored or below top-of-market; expect heavy negotiation friction unless you anchor early.",
    question: "Before investing in full technical rounds, can you confirm the approved base and equity range for this level?",
  },
  {
    pattern: /\b(?:24\/7|nights and weekends|extreme ownership|always available)\b/i,
    severity: "RED_FLAG",
    phrase: '"Always available / extreme hours expectation"',
    translation: "Fragile production systems with unsustainably noisy on-call rotations and thin staffing.",
    question: "How many engineers share the primary on-call rotation, and how many pages fired outside business hours last month?",
  },
  {
    pattern: /\$\d{2,3}k\s*-\s*\$\d{2,3}k|\d{3},\d{3}/i,
    severity: "GREEN_FLAG",
    phrase: "Explicit salary band published upfront",
    translation: "Strong signal of structured leveling, finance-approved headcount, and transparent comp hygiene.",
    question: "Where within the published band does this role typically level based on distributed-systems scope?",
  },
  {
    pattern: /\b(rfc|on[- ]call runbook|post[- ]mortem|testing|observability|slo|p99)\b/i,
    severity: "GREEN_FLAG",
    phrase: "Explicit engineering rigor cues (RFCs, SLOs, testing, observability)",
    translation: "Mature technical culture that rewards clean architecture rather than reactive duct tape.",
    question: "Can you walk me through a recent RFC the team authored and how disagreements were resolved?",
  },
];

function inferRealLevel(position: string, text: string): string {
  const combined = `${position} ${text}`.toLowerCase();
  if (/\b(principal|distinguished|l7)\b/.test(combined)) return "L7 Principal";
  if (/\b(staff|l6|tech lead|architect)\b/.test(combined)) return "L6 Staff / Architect";
  if (/\b(manager|em|director|vp)\b/.test(combined)) return "Engineering Leadership";
  if (/\b(founding)\b/.test(combined)) return "Founding Engineer (0-to-1)";
  if (/\b(senior|l5)\b/.test(combined)) return "L5 Senior Engineer";
  return "L4 Mid-Level / Product SWE";
}

function buildHeuristicDecode(params: {
  company: string;
  position: string;
  rawJdText: string;
}): JobDecoderReport {
  const text = params.rawJdText;
  const lower = text.toLowerCase();

  const decodedSignals: DecodedJdSignal[] = [];
  const greenFlags: string[] = [];

  for (const rule of DECODER_RULES) {
    if (rule.pattern.test(text)) {
      if (rule.severity === "GREEN_FLAG") {
        greenFlags.push(`${rule.phrase} — ${rule.translation}`);
      }
      decodedSignals.push({
        severity: rule.severity,
        quotedPhrase: rule.phrase,
        decodedTranslation: rule.translation,
        verificationQuestion: rule.question,
      });
    }
  }

  // Detect Unicorn Wishlist Syndrome (too many unrelated stacks in one req)
  const stackMatches = (
    lower.match(/\b(react|kubernetes|rust|kafka|pytorch|terraform|ios|swift|solidity|graphql|snowflake)\b/g) ||
    []
  );
  const uniqueStacks = new Set(stackMatches).size;
  if (uniqueStacks >= 5) {
    decodedSignals.push({
      severity: "RED_FLAG",
      quotedPhrase: `Unicorn Wishlist (${uniqueStacks}+ disparate stacks required in 1 role)`,
      decodedTranslation:
        "HR copy-pasted every buzzword in the company stack — high chance of vague hiring bar or stalled search.",
      verificationQuestion:
        "Which 2 technologies in this JD actually account for 80% of day-to-day work in the first 90 days?",
    });
  }

  if (decodedSignals.length === 0) {
    decodedSignals.push({
      severity: "YELLOW_SIGNAL",
      quotedPhrase: "Generalist role scope without clear 90-day success outcomes",
      decodedTranslation:
        "Ask the Hiring Manager to define what distinguishes a 'Top 10%' performer at 6 months before onsite loops.",
      verificationQuestion: `What specific technical bottleneck at ${params.company} triggered opening this ${params.position} headcount?`,
    });
  }

  const redCount = decodedSignals.filter((s) => s.severity === "RED_FLAG").length;
  const yellowCount = decodedSignals.filter((s) => s.severity === "YELLOW_SIGNAL").length;
  const greenCount = greenFlags.length;

  let score = 74 - redCount * 18 - yellowCount * 8 + greenCount * 9;
  if (text.length < 300) score -= 12;
  score = Math.max(18, Math.min(96, score));

  const applyVerdict: JobDecoderReport["applyVerdict"] =
    score >= 72
      ? "HIGH_SIGNAL_PRIORITY"
      : score >= 48
      ? "PROCEED_WITH_QUESTIONS"
      : "CHAOS_OR_GHOST_RISK";

  const inferredLevel = inferRealLevel(params.position, text);

  return {
    clarityScore: score,
    applyVerdict,
    inferredRealLevel: inferredLevel,
    summaryDiagnosis:
      applyVerdict === "HIGH_SIGNAL_PRIORITY"
        ? `${params.company} — ${params.position} shows clear scoping and mature engineering signals (${inferredLevel}). Prioritize warm outreach + tailored proof.`
        : applyVerdict === "PROCEED_WITH_QUESTIONS"
        ? `Solid opportunity on paper, though ${redCount + yellowCount} coded phrase(s) point to boundary or comp ambiguity. Probe these during your screen.`
        : `High risk of burnout expectations, unrealistic wishlist scope, or uncalibrated leveling at ${params.company}. Clarify expectations before committing full onsite time.`,
    greenFlags:
      greenFlags.length > 0
        ? greenFlags
        : ["No blatant toxicity detected, though concrete engineering maturity cues (SLOs/RFCs/comp band) should be verified live."],
    decodedSignals,
    top3ResumeHooks: [
      `Mirror ${params.company}'s primary operational constraint with 1 quantified latency, scale, or reliability metric above the fold.`,
      `Highlight cross-functional RFC authorship and ownership matching the ${inferredLevel} scope.`,
      `Include a live repository or architectural case study demonstrating production rigor rather than feature lists.`,
    ],
    hmScreenQuestions: decodedSignals.slice(0, 3).map((s) => s.verificationQuestion),
  };
}

/**
 * Decodes JD euphemisms, hidden risks, and leveling cues via OpenAI (with heuristic fallback).
 */
export async function decodeJobDescriptionSignals(params: {
  company: string;
  position: string;
  rawJdText: string;
}): Promise<JobDecoderReport> {
  const heuristic = buildHeuristicDecode(params);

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
          content: `You are a Principal Technical Recruiter & Staff Engineering Career Strategist decoding job descriptions to save candidates from chaotic orgs, down-leveling traps, and ghost jobs.
Respond strictly in JSON matching this schema:
{
  "clarityScore": number (0-100),
  "applyVerdict": "HIGH_SIGNAL_PRIORITY" | "PROCEED_WITH_QUESTIONS" | "CHAOS_OR_GHOST_RISK",
  "inferredRealLevel": string (e.g. "L5 Senior / Uncalibrated L6 Scope"),
  "summaryDiagnosis": string,
  "greenFlags": string[],
  "decodedSignals": [{
    "severity": "RED_FLAG" | "YELLOW_SIGNAL" | "GREEN_FLAG",
    "quotedPhrase": string,
    "decodedTranslation": string,
    "verificationQuestion": string
  }],
  "top3ResumeHooks": string[] (exact 3 items),
  "hmScreenQuestions": string[] (exact 3 high-agency screen questions)
}
Quote real phrases from the pasted JD text whenever spotting flags.`,
        },
        {
          role: "user",
          content: `Company: ${params.company}
Position Title: ${params.position}

JOB DESCRIPTION TEXT:
${params.rawJdText}`,
        },
      ],
    });

    const content = completion.choices[0]?.message?.content;
    if (!content) return heuristic;

    const parsed = JSON.parse(content) as Partial<JobDecoderReport>;
    return {
      clarityScore:
        typeof parsed.clarityScore === "number"
          ? Math.max(5, Math.min(99, Math.round(parsed.clarityScore)))
          : heuristic.clarityScore,
      applyVerdict:
        parsed.applyVerdict === "HIGH_SIGNAL_PRIORITY" ||
        parsed.applyVerdict === "PROCEED_WITH_QUESTIONS" ||
        parsed.applyVerdict === "CHAOS_OR_GHOST_RISK"
          ? parsed.applyVerdict
          : heuristic.applyVerdict,
      inferredRealLevel: parsed.inferredRealLevel || heuristic.inferredRealLevel,
      summaryDiagnosis: parsed.summaryDiagnosis || heuristic.summaryDiagnosis,
      greenFlags:
        Array.isArray(parsed.greenFlags) && parsed.greenFlags.length > 0
          ? parsed.greenFlags
          : heuristic.greenFlags,
      decodedSignals:
        Array.isArray(parsed.decodedSignals) && parsed.decodedSignals.length > 0
          ? parsed.decodedSignals
          : heuristic.decodedSignals,
      top3ResumeHooks:
        Array.isArray(parsed.top3ResumeHooks) && parsed.top3ResumeHooks.length > 0
          ? parsed.top3ResumeHooks.slice(0, 3)
          : heuristic.top3ResumeHooks,
      hmScreenQuestions:
        Array.isArray(parsed.hmScreenQuestions) && parsed.hmScreenQuestions.length > 0
          ? parsed.hmScreenQuestions.slice(0, 3)
          : heuristic.hmScreenQuestions,
    };
  } catch (error) {
    console.error("Error decoding JD signals via OpenAI, using heuristic:", error);
    return heuristic;
  }
}

export interface JobDecoderPresetSample {
  id: string;
  label: string;
  company: string;
  position: string;
  rawJdText: string;
  report: JobDecoderReport;
}

const PRESET_CHAOS_JD = `Veloce Stealth AI is seeking a 10x rockstar Founding Staff Engineer to hit the ground running with zero hand-holding in a fast-paced work hard play hard startup! You will wear many hats across React, Kubernetes, PyTorch, Rust, Kafka, Snowflake, and Solidity while owning 24/7 on-call reliability for enterprise launches. Competitive salary and generous equity!`;

const PRESET_HIGH_CLARITY_JD = `Stripe Payments Ledger Core — Staff Backend Engineer ($245k - $310k base + RSU). Own idempotent double-entry ledger throughput above 35k TPS, author technical RFCs reviewed across Payments Infra, maintain <15ms p99 latency SLOs with automated integration testing and canary observability. Collaborate with 2 partner squads on zero-downtime Postgres sharding.`;

export const JOB_DECODER_PRESETS: Record<string, JobDecoderPresetSample> = {
  "burnout-wishlist": {
    id: "burnout-wishlist",
    label: "Chaos & Unicorn Wishlist Trap (Stealth Startup)",
    company: "Veloce Stealth AI",
    position: "Founding Staff Engineer",
    rawJdText: PRESET_CHAOS_JD,
    report: buildHeuristicDecode({
      company: "Veloce Stealth AI",
      position: "Founding Staff Engineer",
      rawJdText: PRESET_CHAOS_JD,
    }),
  },
  "stripe-high-clarity": {
    id: "stripe-high-clarity",
    label: "High-Clarity Staff Req (Stripe Benchmark)",
    company: "Stripe",
    position: "Staff Backend Engineer, Ledger",
    rawJdText: PRESET_HIGH_CLARITY_JD,
    report: buildHeuristicDecode({
      company: "Stripe",
      position: "Staff Backend Engineer, Ledger",
      rawJdText: PRESET_HIGH_CLARITY_JD,
    }),
  },
};
