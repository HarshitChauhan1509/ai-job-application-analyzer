/**
 * AI Career Pivot, Layoff, Gap & Tenure-Risk Narrative Shield
 *
 * Equips candidates facing screening friction (layoffs, employment gaps, short stints,
 * domain pivots, or EM -> Staff IC boomerangs) with calm, confident, non-defensive framing:
 * 1. Secret Recruiter / HM Fear Diagnosis & Shield Strength Score
 * 2. 25-Second Spoken Screen Script, Written ATS Note & Pivot-to-Value Bridge
 * 3. Defensive Phrases to Ban + Crisp Replacement Reframes
 * 4. 3 Adversarial Screen Follow-Up Probes with Calibrated Answers
 */

import { openai } from "./client";

export type NarrativeScenarioType =
  | "LAYOFF_RESTRUCTURING"
  | "CAREER_GAP_SABBATICAL"
  | "SHORT_TENURE_HOPPING"
  | "TRACK_PIVOT"
  | "EM_TO_IC_BOOMERANG";

export type NarrativeRiskLevel =
  | "HIGH_SCRUTINY"
  | "MODERATE_FRICTION"
  | "LOW_FRICTION_CLEAN";

export const NARRATIVE_SCENARIO_TYPES: {
  value: NarrativeScenarioType;
  label: string;
  recruiterFear: string;
}[] = [
  {
    value: "LAYOFF_RESTRUCTURING",
    label: "Layoff / Org Restructuring",
    recruiterFear: "Silent fear that it was performance-based rather than macro/org elimination.",
  },
  {
    value: "CAREER_GAP_SABBATICAL",
    label: "Employment Gap / Sabbatical",
    recruiterFear: "Worry about technical rustiness, unresolved burnout, or stalled momentum.",
  },
  {
    value: "SHORT_TENURE_HOPPING",
    label: "Short Tenures (<14 Months)",
    recruiterFear: "Flight-risk bias: fear you'll churn right after finishing 4-month onboarding.",
  },
  {
    value: "TRACK_PIVOT",
    label: "Domain / Stack Track Pivot",
    recruiterFear: "Concern you need expensive ramp time vs. ready-on-day-one specialists.",
  },
  {
    value: "EM_TO_IC_BOOMERANG",
    label: "EM -> Staff IC Boomerang",
    recruiterFear: "Doubt over whether you still love shipping deep code & won't miss authority.",
  },
];

export interface BannedPhraseReplacement {
  toxicOrWeakPhrase: string;
  whyItBackfires: string;
  executiveReplacement: string;
}

export interface AdversarialProbeDrill {
  bluntProbe: string;
  hiddenTest: string;
  calmStaffResponse: string;
}

export interface NarrativeShieldReport {
  headlineTitle: string;
  shieldScore: number;
  riskLevel: NarrativeRiskLevel;
  bluntRecruiterFear: string;
  verbalScript25s: string;
  writtenApplicationBlurb: string;
  pivotToValueBridge: string;
  redFlagPhrasesToBan: BannedPhraseReplacement[];
  adversarialFollowUpDrills: AdversarialProbeDrill[];
}

