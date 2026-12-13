/**
 * AI Multi-Offer Decision Matrix & Equity Risk Comparator Engine
 *
 * Models liquid cash vs risk-adjusted equity across 0.25x / 1x / 3x 4-year scenarios,
 * scores competing offers against weighted career priorities, and synthesizes
 * competing-offer counter-offer leverage scripts.
 */

import { openai } from "./client";

export type OfferStage = "PUBLIC" | "LATE_PRIVATE" | "SERIES_AB" | "SEED";

export const OFFER_STAGES: {
  value: OfferStage;
  label: string;
  defaultDiscountPct: number;
}[] = [
  { value: "PUBLIC", label: "Public Stock (RSUs)", defaultDiscountPct: 0 },
  { value: "LATE_PRIVATE", label: "Late Private / Pre-IPO", defaultDiscountPct: 25 },
  { value: "SERIES_AB", label: "Series A / B Startup", defaultDiscountPct: 50 },
  { value: "SEED", label: "Seed / Founding Equity", defaultDiscountPct: 75 },
];

export interface ComparisonOfferEntry {
  id: string;
  company: string;
  role: string;
  stage: OfferStage;
  baseSalary: number;
  targetBonus: number;
  signOnBonus: number;
  annualEquityValue: number;
  liquidityDiscountPct: number;
  scopeScore: number; // 1-10
  teamBarScore: number; // 1-10
  upsideScore: number; // 1-10
  flexibilityScore: number; // 1-10
}

export interface PriorityWeights {
  cashWeight: number; // 1-10
  scopeWeight: number; // 1-10
  teamWeight: number; // 1-10
  upsideWeight: number; // 1-10
  flexWeight: number; // 1-10
}

export interface OfferComputedRow {
  id: string;
  company: string;
  role: string;
  stage: OfferStage;
  year1Cash: number;
  annualRecurringCash: number;
  year1NominalTC: number;
  year1RiskAdjustedTC: number;
  cumulative4YrDownside: number; // 0.25x equity
  cumulative4YrBase: number; // 1.0x nominal equity
  cumulative4YrUpside: number; // 3.0x breakout equity
  weightedScore: number; // 0-100
  rank: number;
}

export interface LeveragePlaybookItem {
  targetCompany: string;
  anchorCompany: string;
  counterAsk: string;
  spokenScript: string;
}

export interface OfferComparisonVerdict {
  title: string;
  recommendedWinnerCompany: string;
  recommendedWinnerId: string;
  executiveSummary: string;
  scenarioAnalysis: OfferComputedRow[];
  leveragePlaybook: LeveragePlaybookItem[];
  diligenceQuestions: string[];
  riskWarnings: string[];
}

export interface OfferComparisonPreset {
  id: string;
  label: string;
  title: string;
  offers: ComparisonOfferEntry[];
  weights: PriorityWeights;
}

export const DEFAULT_PRIORITY_WEIGHTS: PriorityWeights = {
  cashWeight: 8,
  scopeWeight: 9,
  teamWeight: 8,
  upsideWeight: 6,
  flexWeight: 7,
};

