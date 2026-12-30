/**
 * Startup Equity, 409A Strike, Dilution, AMT & Exit Waterfall Simulator
 *
 * Computes deterministic venture waterfall proceeds (accounting for 409A vs preferred spread,
 * liquidation preference overhang, round-by-round dilution, 90-day PTEW cash traps,
 * ISO AMT liability, and QSBS Section 1202 exclusions) and pairs them with
 * executive AI equity counsel & copy-ready negotiation scripts.
 */

import { openai } from "./client";

export type EquityVehicleKind = "ISO" | "NSO" | "RSU";

export type CompanyEquityStage =
  | "SEED"
  | "SERIES_A"
  | "SERIES_B"
  | "LATE_GROWTH"
  | "PRE_IPO";

export const EQUITY_STAGES: {
  value: CompanyEquityStage;
  label: string;
  defaultDilutionPct: number;
}[] = [
  { value: "SEED", label: "Seed / Pre-Seed", defaultDilutionPct: 40 },
  { value: "SERIES_A", label: "Series A", defaultDilutionPct: 30 },
  { value: "SERIES_B", label: "Series B", defaultDilutionPct: 22 },
  { value: "LATE_GROWTH", label: "Series C–D Growth", defaultDilutionPct: 14 },
  { value: "PRE_IPO", label: "Pre-IPO / Public RSUs", defaultDilutionPct: 6 },
];

export const EQUITY_VEHICLES_META: {
  value: EquityVehicleKind;
  label: string;
  taxSummary: string;
}[] = [
  {
    value: "ISO",
    label: "Incentive Stock Options (ISOs)",
    taxSummary: "No ordinary income tax at grant; spread on exercise triggers AMT unless 83(b) early-exercised.",
  },
  {
    value: "NSO",
    label: "Non-Qualified Stock Options (NSOs)",
    taxSummary: "Spread at exercise taxed as ordinary income immediately; future gains LTCG if held >1 yr.",
  },
  {
    value: "RSU",
    label: "Restricted Stock Units (RSUs)",
    taxSummary: "Zero strike price; taxed as ordinary income at vest/double-trigger liquidity event.",
  },
];

export interface EquityWaterfallInput {
  company: string;
  role: string;
  equityType: EquityVehicleKind;
  companyStage: CompanyEquityStage;
  shareCount: number;
  strikePrice: number;
  current409AFmv: number;
  preferredSharePrice: number;
  currentValuationMillions: number;
  liqPrefStackMillions: number;
  expectedDilutionPct: number;
  ptewDays: number;
  earlyExercise83b: boolean;
  qsbsEligible: boolean;
  effectiveTaxRatePct: number;
  stateLabel: string;
}

export interface EquityScenarioRow {
  label: string;
  multiple: number;
  exitValuationMillions: number;
  dilutionRetainedPct: number;
  liqPrefBlocked: boolean;
  grossExitSharePrice: number;
  grossProceeds: number;
  exerciseCost: number;
  estimatedTaxes: number;
  netAfterTaxCash: number;
  annualizedEquityValue: number;
  effectiveTaxPct: number;
  note: string;
}

export type EquityVerdictLabel =
  | "ASYMMETRIC_UPSIDE"
  | "MIXED_RISK_PROFILE"
  | "LIQUIDITY_TRAP_RISK"
  | "LIQ_PREF_UNDERWATER";

export interface EquityMathBreakdown {
  grantHeadline: string;
  exerciseCashRequired: number;
  current409ASpread: number;
  preferredPaperValue: number;
  isoAmtRiskEstimate: number;
  breakEvenExitMillions: number;
  ptewRiskLevel:
    | "CRITICAL_GOLDEN_HANDCUFFS"
    | "ELEVATED_EXERCISE_BURDEN"
    | "FRIENDLY_WINDOW";
  qsbsPotentialTaxSavings: number;
  baseCaseNetValue: number;
  verdictLabel: EquityVerdictLabel;
  scenarios: EquityScenarioRow[];
}

export interface EquityRiskTrap {
  severity: "CRITICAL" | "HIGH" | "MEDIUM";
  title: string;
  dollarImpact: string;
  explanation: string;
  mitigationMove: string;
}