function buildHeuristicNarrativeShield(params: {
  scenarioType: NarrativeScenarioType;
  targetRole: string;
  rawSituation: string;
}): NarrativeShieldReport {
  const scenarioMeta =
    NARRATIVE_SCENARIO_TYPES.find((s) => s.value === params.scenarioType) ||
    NARRATIVE_SCENARIO_TYPES[0];
  const role = params.targetRole.trim() || "Staff Software Engineer";
  const text = params.rawSituation.trim();
  const hasConcreteProof =
    /ship|built|open source|project|latency|revenue|metrics|promoted|mentor|production|\d+%/i.test(
      text
    );

  const shieldScore = hasConcreteProof ? 82 : 66;
  const riskLevel: NarrativeRiskLevel =
    params.scenarioType === "SHORT_TENURE_HOPPING" ||
    params.scenarioType === "EM_TO_IC_BOOMERANG"
      ? hasConcreteProof
        ? "MODERATE_FRICTION"
        : "HIGH_SCRUTINY"
      : hasConcreteProof
      ? "LOW_FRICTION_CLEAN"
      : "MODERATE_FRICTION";

  const headlineTitle = `${scenarioMeta.label} — ${role}`;

  let verbalScript25s = "";
  let writtenApplicationBlurb = "";
  let pivotToValueBridge = "";

  switch (params.scenarioType) {
    case "LAYOFF_RESTRUCTURING":
      verbalScript25s = `My previous division went through a broader restructuring alongside product consolidation after shipping our core milestone cleanly. I left on strong terms with manager references lined up, and I'm focused now on ${role} teams where I can apply that same architecture ownership at high velocity.`;
      writtenApplicationBlurb = `Part of a broader org restructuring following successful Q4 platform delivery (references available). Excited to bring that production scale and execution rigor directly into ${role}.`;
      pivotToValueBridge = `After stating the org cut in one calm sentence, pivot immediately: "Specifically, in the 6 months prior to the re-org I owned [Project/Metric]—which maps closely to your roadmap for..."`;
      break;
    case "CAREER_GAP_SABBATICAL":
      verbalScript25s = `I took a planned window away from full-time employment to handle personal priorities intentionally and build sharp side-project depth cleanly without rushing into the wrong fit. Over the past few months I've stayed hands-on shipping systems work, and I'm energized to commit multi-year to a high-leverage ${role} seat.`;
      writtenApplicationBlurb = `Following an intentional personal break while staying technically active in production prototyping, I'm ready for long-term execution as a ${role}.`;
      pivotToValueBridge = `Mention a concrete repository, benchmark, or technical artifact from the last 60 days so technical currency is proven before the interviewer even wonders.`;
      break;
    case "SHORT_TENURE_HOPPING":
      verbalScript25s = `Looking closely at those stints, the common thread wasn't restlessness—in one case the startup pivoted runway after 9 months, and I intentionally optimized my next move around durable unit economics and long-term architectural continuity. For this ${role} role, product-market maturity and multi-year ownership are my #1 filter.`;
      writtenApplicationBlurb = `Recent short stint resulted from company runway restructuring; targeting my next multi-year technical home with durable product-market fit as ${role}.`;
      pivotToValueBridge = `Highlight your longest prior tenure (3+ yrs) or multi-quarter architecture arc right away, plus exact criteria showing why you plan to stay 4+ years here.`;
      break;
    case "EM_TO_IC_BOOMERANG":
      verbalScript25s = `I stepped into engineering management when our org needed hiring and delivery scaffolding, and I'm proud of scaling that team safely. Doing that job taught me my highest-leverage energy comes from deep system design, critical-path code reviews, and technical architecture—so I'm returning deliberately to a hands-on ${role} track long term.`;
      writtenApplicationBlurb = `Transitioning deliberately back from EM into hands-on Staff IC architecture after scaling engineering delivery—bringing org alignment instincts alongside deep daily coding.`;
      pivotToValueBridge = `Reassure the hiring manager explicitly: "I've already scratched the management itch; what I actually miss daily is writing design docs, profiling bottlenecks, and shipping tough code."`;
      break;
    default:
      verbalScript25s = `While my earlier titles leaned toward adjacent systems, over the last year I've deliberately pushed deeper into backend reliability, performance engineering, and end-to-end production ownership. That cross-stack intuition lets me spot integration bottlenecks early as a ${role}.`;
      writtenApplicationBlurb = `Bringing full-lifecycle production engineering rigor with deep recent hands-on execution aligned directly with ${role} deliverables.`;
      pivotToValueBridge = `Anchor 70% of your pitch on shared production invariants (latency, CI reliability, API contracts) rather than apologizing for missing framework trivia.`;
      break;
  }

  return {
    headlineTitle,
    shieldScore,
    riskLevel,
    bluntRecruiterFear: scenarioMeta.recruiterFear,
    verbalScript25s,
    writtenApplicationBlurb,
    pivotToValueBridge,
    redFlagPhrasesToBan: [
      {
        toxicOrWeakPhrase: '"Management was toxic / chaotic and had no vision"',
        whyItBackfires: "Signals low composure under ambiguity and makes interviewers fear you'll blame future peers.",
        executiveReplacement:
          '"Leadership shifted strategic priorities toward a different business line, which no longer matched my core systems strengths."',
      },
      {
        toxicOrWeakPhrase: '"I needed time off because I was completely burned out"',
        whyItBackfires: "Triggers fear that standard startup intensity will cause another sudden departure.",
        executiveReplacement:
          '"I wrapped a multi-year delivery sprint, took a planned reset to recharge cleanly, and returned excited for durable long-term building."',
      },
      {
        toxicOrWeakPhrase: '"I\'m open to whatever—honestly just looking for my next challenge"',
        whyItBackfires: "Sounds unfocused or desperate rather than selective and calibrated.",
        executiveReplacement:
          `"My #1 filter now is a hands-on ${role} team shipping mission-critical systems with strong engineering craft."`,
      },
    ],
    adversarialFollowUpDrills: [
      {
        bluntProbe: "Why should we be confident you won't leave again in under a year?",
        hiddenTest: "Retention & filter-alignment check.",
        calmStaffResponse:
          "Point to 2 specific diligence traits of *their* company (profitable growth / tech stack maturity / clear technical roadmap) explaining why it eliminates past mismatch.",
      },
      {
        bluntProbe: "Was that restructuring performance-related or team-wide, and will your former manager vouch for you?",
        hiddenTest: "Backchannel reference confidence test.",
        calmStaffResponse:
          "State calmly that whole pods/lines were eliminated, name your direct manager's willingness to serve as a reference on your Readiness Brief, and move right back to shipped impact.",
      },
      {
        bluntProbe: "Have you been writing production-caliber code daily in the past 3–6 months?",
        hiddenTest: "Technical rustiness / EM-to-IC decay probe.",
        calmStaffResponse:
          "Walk through an exact benchmark, PR trade-off, or working repo architecture you built or reviewed this month with concrete latency/safety metrics.",
      },
    ],
  };
}

