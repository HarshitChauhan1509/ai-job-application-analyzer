/**
 * AI Engineering Case Study & Proof-of-Work Deep-Dive Synthesizer
 *
 * Transforms raw project notes or saved STAR stories into RFC-style Staff architecture
 * case studies with Mermaid diagrams, rejected-vs-chosen tradeoff tables, metrics,
 * and 10x scale evolution lessons ready for portfolio publishing (/p/[username]).
 */

import { openai } from "./client";

export type CaseStudyDomain =
  | "DISTRIBUTED_SYSTEMS"
  | "FRONTEND_SYNC"
  | "AI_INFRA"
  | "DATA_PLATFORM"
  | "SECURITY_SCALE";

export const CASE_STUDY_DOMAINS: {
  value: CaseStudyDomain;
  label: string;
  description: string;
}[] = [
  {
    value: "DISTRIBUTED_SYSTEMS",
    label: "Distributed Systems",
    description: "Queues, idempotency, consensus, high-throughput services",
  },
  {
    value: "FRONTEND_SYNC",
    label: "Frontend & Sync Engine",
    description: "Local-first state, optimistic UI, rendering perf",
  },
  {
    value: "AI_INFRA",
    label: "AI & LLM Systems",
    description: "Model routing, RAG retrieval, deterministic eval harnesses",
  },
  {
    value: "DATA_PLATFORM",
    label: "Data & Streaming",
    description: "CDC pipelines, warehouse modeling, sub-second analytics",
  },
  {
    value: "SECURITY_SCALE",
    label: "Reliability & Auth",
    description: "Zero-trust boundaries, multi-region failover, SLOs",
  },
];

export interface CaseStudyTradeoff {
  decision: string;
  chosen: string;
  rejected: string;
  rationale: string;
}

export interface SynthesizedCaseStudy {
  title: string;
  slug: string;
  domainTag: CaseStudyDomain;
  companyContext: string;
  headlineMetric: string;
  problemStatement: string;
  architectureSummary: string;
  mermaidDiagram: string;
  tradeoffs: CaseStudyTradeoff[];
  impactMetrics: string[];
  lessonsAndNextScale: string;
  techStack: string[];
}

export interface CaseStudyPreset extends SynthesizedCaseStudy {
  id: string;
  label: string;
  rawNotes: string;
}

