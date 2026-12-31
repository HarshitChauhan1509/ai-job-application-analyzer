/**
 * AI Engineering Brag Doc & Quantified Impact Vault
 *
 * Compiles raw work logs and shipped engineering notes into:
 * 1. Google XYZ single-line Resume Bullets
 * 2. Staff Promotion / Hiring Manager Blurbs
 * 3. 30-Second Screen Hooks + Staff Deep-Dive Probes
 * 4. Scope Tier Calibration (IC4 -> L7) & Missing Metric Prompts
 */

import { openai } from "./client";

export type BragImpactCategory =
  | "REVENUE_COST"
  | "RELIABILITY_SCALE"
  | "LATENCY_PERF"
  | "FORCE_MULTIPLIER"
  | "ZERO_TO_ONE";

export type BragScopeTier =
  | "IC4_MID"
  | "L5_SENIOR"
  | "L6_STAFF"
  | "L7_PRINCIPAL";

export const BRAG_IMPACT_CATEGORIES: {
  value: BragImpactCategory;
  label: string;
  description: string;
}[] = [
  {
    value: "LATENCY_PERF",
    label: "Latency & Throughput",
    description: "p95/p99 speedups, query tuning, caching, bundle or cold-start gains",
  },
  {
    value: "REVENUE_COST",
    label: "Revenue & Infra Savings",
    description: "ARR unlocked, checkout conversion lift, AWS/RDS/GPU compute reductions",
  },
  {
    value: "RELIABILITY_SCALE",
    label: "Reliability & Zero-Downtime",
    description: "SLO hardening, migrations, outage prevention, failover resilience",
  },
  {
    value: "FORCE_MULTIPLIER",
    label: "Org Force Multiplier",
    description: "SDKs, CI platforms, RFC standards, cross-team unblocking & mentorship",
  },
  {
    value: "ZERO_TO_ONE",
    label: "0-to-1 Architecture",
    description: "Greenfield systems, new product lines, AI pipelines shipped end-to-end",
  },
];

export const BRAG_SCOPE_LABELS: Record<BragScopeTier, string> = {
  IC4_MID: "IC4 Mid-Level",
  L5_SENIOR: "L5 Senior Scope",
  L6_STAFF: "L6 Staff Scope",
  L7_PRINCIPAL: "L7 Principal Scope",
};

export interface BragDocBundle {
  headlineTitle: string;
  scopeTier: BragScopeTier;
  impactScore: number;
  metricsExtracted: string[];
  xyzResumeBullet: string;
  promoBlurb: string;
  screenHook30s: string;
  followUpProbes: string[];
  missingMetrics: string[];
  scopeJustification: string;
}

export interface BragDocInput {
  companyName: string;
  quarterLabel: string;
  impactCategory: BragImpactCategory;
  rawNotes: string;
  projectTitleHint?: string;
}

function extractNumbersHeuristic(text: string): string[] {
  const matches = text.match(
    /(\$[\d,.]+[kKmMbB]?|\d+(?:\.\d+)?%|\d+(?:\.\d+)?x|\d+(?:\.\d+)?\s*(?:ms|s|hrs?|hours?|days?|qps|rps|gb|tb|users?|engineers?|teams?|repos?))/gi
  );
  if (!matches || matches.length === 0) return [];
  return Array.from(new Set(matches.map((m) => m.trim()))).slice(0, 6);
}

