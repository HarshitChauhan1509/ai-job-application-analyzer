import { openai } from "./client";

export interface ArchitecturalDecision {
  decision: string;
  justification: string;
  alternativeRejected: string;
}

export interface ApiContractSpec {
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  endpoint: string;
  description: string;
  requestPayload?: string;
  responsePayload: string;
  idempotencyStrategy?: string;
}

export interface EdgeCaseMitigation {
  category: string;
  risk: string;
  mitigation: string;
}

export interface ArchitectStrategyResult {
  title: string;
  company: string;
  role: string;
  techStack: string;
  executiveSummary: string;
  architecture: {
    overview: string;
    mermaidDiagram: string;
    keyDecisions: ArchitecturalDecision[];
  };
  dataModel: {
    explanation: string;
    schemaCode: string;
    entities: { name: string; description: string; fields: string[] }[];
  };
  apiContracts: ApiContractSpec[];
  scaleAndEdgeCases: EdgeCaseMitigation[];
  evaluationRubric: {
    whatStaffEngineersLookFor: string[];
    commonPitfalls: string[];
  };
  submissionReadme: string;
}

export interface ArchitectGeneratorInput {
  title: string;
  company?: string;
  role?: string;
  prompt: string;
  techStack?: string;
}

export interface AssignmentPreset {
  id: string;
  title: string;
  company: string;
  role: string;
  techStack: string;
  prompt: string;
  difficulty: "Staff" | "Senior" | "Mid-Level";
}

export const ARCHITECT_PRESETS: AssignmentPreset[] = [
  {
    id: "stripe-webhook",
    title: "Distributed Webhook Dispatcher & Resilient Retry Engine",
    company: "Stripe",
    role: "Senior Backend Engineer",
    techStack: "TypeScript, Node.js, PostgreSQL, Redis, BullMQ",
    difficulty: "Staff",
    prompt:
      "Design a high-throughput, fault-tolerant webhook delivery system. Customers register endpoints for asynchronous event notifications. The system must guarantee at-least-once delivery, exponential backoff retries with jitter, endpoint circuit breaking on persistent 5xx failures, and strict payload HMAC signature generation.",
  },
  {
    id: "linear-sync",
    title: "Offline-First Real-Time Synchronization Protocol",
    company: "Linear",
    role: "Senior Fullstack Engineer",
    techStack: "TypeScript, React, Next.js, SQLite, WebSockets",
    difficulty: "Senior",
    prompt:
      "Architect an offline-first issue tracker state synchronization engine. Clients must read and mutate state locally with zero perceptible latency. When network connectivity restores, local mutation queues must reconcile with the central PostgreSQL datastore using Last-Write-Wins (LWW) or Lamport clocks, resolving conflict merges without dropping edits.",
  },
  {
    id: "cloudflare-ratelimit",
    title: "Distributed Multi-Tenant Edge Rate Limiter",
    company: "Cloudflare",
    role: "Systems & Infrastructure Engineer",
    techStack: "Go / TypeScript, Redis Cluster, Envoy, Docker",
    difficulty: "Senior",
    prompt:
      "Design a multi-tier rate limiting service protecting public REST APIs. Supports sliding window counter and token bucket algorithms per API key, tier-based burst capacity, headers (X-RateLimit-Limit, Remaining, Reset), and distributed cache synchronization across multi-region nodes without unbounded Redis locking.",
  },
  {
    id: "supabase-storage",
    title: "Multi-Tenant S3 Media Storage & Resumable Upload Service",
    company: "Supabase",
    role: "Platform Engineer",
    techStack: "TypeScript, PostgreSQL, AWS S3, Tus Protocol, Docker",
    difficulty: "Senior",
    prompt:
      "Architect a multi-tenant file storage microservice. Must support resumable chunked uploads for files up to 5GB, presigned download URLs with configurable expiry, automatic virus/MIME validation, and PostgreSQL Row-Level Security (RLS) enforcing workspace tenant isolation.",
  },
];

/**
 * Synthesizes an end-to-end System Design & Take-Home technical breakdown
 */