export const CASE_STUDY_PRESETS: Record<string, CaseStudyPreset> = {
  idempotent_ledger: {
    id: "idempotent_ledger",
    label: "40k RPS Idempotent Payment Webhook & Outbox Ledger",
    title: "Scaling Zero-Loss Payment Webhooks & Double-Entry Outbox to 40k RPS",
    slug: "scaling-idempotent-payment-webhooks-outbox-40k-rps",
    domainTag: "DISTRIBUTED_SYSTEMS",
    companyContext: "FinTech Core Infrastructure",
    headlineMetric: "99.995% durability • -64% p99 latency",
    rawNotes:
      "Webhook workers timed out during burst sales causing duplicate charges. Replaced distributed Redis locks with PostgreSQL transactional outbox + deterministic idempotency keys partitioned by merchant_id. Added adaptive backpressure queue cutting p99 from 1.4s to 490ms while supporting 40k RPS.",
    problemStatement:
      "During flash-sale traffic spikes (>25k webhooks/sec), upstream PSP retries collided with Redis lease expirations, producing duplicate charge settlements on 0.4% of timeout requests and pushing p99 API latency above 1.4 seconds.",
    architectureSummary:
      "Consolidated ledger mutation and outbound webhook scheduling inside single ACID PostgreSQL transactions via an append-only double-entry table and partitioned transactional outbox. Lightweight relay pollers claim batches using SKIP LOCKED and route downstream calls through token-bucket circuit breakers partitioned per partner endpoint.",
    mermaidDiagram: `flowchart LR
    C[Client / PSP Retry] -->|Idempotency-Key Header| GW[API Edge Gateway]
    GW -->|Single ACID Tx| PG[(PostgreSQL Ledger + Outbox)]
    PG -->|SKIP LOCKED Relay| W[Partitioned Worker Pool]
    W -->|Adaptive Token Bucket| P[Downstream Banking Rails]
    W -->|Dead-Letter Telemetry| DLQ[Automated Reconciler]`,
    tradeoffs: [
      {
        decision: "Deduplication & Outbox State Store",
        chosen: "PostgreSQL unique idempotency index + transactional outbox table",
        rejected: "Redis SETNX distributed lock + dual-write Kafka producer",
        rationale:
          "Dual-writing DB + Kafka created unrecoverable partial commits on pod OOMs; transactional outbox guarantees atomic commit invariants with simpler ops.",
      },
      {
        decision: "Worker Claim Concurrency Strategy",
        chosen: "Monthly partitioned outbox with SELECT FOR UPDATE SKIP LOCKED",
        rejected: "Global FIFO queue across all merchants",
        rationale:
          "Prevented a single noisy-neighbor tenant throttling downstream webhooks from starving healthy merchants.",
      },
    ],
    impactMetrics: [
      "Zero double-settlement incidents across $1.8B+ processed payment volume post-rollout",
      "Reduced p99 webhook commit latency by 64% (1,400ms -> 490ms) under 40k RPS load tests",
      "Eliminated 18 hours/week of manual engineering reconciliation via automated DLQ replay",
    ],
    lessonsAndNextScale:
      "PostgreSQL outbox vacuum pressure spikes unless rows are partitioned cleanly by day/week and dropped via DDL rather than bulk DELETE. At 10x volume (>400k RPS), CDC log tailing via Debezium replaces polling relays while keeping the exact same transactional outbox write contract.",
    techStack: ["PostgreSQL", "Go", "SKIP LOCKED", "Outbox Pattern", "OpenTelemetry"],
  },
  local_sync_engine: {
    id: "local_sync_engine",
    label: "Sub-35ms Local-First Workspace Sync Engine",
    title: "Designing a Sub-35ms Local-First Workspace Sync Engine with Deterministic Conflict Resolution",
    slug: "sub-35ms-local-first-workspace-sync-engine",
    domainTag: "FRONTEND_SYNC",
    companyContext: "Collaborative Developer SaaS",
    headlineMetric: "<35ms UI mutations • 82% fewer API reads",
    rawNotes:
      "Large customer workspaces (80k+ issues) stalled browser tabs on cold boot and lost offline edits. Built IndexedDB partial delta sync engine with Lamport-ordered field mutations and optimistic command queue, dropping median interaction to <35ms.",
    problemStatement:
      "Workspaces exceeding 50,000 objects froze the main UI thread for 4.2s on boot while re-fetching normalized GraphQL trees, and concurrent offline tab edits routinely overwrote sibling fields.",
    architectureSummary:
      "Moved query execution into a Dedicated WebWorker backed by an IndexedDB snapshot store + delta cursor sync. Mutations commit immediately to local optimistic state as signed field-level operations and flush over a multiplexed WebSocket sync protocol with hybrid logical clock reconciliation.",
    mermaidDiagram: `flowchart TD
    UI[React UI Thread <35ms] -->|Optimistic Mutation| WW[Sync WebWorker]
    WW <-->|IndexedDB Snapshot + Delta| IDB[(Local Store)]
    WW -->|Batched Field Ops + HLC| WS[Edge Sync Gateway]
    WS -->|Delta Cursor Feed| PG[(Primary Postgres WAL)]`,
    tradeoffs: [
      {
        decision: "Conflict Granularity",
        chosen: "Per-field Last-Writer-Wins using Hybrid Logical Clocks (HLC)",
        rejected: "Full Yjs CRDT state vectors on every text/scalar attribute",
        rationale:
          "Saved ~75% client memory overhead across 80k-issue workspaces where true character-by-character merge was only needed in rich description documents.",
      },
      {
        decision: "Cold Boot Hydration",
        chosen: "Delta-checkpoint bootstrap + lazy archival partition fetch",
        rejected: "Full normalized Redux hydration on initial page load",
        rationale:
          "Cut Time-to-Interactive from 4.2s to 310ms for returning enterprise engineers.",
      },
    ],
    impactMetrics: [
      "99% of workspace interactions execute in <35ms perceived latency off local IndexedDB cache",
      "Reduced redundant read traffic on primary PostgreSQL replicas by 82%",
      "Offline mutation replay loss dropped to 0% across multi-tab reconnect tests",
    ],
    lessonsAndNextScale:
      "Schema upgrades in client-side IndexedDB fail silently when background tabs hold old connections open—broadcasting a version-lock teardown event via BroadcastChannel solves migration deadlocks cleanly. At 10x workspace scale, migrating local storage to OPFS-backed SQLite WASM removes JS serialization overhead.",
    techStack: ["TypeScript", "IndexedDB", "WebSockets", "WebWorkers", "React"],
  },
  llm_eval_router: {
    id: "llm_eval_router",
    label: "Eval-Gated Multi-Model LLM Router & Cost Guardrail",
    title: "Building an Eval-Gated Multi-Model AI Pipeline Cutting Inference Spend by 58%",
    slug: "eval-gated-multi-model-ai-router",
    domainTag: "AI_INFRA",
    companyContext: "Enterprise AI Copilot Platform",
    headlineMetric: "-58% LLM spend • +19% schema accuracy",
    rawNotes:
      "Hardcoded GPT-4 calls spiked token bills and silently broke structured JSON outputs on long resumes. Built deterministic Zod/eval test harness across 400 golden edge cases, plus semantic complexity router sending simple tasks to fast mini models with automatic frontier escalation.",
    problemStatement:
      "All inference workflows routed indiscriminately to frontier models, driving $42k/month token spend with 3.8s p95 latency while minor prompt edits silently broke strict JSON extraction on noisy inputs.",
    architectureSummary:
      "Introduced a semantic complexity classifier paired with deterministic schema validators and shadow canary evals. Low-entropy extraction routes to fast mini models with typed retry/escalation to frontier models on low confidence, gated by a CI golden-dataset eval suite.",
    mermaidDiagram: `flowchart LR
    REQ[Prompt Payload] --> CLS[Complexity & Schema Classifier]
    CLS -->|Simple / Bounded| MINI[Fast Mini Model]
    CLS -->|Complex Reasoning| FRNT[Frontier Model]
    MINI -->|Validator Fail / Low Conf| FRNT
    FRNT --> VAL[Strict JSON Schema Guard + Trace]
    MINI --> VAL`,
    tradeoffs: [
      {
        decision: "Model Escalation Trigger",
        chosen: "Deterministic JSON schema + confidence heuristic escalation",
        rejected: "Secondary LLM-as-a-judge call on every production request",
        rationale:
          "Avoided doubling baseline latency (+900ms) while catching 99.4% of malformed or empty field regressions inline.",
      },
      {
        decision: "Prompt Regression Defense",
        chosen: "CI-enforced 400-case golden evaluation gate blocking bad merges",
        rejected: "Manual spot-testing in staging notebooks",
        rationale:
          "Eliminated silent Friday-afternoon formatting regressions for downstream Enterprise API consumers.",
      },
    ],
    impactMetrics: [
      "Cut monthly AI inference cost by 58% ($42k -> $17.6k/mo) without degrading task pass rate",
      "Improved strict JSON schema compliance from 94.1% to 99.8% across adversarial PDF inputs",
      "Dropped p95 response latency from 3.8s to 1.1s for 72% of interactive copilot actions",
    ],
    lessonsAndNextScale:
      "Silent regressions occur more often from upstream PDF/HTML parsing drift than model updates—versioning input pre-processors alongside prompts in every trace span is essential. At 10x scale, semantic prompt prefix caching and fine-tuned small extractors compress costs another 4x.",
    techStack: ["TypeScript", "OpenAI", "Eval Harness", "Zod", "OpenTelemetry"],
  },
};

