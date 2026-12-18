/**
 * AI Offer Terms, Equity & Employment Contract Redline Auditor
 *
 * Scans offer letters, option agreements, PIIAs, and bonus terms for costly traps
 * (90-day PTEW golden handcuffs, 100% cliff sign-on clawbacks, broad side-project IP capture,
 * missing M&A double-trigger acceleration, and 83(b)/AMT cash traps) and drafts
 * recruiter-ready redline & side-letter email requests.
 */

import { openai } from "./client";

export type EquityVehicleType = "ISO" | "NSO" | "RSU" | "CASH_BONUS";

export const EQUITY_VEHICLES: {
  value: EquityVehicleType;
  label: string;
  summary: string;
}[] = [
  {
    value: "ISO",
    label: "Incentive Stock Options (ISOs)",
    summary: "Check 90-day exercise window, 83(b) early exercise & AMT exposure",
  },
  {
    value: "NSO",
    label: "Non-Qualified Options (NSOs)",
    summary: "Taxed as ordinary income at spread on exercise; check PTEW",
  },
  {
    value: "RSU",
    label: "Public / Pre-IPO RSUs",
    summary: "Check double-trigger liquidity dates, refreshers & clawback terms",
  },
  {
    value: "CASH_BONUS",
    label: "Cash / Sign-On Focused",
    summary: "Check sign-on pro-ration, relocation clawbacks & bonus proration",
  },
];

export interface ContractClauseFinding {
  category: string;
  severity: "CRITICAL" | "CAUTION" | "STANDARD";
  title: string;
  plainEnglishImpact: string;
  recommendedRedline: string;
}

export interface ContractRedlineScript {
  targetClause: string;
  subjectLine: string;
  politeEmailBody: string;
}

export interface ContractAuditReport {
  safetyScore: number;
  verdictLabel: string;
  executiveSummary: string;
  findings: ContractClauseFinding[];
  redlineScripts: ContractRedlineScript[];
  taxAndIpChecklist: string[];
}

export interface ContractAuditPreset {
  id: string;
  label: string;
  company: string;
  role: string;
  equityVehicle: EquityVehicleType;
  rawTermsText: string;
  report: ContractAuditReport;
}