export interface EquityNegotiationScript {
  id: string;
  label: string;
  targetClause: string;
  subject: string;
  emailBody: string;
}

export interface EquityWaterfallReport {
  input: EquityWaterfallInput;
  math: EquityMathBreakdown;
  executiveVerdictSummary: string;
  trapsAndRisks: EquityRiskTrap[];
  negotiationAsks: EquityNegotiationScript[];
  cfoDiligenceQuestions: string[];
  taxAndQsbsPlaybook: string;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function formatMoney(n: number): string {
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `$${Math.round(n / 1_000)}k`;
  return `$${Math.round(n).toLocaleString("en-US")}`;
}

export function computeEquityMath(raw: EquityWaterfallInput): EquityMathBreakdown {
  const shareCount = Math.max(1, Math.round(raw.shareCount || 1));
  const strikePrice = raw.equityType === "RSU" ? 0 : Math.max(0, raw.strikePrice || 0);
  const current409AFmv = Math.max(0.01, raw.current409AFmv || strikePrice || 1);
  const preferredSharePrice = Math.max(
    current409AFmv,
    raw.preferredSharePrice || current409AFmv
  );
  const currentValM = Math.max(1, raw.currentValuationMillions || 50);
  const liqPrefM = Math.max(0, raw.liqPrefStackMillions || 0);
  const dilutionPct = Math.min(80, Math.max(0, raw.expectedDilutionPct || 0));
  const dilutionFactor = Math.max(0.2, 1 - dilutionPct / 100);
  const baseTaxPct = Math.min(55, Math.max(5, raw.effectiveTaxRatePct || 28));

  const exerciseCashRequired =
    raw.equityType === "RSU" ? 0 : Math.round(shareCount * strikePrice);

  const current409ASpread = Math.round(
    shareCount * Math.max(0, current409AFmv - strikePrice)
  );

  const preferredPaperValue = Math.round(
    shareCount * Math.max(0, preferredSharePrice - strikePrice)
  );

  // Approximate federal AMT impact (26-28% on spread at exercise) if ISOs have existing 409A spread without 83(b) at parity
  const isoAmtRiskEstimate =
    raw.equityType === "ISO" && current409AFmv > strikePrice && !raw.earlyExercise83b
      ? Math.round(shareCount * (current409AFmv - strikePrice) * 0.26)
      : raw.equityType === "NSO" && current409AFmv > strikePrice
      ? Math.round(shareCount * (current409AFmv - strikePrice) * Math.min(0.45, (baseTaxPct + 10) / 100))
      : 0;

  // Approximate exit valuation needed for common shares to surpass liquidation preference + strike threshold
  const strikeRatioOfPref =
    preferredSharePrice > 0 ? strikePrice / preferredSharePrice : 0;
  const breakEvenExitMillions = Math.round(
    liqPrefM + currentValM * strikeRatioOfPref * (1 / dilutionFactor) * 0.85
  );

  const ptewRiskLevel: EquityMathBreakdown["ptewRiskLevel"] =
    raw.equityType === "RSU"
      ? "FRIENDLY_WINDOW"
      : raw.ptewDays <= 90 && exerciseCashRequired >= 25_000
      ? "CRITICAL_GOLDEN_HANDCUFFS"
      : raw.ptewDays <= 180 && exerciseCashRequired >= 8_000
      ? "ELEVATED_EXERCISE_BURDEN"
      : "FRIENDLY_WINDOW";

  const scenarioDefs = [
    { label: "0.5x Soft M&A", multiple: 0.5 },
    { label: "1.5x Steady Growth", multiple: 1.5 },
    { label: "4x Breakout Exit", multiple: 4.0 },
    { label: "12x Category Winner", multiple: 12.0 },
  ];

  // Tax rate logic by vehicle & QSBS
  let appliedTaxRate = baseTaxPct / 100;
  if (raw.equityType === "RSU") {
    appliedTaxRate = Math.min(0.52, (baseTaxPct + 14) / 100);
  } else if (raw.qsbsEligible) {
    // Federal Section 1202 excludes up to $10M; approximate state-only drag (~0-10%)
    appliedTaxRate = Math.max(0, (baseTaxPct - 20) / 100);
  }

  let baseCaseNetValue = 0;
  let qsbsPotentialTaxSavings = 0;

  const scenarios: EquityScenarioRow[] = scenarioDefs.map((s) => {
    const exitValuationMillions = Math.round(currentValM * s.multiple);

    let prefFactor = 1.0;
    let liqPrefBlocked = false;
    let note = "Investors convert to common; full pro-rata participation.";

    if (raw.equityType !== "RSU" && liqPrefM > 0) {
      if (exitValuationMillions <= liqPrefM) {
        prefFactor = 0;
        liqPrefBlocked = true;
        note = `Wiped by $${liqPrefM}M 1x investor liquidation preference stack.`;
      } else if (exitValuationMillions < liqPrefM * 2.2) {
        prefFactor = Math.min(
          1,
          Math.max(0.22, (exitValuationMillions - liqPrefM) / (exitValuationMillions * 0.72))
        );
        note = `Compressed by $${liqPrefM}M liq-pref overhang before investor conversion threshold.`;
      }
    }

    const grossExitSharePrice = round2(
      preferredSharePrice * s.multiple * dilutionFactor * prefFactor
    );
    const grossSpreadPerShare = Math.max(0, grossExitSharePrice - strikePrice);
    const grossProceeds = Math.round(shareCount * grossExitSharePrice);
    const preTaxProfitPool = Math.round(shareCount * grossSpreadPerShare);

    const exerciseCost =
      grossSpreadPerShare > 0 ? exerciseCashRequired : 0;

    // Cap QSBS gain exclusion at $10M for tax savings calculation
    let estimatedTaxes = 0;
    if (preTaxProfitPool > 0) {
      if (raw.equityType !== "RSU" && raw.qsbsEligible) {
        const qsbsExemptGain = Math.min(10_000_000, preTaxProfitPool);
        const excessGain = Math.max(0, preTaxProfitPool - 10_000_000);
        const stateOnlyRate = Math.max(0, (baseTaxPct - 20) / 100);
        estimatedTaxes = Math.round(
          qsbsExemptGain * stateOnlyRate + excessGain * (baseTaxPct / 100)
        );
      } else {
        estimatedTaxes = Math.round(preTaxProfitPool * appliedTaxRate);
      }
    }

    const netAfterTaxCash = Math.max(
      0,
      grossProceeds - exerciseCost - estimatedTaxes
    );
    const annualizedEquityValue = Math.round(netAfterTaxCash / 4);
    const effectiveTaxPct =
      preTaxProfitPool > 0
        ? Math.round((estimatedTaxes / preTaxProfitPool) * 100)
        : 0;

    if (s.multiple === 1.5) {
      baseCaseNetValue = netAfterTaxCash;
    }
    if (s.multiple === 4.0 && raw.qsbsEligible && raw.equityType !== "RSU") {
      const unshieldedTax = Math.round(preTaxProfitPool * (baseTaxPct / 100));
      qsbsPotentialTaxSavings = Math.max(0, unshieldedTax - estimatedTaxes);
    }

    if (liqPrefBlocked) {
      // already annotated
    } else if (raw.equityType !== "RSU" && grossExitSharePrice <= strikePrice) {
      note = `Underwater: implied share price ($${grossExitSharePrice}) below $${strikePrice} strike.`;
    }

    return {
      label: s.label,
      multiple: s.multiple,
      exitValuationMillions,
      dilutionRetainedPct: Math.round(dilutionFactor * 100),
      liqPrefBlocked,
      grossExitSharePrice,
      grossProceeds,
      exerciseCost,
      estimatedTaxes,
      netAfterTaxCash,
      annualizedEquityValue,
      effectiveTaxPct,
      note,
    };
  });

  const breakoutNet = scenarios[2]?.netAfterTaxCash ?? 0;
  const verdictLabel: EquityVerdictLabel =
    scenarios[1]?.liqPrefBlocked || (baseCaseNetValue === 0 && raw.equityType !== "RSU")
      ? "LIQ_PREF_UNDERWATER"
      : ptewRiskLevel === "CRITICAL_GOLDEN_HANDCUFFS"
      ? "LIQUIDITY_TRAP_RISK"
      : breakoutNet >= Math.max(150_000, exerciseCashRequired * 6) &&
        ptewRiskLevel !== "ELEVATED_EXERCISE_BURDEN"
      ? "ASYMMETRIC_UPSIDE"
      : "MIXED_RISK_PROFILE";

  const grantHeadline =
    raw.equityType === "RSU"
      ? `${shareCount.toLocaleString("en-US")} RSUs (~$${Math.round(
          (shareCount * preferredSharePrice) / 1000
        )}k grant)`
      : `${shareCount.toLocaleString("en-US")} ${raw.equityType}s @ $${round2(
          strikePrice
        )} strike`;

  return {
    grantHeadline,
    exerciseCashRequired,
    current409ASpread,
    preferredPaperValue,
    isoAmtRiskEstimate,
    breakEvenExitMillions,
    ptewRiskLevel,
    qsbsPotentialTaxSavings,
    baseCaseNetValue,
    verdictLabel,
    scenarios,
  };
}

function buildHeuristicEquityCounsel(
  input: EquityWaterfallInput,
  math: EquityMathBreakdown
): Omit<EquityWaterfallReport, "input" | "math"> {
  const company = input.company.trim() || "Target Company";
  const baseRow = math.scenarios[1];
  const breakoutRow = math.scenarios[2];

  const trapsAndRisks: EquityRiskTrap[] = [];

  if (math.ptewRiskLevel !== "FRIENDLY_WINDOW") {
    trapsAndRisks.push({
      severity: math.ptewRiskLevel === "CRITICAL_GOLDEN_HANDCUFFS" ? "CRITICAL" : "HIGH",
      title: `${input.ptewDays}-Day Post-Termination Exercise Window (PTEW) Cash Trap`,
      dollarImpact: `${formatMoney(math.exerciseCashRequired)} cash + ${formatMoney(math.isoAmtRiskEstimate)} AMT at risk`,
      explanation: `Leaving ${company} (or being laid off) triggers a ${input.ptewDays}-day clock requiring ${formatMoney(math.exerciseCashRequired)} out-of-pocket cash to avoid forfeiting vested options.`,
      mitigationMove: "Negotiate an extended 7–10 year exercise window (converting ISOs to NSOs post-90 days) prior to signing.",
    });
  }

  if (input.liqPrefStackMillions > input.currentValuationMillions * 0.45 && input.equityType !== "RSU") {
    trapsAndRisks.push({
      severity: "HIGH",
      title: "Liquidation Preference Overhang Above Common",
      dollarImpact: `$${input.liqPrefStackMillions}M ahead of common ($${math.breakEvenExitMillions}M break-even exit)`,
      explanation: `Investors hold $${input.liqPrefStackMillions}M in preferred claims before common options participate. Any sub-$${math.breakEvenExitMillions}M M&A sale severely compresses or wipes common upside.`,
      mitigationMove: "Request higher share count or swap 15–20% of risky common options for guaranteed base salary.",
    });
  }

  if (input.equityType === "ISO" && input.current409AFmv > input.strikePrice && !input.earlyExercise83b) {
    trapsAndRisks.push({
      severity: "HIGH",
      title: "ISO Alternative Minimum Tax (AMT) Phantom Income Exposure",
      dollarImpact: `~${formatMoney(math.isoAmtRiskEstimate)} estimated AMT tax bill on exercise`,
      explanation: `Because the 409A FMV ($${input.current409AFmv}) sits above strike ($${input.strikePrice}), exercising late generates phantom AMT income even on illiquid private shares.`,
      mitigationMove: "Confirm whether early exercise + timely 30-day Section 83(b) election is permitted or stagger annual exercises below the AMT exemption threshold.",
    });
  }

  if (input.expectedDilutionPct >= 20) {
    trapsAndRisks.push({
      severity: "MEDIUM",
      title: "Multi-Round Future Dilution Haircut",
      dollarImpact: `-${input.expectedDilutionPct}% expected ownership compression`,
      explanation: `At ${input.companyStage.replace(/_/g, " ")}, future financing pools typically dilute early/mid-stage grants by ${input.expectedDilutionPct}% before a liquidity exit.`,
      mitigationMove: "Ask explicitly about annual performance refresh grants starting in Year 2 to offset dilution.",
    });
  }

  if (trapsAndRisks.length === 0) {
    trapsAndRisks.push({
      severity: "MEDIUM",
      title: "Illiquidity & Double-Trigger Timing Risk",
      dollarImpact: `${formatMoney(baseRow?.netAfterTaxCash || 0)} base net locked until M&A/IPO`,
      explanation: `Your strike/window terms are founder-friendly, so primary risk shifts to secondary tender availability and time-to-liquidity.`,
      mitigationMove: "Verify historical secondary tender frequency and whether double-trigger RSU/option acceleration applies on Change of Control.",
    });
  }

  const negotiationAsks: EquityNegotiationScript[] = [
    {
      id: "ptew-extension",
      label: "Extended 7–10 Yr Exercise Window",
      targetClause: "Post-Termination Exercise Period (PTEW)",
      subject: `${input.role} Offer — Equity Exercise Window Clarification (${company})`,
      emailBody: `Hi [Recruiter / Founder],\n\nI'm genuinely excited about joining ${company} as ${input.role}. Before finalizing, I noticed the option grant carries a standard ${input.ptewDays}-day post-termination exercise window. Given the ~${formatMoney(math.exerciseCashRequired)} exercise cost on the full grant, extending the vested PTEW to 7–10 years (even with standard NSO conversion after 90 days) would remove substantial personal financial risk and allow me to invest for the long haul.\n\nIs ${company} open to adding a 7-year vested exercise extension to the offer addendum?\n\nBest,\n[Your Name]`,
    },
    {
      id: "cash-equity-rebalance",
      label: "Liquidation-Adjusted Base / Share Swap",
      targetClause: "Equity vs Cash Mix & Refresh Cadence",
      subject: `Thoughts on Comp Structure — ${company} ${input.role}`,
      emailBody: `Hi [Hiring Manager / Recruiter],\n\nThank you for sending the formal offer details for ${input.role}. Modeling the current preference stack and expected ${input.expectedDilutionPct}% future dilution, the realizable 4-year cash value of the ${input.equityType} grant sits meaningfully lower than the headline preferred mark-to-market figure.\n\nCould we either add +15%–20% more shares to buffer future dilution or shift ~$15k–$20k into guaranteed Year 1 base/sign-on cash?\n\nLooking forward to working through this together,\n[Your Name]`,
    },
  ];

  const cfoDiligenceQuestions = [
    `What is the exact total Fully Diluted Share (FDS) count used in my denominator, and what % ownership does ${input.shareCount.toLocaleString("en-US")} shares represent?`,
    `When was the last 409A valuation completed, and is another financing round or 409A re-pricing expected within 90 days of my start date?`,
    `Do existing preferred investors hold 1x non-participating or participating liquidation preferences (currently modeled at ~$${input.liqPrefStackMillions}M)?`,
    `Does ${company} permit early exercise with a Section 83(b) election on unvested ISOs, or 7–10 year PTEW extensions for vested shares?`,
    `Has the company verified Section 1202 QSBS eligibility (<$50M gross assets at grant) and what is the policy on employee secondary tender offers?`,
  ];

  const verdictText =
    math.verdictLabel === "ASYMMETRIC_UPSIDE"
      ? `Strong asymmetric upside: 1.5x net after-tax value models at ${formatMoney(baseRow?.netAfterTaxCash || 0)}, scaling to ${formatMoney(breakoutRow?.netAfterTaxCash || 0)} at a 4x exit with manageable walk-away friction.`
      : math.verdictLabel === "LIQUIDITY_TRAP_RISK"
      ? `High Golden-Handcuffs Alert: ${input.ptewDays}-day PTEW forces ${formatMoney(math.exerciseCashRequired)} cash + ~${formatMoney(math.isoAmtRiskEstimate)} AMT out-of-pocket upon departure.`
      : math.verdictLabel === "LIQ_PREF_UNDERWATER"
      ? `Preference Overhang Warning: $${input.liqPrefStackMillions}M liq-pref stack blocks common participation until exits clear ~$${math.breakEvenExitMillions}M+. Discount paper equity heavily.`
      : `Balanced Startup Bet: ${formatMoney(baseRow?.netAfterTaxCash || 0)} base-case after-tax net (${formatMoney((baseRow?.annualizedEquityValue || 0))}/yr) after ${input.expectedDilutionPct}% dilution and taxes.`;

  const taxAndQsbsPlaybook = input.qsbsEligible && input.equityType !== "RSU"
    ? `QSBS Section 1202 Advantage Detected: Holding exercised stock for 5+ years shields up to $10M in federal capital gains (saving ~${formatMoney(math.qsbsPotentialTaxSavings)} at a 4x exit). File a Section 83(b) election via certified mail within 30 calendar days if early-exercising.`
    : input.equityType === "RSU"
    ? `RSU Tax Mechanics: Zero out-of-pocket strike risk, but taxed as ordinary income (including payroll taxes) at vest or IPO/double-trigger lockup release—ensure 35%+ automatic tax withholding.`
    : `Standard ISO/NSO Tax Plan: Track your annual AMT crossover threshold carefully before exercising ISOs mid-year; hold exercised ISOs 1+ yr post-exercise and 2+ yrs post-grant for LTCG treatment.`;

  return {
    executiveVerdictSummary: verdictText,
    trapsAndRisks,
    negotiationAsks,
    cfoDiligenceQuestions,
    taxAndQsbsPlaybook,
  };
}

export async function simulateEquityWaterfall(
  input: EquityWaterfallInput
): Promise<EquityWaterfallReport> {
  const math = computeEquityMath(input);
  const heuristic = buildHeuristicEquityCounsel(input, math);

  if (!process.env.OPENAI_API_KEY) {
    return { input, math, ...heuristic };
  }

  try {
    const prompt = `You are a Silicon Valley startup equity & executive compensation counsel advising a Senior/Staff Engineer.
Do NOT invent or contradict the deterministic financial figures computed below—use them verbatim in your analysis.

OFFER PARAMETERS:
- Company: ${input.company} (${input.companyStage}) | Role: ${input.role}
- Grant: ${math.grantHeadline}
- 409A FMV: $${input.current409AFmv} | Preferred Price: $${input.preferredSharePrice} | Current Val: $${input.currentValuationMillions}M
- Liq Pref Stack: $${input.liqPrefStackMillions}M | Break-even Exit: $${math.breakEvenExitMillions}M
- Expected Future Dilution: ${input.expectedDilutionPct}% | PTEW: ${input.ptewDays} days | 83(b) Allowed: ${input.earlyExercise83b}
- QSBS Eligible: ${input.qsbsEligible} | Tax Region: ${input.stateLabel} (${input.effectiveTaxRatePct}%)
- Exercise Cash Required: $${math.exerciseCashRequired} | Estimated ISO AMT Risk: $${math.isoAmtRiskEstimate}
- Verdict Tag: ${math.verdictLabel}
- Waterfall Scenarios:
${math.scenarios
  .map(
    (s) =>
      `  * ${s.label} ($${s.exitValuationMillions}M exit): Gross $${s.grossProceeds}, Taxes $${s.estimatedTaxes}, Net Cash $${s.netAfterTaxCash} ($${s.annualizedEquityValue}/yr) — ${s.note}`
  )
  .join("\n")}

Return strict JSON matching:
{
  "executiveVerdictSummary": "2 crisp sentences calibrating true cash vs paper risk",
  "trapsAndRisks": [
    {
      "severity": "CRITICAL" | "HIGH" | "MEDIUM",
      "title": "...",
      "dollarImpact": "exact dollar/pct impact",
      "explanation": "...",
      "mitigationMove": "..."
    }
  ],
  "negotiationAsks": [
    {
      "id": "ask-1",
      "label": "Short tab name",
      "targetClause": "Clause or lever",
      "subject": "Email subject",
      "emailBody": "Polite, crisp email referencing exact company/role"
    },
    {
      "id": "ask-2",
      "label": "Short tab name",
      "targetClause": "Clause or lever",
      "subject": "Email subject",
      "emailBody": "Polite, crisp email"
    }
  ],
  "cfoDiligenceQuestions": ["5 sharp CFO/People-Ops diligence questions"],
  "taxAndQsbsPlaybook": "2-3 concrete sentences on AMT, 83(b), QSBS or RSU double-trigger action"
}`;

    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "system",
          content:
            "You are a precision startup equity advisor for senior engineers. Respond strictly in JSON.",
        },
        { role: "user", content: prompt },
      ],
      response_format: { type: "json_object" },
      temperature: 0.35,
    });

    const content = completion.choices[0]?.message?.content;
    if (!content) return { input, math, ...heuristic };

    const parsed = JSON.parse(content);
    return {
      input,
      math,
      executiveVerdictSummary:
        typeof parsed.executiveVerdictSummary === "string"
          ? parsed.executiveVerdictSummary
          : heuristic.executiveVerdictSummary,
      trapsAndRisks:
        Array.isArray(parsed.trapsAndRisks) && parsed.trapsAndRisks.length > 0
          ? parsed.trapsAndRisks
          : heuristic.trapsAndRisks,
      negotiationAsks:
        Array.isArray(parsed.negotiationAsks) && parsed.negotiationAsks.length > 0
          ? parsed.negotiationAsks
          : heuristic.negotiationAsks,
      cfoDiligenceQuestions:
        Array.isArray(parsed.cfoDiligenceQuestions) &&
        parsed.cfoDiligenceQuestions.length > 0
          ? parsed.cfoDiligenceQuestions
          : heuristic.cfoDiligenceQuestions,
      taxAndQsbsPlaybook:
        typeof parsed.taxAndQsbsPlaybook === "string"
          ? parsed.taxAndQsbsPlaybook
          : heuristic.taxAndQsbsPlaybook,
    };
  } catch (err) {
    console.error("simulateEquityWaterfall OpenAI error:", err);
    return { input, math, ...heuristic };
  }
}