export const OFFER_COMPARISON_PRESETS: Record<string, OfferComparisonPreset> = {
  staff_public_vs_unicorn: {
    id: "staff_public_vs_unicorn",
    label: "Staff Big Tech RSUs vs Pre-IPO Unicorn vs Series B",
    title: "Staff Offer Shootout: Public RSU vs Late Private vs Series B",
    weights: {
      cashWeight: 8,
      scopeWeight: 9,
      teamWeight: 8,
      upsideWeight: 6,
      flexWeight: 7,
    },
    offers: [
      {
        id: "opt-1",
        company: "Stripe (Late Private)",
        role: "Staff Backend Engineer - Payments",
        stage: "LATE_PRIVATE",
        baseSalary: 235000,
        targetBonus: 35000,
        signOnBonus: 40000,
        annualEquityValue: 135000,
        liquidityDiscountPct: 20,
        scopeScore: 9,
        teamBarScore: 10,
        upsideScore: 7,
        flexibilityScore: 7,
      },
      {
        id: "opt-2",
        company: "Datadog / Public Cloud",
        role: "Staff Systems Engineer",
        stage: "PUBLIC",
        baseSalary: 225000,
        targetBonus: 30000,
        signOnBonus: 50000,
        annualEquityValue: 145000,
        liquidityDiscountPct: 0,
        scopeScore: 7,
        teamBarScore: 8,
        upsideScore: 5,
        flexibilityScore: 8,
      },
      {
        id: "opt-3",
        company: "Linear / Series B DevTool",
        role: "Staff Product Infra Engineer",
        stage: "SERIES_AB",
        baseSalary: 205000,
        targetBonus: 0,
        signOnBonus: 15000,
        annualEquityValue: 110000,
        liquidityDiscountPct: 45,
        scopeScore: 10,
        teamBarScore: 9,
        upsideScore: 9,
        flexibilityScore: 9,
      },
    ],
  },
  senior_vs_seed_founding: {
    id: "senior_vs_seed_founding",
    label: "Senior Public Cash vs Series A Founding AI Engineer",
    title: "Liquidity vs Asymmetric Upside: Public Tech vs Seed/Series A AI",
    weights: {
      cashWeight: 7,
      scopeWeight: 9,
      teamWeight: 8,
      upsideWeight: 9,
      flexWeight: 6,
    },
    offers: [
      {
        id: "opt-1",
        company: "Established Public SaaS",
        role: "Senior Platform Engineer",
        stage: "PUBLIC",
        baseSalary: 200000,
        targetBonus: 25000,
        signOnBonus: 30000,
        annualEquityValue: 85000,
        liquidityDiscountPct: 0,
        scopeScore: 6,
        teamBarScore: 7,
        upsideScore: 4,
        flexibilityScore: 9,
      },
      {
        id: "opt-2",
        company: "Series A AI Agent Startup",
        role: "Founding AI Infrastructure Engineer",
        stage: "SERIES_AB",
        baseSalary: 185000,
        targetBonus: 0,
        signOnBonus: 10000,
        annualEquityValue: 140000,
        liquidityDiscountPct: 55,
        scopeScore: 10,
        teamBarScore: 9,
        upsideScore: 10,
        flexibilityScore: 6,
      },
    ],
  },
};

/**
 * Pure financial + weighted career priority calculation across 0.25x, 1x, and 3x equity scenarios.
 */
export function computeOfferScenarios(
  offers: ComparisonOfferEntry[],
  weights: PriorityWeights
): OfferComputedRow[] {
  if (offers.length === 0) return [];

  const preliminary = offers.map((offer) => {
    const annualRecurringCash = offer.baseSalary + offer.targetBonus;
    const year1Cash = annualRecurringCash + offer.signOnBonus;
    const discountFactor = Math.max(0, Math.min(1, 1 - offer.liquidityDiscountPct / 100));

    const year1NominalTC = year1Cash + offer.annualEquityValue;
    const year1RiskAdjustedTC =
      year1Cash + Math.round(offer.annualEquityValue * discountFactor);

    const fourYrCash = annualRecurringCash * 4 + offer.signOnBonus;
    const fourYrEquity = offer.annualEquityValue * 4;

    return {
      offer,
      annualRecurringCash,
      year1Cash,
      year1NominalTC,
      year1RiskAdjustedTC,
      cumulative4YrDownside: Math.round(fourYrCash + fourYrEquity * 0.25),
      cumulative4YrBase: Math.round(fourYrCash + fourYrEquity),
      cumulative4YrUpside: Math.round(fourYrCash + fourYrEquity * 3),
    };
  });

  const maxRiskTC = Math.max(
    1,
    ...preliminary.map((p) => p.year1RiskAdjustedTC)
  );
  const weightSum =
    Math.max(
      1,
      weights.cashWeight +
        weights.scopeWeight +
        weights.teamWeight +
        weights.upsideWeight +
        weights.flexWeight
    ) * 10;

  const scored = preliminary.map((item) => {
    const normalizedCash10 = (item.year1RiskAdjustedTC / maxRiskTC) * 10;
    const rawTotal =
      normalizedCash10 * weights.cashWeight +
      item.offer.scopeScore * weights.scopeWeight +
      item.offer.teamBarScore * weights.teamWeight +
      item.offer.upsideScore * weights.upsideWeight +
      item.offer.flexibilityScore * weights.flexWeight;

    return {
      id: item.offer.id,
      company: item.offer.company,
      role: item.offer.role,
      stage: item.offer.stage,
      year1Cash: item.year1Cash,
      annualRecurringCash: item.annualRecurringCash,
      year1NominalTC: item.year1NominalTC,
      year1RiskAdjustedTC: item.year1RiskAdjustedTC,
      cumulative4YrDownside: item.cumulative4YrDownside,
      cumulative4YrBase: item.cumulative4YrBase,
      cumulative4YrUpside: item.cumulative4YrUpside,
      weightedScore: Math.round((rawTotal / weightSum) * 100),
      rank: 1,
    };
  });

  scored.sort((a, b) => b.weightedScore - a.weightedScore);
  return scored.map((row, idx) => ({ ...row, rank: idx + 1 }));
}