function inferScopeHeuristic(rawNotes: string, metricsCount: number): {
  scopeTier: BragScopeTier;
  impactScore: number;
  justification: string;
} {
  const lower = rawNotes.toLowerCase();
  const hasOrgKeywords =
    /org-wide|across \d+ teams|multi-team|rfc|company-wide|platform|migration|sdk|framework|all engineers|mentored/.test(
      lower
    );
  const hasExecRevenueKeywords =
    /\$\d|arr|revenue|sla|slo|zero downtime|multi-region|failover|staff|principal/.test(
      lower
    );

  if (hasOrgKeywords && (hasExecRevenueKeywords || metricsCount >= 2)) {
    return {
      scopeTier: "L6_STAFF",
      impactScore: Math.min(94, 78 + metricsCount * 5),
      justification:
        "Cross-team technical leverage combined with concrete quantitative business or reliability outcomes indicates Staff-level (L6) blast radius.",
    };
  }
  if (metricsCount >= 2 || hasExecRevenueKeywords || rawNotes.length > 180) {
    return {
      scopeTier: "L5_SENIOR",
      impactScore: Math.min(86, 68 + metricsCount * 5),
      justification:
        "Independent end-to-end execution with measurable production outcomes aligns solidly with L5 Senior ownership; quantify cross-team adoption to push L6.",
    };
  }
  return {
    scopeTier: "IC4_MID",
    impactScore: Math.min(72, 54 + metricsCount * 6),
    justification:
      "Strong tactical task completion, but missing baseline/post metrics and cross-team blast radius limit perceived seniority during packet review.",
  };
}

function buildHeuristicBragBundle(input: BragDocInput): BragDocBundle {
  const cleanNotes = input.rawNotes.trim();
  const metricsExtracted = extractNumbersHeuristic(cleanNotes);
  const { scopeTier, impactScore, justification } = inferScopeHeuristic(
    cleanNotes,
    metricsExtracted.length
  );

  const company = input.companyName.trim() || "Current Org";
  const headlineTitle =
    input.projectTitleHint?.trim() ||
    cleanNotes.split(/[.!?\n]/)[0]?.slice(0, 68)?.trim() ||
    "Production Architecture & Impact Win";

  const firstMetric = metricsExtracted[0] || "measurable production efficiency";
  const secondMetric = metricsExtracted[1] || "sustained team velocity";

  const xyzResumeBullet = `Achieved ${firstMetric} improvement in ${company}'s ${input.impactCategory
    .toLowerCase()
    .replace(/_/g, " ")} metrics (driving ${secondMetric}), by designing and shipping ${headlineTitle.toLowerCase()}.`;

  const promoBlurb = `During ${input.quarterLabel || "recent cycle"} at ${company}, led the execution of "${headlineTitle}". ${cleanNotes.slice(
    0,
    240
  )}${
    cleanNotes.length > 240 ? "..." : ""
  } This delivered ${
    metricsExtracted.length > 0
      ? metricsExtracted.join(", ")
      : "significant reliability and engineering leverage"
  } while eliminating recurring operational friction across the stack.`;

  const screenHook30s = `One win I'm especially proud of from ${company} was ${headlineTitle}. The bottleneck was slowing down delivery and costing the system reliability. I drove the technical fix end-to-end, which resulted in ${
    metricsExtracted.length > 0 ? metricsExtracted.join(" and ") : "clear latency and stability gains"
  } without disrupting active customer traffic.`;

  const followUpProbes = [
    "What concrete alternatives did you evaluate before committing to this design, and why were they rejected?",
    "How did you validate correctness in production and roll back safely if edge-case regressions appeared?",
    "If you had to scale this solution 10x today, which assumption would break first?",
  ];

  const missingMetrics: string[] = [];
  if (metricsExtracted.length < 2) {
    missingMetrics.push(
      "Add both a baseline and after-state number (e.g., p99 latency 480ms -> 62ms, or deploy time 42m -> 9m)."
    );
  }
  if (!/\$|\barr\b|\brevenue\b|\bsaved\b|\bcost\b/i.test(cleanNotes)) {
    missingMetrics.push(
      "Translate technical wins into annualized dollar savings ($ infra cut) or engineering hours reclaimed per sprint."
    );
  }
  if (!/team|engineer|org|service|customer|user/i.test(cleanNotes)) {
    missingMetrics.push(
      "Name the exact blast radius: how many engineers, services, or active users benefited directly?"
    );
  }
  if (missingMetrics.length === 0) {
    missingMetrics.push(
      "Strong metric density—verify you can explain how telemetry was measured during deep-dive Q&A."
    );
  }

  return {
    headlineTitle,
    scopeTier,
    impactScore,
    metricsExtracted,
    xyzResumeBullet,
    promoBlurb,
    screenHook30s,
    followUpProbes,
    missingMetrics,
    scopeJustification: justification,
  };
}

