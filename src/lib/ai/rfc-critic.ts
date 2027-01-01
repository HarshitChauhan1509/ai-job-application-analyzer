/**
 * AI Staff RFC & Architecture Design-Doc Critic
 *
 * Audits engineering RFCs and design docs through an adversarial Principal Engineer lens:
 * 1. Scores 5 architectural rigor dimensions (Non-Goals, Safety/Idempotency, Backfill/Rollback, Simplicity/FinOps, SLOs)
 * 2. Flags PR-style blocking flaws with failure modes and concrete patches
 * 3. Challenges over-engineered stacks with a boring-tech baseline
 * 4. Synthesizes copy-ready Backfill & Rollback Markdown + L7 Design-Review Defense Q&A
 */

import { openai } from "./client";

export type RfcReviewerPersona =
  | "PRAGMATIC_PRINCIPAL"
  | "DISTRIBUTED_SYSTEMS_BAR_RAISER"
  | "FINOPS_COST_HAWK"
  | "AI_ML_INFRA_LEAD";

export type RfcScaleTier =
  | "SEED_MVP"
  | "SERIES_B_HIGH_QPS"
  | "HYPERSCALE_GLOBAL";

export type RfcApprovalVerdict =
  | "APPROVED_WITH_MINOR_COMMENTS"
  | "REVISIONS_REQUIRED_BEFORE_BUILD"
  | "BLOCKING_ARCHITECTURE_FLAW";

export const RFC_REVIEWER_PERSONAS: {
  value: RfcReviewerPersona;
  label: string;
  focus: string;
}[] = [
  {
    value: "PRAGMATIC_PRINCIPAL",
    label: "Pragmatic Principal Engineer",
    focus: "Hates resume-driven micro-complexity; demands crisp non-goals, rollback plans & boring tech.",
  },
  {
    value: "DISTRIBUTED_SYSTEMS_BAR_RAISER",
    label: "Distributed Systems Bar-Raiser",
    focus: "Hunts dual-write races, split-brain states, retry storms, clock skew & ordering bugs.",
  },
  {
    value: "FINOPS_COST_HAWK",
    label: "VP Infra / FinOps Cost Hawk",
    focus: "Challenges egress fees, cross-AZ bandwidth, idle GPU clusters & over-provisioned queues.",
  },
  {
    value: "AI_ML_INFRA_LEAD",
    label: "Staff AI Systems Lead",
    focus: "Audits eval harnesses, token latency budgets, retrieval drift, prompt injection & fallback routes.",
  },
];

export const RFC_SCALE_TIERS: {
  value: RfcScaleTier;
  label: string;
}[] = [
  { value: "SEED_MVP", label: "Seed / Early PMF (<100 QPS)" },
  { value: "SERIES_B_HIGH_QPS", label: "Series B Growth (1k–20k QPS)" },
  { value: "HYPERSCALE_GLOBAL", label: "Multi-Region Hyperscale (50k+ QPS)" },
];

export interface RfcAxisScores {
  problemAndNonGoals: number;
  failureModesAndDataSafety: number;
  rolloutAndMigrationSafety: number;
  operationalSimplicityCost: number;
  observabilityAndSlos: number;
}

export interface RfcBlockingComment {
  severity: "BLOCKER" | "MAJOR" | "NIT";
  sectionTarget: string;
  critiqueTitle: string;
  failureScenario: string;
  requiredFix: string;
}

export interface RfcDefenseQaItem {
  question: string;
  whyReviewerAsks: string;
  staffDefenseTalkingPoint: string;
}

export interface RfcCriticReport {
  rfcTitle: string;
  rigorScore: number;
  approvalVerdict: RfcApprovalVerdict;
  executiveCritiqueSummary: string;
  axisScores: RfcAxisScores;
  blockingComments: RfcBlockingComment[];
  simplerAlternativeCheck: {
    overEngineeringDetected: boolean;
    diagnosis: string;
    boringTechAlternative: string;
  };
  missingBackfillAndRollbackMarkdown: string;
  defenseQAndA: RfcDefenseQaItem[];
}