export interface GenerateCaseStudyInput {
  title?: string;
  companyContext?: string;
  domainTag: CaseStudyDomain;
  rawNotes: string;
}

export function slugifyCaseStudyTitle(text: string): string {
  return (
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 72) || "engineering-case-study"
  );
}

function buildHeuristicCaseStudy(input: GenerateCaseStudyInput): SynthesizedCaseStudy {
  const cleanTitle =
    input.title?.trim() ||
    `${input.domainTag.replace(/_/g, " ")} Architecture Deep-Dive`;
  const context = input.companyContext?.trim() || "Production Engineering System";
  const notes = input.rawNotes.trim();
  const metricMatch = notes.match(
    /(\d+(\.\d+)?\s*(%|x|ms|s|k|rps|tps|hrs|hours|\$[0-9,.]+[mk]?))/i
  );
  const headlineMetric = metricMatch
    ? `${metricMatch[0]} Verified Impact`
    : "Production Latency & Reliability Gain";

  return {
    title: cleanTitle,
    slug: slugifyCaseStudyTitle(cleanTitle),
    domainTag: input.domainTag,
    companyContext: context,
    headlineMetric,
    problemStatement: `In ${context}, existing architecture hit scale and reliability limits around: ${notes.slice(0, 220)}${notes.length > 220 ? "..." : ""}`,
    architectureSummary: `Re-architected the critical path around decoupled execution boundaries, observable invariants, and bounded failure domains tailored for ${input.domainTag.replace(/_/g, " ").toLowerCase()} reliability.`,
    mermaidDiagram: `flowchart LR
    U[Upstream Traffic / Triggers] --> A[Validation & Boundary Layer]
    A --> B[Core ${input.domainTag.replace(/_/g, " ")} Engine]
    B --> C[(Durable State & Telemetry)]
    B --> D[Automated Alerts & Rollback Safety]`,
    tradeoffs: [
      {
        decision: "Primary Architecture Topology",
        chosen: "Explicit transactional & decoupled worker boundaries",
        rejected: "Ad-hoc synchronous chaining across brittle downstream RPCs",
        rationale:
          "Eliminated cascading tail-latency amplification and simplified failure recovery under burst load.",
      },
      {
        decision: "Observability & Rollout Strategy",
        chosen: "Canary verification + invariant metrics gating full traffic",
        rejected: "Big-bang cutover without shadow parity checks",
        rationale:
          "Guaranteed zero silent regressions while migrating active production traffic safely.",
      },
    ],
    impactMetrics: [
      headlineMetric,
      "Eliminated recurring manual operational intervention via deterministic safety checks",
      "Created reusable architecture playbook adopted across adjacent engineering teams",
    ],
    lessonsAndNextScale:
      "Designing crisp data invariants early makes horizontal scaling mechanical rather than risky. At 10x load, isolate high-churn workloads onto dedicated storage partitions with automated load shedding.",
    techStack: ["TypeScript", "PostgreSQL", "Observability", "System Design"],
  };
}