export async function generateArchitectStrategy(
  input: ArchitectGeneratorInput
): Promise<ArchitectStrategyResult> {
  const company = input.company || "Top Tech Startup";
  const role = input.role || "Senior Software Engineer";
  const techStack = input.techStack || "TypeScript, Next.js, Node.js, PostgreSQL, Redis";

  if (process.env.OPENAI_API_KEY && process.env.OPENAI_API_KEY !== "dummy-key-for-build") {
    try {
      const prompt = `You are a Principal Software Architect and Staff Engineer who evaluates technical take-home assignments and conducts system design interviews for top Silicon Valley companies (Stripe, Linear, OpenAI, Vercel).
Given the following technical prompt, produce a comprehensive, masterclass-level architectural breakdown and production-ready solution package:

Problem Title: ${input.title}
Target Company: ${company}
Target Role: ${role}
Preferred Tech Stack: ${techStack}
Assignment Prompt:
${input.prompt}

Return strict, valid JSON matching this exact structure:
{
  "executiveSummary": "2-3 sentences summarizing the technical approach, core trade-offs, and scalability guarantees.",
  "architecture": {
    "overview": "Detailed explanation of the architectural topology and flow.",
    "mermaidDiagram": "flowchart TD\\n  Client[Client Application] --> API[API Gateway / Load Balancer]\\n  ...",
    "keyDecisions": [
      {
        "decision": "Technical decision made (e.g. Asynchronous message queues vs synchronous HTTP)",
        "justification": "Why this is optimal for this problem",
        "alternativeRejected": "What alternative was considered and why it was rejected"
      }
    ]
  },
  "dataModel": {
    "explanation": "Relational/document design strategy, indexing for performance, and data integrity guarantees.",
    "schemaCode": "Clean PostgreSQL DDL or Prisma schema snippet with primary keys, foreign keys, and indexes.",
    "entities": [
      {
        "name": "EntityName",
        "description": "Purpose of entity",
        "fields": ["id: UUID (PK)", "status: VARCHAR", "created_at: TIMESTAMP WITH TIME ZONE"]
      }
    ]
  },
  "apiContracts": [
    {
      "method": "POST",
      "endpoint": "/api/v1/resource",
      "description": "What this endpoint does",
      "requestPayload": "{ \\"key\\": \\"value\\" }",
      "responsePayload": "{ \\"id\\": \\"res_123\\", \\"status\\": \\"ACTIVE\\" }",
      "idempotencyStrategy": "Idempotency-Key header stored in Redis with 24hr TTL"
    }
  ],
  "scaleAndEdgeCases": [
    {
      "category": "Concurrency & Race Conditions",
      "risk": "Description of the edge-case risk",
      "mitigation": "Concrete architectural mitigation"
    }
  ],
  "evaluationRubric": {
    "whatStaffEngineersLookFor": [
      "Explicit handling of failure modes and partial writes",
      "Thoughtful data modeling with compound indexes"
    ],
    "commonPitfalls": [
      "Synchronous blocking HTTP calls in webhook delivery loops",
      "Unbounded memory accumulation"
    ]
  },
  "submissionReadme": "Full comprehensive Markdown string for README.md with # Project Overview, ## Architecture, ## Tech Stack, ## Key Trade-offs, ## Getting Started, and ## Future Scaling"
}`;

      const response = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [{ role: "user", content: prompt }],
        response_format: { type: "json_object" },
        temperature: 0.6,
      });

      const content = response.choices[0]?.message?.content;
      if (content) {
        const parsed = JSON.parse(content);
        return {
          title: input.title,
          company,
          role,
          techStack,
          executiveSummary: parsed.executiveSummary || `Production-grade architecture designed for ${company}'s ${input.title}.`,
          architecture: parsed.architecture || getFallbackArchitecture(input),
          dataModel: parsed.dataModel || getFallbackDataModel(input),
          apiContracts: parsed.apiContracts || getFallbackApiContracts(input),
          scaleAndEdgeCases: parsed.scaleAndEdgeCases || getFallbackEdgeCases(input),
          evaluationRubric: parsed.evaluationRubric || getFallbackRubric(),
          submissionReadme: parsed.submissionReadme || getFallbackReadme(input, company, role, techStack),
        };
      }
    } catch (err) {
      console.warn("[ArchitectGenerator] OpenAI generation error, using deterministic synthesis:", err);
    }
  }

  // Deterministic fallback
  return generateDeterministicArchitectStrategy(input, company, role, techStack);
}