export async function generateNarrativeShield(params: {
  scenarioType: NarrativeScenarioType;
  targetRole: string;
  rawSituation: string;
}): Promise<NarrativeShieldReport> {
  const heuristic = buildHeuristicNarrativeShield(params);

  if (!process.env.OPENAI_API_KEY) {
    return heuristic;
  }

  try {
    const prompt = `You are an elite Executive Tech Career Strategist coaching an engineer through a sticky resume/screen objection.

SCENARIO TYPE: ${params.scenarioType}
TARGET ROLE: ${params.targetRole}
CANDIDATE'S HONEST RAW SITUATION:
"""
${params.rawSituation}
"""

RULES:
- Never sound apologetic, defensive, bitter, or long-winded.
- Spoken verbal script MUST fit naturally in ~25 seconds (~55-75 words).
- Expose the honest "bluntRecruiterFear" recruiters whisper privately so the candidate addresses the root worry head-on.
- Include realistic defensive phrases to ban tailored to their situation + crisp replacements.

Return strict JSON matching:
{
  "headlineTitle": "Short descriptive title",
  "shieldScore": 1-100,
  "riskLevel": "HIGH_SCRUTINY" | "MODERATE_FRICTION" | "LOW_FRICTION_CLEAN",
  "bluntRecruiterFear": "1 crisp sentence naming the exact unspoken concern",
  "verbalScript25s": "55-75 word calm spoken script ready to say aloud verbatim",
  "writtenApplicationBlurb": "2 concise sentences for Ashby/Greenhouse text boxes or recruiter DMs",
  "pivotToValueBridge": "How to pivot back to quantified engineering value in the very next sentence",
  "redFlagPhrasesToBan": [
    {
      "toxicOrWeakPhrase": "...",
      "whyItBackfires": "...",
      "executiveReplacement": "..."
    }
  ],
  "adversarialFollowUpDrills": [
    {
      "bluntProbe": "Direct tough question from recruiter/HM",
      "hiddenTest": "What signal they are testing",
      "calmStaffResponse": "Tight Staff-grade response"
    }
  ]
}`;

    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "system",
          content:
            "You are a Silicon Valley recruiting bar-raiser coaching candidates on non-defensive narrative framing. Output strict JSON only.",
        },
        { role: "user", content: prompt },
      ],
      response_format: { type: "json_object" },
      temperature: 0.35,
    });

    const content = completion.choices[0]?.message?.content;
    if (!content) return heuristic;

    const parsed = JSON.parse(content);
    const validRisks: NarrativeRiskLevel[] = [
      "HIGH_SCRUTINY",
      "MODERATE_FRICTION",
      "LOW_FRICTION_CLEAN",
    ];

    return {
      headlineTitle:
        typeof parsed.headlineTitle === "string" && parsed.headlineTitle.trim()
          ? parsed.headlineTitle.trim()
          : heuristic.headlineTitle,
      shieldScore:
        typeof parsed.shieldScore === "number"
          ? Math.max(20, Math.min(98, Math.round(parsed.shieldScore)))
          : heuristic.shieldScore,
      riskLevel: validRisks.includes(parsed.riskLevel)
        ? parsed.riskLevel
        : heuristic.riskLevel,
      bluntRecruiterFear:
        typeof parsed.bluntRecruiterFear === "string"
          ? parsed.bluntRecruiterFear
          : heuristic.bluntRecruiterFear,
      verbalScript25s:
        typeof parsed.verbalScript25s === "string"
          ? parsed.verbalScript25s
          : heuristic.verbalScript25s,
      writtenApplicationBlurb:
        typeof parsed.writtenApplicationBlurb === "string"
          ? parsed.writtenApplicationBlurb
          : heuristic.writtenApplicationBlurb,
      pivotToValueBridge:
        typeof parsed.pivotToValueBridge === "string"
          ? parsed.pivotToValueBridge
          : heuristic.pivotToValueBridge,
      redFlagPhrasesToBan:
        Array.isArray(parsed.redFlagPhrasesToBan) && parsed.redFlagPhrasesToBan.length > 0
          ? parsed.redFlagPhrasesToBan
          : heuristic.redFlagPhrasesToBan,
      adversarialFollowUpDrills:
        Array.isArray(parsed.adversarialFollowUpDrills) &&
        parsed.adversarialFollowUpDrills.length > 0
          ? parsed.adversarialFollowUpDrills
          : heuristic.adversarialFollowUpDrills,
    };
  } catch (err) {
    console.error("generateNarrativeShield OpenAI error:", err);
    return heuristic;
  }
}