function buildHeuristicRfcCritique(params: {
  title: string;
  reviewerPersona: RfcReviewerPersona;
  targetScaleTier: RfcScaleTier;
  rfcDraftText: string;
}): RfcCriticReport {
  const text = params.rfcDraftText.toLowerCase();

  const hasNonGoals = /non-goal|out of scope|explicitly excluded|not solving/.test(text);
  const hasIdempotency = /idempoten|outbox|dedup|unique constraint|exactly-once|at-least-once/.test(
    text
  );
  const hasRollback = /rollback|feature flag|canary|shadow|backfill|dual-write|expand and contract/.test(
    text
  );
  const hasSlos = /slo|p99|p95|alert|metric|prometheus|otel|opentelemetry|dead-letter|dlq/.test(
    text
  );
  const mentionsHeavyInfra =
    /kafka|flink|kubernetes|service mesh|istio|cassandra|multi-region|microservice/.test(text) &&
    params.targetScaleTier === "SEED_MVP";

  const problemAndNonGoals = hasNonGoals ? 84 : 52;
  const failureModesAndDataSafety = hasIdempotency ? 85 : 49;
  const rolloutAndMigrationSafety = hasRollback ? 86 : 44;
  const operationalSimplicityCost = mentionsHeavyInfra ? 42 : 79;
  const observabilityAndSlos = hasSlos ? 83 : 51;

  const rigorScore = Math.round(
    (problemAndNonGoals +
      failureModesAndDataSafety +
      rolloutAndMigrationSafety +
      operationalSimplicityCost +
      observabilityAndSlos) /
      5
  );

  const approvalVerdict: RfcApprovalVerdict =
    rigorScore >= 80 && !mentionsHeavyInfra
      ? "APPROVED_WITH_MINOR_COMMENTS"
      : rigorScore >= 60 && hasIdempotency
      ? "REVISIONS_REQUIRED_BEFORE_BUILD"
      : "BLOCKING_ARCHITECTURE_FLAW";

  const blockingComments: RfcBlockingComment[] = [];

  if (!hasRollback) {
    blockingComments.push({
      severity: "BLOCKER",
      sectionTarget: "Migration & Cutover Strategy",
      critiqueTitle: "Missing Zero-Downtime Backfill & Instant Rollback Path",
      failureScenario:
        "If schema mutations or new async consumers fail mid-cutover, reverting application deploys leaves orphaned writes or broken schema reads.",
      requiredFix:
        "Adopt expand-and-contract schema phases, gate writes behind a runtime feature flag, and document a 5-minute rollback checklist before Phase 1 merges.",
    });
  }

  if (!hasIdempotency) {
    blockingComments.push({
      severity: "BLOCKER",
      sectionTarget: "Data Safety & Concurrency",
      critiqueTitle: "Unbounded Retry / Dual-Write Consistency Risk",
      failureScenario:
        "Network timeouts between the primary database commit and downstream event/webhook dispatch can cause silent state divergence or duplicate side effects.",
      requiredFix:
        "Specify deterministic idempotency keys (`UUID` + unique constraint) or the transactional outbox pattern with bounded exponential backoff + DLQ.",
    });
  }

  if (!hasNonGoals) {
    blockingComments.push({
      severity: "MAJOR",
      sectionTarget: "Goals & Non-Goals",
      critiqueTitle: "Explicit Non-Goals Missing — Scope Creep Risk",
      failureScenario:
        "Without written non-goals, reviewers and downstream stakeholders inject orthogonal edge cases during implementation, doubling time-to-ship.",
      requiredFix:
        "Add a crisp 3-bullet 'Non-Goals for v1' section stating what latency tiers, tenant edges, or legacy flows stay out of scope.",
    });
  }

  if (!hasSlos) {
    blockingComments.push({
      severity: "MAJOR",
      sectionTarget: "Observability & SLOs",
      critiqueTitle: "No Explicit Error Budget, Lag Threshold, or DLQ Alerting",
      failureScenario:
        "Queue lag or silent partial failures compound silently for hours before customer support tickets surface the outage.",
      requiredFix:
        "Define p99 latency SLO, consumer lag page threshold, and automated dead-letter replay tooling.",
    });
  }

  if (mentionsHeavyInfra) {
    blockingComments.push({
      severity: "BLOCKER",
      sectionTarget: "Infrastructure Topology",
      critiqueTitle: "Premature Distributed Complexity for Current Scale Tier",
      critiqueTitle_unused: undefined,
      failureScenario:
        "Operating multi-broker streaming or service meshes at early scale consumes 30–40% of engineering cycles in ops toil with minimal latency payoff.",
      requiredFix:
        "Replace Kafka/mesh complexity with Postgres `FOR UPDATE SKIP LOCKED` job queues or a modular monolith until sustained throughput forces partitioning.",
    } as RfcBlockingComment);
  }

  if (blockingComments.length === 0) {
    blockingComments.push({
      severity: "NIT",
      sectionTarget: "Capacity & Cost Bounds",
      critiqueTitle: "Document 10x Headroom Assumptions in Appendix",
      failureScenario:
        "Future maintainers need exact QPS/storage growth assumptions to know when partitioning or tiering triggers become mandatory.",
      requiredFix:
        "Add a 4-line Capacity Envelope table showing current load vs. breakpoint threshold.",
    });
  }

  const cleanComments = blockingComments.map(({ severity, sectionTarget, critiqueTitle, failureScenario, requiredFix }) => ({
    severity,
    sectionTarget,
    critiqueTitle,
    failureScenario,
    requiredFix,
  }));

  return {
    rfcTitle: params.title.trim() || "Untitled Engineering RFC",
    rigorScore,
    approvalVerdict,
    executiveCritiqueSummary:
      approvalVerdict === "APPROVED_WITH_MINOR_COMMENTS"
        ? `Strong Principal-ready design: explicit safety invariants and rollout framing support approval with minor appendix clarifications.`
        : approvalVerdict === "REVISIONS_REQUIRED_BEFORE_BUILD"
        ? `Core architecture direction is viable, but ${cleanComments.length} unresolved gaps around rollback/observability must be patched before engineering begins.`
        : `Sign-off blocked: missing production safety invariants (idempotency/rollback or disproportionate infra complexity) expose the org to preventable SEV-1 risk.`,
    axisScores: {
      problemAndNonGoals,
      failureModesAndDataSafety,
      rolloutAndMigrationSafety,
      operationalSimplicityCost,
      observabilityAndSlos,
    },
    blockingComments: cleanComments,
    simplerAlternativeCheck: {
      overEngineeringDetected: mentionsHeavyInfra,
      diagnosis: mentionsHeavyInfra
        ? `At ${params.targetScaleTier.replace(/_/g, " ")}, introducing heavy distributed brokers adds operational failure modes far exceeding domain throughput.`
        : "Component count matches target scale reasonably well; keep RPC boundaries coarse until independent team scaling demands splits.",
      boringTechAlternative: mentionsHeavyInfra
        ? "Single transactional Postgres DB + `SKIP LOCKED` outbox worker + Redis read-through cache handles up to ~3,000 jobs/sec cleanly with zero extra brokers."
        : "Standardize on existing Postgres transactions, idempotent REST/gRPC handlers, and automated feature-flag cutovers.",
    },
    missingBackfillAndRollbackMarkdown: `### Rollout, Backfill & Safe Rollback Plan\n1. **Phase 1 (Expand — Backward Compatible):** Deploy additive columns/tables nullable; dual-write new records behind \`ENABLE_V2_WRITES=true\`.\n2. **Phase 2 (Chunked Backfill):** Run throttled cursor batch worker (1,000 rows/batch, max 25% DB CPU ceiling) with shadow parity verifier comparing legacy vs. v2 totals.\n3. **Phase 3 (Read Canary & Cutover):** Shift reads 1% -> 10% -> 100% under p99 & error-rate gate.\n4. **Instant Rollback (< 2 min):** Toggle \`ENABLE_V2_READS=false\` while retaining dual-writes so zero customer state is lost during reversion.`,
    defenseQAndA: [
      {
        question: "What happens if downstream processing partially succeeds after committing to the primary database?",
        whyReviewerAsks: "Tests whether you understand atomic state transitions vs. split-brain dual writes.",
        staffDefenseTalkingPoint:
          "We never commit DB state and call remote networks outside an atomic boundary—either persist an outbox row in the same transaction or enforce deterministic idempotency keys downstream.",
      },
      {
        question: "Why couldn't we build this with 70% less operational footprint using our existing Postgres/Redis stack?",
        whyReviewerAsks: "Detects resume-driven architecture and checks FinOps/team maintenance pragmatism.",
        staffDefenseTalkingPoint:
          "State the exact QPS, latency, or isolation constraint where the simpler stack breaks (e.g., write locks at >2k TPS or strict workload isolation), and confirm when we'd trigger migration.",
      },
      {
        question: "If a bad schema/worker deploy ships at 2 AM Friday, how fast and lossless is the rollback?",
        whyReviewerAsks: "Evaluates operational maturity and deploy-decoupling discipline.",
        staffDefenseTalkingPoint:
          "Expand-and-contract migrations ensure old and new code read the same shape, and runtime feature flags revert traffic in under 60 seconds without data loss.",
      },
      {
        question: "Which metric pages on-call first before customers report an issue?",
        whyReviewerAsks: "Separates proactive observability design from reactive support debugging.",
        staffDefenseTalkingPoint:
          "Alert on leading indicators—consumer queue age (>30s), DLQ insertion rate (>0.1%), and p99 handler latency rather than generic CPU %.",
      },
    ],
  };
}

