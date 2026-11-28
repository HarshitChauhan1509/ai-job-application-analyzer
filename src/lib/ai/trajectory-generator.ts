/**
 * Career Trajectory & Skill Gap Roadmapper Engine
 * 
 * Synthesizes:
 * 1. Current engineering level vs. target archetype valuation and compensation band ($350k - $550k).
 * 2. Multi-dimensional skill gap radar (Architecture, Concurrency, Storage, Cloud, Leadership).
 * 3. 4-Quarter milestone roadmap with concrete proof-of-work project blueprints.
 * 4. Executive action plan and curated Staff-level papers/books.
 */

import { openai } from "./client";

export type CareerArchetype =
  | "STAFF_SYSTEMS_ARCHITECT"
  | "FOUNDING_FULLSTACK_ENGINEER"
  | "AI_PLATFORM_ENGINEER"
  | "ENGINEERING_MANAGER_LEAD";

export interface SkillGapItem {
  skill: string;
  category: "Architecture" | "Data & Storage" | "Concurrency & Realtime" | "DevOps & Cloud" | "Leadership & Agency";
  currentMastery: "Novice" | "Working Knowledge" | "Proficient" | "Mastery";
  targetMastery: "Proficient" | "Mastery";
  urgency: "HIGH" | "MEDIUM" | "LOW";
  impactDescription: string;
  mitigationStrategy: string;
}

export interface RoadmapQuarterMilestone {
  quarter: string;
  focusTheme: string;
  milestones: string[];
  recommendedProject: {
    title: string;
    description: string;
    techStack: string[];
    architectureHighlight: string;
  };
  keyMetrics: string[];
}

export interface TrajectoryAnalysisResult {
  candidateSummary: {
    detectedCurrentLevel: string;
    currentCompEstimate: string;
    targetRole: string;
    targetCompEstimate: string;
    growthDeltaPercent: number;
    targetArchetype: CareerArchetype;
    archetypeTitle: string;
  };
  readinessScore: number;
  coreStrengthsIdentified: string[];
  criticalSkillGaps: SkillGapItem[];
  quarterlyRoadmap: RoadmapQuarterMilestone[];
  recommendedReadingAndResources: Array<{
    title: string;
    type: "Book" | "Paper" | "Architecture Spec" | "Open Source Repo";
    reason: string;
  }>;
  executiveActionPlan: string;
}

export const ARCHETYPE_CONFIG: Record<
  CareerArchetype,
  { title: string; subtitle: string; targetComp: string; icon: string }
> = {
  STAFF_SYSTEMS_ARCHITECT: {
    title: "Staff Distributed Systems Architect",
    subtitle: "High-scale backend, fault tolerance, distributed consensus, and planetary reliability",
    targetComp: "$380,000 - $550,000 Total Comp",
    icon: "Cpu",
  },
  FOUNDING_FULLSTACK_ENGINEER: {
    title: "Founding / 0-to-1 Full Stack Engineer",
    subtitle: "Ultra-high shipping velocity, fullstack craft, product autonomy, and 1-2% equity upside",
    targetComp: "$180,000 - $240,000 + 1.0% - 2.5% Equity",
    icon: "Rocket",
  },
  AI_PLATFORM_ENGINEER: {
    title: "AI & LLM Application Systems Engineer",
    subtitle: "Vector search, streaming inference, agentic orchestration, and LLM evaluation benchmarks",
    targetComp: "$340,000 - $490,000 Total Comp",
    icon: "Sparkles",
  },
  ENGINEERING_MANAGER_LEAD: {
    title: "Technical Lead / Engineering Manager",
    subtitle: "Cross-functional roadmap ownership, engineering velocity, technical mentorship, and hiring",
    targetComp: "$320,000 - $460,000 Total Comp",
    icon: "Users",
  },
};