function getFallbackArchitecture(input: ArchitectGeneratorInput) {
  return {
    overview: `Decoupled event-driven architecture utilizing asynchronous worker queues, a primary relational datastore with read replicas, and distributed Redis caching for sub-millisecond hot lookups.`,
    mermaidDiagram: `flowchart TD
  Client["Client / Third-Party Caller"] --> Gateway["API Gateway (Rate Limiter & Auth)"]
  Gateway --> Service["Core Ingestion Service"]
  Service --> DB[("PostgreSQL (Persistent Store)")]
  Service --> Queue["Message Broker / BullMQ (Redis)"]
  Queue --> Worker1["Async Processing Worker 1"]
  Queue --> Worker2["Async Processing Worker 2"]
  Worker1 --> Destination["External Destination / Webhook Target"]
  Worker2 --> DeadLetter[("Dead Letter Queue (Failed Events)")]`,
    keyDecisions: [
      {
        decision: "Asynchronous Queueing via Redis/BullMQ instead of Synchronous HTTP Execution",
        justification: "Decouples request intake from external downstream latency, preventing thread pool exhaustion.",
        alternativeRejected: "Synchronous HTTP delivery: fragile against downstream timeouts and cascading failures.",
      },
      {
        decision: "PostgreSQL for Transactional State with Compound Indexing",
        justification: "Provides strict ACID compliance, relational foreign keys, and atomic row locking (`SELECT FOR UPDATE`).",
        alternativeRejected: "NoSQL document stores: lacking relational constraints and atomic cross-entity consistency.",
      },
      {
        decision: "Exponential Backoff with Full Jitter",
        justification: "Prevents 'thundering herd' spikes against receiving servers during widespread outages.",
        alternativeRejected: "Fixed interval retries: risks DDOSing recovering servers.",
      },
    ],
  };
}

function getFallbackDataModel(input: ArchitectGeneratorInput) {
  return {
    explanation:
      "Optimized relational schema featuring UUID primary keys, compound indexing for tenant/status filtering, and timestamp audit columns.",
    schemaCode: `-- PostgreSQL Schema Definition
CREATE TABLE tenants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(255) NOT NULL,
  api_key_hash VARCHAR(64) UNIQUE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE event_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,
  idempotency_key VARCHAR(128) NOT NULL,
  payload JSONB NOT NULL,
  status VARCHAR(32) NOT NULL DEFAULT 'PENDING',
  retry_count INT DEFAULT 0,
  next_retry_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  CONSTRAINT uq_tenant_idempotency UNIQUE (tenant_id, idempotency_key)
);

CREATE INDEX idx_events_status_retry ON event_records(status, next_retry_at);
CREATE INDEX idx_events_tenant ON event_records(tenant_id, created_at DESC);`,
    entities: [
      {
        name: "Tenant / Customer",
        description: "Represents the authenticated organization submitting tasks or receiving callbacks.",
        fields: ["id: UUID (PK)", "name: VARCHAR", "api_key_hash: VARCHAR (Unique)", "created_at: TIMESTAMP"],
      },
      {
        name: "EventRecord",
        description: "The core unit of execution with idempotency tracking and state transitions.",
        fields: [
          "id: UUID (PK)",
          "tenant_id: UUID (FK)",
          "idempotency_key: VARCHAR",
          "payload: JSONB",
          "status: VARCHAR (PENDING, PROCESSING, DELIVERED, FAILED)",
          "retry_count: INT",
          "next_retry_at: TIMESTAMP",
        ],
      },
    ],
  };
}

function getFallbackApiContracts(input: ArchitectGeneratorInput): ApiContractSpec[] {
  return [
    {
      method: "POST",
      endpoint: "/api/v1/events",
      description: "Ingests an asynchronous task or event payload with strict idempotency verification.",
      requestPayload: JSON.stringify(
        {
          idempotencyKey: "evt_req_9981293812",
          eventType: "order.created",
          data: { orderId: "ord_102", amount: 14900, currency: "usd" },
        },
        null,
        2
      ),
      responsePayload: JSON.stringify(
        {
          id: "evt_01J8H8G1Z",
          status: "ACCEPTED",
          enqueuedAt: "2026-11-24T18:00:00.000Z",
        },
        null,
        2
      ),
      idempotencyStrategy: "Idempotency-Key validated against Redis; cached response returned on duplicate calls.",
    },
    {
      method: "GET",
      endpoint: "/api/v1/events/:id",
      description: "Polls execution state, retry history, and response status code.",
      responsePayload: JSON.stringify(
        {
          id: "evt_01J8H8G1Z",
          status: "DELIVERED",
          attempts: 2,
          lastAttemptCode: 200,
          deliveredAt: "2026-11-24T18:00:04.120Z",
        },
        null,
        2
      ),
    },
    {
      method: "POST",
      endpoint: "/api/v1/events/:id/retry",
      description: "Manually triggers an immediate retry for a failed dead-lettered event.",
      responsePayload: JSON.stringify(
        {
          id: "evt_01J8H8G1Z",
          status: "PENDING",
          retryScheduled: true,
        },
        null,
        2
      ),
    },
  ];
}