export async function critiqueArchitectureRfc(params: {
  title: string;
  reviewerPersona: RfcReviewerPersona;
  targetScaleTier: RfcScaleTier;
  rfcDraftText: string;
}): Promise<RfcCriticReport> {
  const heuristic = buildHeuristicRfcCritique(params);

  if (!process.env.OPENAI_API_KEY) {
    return heuristic;
  }

  try {
    const personaMeta =
      RFC_REVIEWER_PERSONAS.find((p) => p.value === params.reviewerPersona) ||
      RFC_REVIEWER_PERSONAS[0];

    const prompt = `You are a "${personaMeta.label}" conducting an adversarial L6/L7 Engineering Design-Doc Review (${personaMeta.focus}).

TARGET SCALE TIER: ${params.targetScaleTier}
RFC TITLE: ${params.title}
ENGINEER'S RFC DRAFT:
"""
${params.rfcDraftText.slice(0, 6000)}
"""

Grade ruthlessly across 5 axes (0-100):
- problemAndNonGoals
- failureModesAndDataSafety
- rolloutAndMigrationSafety
- operationalSimplicityCost
- observabilityAndSlos

Return strict JSON matching:
{
  "rfcTitle": "${params.title}",
  "rigorScore": 0-100,
  "approvalVerdict": "APPROVED_WITH_MINOR_COMMENTS" | "REVISIONS_REQUIRED_BEFORE_BUILD" | "BLOCKING_ARCHITECTURE_FLAW",
  "executiveCritiqueSummary": "2-3 crisp sentences summarizing sign-off readiness",
  "axisScores": {
    "problemAndNonGoals": 0-100,
    "failureModesAndDataSafety": 0-100,
    "rolloutAndMigrationSafety": 0-100,
    "operationalSimplicityCost": 0-100,
    "observabilityAndSlos": 0-100
  },
  "blockingComments": [
    {
      "severity": "BLOCKER" | "MAJOR" | "NIT",
      "sectionTarget": "RFC section name",
      "critiqueTitle": "Crisp issue title",
      "failureScenario": "Exact production bug or risk caused by current draft",
      "requiredFix": "Actionable engineering change required for sign-off"
    }
  ],
  "simplerAlternativeCheck": {
    "overEngineeringDetected": true | false,
    "diagnosis": "Assess stack complexity relative to ${params.targetScaleTier}",
    "boringTechAlternative": "Simpler proven architecture baseline"
  },
  "missingBackfillAndRollbackMarkdown": "Copy-ready Markdown section covering expand/contract migration, chunked backfill, canary gates, and <5 min rollback",
  "defenseQAndA": [
    {
      "question": "Tough live design-review panel question",
      "whyReviewerAsks": "Signal tested",
      "staffDefenseTalkingPoint": "How a Staff engineer defends this cleanly"
    }
  ]
}`;

    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "system",
          content:
            "You are an adversarial Principal Engineer reviewing architecture RFCs. Output strict JSON only.",
        },
        { role: "user", content: prompt },
      ],
      response_format: { type: "json_object" },
      temperature: 0.35,
    });

    const content = completion.choices[0]?.message?.content;
    if (!content) return heuristic;

    const parsed = JSON.parse(content);
    const validVerdicts: RfcApprovalVerdict[] = [
      "APPROVED_WITH_MINOR_COMMENTS",
      "REVISIONS_REQUIRED_BEFORE_BUILD",
      "BLOCKING_ARCHITECTURE_FLAW",
    ];

    return {
      rfcTitle: params.title,
      rigorScore:
        typeof parsed.rigorScore === "number"
          ? Math.max(15, Math.min(99, Math.round(parsed.rigorScore)))
          : heuristic.rigorScore,
      approvalVerdict: validVerdicts.includes(parsed.approvalVerdict)
        ? parsed.approvalVerdict
        : heuristic.approvalVerdict,
      executiveCritiqueSummary:
        typeof parsed.executiveCritiqueSummary === "string"
          ? parsed.executiveCritiqueSummary
          : heuristic.executiveCritiqueSummary,
      axisScores:
        parsed.axisScores && typeof parsed.axisScores.problemAndNonGoals === "number"
          ? parsed.axisScores
          : heuristic.axisScores,
      blockingComments:
        Array.isArray(parsed.blockingComments) && parsed.blockingComments.length > 0
          ? parsed.blockingComments
          : heuristic.blockingComments,
      simplerAlternativeCheck:
        parsed.simplerAlternativeCheck && typeof parsed.simplerAlternativeCheck.diagnosis === "string"
          ? parsed.simplerAlternativeCheck
          : heuristic.simplerAlternativeCheck,
      missingBackfillAndRollbackMarkdown:
        typeof parsed.missingBackfillAndRollbackMarkdown === "string"
          ? parsed.missingBackfillAndRollbackMarkdown
          : heuristic.missingBackfillAndRollbackMarkdown,
      defenseQAndA:
        Array.isArray(parsed.defenseQAndA) && parsed.defenseQAndA.length > 0
          ? parsed.defenseQAndA
          : heuristic.defenseQAndA,
    };
  } catch (err) {
    console.error("critiqueArchitectureRfc OpenAI error:", err);
    return heuristic;
  }
}