export const CONTRACT_AUDIT_PRESETS: Record<string, ContractAuditPreset> = {
  series_a_iso_trap: {
    id: "series_a_iso_trap",
    label: "Series A ISO • 90-Day Exercise Window + Broad PIIA",
    company: "NovaScale AI",
    role: "Founding Systems Architect",
    equityVehicle: "ISO",
    rawTermsText: `Equity: 120,000 Incentive Stock Options vesting over 4 years with 1-year cliff.
Post-Termination Exercise Window (PTEW): Vested options expire 90 days following termination for any reason.
Acceleration: No change-of-control vesting acceleration specified.
Sign-On Bonus: $30,000 payable upon start, 100% repayable gross amount if departing voluntarily within 18 months.
IP Assignment (PIIA): Employee assigns all software inventions conceived during employment regardless of whether created off-hours unless excluded on Exhibit A. Open-source contributions require written VP approval.`,
    report: {
      safetyScore: 54,
      verdictLabel: "NEGOTIATE REDLINES — 3 High-Cost Traps Flagged",
      executiveSummary:
        "Several clauses create heavy asymmetric financial risk: a strict 90-day post-termination exercise window on high-growth startup ISOs forces a huge cash/AMT bill if you leave before IPO, the $30k sign-on uses a 100% gross cliff instead of monthly pro-ration, and the PIIA captures off-hours side projects without Exhibit A exclusions.",
      findings: [
        {
          category: "EQUITY_EXERCISE",
          severity: "CRITICAL",
          title: "90-Day Post-Termination Exercise Window (Golden Handcuffs)",
          plainEnglishImpact:
            "If NovaScale's 409A climbs 5x over 3 years and you depart pre-IPO, you have just 90 days to pay full strike price plus AMT taxes on illiquid paper—or forfeit 100% of vested shares.",
          recommendedRedline:
            "Request extending PTEW to 5–7 years for vested options (note: converts ISO -> NSO after 90 days, which preserves upside optionality).",
        },
        {
          category: "IP_PIIA_SIDE_PROJECTS",
          severity: "CRITICAL",
          title: "Broad PIIA Side-Project & Open-Source Capture",
          plainEnglishImpact:
            "Off-hours personal tools, OSS utilities, and pre-existing side projects could be claimed by the company unless itemized upfront.",
          recommendedRedline:
            "List every existing repo/project on Exhibit A (Prior Inventions) and add a written carve-out for non-competing personal OSS built on personal hardware.",
        },
        {
          category: "CLAWBACK_TIMELINE",
          severity: "CAUTION",
          title: "100% Gross 18-Month Sign-On Cliff Clawback",
          plainEnglishImpact:
            "Leaving in month 17 forces returning all $30,000 before tax withholdings rather than just the remaining 1/18th net amount.",
          recommendedRedline:
            "Negotiate 12-month linear monthly pro-rata amortization calculated net of taxes withheld.",
        },
        {
          category: "ACCELERATION_MA",
          severity: "CAUTION",
          title: "Missing Double-Trigger Change-of-Control Acceleration",
          plainEnglishImpact:
            "In an acquihire or M&A where an acquirer cuts redundant roles post-close, unvested equity could vanish.",
          recommendedRedline:
            "Request 50%–100% double-trigger acceleration (if terminated without Cause / Good Reason within 12 months post-acquisition).",
        },
      ],
      redlineScripts: [
        {
          targetClause: "Extended Exercise Window & Pro-Rata Sign-On",
          subjectLine: "Excited for NovaScale AI — 2 quick housekeeping items on offer fine print",
          politeEmailBody: `Hi [Recruiter / Founder],

I'm genuinely thrilled to join NovaScale AI as Founding Systems Architect and look forward to getting started. While reviewing the formal paperwork with my advisor, two standard housekeeping points stood out:

1. Option Exercise Window: Because early-stage equity takes years to reach liquidity, could we adjust the post-termination exercise window on vested options from 90 days to 5 years (understanding options automatically convert to NSOs after day 90)?
2. Sign-On Pro-Ration: Rather than a 100% 18-month cliff, can we align the repayment schedule to monthly pro-rata over 12 months (net of taxes) and limit repayment strictly to voluntary resignation without Good Reason?

Let me know if you'd like to hop on a 5-minute call to wrap these cleanly—ready to sign right afterward!

Best,
[Your Name]`,
        },
        {
          targetClause: "PIIA Exhibit A Side-Project Carve-Out",
          subjectLine: "Prior Inventions Exhibit A & Open-Source Carve-Out Clarification",
          politeEmailBody: `Hi [Recruiter / Legal],

Ahead of signing the PIIA, I want to transparently populate Exhibit A with my existing non-competing personal open-source projects created prior to my start date, and confirm standard carve-outs for personal non-competing side-projects built strictly on personal time and equipment. Please let me know where to attach the Exhibit A list!

Best,
[Your Name]`,
        },
      ],
      taxAndIpChecklist: [
        "Confirm exact total fully diluted shares alongside the 120,000 option grant count.",
        "Ask whether early-exercise + 83(b) election within 30 days of grant is permitted at current 409A strike price.",
        "Complete Exhibit A (Prior Inventions) BEFORE signing your PIIA—never leave it blank without writing existing projects.",
      ],
    },
  },
  public_rsu_clawback: {
    id: "public_rsu_clawback",
    label: "Public Tech RSU • 24m Sign-On Clawback + Refresh Ambiguity",
    company: "CloudScale Systems (NASDAQ: CLDS)",
    role: "Staff Platform Engineer",
    equityVehicle: "RSU",
    rawTermsText: `Base Salary: $235,000. Annual Bonus Target: 15% discretionary.
Sign-On Bonus: $60,000 paid Day 30, subject to full 100% repayment if employee terminates for any reason within 24 months.
RSU Grant: $520,000 over 4 years (25% 1-year cliff, quarterly thereafter). Future annual refresh grants are purely discretionary and unguaranteed.
Non-Solicit: 18-month post-employment non-solicitation of employees and enterprise customers.`,
    report: {
      safetyScore: 73,
      verdictLabel: "SIGNABLE WITH REDLINES — Fix 24m Clawback",
      executiveSummary:
        "Core RSU mechanics and liquid base are healthy, though a 24-month 100% gross repayment clawback on a $60k sign-on is unusually punitive (standard is 12m pro-rata), and discretionary-only refreshers can trigger a steep Year-4 total-comp drop once sign-on ends.",
      findings: [
        {
          category: "CLAWBACK_TIMELINE",
          severity: "CRITICAL",
          title: "24-Month Full Repayment Cliff on $60k Sign-On",
          plainEnglishImpact:
            "Departing at Month 23 triggers a $60,000 gross clawback liability even after income taxes were withheld.",
          recommendedRedline:
            "Push for 12-month monthly pro-rata amortization, explicitly waived upon layoff / termination without Cause.",
        },
        {
          category: "EQUITY_EXERCISE",
          severity: "CAUTION",
          title: "Year-2/Year-4 Comp Cliff Risk (Unguaranteed Refreshers)",
          plainEnglishImpact:
            "Once $60k Year-1 sign-on rolls off, flat or modest stock performance leaves Year-2 TC $60k lower unless refreshers land on target.",
          recommendedRedline:
            "Ask HR to specify target annual RSU refresher band for Meeting Expectations at Staff level.",
        },
      ],
      redlineScripts: [
        {
          targetClause: "Sign-On Clawback Pro-Ration & Layoff Carve-Out",
          subjectLine: "Quick clarification on CloudScale offer terms ahead of signing",
          politeEmailBody: `Hi [Recruiter],

Thank you again for getting the CloudScale formal packet over! Everything on base and RSU vesting looks great. Before signing, could we adjust the sign-on repayment section from a 24-month full cliff to a standard 12-month monthly pro-rata schedule—and confirm repayment wouldn't apply in the event of an involuntary role elimination?

Once updated, I'm ready to sign right away.

Thanks,
[Your Name]`,
        },
      ],
      taxAndIpChecklist: [
        "Verify quarterly RSU vesting blackout windows and automated tax sell-to-cover withholding rate.",
        "Note that 15% discretionary bonus usually requires active employment on payout date in March.",
        "Confirm relocation or home-office stipend taxes/repayment clauses if applicable.",
      ],
    },
  },
};