export async function distillBragDocEntry(
  input: BragDocInput
): Promise<BragDocBundle> {
  const heuristic = buildHeuristicBragBundle(input);

  if (!process.env.OPENAI_API_KEY) {
    return heuristic;
  }

  try {
    const prompt = `You are a Principal Engineering Career Coach compiling an engineer's Brag Doc entry into high-signal resume, promo-packet, and interview artifacts.

CONTEXT:
- Company: ${input.companyName}
- Quarter / Period: ${input.quarterLabel}
- Primary Impact Category: ${input.impactCategory}
- Project Title Hint: ${input.projectTitleHint || "Auto-derive crisp title"}
- Raw Shipped Work Notes:
"""
${input.rawNotes}
"""

RULES:
- Never fabricate fake percentages or dollar savings not supported or plausibly framed from the raw notes; if numbers are missing, preserve honest framing and ask for them in "missingMetrics".
- Follow the Google XYZ formula strictly for "xyzResumeBullet" ("Accomplished [X] as measured by [Y], by doing [Z]").
- Calibrate "scopeTier" honestly among: "IC4_MID", "L5_SENIOR", "L6_STAFF", "L7_PRINCIPAL".
- Score "impactScore" (1-100) based on measurable leverage, ambiguity resolved, and blast radius.

Return strict JSON matching:
{
  "headlineTitle": "Crisp 5-8 word engineering win title",
  "scopeTier": "IC4_MID" | "L5_SENIOR" | "L6_STAFF" | "L7_PRINCIPAL",
  "impactScore": 84,
  "metricsExtracted": ["list of quantitative signals found in notes"],
  "xyzResumeBullet": "Single tight XYZ bullet ready for a 6-second recruiter skim",
  "promoBlurb": "3-4 sentence promo packet / hiring manager narrative emphasizing ownership and org impact",
  "screenHook30s": "Conversational 30-second spoken answer ready for a recruiter or HM screen",
  "followUpProbes": ["3 tough technical follow-up questions an interviewer will ask on this win"],
  "missingMetrics": ["2-3 specific numbers or scope facts to dig up to level up this bullet"],
  "scopeJustification": "1-2 sentences explaining the L4/L5/L6/L7 calibration"
}`;

    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "system",
          content:
            "You are a Staff/Principal engineering promotion committee advisor. Output strict JSON only.",
        },
        { role: "user", content: prompt },
      ],
      response_format: { type: "json_object" },
      temperature: 0.35,
    });

    const content = completion.choices[0]?.message?.content;
    if (!content) return heuristic;

    const parsed = JSON.parse(content);
    const validTiers: BragScopeTier[] = [
      "IC4_MID",
      "L5_SENIOR",
      "L6_STAFF",
      "L7_PRINCIPAL",
    ];

    return {
      headlineTitle:
        typeof parsed.headlineTitle === "string" && parsed.headlineTitle.trim()
          ? parsed.headlineTitle.trim()
          : heuristic.headlineTitle,
      scopeTier: validTiers.includes(parsed.scopeTier)
        ? parsed.scopeTier
        : heuristic.scopeTier,
      impactScore:
        typeof parsed.impactScore === "number"
          ? Math.max(15, Math.min(99, Math.round(parsed.impactScore)))
          : heuristic.impactScore,
      metricsExtracted: Array.isArray(parsed.metricsExtracted)
        ? parsed.metricsExtracted
        : heuristic.metricsExtracted,
      xyzResumeBullet:
        typeof parsed.xyzResumeBullet === "string"
          ? parsed.xyzResumeBullet
          : heuristic.xyzResumeBullet,
      promoBlurb:
        typeof parsed.promoBlurb === "string"
          ? parsed.promoBlurb
          : heuristic.promoBlurb,
      screenHook30s:
        typeof parsed.screenHook30s === "string"
          ? parsed.screenHook30s
          : heuristic.screenHook30s,
      followUpProbes:
        Array.isArray(parsed.followUpProbes) && parsed.followUpProbes.length > 0
          ? parsed.followUpProbes
          : heuristic.followUpProbes,
      missingMetrics:
        Array.isArray(parsed.missingMetrics) && parsed.missingMetrics.length > 0
          ? parsed.missingMetrics
          : heuristic.missingMetrics,
      scopeJustification:
        typeof parsed.scopeJustification === "string"
          ? parsed.scopeJustification
          : heuristic.scopeJustification,
    };
  } catch (err) {
    console.error("distillBragDocEntry OpenAI error:", err);
    return heuristic;
  }
}