const PRESET_1_INPUT: EquityWaterfallInput = {
  company: "VektorDB Cloud (Series B)",
  role: "Staff Distributed Systems Engineer",
  equityType: "ISO",
  companyStage: "SERIES_B",
  shareCount: 95000,
  strikePrice: 2.1,
  current409AFmv: 3.4,
  preferredSharePrice: 7.8,
  currentValuationMillions: 420,
  liqPrefStackMillions: 145,
  expectedDilutionPct: 24,
  ptewDays: 90,
  earlyExercise83b: false,
  qsbsEligible: false,
  effectiveTaxRatePct: 33,
  stateLabel: "California (High State Tax)",
};

const PRESET_2_INPUT: EquityWaterfallInput = {
  company: "LatticeFlow AI (Seed)",
  role: "Founding Infrastructure Engineer",
  equityType: "ISO",
  companyStage: "SEED",
  shareCount: 160000,
  strikePrice: 0.18,
  current409AFmv: 0.18,
  preferredSharePrice: 1.15,
  currentValuationMillions: 22,
  liqPrefStackMillions: 4.5,
  expectedDilutionPct: 38,
  ptewDays: 2555,
  earlyExercise83b: true,
  qsbsEligible: true,
  effectiveTaxRatePct: 20,
  stateLabel: "Washington / Texas (0% State Tax)",
};