export interface AuditContractInput {
  company: string;
  role: string;
  equityVehicle: EquityVehicleType;
  rawTermsText: string;
}

function buildHeuristicContractAudit(
  input: AuditContractInput
): ContractAuditReport {
  const lower = input.rawTermsText.toLowerCase();
  const findings: ContractClauseFinding[] = [];
  const redlineScripts: ContractRedlineScript[] = [];
  let penalty = 0;

  if (lower.includes("90 day") || lower.includes("90-day") || lower.includes("ptew")) {
    penalty += 22;
    findings.push({
      category: "EQUITY_EXERCISE",
      severity: "CRITICAL",
      title: "Short 90-Day Post-Termination Exercise Window Detected",
      plainEnglishImpact:
        "Vested options may expire worthless within 90 days of leaving unless you pay large cash strike + AMT tax bills on illiquid shares.",
      recommendedRedline:
        "Request extending post-termination exercise window to 5–10 years on vested equity.",
    });
    redlineScripts.push({
      targetClause: "Extended Exercise Window",
      subjectLine: `Quick option window question for ${input.company}`,
      politeEmailBody: `Hi [Recruiter / Founder],\n\nReally excited about joining ${input.company} as ${input.role}. While reviewing the equity terms, would the team be open to extending the vested option exercise window beyond 90 days (e.g., 5–7 years)? Even understanding ISOs reclassify to NSOs after day 90, this removes forced pre-IPO exercise pressure cleanly.\n\nThanks!\n[Your Name]`,
    });
  }

  if (lower.includes("clawback") || lower.includes("repay") || lower.includes("repayment")) {
    const severeCliff = lower.includes("100%") || lower.includes("24 month") || lower.includes("18 month");
    penalty += severeCliff ? 18 : 10;
    findings.push({
      category: "CLAWBACK_TIMELINE",
      severity: severeCliff ? "CRITICAL" : "CAUTION",
      title: "Sign-On / Relocation Repayment Clawback Clause",
      plainEnglishImpact:
        "Full gross repayment clauses require paying back money you never netted due to payroll tax withholdings.",
      recommendedRedline:
        "Negotiate 12-month monthly pro-rata reduction, net of taxes, waived on layoff/termination without Cause.",
    });
    redlineScripts.push({
      targetClause: "Sign-On Pro-Ration",
      subjectLine: `${input.company} offer clarification — sign-on amortization`,
      politeEmailBody: `Hi [Recruiter],\n\nLooking forward to joining ${input.company}! Ahead of signing, could we align the sign-on repayment schedule to monthly pro-rata amortization over 12 months (waived if the role is eliminated without Cause)? Happy to sign immediately once reflected.\n\nBest,\n[Your Name]`,
    });
  }

  if (
    lower.includes("piia") ||
    lower.includes("invention") ||
    lower.includes("open source") ||
    lower.includes("open-source") ||
    lower.includes("off-hours") ||
    lower.includes("ip ")
  ) {
    penalty += 16;
    findings.push({
      category: "IP_PIIA_SIDE_PROJECTS",
      severity: "CRITICAL",
      title: "Broad IP Assignment / Missing Side-Project Carve-Outs",
      plainEnglishImpact:
        "Without explicit Exhibit A disclosures and personal-equipment exclusions, personal OSS or weekend side projects risk IP ambiguity.",
      recommendedRedline:
        "List existing projects on Exhibit A (Prior Inventions) and clarify non-competing personal-time OSS exceptions.",
    });
  }

  if (lower.includes("no acceleration") || (lower.includes("acceleration") && !lower.includes("double"))) {
    penalty += 10;
    findings.push({
      category: "ACCELERATION_MA",
      severity: "CAUTION",
      title: "Missing Double-Trigger Change-of-Control Equity Acceleration",
      plainEnglishImpact:
        "If acquired and your team is consolidated shortly after closing, unvested shares could be forfeited without acceleration protection.",
      recommendedRedline:
        "Request standard 50%–100% double-trigger acceleration upon acquisition + termination without Cause.",
    });
  }

  if (findings.length === 0) {
    findings.push({
      category: "STANDARD_REVIEW",
      severity: "STANDARD",
      title: "Baseline Terms Appear Standard — Confirm Implicit Details",
      plainEnglishImpact:
        "No obvious extreme traps triggered in pasted snippet, though unmentioned clauses (PIIA, 409A, refresher bands) still deserve written confirmation.",
      recommendedRedline:
        "Confirm fully diluted share count (if private), 83(b) eligibility, and refresher targets in writing.",
    });
  }

  if (redlineScripts.length === 0) {
    redlineScripts.push({
      targetClause: "Standard Equity & IP Housekeeping",
      subjectLine: `Thrilled to move forward with ${input.company} — 2 quick details`,
      politeEmailBody: `Hi [Recruiter],\n\nSo excited for the ${input.role} offer at ${input.company}! Before countersigning, could you share current fully diluted shares / target refresher expectations and confirm Exhibit A attachment instructions for prior personal open-source projects?\n\nThanks so much,\n[Your Name]`,
    });
  }

  const safetyScore = Math.max(25, Math.min(96, 92 - penalty));
  const verdictLabel =
    safetyScore >= 82
      ? "CLEAN / SIGNABLE — Minor Checks Only"
      : safetyScore >= 65
        ? "CAUTION — Request Targeted Redlines"
        : "HIGH RISK TRAPS — Negotiate Side-Letter Before Signing";

  return {
    safetyScore,
    verdictLabel,
    executiveSummary: `${input.company} (${input.role}, Vehicle: ${input.equityVehicle}) scored ${safetyScore}/100 across standard tech compensation, exercise window, IP assignment, and clawback hygiene. Review ${findings.length} flagged clause(s) and deploy the draft redlines below before signing.`,
    findings,
    redlineScripts,
    taxAndIpChecklist: [
      input.equityVehicle === "ISO" || input.equityVehicle === "NSO"
        ? "Verify 409A strike price, preferred share valuation, and total fully diluted shares."
        : "Confirm exact RSU vesting dates, sell-to-cover tax defaults, and annual refresher eligibility.",
      "Document all pre-existing personal repos on PIIA Exhibit A (Prior Inventions) prior to Start Date.",
      "Check whether sign-on or relocation clawbacks drop off pro-rata monthly rather than 100% cliff.",
    ],
  };
}