export const TRAJECTORY_PRESETS: Record<CareerArchetype, TrajectoryAnalysisResult> = {
  STAFF_SYSTEMS_ARCHITECT: {
    candidateSummary: {
      detectedCurrentLevel: "Senior Software Engineer (L4 / L5)",
      currentCompEstimate: "$190,000 - $240,000 Total Comp",
      targetRole: "Staff Distributed Systems Architect",
      targetCompEstimate: "$380,000 - $550,000 Total Comp",
      growthDeltaPercent: 115,
      targetArchetype: "STAFF_SYSTEMS_ARCHITECT",
      archetypeTitle: "Staff Distributed Systems Architect",
    },
    readinessScore: 68,
    coreStrengthsIdentified: [
      "Solid fullstack application architecture in TypeScript, Next.js, and Node.js.",
      "Proven capability shipping end-to-end features with relational databases (PostgreSQL/Prisma).",
      "Strong API design intuition with REST and typed contract principles.",
    ],
    criticalSkillGaps: [
      {
        skill: "Distributed Consensus & Partition Tolerant Replication",
        category: "Architecture",
        currentMastery: "Working Knowledge",
        targetMastery: "Mastery",
        urgency: "HIGH",
        impactDescription: "Staff evaluations at Tier-1 companies (Stripe, Datadog) demand deep intuition for Raft, Paxos, and split-brain resolution.",
        mitigationStrategy: "Implement an append-only distributed transaction WAL with leader election and Raft heartbeat replication in Go or Rust.",
      },
      {
        skill: "High-Throughput Streaming & Event Log Semantics (Kafka / Flink)",
        category: "Data & Storage",
        currentMastery: "Working Knowledge",
        targetMastery: "Proficient",
        urgency: "HIGH",
        impactDescription: "Real-time stream processing and exactly-once delivery semantics separate senior engineers from staff platform architects.",
        mitigationStrategy: "Build a distributed webhook delivery engine using Kafka partition keys, exponential backoff, and dead-letter queues.",
      },
      {
        skill: "Multi-Region Latency & Global Cache Invalidation",
        category: "Concurrency & Realtime",
        currentMastery: "Working Knowledge",
        targetMastery: "Mastery",
        urgency: "MEDIUM",
        impactDescription: "Staff architects must design systems where client-side p99 latency remains under 50ms across global edge POPs.",
        mitigationStrategy: "Design a global distributed rate limiter using Redis Enterprise CRDTs and sliding window counters.",
      },
      {
        skill: "Cost Engineering & Cloud Infrastructure Economics",
        category: "DevOps & Cloud",
        currentMastery: "Novice",
        targetMastery: "Proficient",
        urgency: "MEDIUM",
        impactDescription: "Staff engineers are expected to justify infrastructure spend and drive 30-50% cloud cost reductions through architectural optimization.",
        mitigationStrategy: "Model AWS/GCP compute and egress bandwidth matrices; analyze egress minimization through edge caching and payload compression.",
      },
    ],
    quarterlyRoadmap: [
      {
        quarter: "Q1: Deep Foundations & Proof-of-Work",
        focusTheme: "Distributed Consensus & Append-Only Log Engines",
        milestones: [
          "Complete intensive review of Martin Kleppmann's 'Designing Data-Intensive Applications'.",
          "Build and open-source a lightweight Raft consensus engine in Go or Rust with 90%+ unit test coverage.",
          "Benchmark failover latency during simulated network partition partitions.",
        ],
        recommendedProject: {
          title: "Mini-Raft: Distributed Key-Value Store with Leader Election",
          description: "An open-source distributed cluster that handles leader crashes, log replication, and client linearized reads.",
          techStack: ["Go / Rust", "gRPC", "Protobuf", "Docker Compose"],
          architectureHighlight: "Deterministic split-brain simulation testing with Jepsen-style network disruption scripts.",
        },
        keyMetrics: ["Linearized read throughput: >10,000 ops/sec", "Failover election time: <150ms"],
      },
      {
        quarter: "Q2: High-Throughput Event Ingestion & Resiliency",
        focusTheme: "Planetary Event Streams & Idempotency",
        milestones: [
          "Architect an idempotent webhook delivery infrastructure handling 50k events/sec.",
          "Implement zero-downtime database migration tooling with blue-green shadow traffic verification.",
          "Publish a Staff-level technical deep-dive on LinkedIn/X demonstrating system topology.",
        ],
        recommendedProject: {
          title: "ApexHook: Globally Distributed Webhook Relay with Exponential Backoff",
          description: "Reliable webhook dispatcher with Redis cluster queueing, HMAC-SHA256 signature verification, and dead-letter queue recovery.",
          techStack: ["TypeScript", "Node.js", "Redis Cluster", "PostgreSQL", "Prometheus"],
          architectureHighlight: "Sliding-window tenant rate limiting with sub-millisecond Redis EVAL scripts.",
        },
        keyMetrics: ["Zero dropped events during broker restarts", "p99 delivery latency: <25ms"],
      },
      {
        quarter: "Q3: System Design Benchmark & Thought Leadership",
        focusTheme: "Staff-Level System Design & Public Technical Authority",
        milestones: [
          "Complete 10 senior/staff system design mock simulations with AI Voice Coach.",
          "Write 2 high-impact technical architecture essays breaking down Stripe and Linear engineering patterns.",
          "Present an architectural case study at an online developer meetup or engineering podcast.",
        ],
        recommendedProject: {
          title: "Distributed Architecture RFC & Production Runbook Library",
          description: "A comprehensive public GitHub repository containing production-grade RFC specifications, ADRs (Architectural Decision Records), and failure mode checklists.",
          techStack: ["Markdown", "Mermaid.js", "GitHub Actions"],
          architectureHighlight: "12 real-world ADRs evaluating trade-offs (e.g. ScyllaDB vs Postgres, WebSockets vs SSE).",
        },
        keyMetrics: ["100+ GitHub Stars on RFC repository", "STAR interview rubric score > 90% across 5 mocks"],
      },
      {
        quarter: "Q4: High-Leverage Offer Negotiation & Target Pitching",
        focusTheme: "Executive Positioning & $400k+ Offer Strategy",
        milestones: [
          "Execute targeted 3-touch outbound sequence to 15 Engineering Directors and VP of Eng at Tier-1 tech companies.",
          "Negotiate initial offers with competing leverage to command top-of-band equity allocations.",
          "Sign a Staff / Principal Systems Architect offer with Year 1 Total Comp exceeding $400k.",
        ],
        recommendedProject: {
          title: "Executive Technical Dossier & Systems Portfolio",
          description: "A public interactive portfolio showcasing your live distributed projects, architecture diagrams, and GitHub metrics.",
          techStack: ["Next.js", "Tailwind CSS", "Vercel"],
          architectureHighlight: "Instant interactive Mermaid diagram viewer and recorded loom architecture walkthroughs.",
        },
        keyMetrics: ["3+ Staff-level onsite interview loops", "Target Year 1 TC > $400,000"],
      },
    ],
    recommendedReadingAndResources: [
      {
        title: "Designing Data-Intensive Applications by Martin Kleppmann",
        type: "Book",
        reason: "The gold standard text for distributed consensus, replication, partitioning, and batch/stream processing.",
      },
      {
        title: "The Raft Consensus Algorithm (Ongaro & Ousterhout)",
        type: "Paper",
        reason: "Essential reading for understanding understandability-first consensus in modern systems like Etcd and Consul.",
      },
      {
        title: "Google Spanner: Becoming a Globally Distributed Database",
        type: "Paper",
        reason: "Teaches TrueTime API, hardware synchronized clocks, and multi-version concurrency control (MVCC).",
      },
    ],
    executiveActionPlan: "Your fullstack fundamentals and engineering velocity are already in the top 15% of candidates. The primary gap standing between you and a $400k+ Staff position is verifiable proof-of-work in distributed consensus, event-driven streaming, and public technical authority. Executing the 4-Quarter milestone roadmap will transform your profile into an unmistakable Staff+ candidate.",
  },
  FOUNDING_FULLSTACK_ENGINEER: {
    candidateSummary: {
      detectedCurrentLevel: "Senior Software Engineer (L4 / L5)",
      currentCompEstimate: "$180,000 - $220,000",
      targetRole: "Founding / 0-to-1 Full Stack Engineer",
      targetCompEstimate: "$180,000 - $240,000 + 1.0% - 2.5% Equity",
      growthDeltaPercent: 85,
      targetArchetype: "FOUNDING_FULLSTACK_ENGINEER",
      archetypeTitle: "Founding / 0-to-1 Full Stack Engineer",
    },
    readinessScore: 74,
    coreStrengthsIdentified: [
      "Rapid prototyping speed with modern React and Next.js frameworks.",
      "Clean UI component craft and responsive styling.",
      "Self-directed work ethic and ability to operate without excessive management.",
    ],
    criticalSkillGaps: [
      {
        skill: "0-to-1 Product Taste & Micro-Interactions",
        category: "Leadership & Agency",
        currentMastery: "Working Knowledge",
        targetMastery: "Mastery",
        urgency: "HIGH",
        impactDescription: "Early-stage founders look for engineers who can build products that feel magical out of the box (sub-50ms latency, keyboard shortcuts, optimistic updates).",
        mitigationStrategy: "Build a keyboard-driven application with optimistic UI updates and zero layout shifts.",
      },
      {
        skill: "Multi-Tenant Architecture & Enterprise Auth/RBAC",
        category: "Architecture",
        currentMastery: "Working Knowledge",
        targetMastery: "Proficient",
        urgency: "HIGH",
        impactDescription: "Founding engineers must write the auth and tenancy models correctly on day 1 to avoid costly rewrites when closing first enterprise customers.",
        mitigationStrategy: "Implement organization workspaces, row-level security (RLS), and audit logging in PostgreSQL.",
      },
    ],
    quarterlyRoadmap: [
      {
        quarter: "Q1: Craft & Latency Mastery",
        focusTheme: "Keyboard Navigation & Instant Micro-Interactions",
        milestones: [
          "Ship a keyboard-first web application with Command Palette (Cmd+K) and optimistic state updates.",
          "Study Linear's design principles and build a custom component library in Tailwind CSS.",
        ],
        recommendedProject: {
          title: "PulseFlow: Ultra-Fast Micro-Task Tracker with Optimistic UI",
          description: "A Linear-inspired desktop and web application with sub-30ms client response and local-first SQLite persistence.",
          techStack: ["Next.js", "React", "Tailwind CSS", "Zustand", "SQLite WASM"],
          architectureHighlight: "Optimistic background reconciliation queue with rollback on network failure.",
        },
        keyMetrics: ["Input to render latency: <30ms", "100% keyboard navigable without mouse"],
      },
      {
        quarter: "Q2: Multi-Tenancy & Enterprise Foundation",
        focusTheme: "Scalable B2B SaaS Architecture",
        milestones: [
          "Implement multi-tenant workspace isolation with PostgreSQL Row-Level Security.",
          "Integrate Stripe Billing with team seat tier management and automated usage metering.",
        ],
        recommendedProject: {
          title: "B2B SaaS Multi-Tenant Starter Kit with Enterprise RBAC",
          description: "Production boilerplate with team invites, granular roles (Owner, Admin, Member), Stripe customer portal, and audit logs.",
          techStack: ["Next.js", "PostgreSQL (RLS)", "Stripe", "Prisma"],
          architectureHighlight: "Zero data leakage across tenant boundaries verified by automated integration test suite.",
        },
        keyMetrics: ["Security test coverage: 100%", "Sub-second team member onboarding"],
      },
      {
        quarter: "Q3: Customer Discovery & 0-to-1 Distribution",
        focusTheme: "Shipping Public Products & User Feedback",
        milestones: [
          "Launch your project on Product Hunt and Hacker News Show HN.",
          "Acquire 100 active beta users and iterate based on raw session recordings.",
        ],
        recommendedProject: {
          title: "Public Launch & Product Analytics Telemetry",
          description: "Full instrumentation of PostHog / Mixpanel event funnels to observe drop-off and conversion rates.",
          techStack: ["PostHog", "Next.js", "Sentry"],
          architectureHighlight: "Anonymous event tracking pipeline compliant with GDPR.",
        },
        keyMetrics: ["500+ site visits on launch day", "10+ user feedback interviews completed"],
      },
      {
        quarter: "Q4: Founder Matching & Equity Negotiation",
        focusTheme: "Joining High-Conviction Seed / Series A Startups",
        milestones: [
          "Directly pitch 10 founders of top YC / Seed-stage startups with your live shipped projects.",
          "Negotiate founding engineer compensation package with 1.5% - 2.5% equity and board acceleration terms.",
        ],
        recommendedProject: {
          title: "Founder Outreach Portfolio & Shipped Proof-of-Work",
          description: "Customized video walk-through demonstrating your speed, architecture, and ability to build an entire company's product in weeks.",
          techStack: ["Portfolio", "Loom"],
          architectureHighlight: "Interactive demo environments live in browser.",
        },
        keyMetrics: ["3+ Founding Engineer offers", "1.5%+ equity allocation secured"],
      },
    ],
    recommendedReadingAndResources: [
      {
        title: "The Mom Test by Rob Fitzpatrick",
        type: "Book",
        reason: "Teaches engineers how to talk to customers and understand real business problems instead of building features nobody wants.",
      },
      {
        title: "Zero to One by Peter Thiel",
        type: "Book",
        reason: "Frameworks for building monopoly software products in uncontested markets.",
      },
    ],
    executiveActionPlan: "Founders want high-agency builders who don't need PRDs to deliver extraordinary software. By shipping polished, latency-optimized applications and proving your ability to navigate from idea to paying users, you become the top 1% founding engineer hire.",
  },
  AI_PLATFORM_ENGINEER: {
    candidateSummary: {
      detectedCurrentLevel: "Senior Software Engineer (L4 / L5)",
      currentCompEstimate: "$195,000 - $240,000",
      targetRole: "AI & LLM Application Systems Engineer",
      targetCompEstimate: "$340,000 - $490,000 Total Comp",
      growthDeltaPercent: 95,
      targetArchetype: "AI_PLATFORM_ENGINEER",
      archetypeTitle: "AI & LLM Application Systems Engineer",
    },
    readinessScore: 71,
    coreStrengthsIdentified: [
      "Extensive experience building web applications and REST APIs.",
      "Familiarity with OpenAI and Anthropic API completions.",
      "Knowledge of database querying and schema modeling.",
    ],
    criticalSkillGaps: [
      {
        skill: "Vector Embeddings & Hybrid Search (HNSW / BM25)",
        category: "Data & Storage",
        currentMastery: "Working Knowledge",
        targetMastery: "Mastery",
        urgency: "HIGH",
        impactDescription: "Modern AI platforms require hybrid dense-sparse retrieval (BM25 keyword search + vector cosine similarity) with reranking to avoid hallucinations.",
        mitigationStrategy: "Build a production RAG pipeline using pgvector and Cohere reranker.",
      },
      {
        skill: "Autonomous Agent Tool Calling & Memory State Machines",
        category: "Architecture",
        currentMastery: "Working Knowledge",
        targetMastery: "Mastery",
        urgency: "HIGH",
        impactDescription: "Designing resilient multi-step agent loops with error recovery and human-in-the-loop validation.",
        mitigationStrategy: "Implement an agent runtime with LangGraph or custom state machine executing database queries and API calls.",
      },
      {
        skill: "LLM Evaluation Harnesses & Benchmarking",
        category: "Leadership & Agency",
        currentMastery: "Novice",
        targetMastery: "Proficient",
        urgency: "MEDIUM",
        impactDescription: "Companies cannot deploy LLM features without automated regression tests tracking accuracy, hallucination rate, and token latency.",
        mitigationStrategy: "Set up a test evaluation suite evaluating response quality against golden benchmark datasets.",
      },
    ],
    quarterlyRoadmap: [
      {
        quarter: "Q1: Advanced RAG & Vector Search",
        focusTheme: "Hybrid Dense-Sparse Retrieval & Reranking",
        milestones: [
          "Implement high-accuracy document chunking (semantic chunking vs fixed-size window).",
          "Deploy pgvector or Qdrant with HNSW index tuning for sub-20ms similarity lookups.",
        ],
        recommendedProject: {
          title: "OmniRAG: Production Enterprise Document Intelligence Engine",
          description: "Hybrid search engine combining PostgreSQL pgvector and BM25 full-text search with cross-encoder reranking.",
          techStack: ["TypeScript", "pgvector", "PostgreSQL", "OpenAI", "Cohere"],
          architectureHighlight: "Parent-document retrieval strategy to maintain full context while matching fine-grained chunks.",
        },
        keyMetrics: ["Context recall: >92%", "Search latency: <45ms"],
      },
      {
        quarter: "Q2: Streaming Token Pipeline & Agentic Tool Calling",
        focusTheme: "Real-Time AI Agents & State Machines",
        milestones: [
          "Build a resilient multi-turn agent with Server-Sent Events (SSE) streaming and interactive human-in-the-loop approvals.",
          "Implement prompt caching with Redis to reduce inference costs by 60%.",
        ],
        recommendedProject: {
          title: "AgentMesh: Autonomous SQL & DevOps Agent Engine",
          description: "A resilient AI agent capable of inspecting database schemas, generating valid SQL queries, and safely executing read-only audits.",
          techStack: ["Next.js", "LangGraph / Custom State Machine", "PostgreSQL", "Redis"],
          architectureHighlight: "Sandboxed SQL execution with transaction rollback and automated error self-healing.",
        },
        keyMetrics: ["Token streaming latency: <250ms time-to-first-token", "Zero runaway tool call loops"],
      },
      {
        quarter: "Q3: Automated Eval Harnesses & Observability",
        focusTheme: "LLM Quality Testing & Prompt Engineering CI/CD",
        milestones: [
          "Build an automated evaluation pipeline running against 50 golden prompt/response pairs.",
          "Instrument end-to-end tracing with OpenTelemetry and Arize Phoenix.",
        ],
        recommendedProject: {
          title: "EvalGuard: Automated LLM Regression & Hallucination Benchmark Suite",
          description: "GitHub Actions CI pipeline that tests prompt changes against cost, latency, and factual consistency rubrics.",
          techStack: ["Python", "OpenTelemetry", "GitHub Actions"],
          architectureHighlight: "LLM-as-a-judge scoring with statistical confidence intervals.",
        },
        keyMetrics: ["Hallucination detection rate: >95%", "Automated CI regression alerts"],
      },
      {
        quarter: "Q4: Tier-1 AI Platform Positioning & Offer Landing",
        focusTheme: "Landing at Frontier AI Labs & High-Growth AI Unicorns",
        milestones: [
          "Publish a comprehensive technical benchmark comparison of agent architectures on Substack/LinkedIn.",
          "Interview with AI platform engineering teams (OpenAI, Anthropic, Cursor, Perplexity, Scale AI).",
        ],
        recommendedProject: {
          title: "AI Engineering Portfolio & Live Playground",
          description: "Interactive web benchmark demonstrating your RAG, streaming, and agent implementations live with latency gauges.",
          techStack: ["Next.js", "Vercel Edge", "Tailwind CSS"],
          architectureHighlight: "Live streaming visualizer showing token throughput in real time.",
        },
        keyMetrics: ["Top-tier AI systems offer secured ($380k+ TC)"],
      },
    ],
    recommendedReadingAndResources: [
      {
        title: "Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks (Lewis et al.)",
        type: "Paper",
        reason: "The foundational paper defining RAG architecture and dense vector indexing.",
      },
      {
        title: "Building Effective Agents by Anthropic Research",
        type: "Paper",
        reason: "Best-in-class architectural guidelines for routing, orchestrator-worker, and evaluation workflows.",
      },
    ],
    executiveActionPlan: "The industry is transitioning from simple prompt wrappers to mission-critical AI platform engineering. Mastering hybrid vector search, streaming agent state machines, and rigorous eval harnesses positions you at the absolute center of tech compensation and innovation.",
  },
  ENGINEERING_MANAGER_LEAD: {
    candidateSummary: {
      detectedCurrentLevel: "Senior Software Engineer (L4 / L5)",
      currentCompEstimate: "$190,000 - $230,000",
      targetRole: "Technical Lead / Engineering Manager",
      targetCompEstimate: "$320,000 - $460,000 Total Comp",
      growthDeltaPercent: 90,
      targetArchetype: "ENGINEERING_MANAGER_LEAD",
      archetypeTitle: "Technical Lead / Engineering Manager",
    },
    readinessScore: 72,
    coreStrengthsIdentified: [
      "Consistent track record delivering software projects on schedule.",
      "Clear written and verbal communication with teammates.",
      "Understanding of sprint cycles and development hygiene.",
    ],
    criticalSkillGaps: [
      {
        skill: "Cross-Functional Roadmap Alignment & Executive Trade-offs",
        category: "Leadership & Agency",
        currentMastery: "Working Knowledge",
        targetMastery: "Mastery",
        urgency: "HIGH",
        impactDescription: "Tech leads must translate ambiguous executive business goals into prioritized engineering sprints while managing scope creep.",
        mitigationStrategy: "Draft comprehensive PRDs and engineering roadmaps balancing technical debt with product velocity.",
      },
      {
        skill: "Performance Coaching & Retention under Pressure",
        category: "Leadership & Agency",
        currentMastery: "Working Knowledge",
        targetMastery: "Proficient",
        urgency: "HIGH",
        impactDescription: "Engineering managers are measured by team retention, psychological safety, and growing junior/mid engineers into seniors.",
        mitigationStrategy: "Conduct structured 1-on-1 career progression frameworks using Google's OKR and Radical Candor principles.",
      },
    ],
    quarterlyRoadmap: [
      {
        quarter: "Q1: Technical Roadmap & RFC Leadership",
        focusTheme: "Engineering Roadmaps & Architectural Decision Records",
        milestones: [
          "Lead a cross-team technical initiative from RFC proposal to production deployment.",
          "Establish standardized Architectural Decision Records (ADRs) to document trade-offs.",
        ],
        recommendedProject: {
          title: "Engineering Roadmap & RFC Architecture Framework",
          description: "Open-source template repository featuring complete RFC templates, sprint planning calculators, and SLA tracking dashboards.",
          techStack: ["Markdown", "Mermaid.js", "GitHub Projects"],
          architectureHighlight: "Clear stakeholder communication matrices and risk register.",
        },
        keyMetrics: ["Sprint velocity stability: +/- 10%", "Zero uncommunicated scope slip"],
      },
      {
        quarter: "Q2: Team Mentorship & Hiring Rigor",
        focusTheme: "Structured 1-on-1s & Interview Rubrics",
        milestones: [
          "Design a standardized engineering interview rubric with unbiased evaluation criteria.",
          "Mentor 2 junior or mid-level engineers to their next performance promotion.",
        ],
        recommendedProject: {
          title: "Engineering Leveling & Interview Scorecard System",
          description: "A comprehensive leveling matrix defining expectations across Junior, Mid, Senior, and Staff engineering tiers.",
          techStack: ["Documentation", "Notion / Markdown"],
          architectureHighlight: "Objective STAR-based scoring criteria minimizing hiring bias.",
        },
        keyMetrics: ["100% on-time performance reviews", "Positive 360-degree feedback from peers"],
      },
      {
        quarter: "Q3: Blameless Incident Culture & SRE Post-Mortems",
        focusTheme: "Operational Reliability & Incident Response",
        milestones: [
          "Lead a blameless post-mortem for a complex production incident.",
          "Define SLOs, error budgets, and automated alert paging policies.",
        ],
        recommendedProject: {
          title: "Blameless Post-Mortem & Incident Management Playbook",
          description: "A step-by-step incident response playbook detailing timeline reconstruction, root cause analysis (5 Whys), and preventative action items.",
          techStack: ["PagerDuty Runbooks", "Markdown"],
          architectureHighlight: "Root-cause 5 Whys analysis framework with verifiable action items.",
        },
        keyMetrics: ["MTTR (Mean Time to Resolution) reduced by 30%", "Zero repeat incidents"],
      },
      {
        quarter: "Q4: Management Offer Strategy & Executive Pitching",
        focusTheme: "Landing Tech Lead / EM Roles at High-Growth Startups",
        milestones: [
          "Complete 5 EM behavioral simulation loops covering team conflict, underperformance, and roadmap pivots.",
          "Secure an Engineering Manager or Tech Lead position with top-tier compensation.",
        ],
        recommendedProject: {
          title: "Leadership Case Studies & Management Philosophy Portfolio",
          description: "A structured portfolio detailing your management philosophy, team charters, and case studies of crisis resolution.",
          techStack: ["Portfolio Site"],
          architectureHighlight: "Concrete examples of team velocity improvements and retention metrics.",
        },
        keyMetrics: ["EM offer secured ($340k+ TC)"],
      },
    ],
    recommendedReadingAndResources: [
      {
        title: "The Manager's Path by Camille Fournier",
        type: "Book",
        reason: "The definitive guide for navigating the technical management ladder from mentor to VP of Engineering.",
      },
      {
        title: "Radical Candor by Kim Scott",
        type: "Book",
        reason: "How to be a kick-ass boss without losing your humanity, balancing caring personally with challenging directly.",
      },
    ],
    executiveActionPlan: "Transitioning to Tech Lead or Engineering Manager is not an abandonment of technical depth; it is an amplification of it across a team of engineers. Proving your capability in RFC leadership, mentoring, and blameless incident culture will unlock leadership opportunities.",
  },
};