export const BRAG_DOC_PRESETS: Record<
  string,
  {
    id: string;
    label: string;
    badge: string;
    companyName: string;
    quarterLabel: string;
    impactCategory: BragImpactCategory;
    rawNotes: string;
    bundle: BragDocBundle;
  }
> = {
  "rds-p99-cost-cut": {
    id: "rds-p99-cost-cut",
    label: "Checkout Ledger N+1 Purge & $68k/yr RDS Cut",
    badge: "L5/L6 Backend",
    companyName: "FinStack Payments",
    quarterLabel: "Q4 2025",
    impactCategory: "LATENCY_PERF",
    rawNotes:
      "Profiled checkout settlement workers during Black Friday load test. Found 14x N+1 Prisma lookups and missing composite partial index on (merchant_id, status, settled_at). Replaced with batched CTE + covering index and Redis L1 idempotency cache, dropping p99 query latency from 640ms to 38ms, preventing failover exhaustion at 4,200 QPS, and downsizing Postgres read replicas to save $68k/year.",
    bundle: {
      headlineTitle: "Settlement Worker Query Optimization & RDS Cost Reduction",
      scopeTier: "L6_STAFF",
      impactScore: 91,
      metricsExtracted: ["14x N+1", "640ms -> 38ms p99", "4,200 QPS", "$68k/year saved"],
      xyzResumeBullet:
        "Reduced settlement p99 latency by 94% (640ms to 38ms) at 4,200 QPS and saved $68k/year in RDS spend by eliminating 14x N+1 queries with covering partial indexes and Redis idempotency caching.",
      promoBlurb:
        "Identified a silent Black Friday saturation risk in FinStack's settlement pipeline ahead of peak traffic. Consolidated 14 per-row ORM round-trips into a single batched CTE backed by a partial covering index and L1 Redis cache, cutting p99 latency from 640ms to 38ms while eliminating unnecessary read-replica scaling ($68k annualized savings).",
      screenHook30s:
        "Before Black Friday, our settlement workers were hitting Postgres lock contention at high QPS. I traced it via pg_stat_statements to 14x N+1 queries and an unindexed JSON filter, replaced them with a partial covering index plus a batched CTE, dropped p99 from 640ms to 38ms, and saved $68k a year in replica costs.",
      followUpProbes: [
        "How did you prevent write-amplification or autovacuum lag when introducing the partial covering index?",
        "What happens if Redis L1 idempotency keys evict or lag during a cache node restart?",
        "Why choose a batched CTE over Kafka partitioning or read-replica routing alone?",
      ],
      missingMetrics: [
        "Note how many downstream customer merchants or checkout conversion dollars were protected during peak holiday load.",
      ],
      scopeJustification:
        "Pre-emptive bottleneck discovery under 4,200 QPS scale paired with verified $68k infra savings places this firmly at upper L5 / L6 Staff engineering impact.",
    },
  },
  "multi-team-sdk-migration": {
    id: "multi-team-sdk-migration",
    label: "Org-Wide Auth Token SDK Across 11 Product Squads",
    badge: "L6 Force Multiplier",
    companyName: "CloudScale Corp",
    quarterLabel: "Q1 2026",
    impactCategory: "FORCE_MULTIPLIER",
    rawNotes:
      "Authored RFC and built zero-config TypeScript/Go OAuth2 token-rotation SDK adopted by 11 product squads (48 engineers). Eliminated 3 separate copy-pasted auth middlewares that caused 4 SEV-2 token-expiry outages last year, cut new service onboarding time from 4 days to 25 minutes, and mentored 2 senior engineers through the rollout.",
    bundle: {
      headlineTitle: "Unified Zero-Config Auth SDK Adoption Across 11 Squads",
      scopeTier: "L6_STAFF",
      impactScore: 93,
      metricsExtracted: ["11 squads", "48 engineers", "4 SEV-2 outages eliminated", "4 days -> 25 mins"],
      xyzResumeBullet:
        "Standardized authentication across 11 product squads (48 engineers) and eliminated 4 recurring annual SEV-2 token outages by authoring an org-wide RFC and zero-config TS/Go SDK that compressed service onboarding from 4 days to 25 minutes.",
      promoBlurb:
        "Drove cross-organizational alignment across 11 product teams to retire three fragmented, outage-prone auth middlewares. Authored the technical RFC, shipped dual TypeScript and Go SDKs with automated contract tests, and coached two senior engineers through a zero-downtime rollout—cutting new microservice auth setup by 98% while removing a chronic SEV-2 failure mode.",
      screenHook30s:
        "When I joined CloudScale, three incompatible auth wrappers were causing recurring SEV-2 token-expiry outages and took teams 4 days to wire up. I wrote the RFC, built a unified TS/Go SDK adopted by 11 squads and 48 engineers, shrank onboarding to 25 minutes, and drove token-expiry outages to zero.",
      followUpProbes: [
        "How did you earn buy-in from 11 squads with competing sprint roadmaps without top-down mandate friction?",
        "How did you maintain parity and versioning discipline between the TypeScript and Go SDK implementations?",
        "What backward-compatibility bridge handled in-flight JWTs during the dual-stack cutover?",
      ],
      missingMetrics: [
        "Strong multi-team leverage—optionally add the exact % of production microservices now running the unified SDK.",
      ],
      scopeJustification:
        "Org-wide RFC authorship, cross-stack SDK delivery across 48 engineers, and mentorship of senior peers exemplify classic L6 Staff Force Multiplier scope.",
    },
  },
};

export function compileMasterBragMarkdown(
  entries: {
    companyName: string;
    quarterLabel: string;
    impactCategory: string;
    scopeTier: string;
    impactScore: number;
    bundle: BragDocBundle;
  }[]
): string {
  const lines: string[] = [
    "# Engineering Brag Doc & Quantified Impact Vault",
    `Generated by CareerPilot • ${entries.length} Verified Shipped Wins`,
    "",
  ];

  for (const e of entries) {
    lines.push(
      `## ${e.bundle.headlineTitle} (${e.companyName} — ${e.quarterLabel})`
    );
    lines.push(
      `- **Scope:** ${e.scopeTier} | **Category:** ${e.impactCategory} | **Impact Score:** ${e.impactScore}/100`
    );
    lines.push(`- **Resume XYZ Bullet:** ${e.bundle.xyzResumeBullet}`);
    lines.push(`- **Promo / HM Blurb:** ${e.bundle.promoBlurb}`);
    lines.push(`- **30s Spoken Hook:** ${e.bundle.screenHook30s}`);
    lines.push("");
  }

  return lines.join("\n");
}