/**
 * Audits pasted offer terms & equity agreements for financial, tax, and IP traps.
 */
export async function auditOfferContractTerms(
  input: AuditContractInput
): Promise<ContractAuditReport> {
  const baseline = buildHeuristicContractAudit(input);
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey || apiKey === "dummy-key-for-build") {
    return baseline;
  }

  try {
    const prompt = `Audit these employment offer terms & equity fine print for a senior/staff software engineer and produce actionable clause findings + polite recruiter redline scripts.

Company: ${input.company}
Role: ${input.role}
Primary Equity Vehicle: ${input.equityVehicle}
Offer & Contract Text:
${input.rawTermsText}

Return strict JSON matching:
{
  "safetyScore": 68,
  "verdictLabel": "CLEAN / SIGNABLE | CAUTION — Negotiate Redlines | HIGH RISK TRAPS",
  "executiveSummary": "2-3 direct plain-English sentences summarizing biggest financial/IP risk or clean safety",
  "findings": [
    {
      "category": "EQUITY_EXERCISE|CLAWBACK_TIMELINE|IP_PIIA_SIDE_PROJECTS|TAX_83B_AMT|ACCELERATION_MA|NON_SOLICIT",
      "severity": "CRITICAL|CAUTION|STANDARD",
      "title": "clear clause title",
      "plainEnglishImpact": "1-2 sentences explaining real dollar or career risk",
      "recommendedRedline": "specific practical ask"
    }
  ],
  "redlineScripts": [
    {
      "targetClause": "clause(s) addressed",
      "subjectLine": "concise friendly email subject",
      "politeEmailBody": "ready-to-send collaborative email request"
    }
  ],
  "taxAndIpChecklist": ["actionable pre-sign verification 1", "verification 2", "verification 3"]
}`;

    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "system",
          content:
            "You are a tech-startup compensation & equity-agreement specialist advising senior engineers (educational guidance, not formal legal advice). Spot asymmetric financial/IP traps and craft collaborative, effective recruiter redline emails. Return strict valid JSON.",
        },
        { role: "user", content: prompt },
      ],
      response_format: { type: "json_object" },
      temperature: 0.35,
    });

    const raw = completion.choices[0]?.message?.content;
    if (!raw) return baseline;

    const parsed = JSON.parse(raw) as Partial<ContractAuditReport>;

    return {
      safetyScore:
        typeof parsed.safetyScore === "number"
          ? Math.max(15, Math.min(100, Math.round(parsed.safetyScore)))
          : baseline.safetyScore,
      verdictLabel: parsed.verdictLabel?.trim() || baseline.verdictLabel,
      executiveSummary:
        parsed.executiveSummary?.trim() || baseline.executiveSummary,
      findings:
        Array.isArray(parsed.findings) && parsed.findings.length > 0
          ? parsed.findings.slice(0, 6)
          : baseline.findings,
      redlineScripts:
        Array.isArray(parsed.redlineScripts) && parsed.redlineScripts.length > 0
          ? parsed.redlineScripts.slice(0, 3)
          : baseline.redlineScripts,
      taxAndIpChecklist:
        Array.isArray(parsed.taxAndIpChecklist) &&
        parsed.taxAndIpChecklist.length > 0
          ? parsed.taxAndIpChecklist.slice(0, 5)
          : baseline.taxAndIpChecklist,
    };
  } catch (error) {
    console.warn("[contract-auditor] Falling back to heuristic audit:", error);
    return baseline;
  }
}