export const RFC_CRITIC_PRESETS: Record<
  string,
  {
    id: string;
    label: string;
    badge: string;
    title: string;
    reviewerPersona: RfcReviewerPersona;
    targetScaleTier: RfcScaleTier;
    rfcDraftText: string;
    report: RfcCriticReport;
  }
> = {
  "overengineered-kafka-billing": {
    id: "overengineered-kafka-billing",
    label: "Kafka + Microservice Mesh for 25 QPS Billing",
    badge: "Blocker Example",
    title: "RFC-042: Multi-Service Event Mesh for Invoice Sync",
    reviewerPersona: "FINOPS_COST_HAWK",
    targetScaleTier: "SEED_MVP",
    rfcDraftText: `Summary: Split invoice PDF generation and Stripe webhook syncing into 4 separate Kubernetes microservices communicating over a 3-broker MSK Kafka cluster with Debezium CDC and an Istio service mesh.\nTraffic: Currently ~25 billing updates per second during peak invoicing.\nFlow: API updates Postgres -> service emits event to Kafka -> Billing worker generates PDF and sends email.`,
    report: {
      rfcTitle: "RFC-042: Multi-Service Event Mesh for Invoice Sync",
      rigorScore: 43,
      approvalVerdict: "BLOCKING_ARCHITECTURE_FLAW",
      executiveCritiqueSummary:
        "Blocked at architecture review: deploying Kafka MSK, Debezium CDC, 4 Kubernetes services, and Istio for 25 QPS creates 6x operational overhead and dual-write race conditions without solving any real scale bottleneck.",
      axisScores: {
        problemAndNonGoals: 48,
        failureModesAndDataSafety: 38,
        rolloutAndMigrationSafety: 35,
        operationalSimplicityCost: 28,
        observabilityAndSlos: 44,
      },
      blockingComments: [
        {
          severity: "BLOCKER",
          sectionTarget: "Infrastructure Topology",
          critiqueTitle: "Extreme Over-Engineering for 25 QPS Workload",
          failureScenario:
            "A 3-broker MSK cluster + Debezium + Istio costs ~$2,200/mo baseline and introduces split-brain consumer lag debugging for a workload a single Postgres queue handles in <5ms.",
          requiredFix:
            "Consolidate into a single modular service backed by Postgres `FOR UPDATE SKIP LOCKED` job table until sustained throughput exceeds 1,500 jobs/sec.",
        },
        {
          severity: "BLOCKER",
          sectionTarget: "Dual-Write Consistency",
          critiqueTitle: "API DB Commit + Kafka Emit Can Diverge Silently",
          failureScenario:
            "If the API commits the Postgres transaction and crashes before producing the Kafka event, customer invoices never generate or notify.",
          requiredFix:
            "Use an atomic Postgres transactional outbox row written in the same transaction as the invoice mutation.",
        },
        {
          severity: "MAJOR",
          sectionTarget: "Backfill & Rollback",
          critiqueTitle: "No Cutover or Rollback Plan Defined",
          failureScenario:
            "If duplicate invoice emails fire during cutover, there is no idempotency guard or instant kill-switch documented.",
          requiredFix:
            "Add unique `(invoice_id, cycle_id)` idempotency constraint on email/PDF dispatch plus a dark-launch shadow mode flag.",
        },
      ],
      simplerAlternativeCheck: {
        overEngineeringDetected: true,
        diagnosis:
          "4 microservices + Kafka + Istio at Seed/25 QPS violates Staff FinOps pragmatism and multiplies outage surface area.",
        boringTechAlternative:
          "1 Postgres transactional `invoice_jobs` table (`SKIP LOCKED`) + existing worker process + idempotency key on Stripe/SES requests (~$0 incremental infra).",
      },
      missingBackfillAndRollbackMarkdown: `### Rollout & Safety Cutover\n1. Add unique constraint \`uq_invoice_dispatch(invoice_id, event_type)\`.\n2. Run new worker in shadow mode for 48 hours comparing generated payloads against legacy cron.\n3. Gate email/PDF sends with \`USE_OUTBOX_BILLING=true\`; revert flag immediately if bounce/error rate exceeds 0.1%.`,
      defenseQAndA: [
        {
          question: "Why deploy Debezium CDC + MSK instead of Postgres SKIP LOCKED at 25 QPS?",
          whyReviewerAsks: "Tests technical judgment against resume-driven complexity.",
          staffDefenseTalkingPoint:
            "Concede immediately unless strict cross-datacenter CDC replay across 15 independent consumers is mandatory today—propose SKIP LOCKED first.",
        },
        {
          question: "What guarantees a customer never receives two duplicate invoice emails?",
          whyReviewerAsks: "Checks idempotency design under worker crashes.",
          staffDefenseTalkingPoint:
            "Unique dispatch key persisted atomically in Postgres plus idempotency header passed to the email provider.",
        },
      ],
    },
  },
  "pg-outbox-idempotent-ledger": {
    id: "pg-outbox-idempotent-ledger",
    label: "Transactional Outbox + Backfill Ledger Cutover",
    badge: "Staff Sign-Off",
    title: "RFC-108: Idempotent Webhook Outbox & Zero-Downtime Backfill",
    reviewerPersona: "DISTRIBUTED_SYSTEMS_BAR_RAISER",
    targetScaleTier: "SERIES_B_HIGH_QPS",
    rfcDraftText: `Goals: Guarantee at-least-once webhook delivery at 3,500 QPS with zero lost events after DB commits.\nNon-Goals: Strict global FIFO ordering across unrelated merchants; UI webhook inspector redesign.\nDesign: Write webhook payload into \`outbox_events\` inside the primary ledger transaction. Worker polls using \`FOR UPDATE SKIP LOCKED\`, attaches deterministic \`idempotency_key\`, pushes to DLQ after 8 jittered retries.\nRollout & Rollback: Expand-and-contract migration with shadow verification, rate-limited cursor backfill (max 20% primary IOPS), and feature flag rollback.\nSLOs: Dispatch p99 < 400ms, consumer lag alert > 15s, DLQ count > 0 pages on-call.`,
    report: {
      rfcTitle: "RFC-108: Idempotent Webhook Outbox & Zero-Downtime Backfill",
      rigorScore: 90,
      approvalVerdict: "APPROVED_WITH_MINOR_COMMENTS",
      executiveCritiqueSummary:
        "Cleared for implementation: crisp non-goals, atomic DB+outbox consistency, bounded backfill throttling, and actionable SLO alerts demonstrate Staff-level production rigor.",
      axisScores: {
        problemAndNonGoals: 92,
        failureModesAndDataSafety: 91,
        rolloutAndMigrationSafety: 90,
        operationalSimplicityCost: 89,
        observabilityAndSlos: 88,
      },
      blockingComments: [
        {
          severity: "NIT",
          sectionTarget: "Table Bloat & Autovacuum",
          critiqueTitle: "Document Outbox Partition Retention / Vacuum Tuning",
          failureScenario:
            "At 3,500 QPS, unpartitioned `DELETE` sweeps on `outbox_events` cause dead-tuple bloat and autovacuum freeze pressure.",
          requiredFix:
            "Partition `outbox_events` daily by `created_at` and drop completed partitions via DDL rather than heavy `DELETE` batches.",
        },
      ],
      simplerAlternativeCheck: {
        overEngineeringDetected: false,
        diagnosis:
          "Stays strictly within existing Postgres primitives while achieving atomic consistency at 3,500 QPS.",
        boringTechAlternative:
          "Already minimal—daily time-partitioning on `outbox_events` keeps Postgres storage & vacuum healthy cleanly.",
      },
      missingBackfillAndRollbackMarkdown: `### Verified Checklist Addendum\n- Partition \`outbox_events\` by day (\`pg_partman\` or cron DDL) so processed rows drop cleanly in O(1).\n- Keep \`OUTBOX_DISPATCH_MODE\` switchable between \`SHADOW\` and \`ACTIVE\` for 7 days post-launch.`,
      defenseQAndA: [
        {
          question: "At 3,500 QPS, how do you prevent `outbox_events` dead-tuple bloat from slowing primary index scans?",
          whyReviewerAsks: "Tests deep Postgres operational awareness at scale.",
          staffDefenseTalkingPoint:
            "Time-partition the outbox table by day/hour with a partial index `WHERE status = 'PENDING'` and detach/drop old partitions cleanly.",
        },
        {
          question: "What happens if one noisy merchant webhook endpoint times out for 30 minutes?",
          whyReviewerAsks: "Probes noisy-neighbor isolation.",
          staffDefenseTalkingPoint:
            "Enforce per-merchant concurrency caps / circuit-breaker backoff so slow receivers shunt to retry/DLQ without starving healthy tenants.",
        },
      ],
    },
  },
};