function buildHeuristicComparisonVerdict(
  title: string,
  offers: ComparisonOfferEntry[],
  weights: PriorityWeights
): OfferComparisonVerdict {
  const scenarioAnalysis = computeOfferScenarios(offers, weights);
  const winner = scenarioAnalysis[0];
  const runnerUp = scenarioAnalysis[1] || winner;

  const highestCashOffer = [...scenarioAnalysis].sort(
    (a, b) => b.year1Cash - a.year1Cash
  )[0];
  const highestUpsideOffer = [...scenarioAnalysis].sort(
    (a, b) => b.cumulative4YrUpside - a.cumulative4YrUpside
  )[0];

  const leveragePlaybook: LeveragePlaybookItem[] = [];
  if (winner && runnerUp && winner.id !== runnerUp.id) {
    const baseGap = Math.max(0, runnerUp.year1Cash - winner.year1Cash);
    leveragePlaybook.push({
      targetCompany: winner.company,
      anchorCompany: runnerUp.company,
      counterAsk:
        baseGap > 5000
          ? `Close the ~$${Math.round(baseGap / 1000)}k liquid cash gap via sign-on bonus or base lift`
          : `Request +$25k sign-on bonus or +15% equity refresh refresh-parity guarantee`,
      spokenScript: `"${winner.company} is my clear #1 choice because of the ${winner.role} scope and team bar. Right now I'm also weighing an offer from ${runnerUp.company} with $${Math.round(runnerUp.year1Cash / 1000)}k in Year-1 liquid cash—if we can bridge that gap closer to ${runnerUp.company}'s guaranteed cash via sign-on or base adjustment, I'm ready to sign immediately."`,
    });

    if (highestCashOffer && highestCashOffer.id !== runnerUp.id) {
      leveragePlaybook.push({
        targetCompany: runnerUp.company,
        anchorCompany: highestCashOffer.company,
        counterAsk: `Benchmark equity upside and scope guarantees against ${highestCashOffer.company}`,
        spokenScript: `"I deeply respect the team at ${runnerUp.company}, though comparing 4-year risk-adjusted compensation alongside ${highestCashOffer.company} puts guaranteed liquid cash higher elsewhere. Can we explore bumping equity or sign-on to lock this decision in this week?"`,
      });
    }
  }

  const riskWarnings: string[] = [];
  for (const o of offers) {
    if (o.stage === "SEED" || o.stage === "SERIES_AB") {
      riskWarnings.push(
        `${o.company}: Verify last 409A strike price, preferred liquidation preference stack, and current cash runway (months) before sizing equity at 1x.`
      );
    }
  }
  if (highestUpsideOffer && highestCashOffer && highestUpsideOffer.id !== highestCashOffer.id) {
    riskWarnings.push(
      `Cash vs. Illiquidity Spread: ${highestCashOffer.company} leads in guaranteed Year-1 cash ($${Math.round(highestCashOffer.year1Cash / 1000)}k), while ${highestUpsideOffer.company} leads in 3x breakout wealth ($${Math.round(highestUpsideOffer.cumulative4YrUpside / 1000)}k).`
    );
  }

  return {
    title,
    recommendedWinnerCompany: winner?.company || "Top Ranked Offer",
    recommendedWinnerId: winner?.id || "",
    executiveSummary: winner
      ? `${winner.company} (${winner.role}) ranks #1 at ${winner.weightedScore}/100 under your weighted priorities, combining $${Math.round(winner.year1RiskAdjustedTC / 1000)}k Year-1 risk-adjusted comp with strong 4-year upside ($${Math.round(winner.cumulative4YrBase / 1000)}k base / $${Math.round(winner.cumulative4YrUpside / 1000)}k @ 3x).`
      : "Add at least two offers to evaluate risk-adjusted tradeoffs.",
    scenarioAnalysis,
    leveragePlaybook,
    diligenceQuestions: [
      "What are the current total diluted shares and latest 409A vs preferred share price?",
      "Is there a 12-month cliff waiver or early-exercise 83(b) election option for equity?",
      "How does performance review / refresher equity vest after Year 1 to prevent a Year-4 comp cliff?",
    ],
    riskWarnings,
  };
}