/**
 * Generates an exhaustive Career Trajectory & Skill Gap Roadmap for a candidate.
 */
export async function generateCareerTrajectoryRoadmap(
  targetArchetype: CareerArchetype,
  targetRole?: string,
  userProfile?: {
    headline?: string | null;
    bio?: string | null;
    skills?: string[];
    experience?: string | null;
  }
): Promise<TrajectoryAnalysisResult> {
  // If OpenAI is available, synthesize a personalized trajectory
  if (openai && process.env.OPENAI_API_KEY) {
    try {
      const archetypeInfo = ARCHETYPE_CONFIG[targetArchetype];
      const roleTitle = targetRole || archetypeInfo.title;

      const response = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [
          {
            role: "system",
            content: `You are an elite Silicon Valley Tech Career Strategist and Staff+ Engineering Mentor.
Generate an exhaustive, personalized Career Trajectory & Skill Gap Roadmap for a software engineer targeting: "${roleTitle}" (Archetype: ${targetArchetype}).
Analyze their profile, identify exact missing architectural and concurrency skills, and construct an actionable 4-Quarter milestone roadmap with concrete proof-of-work project blueprints.
Return ONLY valid JSON matching this exact structure:
{
  "candidateSummary": {
    "detectedCurrentLevel": "string",
    "currentCompEstimate": "string",
    "targetRole": "${roleTitle}",
    "targetCompEstimate": "${archetypeInfo.targetComp}",
    "growthDeltaPercent": 105,
    "targetArchetype": "${targetArchetype}",
    "archetypeTitle": "${archetypeInfo.title}"
  },
  "readinessScore": 70,
  "coreStrengthsIdentified": ["string"],
  "criticalSkillGaps": [
    {
      "skill": "string",
      "category": "Architecture",
      "currentMastery": "Working Knowledge",
      "targetMastery": "Mastery",
      "urgency": "HIGH",
      "impactDescription": "string",
      "mitigationStrategy": "string"
    }
  ],
  "quarterlyRoadmap": [
    {
      "quarter": "Q1: Deep Foundations & Proof-of-Work",
      "focusTheme": "string",
      "milestones": ["string"],
      "recommendedProject": {
        "title": "string",
        "description": "string",
        "techStack": ["string"],
        "architectureHighlight": "string"
      },
      "keyMetrics": ["string"]
    }
  ],
  "recommendedReadingAndResources": [
    {
      "title": "string",
      "type": "Book",
      "reason": "string"
    }
  ],
  "executiveActionPlan": "string"
}`,
          },
          {
            role: "user",
            content: `Candidate Context:
Headline: ${userProfile?.headline || "Senior Software Engineer"}
Bio: ${userProfile?.bio || "Fullstack and distributed systems developer"}
Skills: ${userProfile?.skills?.join(", ") || "TypeScript, Next.js, React, Node.js, PostgreSQL, Docker"}
Target Role: ${roleTitle}
Target Archetype: ${targetArchetype}`,
          },
        ],
        response_format: { type: "json_object" },
        temperature: 0.3,
      });

      const content = response.choices[0]?.message?.content;
      if (content) {
        return JSON.parse(content) as TrajectoryAnalysisResult;
      }
    } catch (error) {
      console.warn("OpenAI trajectory synthesis failed, using verified archetype preset:", error);
    }
  }

  // Fallback to verified archetype preset
  const preset = TRAJECTORY_PRESETS[targetArchetype] || TRAJECTORY_PRESETS.STAFF_SYSTEMS_ARCHITECT;
  if (targetRole && targetRole.trim()) {
    return {
      ...preset,
      candidateSummary: {
        ...preset.candidateSummary,
        targetRole,
      },
    };
  }
  return preset;
}