/**
 * Generates an RFC-style Technical Case Study from raw project notes or imported STAR stories.
 */
export async function generateTechnicalCaseStudy(
  input: GenerateCaseStudyInput
): Promise<SynthesizedCaseStudy> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey || apiKey === "dummy-key-for-build") {
    return buildHeuristicCaseStudy(input);
  }

  try {
    const prompt = `Transform these raw engineering notes into a crisp Staff-level Technical Case Study / RFC Deep-Dive suitable for a candidate's public engineering portfolio and Hiring Manager pre-reads.

Title hint: ${input.title || "Derive strong Staff-level case study title"}
Company / Context: ${input.companyContext || "Production Software System"}
Domain: ${input.domainTag}
Raw Notes / Architecture Details:
${input.rawNotes}

Return strict JSON matching:
{
  "title": "compelling Staff-level technical title",
  "slug": "url-safe-kebab-slug",
  "domainTag": "${input.domainTag}",
  "companyContext": "${input.companyContext || "Production Engineering"}",
  "headlineMetric": "short high-signal badge e.g. '-64% p99 latency • 40k RPS'",
  "problemStatement": "2-3 sentences explaining business stakes, constraints, and bottleneck metrics",
  "architectureSummary": "3-4 sentences explaining the chosen system topology and invariants",
  "mermaidDiagram": "valid simple Mermaid flowchart LR or flowchart TD diagram using square brackets [Node Label] cleanly without HTML tags",
  "tradeoffs": [
    {
      "decision": "specific architectural decision",
      "chosen": "what approach you chose",
      "rejected": "what alternative you rejected",
      "rationale": "concise Staff-level engineering justification"
    }
  ],
  "impactMetrics": ["quantified outcome 1", "quantified outcome 2", "quantified outcome 3"],
  "lessonsAndNextScale": "2-3 sentences covering key post-launch insight and what changes at 10x scale",
  "techStack": ["Tech 1", "Tech 2", "Tech 3", "Tech 4"]
}`;

    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "system",
          content:
            "You are a Principal Engineer helping a Staff+ candidate turn raw engineering work into authoritative, concise technical case studies. Always output strict valid JSON.",
        },
        { role: "user", content: prompt },
      ],
      response_format: { type: "json_object" },
      temperature: 0.4,
    });

    const raw = completion.choices[0]?.message?.content;
    if (!raw) return buildHeuristicCaseStudy(input);

    const parsed = JSON.parse(raw) as Partial<SynthesizedCaseStudy>;
    const title = parsed.title?.trim() || input.title?.trim() || "Technical Architecture Case Study";

    return {
      title,
      slug: parsed.slug?.trim() ? slugifyCaseStudyTitle(parsed.slug) : slugifyCaseStudyTitle(title),
      domainTag: input.domainTag,
      companyContext:
        parsed.companyContext?.trim() || input.companyContext?.trim() || "Production Engineering",
      headlineMetric: parsed.headlineMetric?.trim() || "Verified Production Impact",
      problemStatement:
        parsed.problemStatement?.trim() || buildHeuristicCaseStudy(input).problemStatement,
      architectureSummary:
        parsed.architectureSummary?.trim() ||
        buildHeuristicCaseStudy(input).architectureSummary,
      mermaidDiagram:
        parsed.mermaidDiagram?.trim() || buildHeuristicCaseStudy(input).mermaidDiagram,
      tradeoffs:
        Array.isArray(parsed.tradeoffs) && parsed.tradeoffs.length > 0
          ? parsed.tradeoffs.slice(0, 4)
          : buildHeuristicCaseStudy(input).tradeoffs,
      impactMetrics:
        Array.isArray(parsed.impactMetrics) && parsed.impactMetrics.length > 0
          ? parsed.impactMetrics.slice(0, 5)
          : buildHeuristicCaseStudy(input).impactMetrics,
      lessonsAndNextScale:
        parsed.lessonsAndNextScale?.trim() ||
        buildHeuristicCaseStudy(input).lessonsAndNextScale,
      techStack:
        Array.isArray(parsed.techStack) && parsed.techStack.length > 0
          ? parsed.techStack.slice(0, 8)
          : ["TypeScript", "System Design"],
    };
  } catch (error) {
    console.warn("[case-study-generator] Falling back to heuristic synthesis:", error);
    return buildHeuristicCaseStudy(input);
  }
}

/**
 * Renders a case study as portable GitHub/Notion Markdown.
 */
export function formatCaseStudyMarkdown(study: SynthesizedCaseStudy): string {
  const lines: string[] = [
    `# ${study.title}`,
    `**Context:** ${study.companyContext} • **Impact:** ${study.headlineMetric} • **Domain:** ${study.domainTag.replace(/_/g, " ")}`,
    "",
    `## 1. Problem & Constraints`,
    study.problemStatement,
    "",
    `## 2. Architecture Overview`,
    study.architectureSummary,
    "",
    "```mermaid",
    study.mermaidDiagram,
    "```",
    "",
    `## 3. Architectural Tradeoffs`,
    ...study.tradeoffs.map(
      (t) =>
        `- **${t.decision}**: Chose *${t.chosen}* over *${t.rejected}* — ${t.rationale}`
    ),
    "",
    `## 4. Measurable Impact`,
    ...study.impactMetrics.map((m) => `- ${m}`),
    "",
    `## 5. Lessons Learned & 10x Scale`,
    study.lessonsAndNextScale,
    "",
    `**Stack:** ${study.techStack.join(", ")}`,
  ];
  return lines.join("\n");
}