export const NARRATIVE_SHIELD_PRESETS: Record<
  string,
  {
    id: string;
    label: string;
    badge: string;
    scenarioType: NarrativeScenarioType;
    targetRole: string;
    rawSituation: string;
    report: NarrativeShieldReport;
  }
> = {
  "em-to-staff-ic-boomerang": {
    id: "em-to-staff-ic-boomerang",
    label: "EM (2 Yrs) -> Returning to Staff IC",
    badge: "Boomerang Demo",
    scenarioType: "EM_TO_IC_BOOMERANG",
    targetRole: "Staff Backend Engineer",
    rawSituation:
      "Served as Engineering Manager of a 9-person platform team for 2 years after 6 years as Senior SWE. Enjoyed hiring and roadmaps but missed deep distributed systems coding, performance profiling, and RFC design. Built an internal Go telemetry proxy on weekends recently to stay sharp.",
    report: {
      headlineTitle: "EM-to-Staff IC Boomerang — Staff Backend Engineer",
      shieldScore: 86,
      riskLevel: "MODERATE_FRICTION",
      bluntRecruiterFear:
        "Hiring managers worry you'll stay rusty on hands-on coding or try to backseat-manage their current engineering manager.",
      verbalScript25s:
        "After six years as an IC, I stepped into an EM role to build out a nine-person platform squad. Scaling that team was rewarding, and it gave me rare clarity: my highest energy comes from deep distributed systems design and hands-on coding rather than performance reviews. I recently built a Go telemetry proxy and I'm deliberately returning to a Staff IC seat long term.",
      writtenApplicationBlurb:
        "Returning intentionally to hands-on Staff Backend architecture after scaling a 9-engineer platform team. Bringing strong cross-team RFC alignment alongside active Go/Postgres systems execution.",
      pivotToValueBridge:
        'Follow immediately with proof of recency: "In fact, over the past month I benchmarked..." and ask about their hardest technical bottleneck so you sound like an enthusiastic builder, not an ex-boss.',
      redFlagPhrasesToBan: [
        {
          toxicOrWeakPhrase: '"Management felt like babysitting and endless meetings"',
          whyItBackfires: "Suggests contempt for leadership peers and poor stakeholder empathy.",
          executiveReplacement:
            '"Running people ops taught me how engineering orgs scale, and confirmed my craft strength is direct systems architecture."',
        },
        {
          toxicOrWeakPhrase: '"I can switch back to managing later if your team needs it"',
          whyItBackfires: "Makes the hiring manager worry you actually want their seat or lack conviction as an IC.",
          executiveReplacement:
            '"I\'ve scratched the management itch cleanly—I want the next 4+ years anchored as a Staff technical builder."',
        },
      ],
      adversarialFollowUpDrills: [
        {
          bluntProbe: "When was the last time you personally shipped a tricky production PR under on-call pressure?",
          hiddenTest: "Verifies hands-on coding recency vs. calendar-only leadership.",
          calmStaffResponse:
            "Cite your exact Go telemetry proxy / recent production PR, naming lock contention or latency tradeoffs directly.",
        },
        {
          bluntProbe: "How do you avoid overstepping when you disagree with an EM on sprint scope?",
          hiddenTest: "Ego & authority boundary check.",
          calmStaffResponse:
            "Explain clear Swimlane separation: I surface technical risk and delivery tradeoffs cleanly in RFCs, and back the EM's final staffing call 100%.",
        },
      ],
    },
  },
  "layoff-plus-7-month-gap": {
    id: "layoff-plus-7-month-gap",
    label: "Series B Layoff + 7-Month Selective Gap",
    badge: "Layoff & Gap Demo",
    scenarioType: "LAYOFF_RESTRUCTURING",
    targetRole: "Senior Fullstack Engineer",
    rawSituation:
      "My AI SaaS startup shut down our enterprise pod in a 30% RIF 7 months ago. I spent 2 months helping family relocate, then 5 months building open-source TypeScript/Postgres tools and interviewing selectively rather than taking the first mismatch.",
    report: {
      headlineTitle: "Org Restructuring & Selective Gap — Senior Fullstack Engineer",
      shieldScore: 84,
      riskLevel: "LOW_FRICTION_CLEAN",
      bluntRecruiterFear:
        "Recruiters silently wonder why a strong engineer has been on the market for 7 months without landing yet.",
      verbalScript25s:
        "My enterprise pod was sunsetted in a company-wide 30% reduction earlier this year—our direct EM is an active reference. After wrapping a brief family relocation, I spent recent months shipping open-source Postgres and TypeScript tooling while running a selective search focused on durable product-stage engineering teams like yours.",
      writtenApplicationBlurb:
        "Impacted by a broader 30% org restructuring (former EM reference ready). Kept coding sharp shipping public TypeScript/Postgres tooling during relocation and now targeting a high-ownership Senior Fullstack seat.",
      pivotToValueBridge:
        'Steer cleanly to your live proof-of-work: "That open-source billing idempotency repo actually ties directly to your API reliability work..."',
      redFlagPhrasesToBan: [
        {
          toxicOrWeakPhrase: '"The market is brutal and nobody has been calling me back"',
          whyItBackfires: "Creates negative social-proof contagion in a 30-second recruiter skim.",
          executiveReplacement:
            '"After relocating, I turned down mismatched early interviews to target high-signal product engineering teams."',
        },
      ],
      adversarialFollowUpDrills: [
        {
          bluntProbe: "Was the 30% cut tenure-based, performance-based, or whole-pod elimination?",
          hiddenTest: "Signal extraction on hidden performance risk.",
          calmStaffResponse:
            "Answer crisp and factual in 1 sentence ('Whole enterprise pod sunsetted'), volunteer your former manager's direct email/LinkedIn reference right away.",
        },
      ],
    },
  },
};