function getFallbackEdgeCases(input: ArchitectGeneratorInput): EdgeCaseMitigation[] {
  return [
    {
      category: "Double Ingestion / Duplicate Webhooks",
      risk: "Network hiccups causing callers to retry requests, potentially duplicating payments or jobs.",
      mitigation: "Strict unique database constraint on (tenant_id, idempotency_key) paired with atomic Redis setnx lock.",
    },
    {
      category: "Worker Node Crash Mid-Execution",
      risk: "A background worker crashes after pulling a job from queue but before completing the transaction.",
      mitigation: "Visibility timeouts on queue items; unacknowledged messages automatically re-enter active pool after 30 seconds.",
    },
    {
      category: "Slow Downstream Destination / Slowloris Attacks",
      risk: "External target server hangs socket connections indefinitely, starving worker process threads.",
      mitigation: "Enforce strict 5-second socket read timeout and 2-second connection timeout via AbortController.",
    },
    {
      category: "Cascading Failure / Thundering Herd",
      risk: "10,000 retries firing simultaneously when an external service recovers from downtime.",
      mitigation: "Decorrelated Jitter algorithm: `sleep = min(cap, random_between(base, sleep * 3))`.",
    },
  ];
}

function getFallbackRubric() {
  return {
    whatStaffEngineersLookFor: [
      "Pragmatic technology choices over unnecessary distributed complexity.",
      "Clear idempotency design and race condition awareness.",
      "Explicit handling of failure modes, network timeouts, and poison pills.",
      "Clean observability: structured JSON logs, latency metrics, and dead-letter queues.",
    ],
    commonPitfalls: [
      "Storing state only in memory without persistent recovery fallback.",
      "Missing database indexes on high-cardinality status and timestamp columns.",
      "Synchronous loops that block the main event loop.",
      "Lack of clean unit and integration test suite with mock servers.",
    ],
  };
}

function getFallbackReadme(
  input: ArchitectGeneratorInput,
  company: string,
  role: string,
  techStack: string
): string {
  return `# ${input.title}

> **Candidate:** CareerPilot Technical Submission  
> **Role:** ${role}  
> **Target Company:** ${company}  
> **Tech Stack:** ${techStack}  

---

## 1. Executive Architecture Overview

This project implements a high-throughput, fault-tolerant solution for **${input.title}**. The architecture is structured around three core pillars:
1. **Decoupled Asynchronous Processing**: Incoming requests are validated, assigned an idempotency lock, and immediately placed on a high-throughput background queue.
2. **ACID-Compliant State Store**: PostgreSQL maintains authoritative event state, retry counts, and audit logs.
3. **Resilience & Fault Tolerance**: Built-in circuit breakers, exponential backoff with jitter, and dead-letter queuing ensure zero message loss even under catastrophic downstream failures.

---

## 2. Key Architectural Decisions & Trade-Offs

- **Queue Architecture (BullMQ + Redis)**: Provides sub-millisecond job scheduling, atomic job claims, and built-in rate-limiting without the operational overhead of Kafka for mid-to-high scale workloads.
- **Idempotency Guarantees**: A composite database constraint \`(tenant_id, idempotency_key)\` ensures zero double-processing, backed by Redis locks with a 24-hour TTL.
- **Failure Recovery**: Poison pills are automatically rerouted to a Dead Letter Queue (DLQ) after 5 consecutive failures, triggering alerting telemetry.

---

## 3. Getting Started & Local Setup

\`\`\`bash
# 1. Clone repository
git clone https://github.com/candidate/${input.title.toLowerCase().replace(/\\s+/g, "-")}.git
cd ${input.title.toLowerCase().replace(/\\s+/g, "-")}

# 2. Install dependencies
npm install

# 3. Start local PostgreSQL and Redis dependencies via Docker
docker-compose up -d

# 4. Run database migrations
npx prisma db push

# 5. Start dev server and worker daemon
npm run dev
\`\`\`

---

## 4. Test Suite Execution

\`\`\`bash
# Run unit & integration tests with mock failure injection
npm test
\`\`\`

---

## 5. Production Scaling Roadmap

- **Horizontal Sharding**: Partition the event table by hash of \`tenant_id\` across read replicas.
- **Cold Storage Archival**: Periodically offload delivered events older than 30 days to AWS S3 / ClickHouse for cost-effective analytical querying.
`;
}

function generateDeterministicArchitectStrategy(
  input: ArchitectGeneratorInput,
  company: string,
  role: string,
  techStack: string
): ArchitectStrategyResult {
  return {
    title: input.title,
    company,
    role,
    techStack,
    executiveSummary: `Production-grade architecture designed for ${company}'s ${input.title}. Decouples request ingestion from asynchronous worker execution with strict idempotency and resilience guarantees.`,
    architecture: getFallbackArchitecture(input),
    dataModel: getFallbackDataModel(input),
    apiContracts: getFallbackApiContracts(input),
    scaleAndEdgeCases: getFallbackEdgeCases(input),
    evaluationRubric: getFallbackRubric(),
    submissionReadme: getFallbackReadme(input, company, role, techStack),
  };
}