/**
 * Generates an executive multi-offer verdict & competing-offer counter-leverage scripts.
 */
export async function generateOfferComparisonVerdict(params: {
  title: string;
  offers: ComparisonOfferEntry[];
  weights: PriorityWeights;
}): Promise<OfferComparisonVerdict> {
  const baseline = buildHeuristicComparisonVerdict(
    params.title,
    params.offers,
    params.weights
  );

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey || apiKey === "dummy-key-for-build" || params.offers.length < 2) {
    return baseline;
  }

  try {
    const prompt = `Analyze these competing job offers alongside exact deterministic 0.25x/1x/3x scenario calculations and write an executive tradeoff verdict + tactical counter-leverage scripts.

Priority Weights (1-10 scale): Cash=${params.weights.cashWeight}, Scope=${params.weights.scopeWeight}, Team=${params.weights.teamWeight}, Upside=${params.weights.upsideWeight}, Flex=${params.weights.flexWeight}

Computed Scenario Table:
${baseline.scenarioAnalysis
  .map(
    (s) =>
      `Rank #${s.rank}: ${s.company} (${s.role}, Stage=${s.stage}) | WeightedScore=${s.weightedScore}/100 | Y1Cash=$${s.year1Cash} | Y1RiskTC=$${s.year1RiskAdjustedTC} | 4YrBase=$${s.cumulative4YrBase} | 4Yr3x=$${s.cumulative4YrUpside}`
  )
  .join("\n")}

Return strict JSON matching:
{
  "executiveSummary": "3-4 crisp executive sentences weighing risk-adjusted cash vs equity upside and career trajectory",
  "leveragePlaybook": [
    {
      "targetCompany": "exact company name to negotiate up",
      "anchorCompany": "competing offer name used as anchor",
      "counterAsk": "specific dollar or equity ask",
      "spokenScript": "verbatim polite high-conviction phone/email script"
    }
  ],
  "diligenceQuestions": ["smart pre-sign question 1", "question 2", "question 3"],
  "riskWarnings": ["liquidity/cliff/runway risk 1", "risk 2"]
}`;

    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "system",
          content:
            "You are an executive compensation & venture equity advisor. Output crisp, mathematically honest tradeoffs and tactful competing-offer negotiation scripts. Always return valid JSON.",
        },
        { role: "user", content: prompt },
      ],
      response_format: { type: "json_object" },
      temperature: 0.35,
    });

    const raw = completion.choices[0]?.message?.content;
    if (!raw) return baseline;

    const parsed = JSON.parse(raw) as Partial<OfferComparisonVerdict>;

    return {
      ...baseline,
      executiveSummary: parsed.executiveSummary?.trim() || baseline.executiveSummary,
      leveragePlaybook:
        Array.isArray(parsed.leveragePlaybook) && parsed.leveragePlaybook.length > 0
          ? parsed.leveragePlaybook.slice(0, 3)
          : baseline.leveragePlaybook,
      diligenceQuestions:
        Array.isArray(parsed.diligenceQuestions) &&
        parsed.diligenceQuestions.length > 0
          ? parsed.diligenceQuestions.slice(0, 4)
          : baseline.diligenceQuestions,
      riskWarnings:
        Array.isArray(parsed.riskWarnings) && parsed.riskWarnings.length > 0
          ? parsed.riskWarnings.slice(0, 4)
          : baseline.riskWarnings,
    };
  } catch (error) {
    console.warn("[offer-comparator] Falling back to heuristic verdict:", error);
    return baseline;
  }
}