const PRESET_1_MATH = computeEquityMath(PRESET_1_INPUT);
const PRESET_2_MATH = computeEquityMath(PRESET_2_INPUT);

export const EQUITY_WATERFALL_PRESETS: Record<
  string,
  {
    id: string;
    label: string;
    badge: string;
    description: string;
    report: EquityWaterfallReport;
  }
> = {
  "golden-handcuffs-series-b": {
    id: "golden-handcuffs-series-b",
    label: "Series B AI Infra (90-Day PTEW Trap)",
    badge: "Cash Trap Demo",
    description: "95,000 ISOs @ $2.10 strike, $199.5k walk-away exercise cost & $145M liq-pref stack.",
    report: {
      input: PRESET_1_INPUT,
      math: PRESET_1_MATH,
      ...buildHeuristicEquityCounsel(PRESET_1_INPUT, PRESET_1_MATH),
    },
  },
  "early-qsbs-seed": {
    id: "early-qsbs-seed",
    label: "Seed Founding Engineer (QSBS + 83(b))",
    badge: "Tax Shield Demo",
    description: "160,000 ISOs @ $0.18 parity strike, 7-yr PTEW & full Section 1202 QSBS federal shield.",
    report: {
      input: PRESET_2_INPUT,
      math: PRESET_2_MATH,
      ...buildHeuristicEquityCounsel(PRESET_2_INPUT, PRESET_2_MATH),
    },
  },
};
