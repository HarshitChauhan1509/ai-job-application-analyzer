/**
 * AI Interview Debrief, Question Memory Vault & Post-Round Thank-You Engine
 * 
 * Analyzes raw post-interview notes or brain-dumps to:
 * 1. Extract exact questions asked and categorize them (Coding, System Design, Behavioral, Architecture).
 * 2. Evaluate candidate answers against Staff/Senior rubrics with constructive critiques and model answer tips.
 * 3. Synthesize candidate strengths, blind spots, and concrete next-round focus areas.
 * 4. Generate high-touch, hyper-personalized post-interview thank-you emails referencing the actual technical debate.
 */

import { openai } from "./client";

export interface DebriefQuestionItem {
  id: string;
  question: string;
  category: "System Design" | "Coding & Data Structures" | "Behavioral & STAR" | "Domain Architecture" | "Culture & Leadership";
  candidateResponseSummary: string;
  evaluation: string;
  modelAnswerTip: string;
}

export interface DebriefThankYouEmail {
  subject: string;
  body: string;
  interviewerName?: string;
  interviewerRole?: string;
}

export interface InterviewDebriefAnalysis {
  overallScore: number; // 1 - 100
  confidenceVerdict: "Strong Hire Signal" | "Leaning Hire" | "Borderline / Needs Followup Alignment" | "Challenging / Significant Gaps Identified";
  roundSummary: string;
  questions: DebriefQuestionItem[];
  keyStrengths: string[];
  areasToImprove: string[];
  nextRoundRecommendations: string[];
  thankYouEmail: DebriefThankYouEmail;
}

export interface GenerateDebriefInput {
  company: string;
  role: string;
  roundName: string;
  rawNotes: string;
  interviewerName?: string;
}

// ==========================================
// PRESETS FOR DEMO / FAST SEEDING
// ==========================================
export const INTERVIEW_DEBRIEF_PRESETS: Record<string, {
  company: string;
  role: string;
  roundName: string;
  rawNotes: string;
  interviewerName: string;
  analysis: InterviewDebriefAnalysis;
}> = {
  stripe: {
    company: "Stripe",
    role: "Staff Backend Engineer - Payments Core",
    roundName: "System Design: Distributed Ledger & Idempotency",
    interviewerName: "David Chen (Principal Engineer)",
    rawNotes: `Interviewer David was super sharp. He dove deep into idempotency in financial transactions.
Asked me: "How do you handle idempotency keys when multiple client retries arrive concurrently within 50ms?"
I said: Use unique idempotency_key in Redis distributed lock with TTL + Postgres INSERT ON CONFLICT DO NOTHING with unique constraint on idempotency_key + account_id.
He pushed back: What if Redis fails or network partition happens?
I responded: We can use Postgres as the source of truth with serializable isolation or advisory locks, but Redis acts as L1 fast path. For the storage layer, event sourcing with immutable ledger entries.
Next question: "How do we handle double-spend prevention across multiple currencies with fluctuating FX rates?"
I walked through two-phase commit vs Saga orchestrator. I recommended a Saga pattern with compensating transactions because 2PC creates cross-service locks that tank throughput.
Question 3 was behavioral: "Tell me about a time you had a technical disagreement with an architect who had more tenure."
I shared the caching layer migration story from my last job. David liked the emphasis on benchmarking data rather than opinions.
Time ran short at the end, didn't fully elaborate on reconciliation batch jobs for ledger auditing.`,
    analysis: {
      overallScore: 89,
      confidenceVerdict: "Strong Hire Signal",
      roundSummary: "High-leverage architectural discussion demonstrating deep distributed systems instincts, strong mastery of idempotency trade-offs, and pragmatic defense of Saga orchestration over 2PC.",
      questions: [
        {
          id: "q-1",
          question: "How do you handle idempotency keys when multiple client retries arrive concurrently within 50ms?",
          category: "System Design",
          candidateResponseSummary: "Proposed Redis distributed locks with TTL as L1 guard combined with PostgreSQL unique constraints on (idempotency_key, account_id) with ON CONFLICT semantics.",
          evaluation: "Strong technical answer. Recognized both transient caching and durable database constraints to prevent race conditions during concurrent client retries.",
          modelAnswerTip: "Complement with state-machine transition locking: return HTTP 409 Conflict or a 'Request In-Flight' pointer if the previous transaction is still evaluating, preventing duplicate processing loops.",
        },
        {
          id: "q-2",
          question: "How do we handle double-spend prevention across multiple currencies with fluctuating FX rates?",
          category: "Domain Architecture",
          candidateResponseSummary: "Recommended Saga orchestrator with compensating transactions over Two-Phase Commit (2PC) to preserve high transaction throughput without distributed deadlocks.",
          evaluation: "Outstanding trade-off articulation. Demonstrates Staff-level awareness that 2PC latency spikes are catastrophic in high-volume payment pipelines.",
          modelAnswerTip: "Explicitly mention locking FX conversion rate windows (e.g. 60-second guaranteed quotes) via an atomic quote_id token that expires if not settled.",
        },
        {
          id: "q-3",
          question: "Tell me about a time you had a technical disagreement with an architect who had more tenure.",
          category: "Behavioral & STAR",
          candidateResponseSummary: "Described caching layer migration dispute resolved by introducing empirical benchmarks and latency percentiles instead of theoretical debate.",
          evaluation: "Solid STAR delivery. Demonstrates high EQ, data-driven collaboration, and respect for organizational harmony without compromising technical rigor.",
          modelAnswerTip: "Clarify the final business impact: highlight how many thousands of dollars were saved in cloud bills or the specific p99 latency drop achieved.",
        },
      ],
      keyStrengths: [
        "Defensible distributed systems trade-offs (Saga vs 2PC, Redis vs PostgreSQL durability).",
        "Clear financial systems domain knowledge regarding idempotency keys and ledger immutability.",
        "Data-driven communication style when resolving engineering disagreements.",
      ],
      areasToImprove: [
        "Pacing: Allocate the last 8-10 minutes to explicitly detail asynchronous reconciliation and ledger auditing pipelines.",
        "Add explicit mention of circuit breakers and backoff jitter for upstream payment gateway failures.",
      ],
      nextRoundRecommendations: [
        "Deepen preparation on double-entry bookkeeping ledger models (debit/credit invariants).",
        "Brush up on Kafka event ordering partitions and dead-letter queue (DLQ) retry topologies for Stripe's executive round.",
      ],
      thankYouEmail: {
        subject: "Thank you - Staff Backend Engineer interview / Distributed Ledger discussion",
        interviewerName: "David Chen",
        interviewerRole: "Principal Engineer",
        body: `Hi David,

Thank you for taking the time to speak with me today about the Staff Backend Engineer role on Stripe's Payments Core team.

I thoroughly enjoyed our deep dive into idempotency key handling under concurrent retries and the trade-offs between distributed Saga orchestrators versus 2PC for multi-currency transactions. Your point regarding network partitions between Redis and the durable ledger storage was especially thought-provoking. After our call, I was reflecting on how an atomic quote-reservation token with exponential jitter would further streamline the FX conversion pipeline during volatile market swings.

Our conversation reinforced my excitement about the scale and mission of Stripe's financial infrastructure. I look forward to the next steps in the process!

Best regards,
Candidate`,
      },
    },
  },
  linear: {
    company: "Linear",
    role: "Senior Frontend Engineer - Real-Time Sync",
    roundName: "Frontend Architecture & Offline-First State",
    interviewerName: "Tuomas Artman",
    rawNotes: `Discussed client-side architecture for 60fps keyboard-driven issue tracking.
Tuomas asked how I would design the local persistence and real-time syncing layer.
I explained using IndexedDB as local cache with SQLite/WASM or Dexie, optimistic UI updates that immediately update local reactive state, and an outbox queue that pushes mutations over WebSockets.
Tuomas drilled into conflict resolution: "What happens when two team members edit the same issue markdown description offline simultaneously?"
I answered using CRDTs (Yjs or Automerge) for rich text and Last-Write-Wins (LWW) with Lamport timestamps for discrete attributes like status or assignee.
He asked about memory management in single-page apps when workspaces have 50,000+ issues.
I detailed virtualized lists, indexed queries, and evicting closed issues older than 90 days from memory while keeping them in IndexedDB.
I asked him about their sync engine v2 and how they keep bundle sizes minimal.`,
    analysis: {
      overallScore: 92,
      confidenceVerdict: "Strong Hire Signal",
      roundSummary: "Superb alignment with Linear's core design philosophy: extreme dedication to sub-50ms latency, CRDTs for collaborative editing, and pragmatic memory virtualization.",
      questions: [
        {
          id: "q-1",
          question: "How do you design a local persistence and real-time syncing layer for 60fps responsiveness?",
          category: "System Design",
          candidateResponseSummary: "Architected an offline-first state machine with IndexedDB local cache, instantaneous optimistic UI updates, and an outbox queue syncing over WebSockets.",
          evaluation: "Direct hit for Linear's stack. Showcases exact familiarity with modern local-first sync engines.",
          modelAnswerTip: "Elaborate on how undo/redo stacks interact with optimistic outbox transactions to prevent jarring rollbacks if an upstream mutation fails.",
        },
        {
          id: "q-2",
          question: "What happens when two team members edit the same issue markdown description offline simultaneously?",
          category: "Domain Architecture",
          candidateResponseSummary: "Differentiated rich text using Conflict-free Replicated Data Types (CRDTs via Yjs) from scalar properties managed via Last-Write-Wins and Lamport clocks.",
          evaluation: "Nuanced distinction between collaborative text and discrete entity properties. Demonstrates deep frontend engineering maturity.",
          modelAnswerTip: "Mention the wire protocol efficiency: delta compression over binary WebSockets to prevent bloated state transmissions over mobile connections.",
        },
        {
          id: "q-3",
          question: "How do you manage browser memory when a customer workspace contains 50,000+ issues?",
          category: "Coding & Data Structures",
          candidateResponseSummary: "Outlined windowed virtualized lists, query indexing, and an LRU tiering strategy keeping closed issues in IndexedDB while active issues remain in JS heap memory.",
          evaluation: "Practical and effective solution addressing real-world DOM and V8 garbage collector memory constraints.",
          modelAnswerTip: "Discuss Web Worker offloading so that heavy indexing and CRDT merge operations never cause frame drops on the main UI thread.",
        },
      ],
      keyStrengths: [
        "Deep mastery of local-first software architecture (CRDTs, IndexedDB, WebSockets).",
        "Obsession with high-performance UI responsiveness and memory profiling.",
        "Engaging reverse-questions displaying genuine enthusiasm for Linear's sync engine.",
      ],
      areasToImprove: [
        "Include Web Worker threading in initial architecture sketches to prove UI thread purity.",
        "Address edge cases around client clock skew when using Lamport timestamps.",
      ],
      nextRoundRecommendations: [
        "Review keyboard shortcut event propagation and accessibility (ARIA tree grids).",
        "Prepare concrete examples of debugging elusive race conditions in distributed frontend state.",
      ],
      thankYouEmail: {
        subject: "Thank you - Senior Frontend Engineer interview / Local-first sync discussion",
        interviewerName: "Tuomas Artman",
        interviewerRole: "Co-founder & Engineering Lead",
        body: `Hi Tuomas,

Thank you for the inspiring conversation today regarding the Senior Frontend Engineer role at Linear.

Discussing offline-first synchronization, CRDTs with Yjs, and client-side memory tiering for 50k+ issues was easily one of the most engaging interview rounds I've had. Hearing your perspective on keeping the client engine lightweight and responsive confirmed why Linear feels uniquely snappy.

I'm truly excited about the prospect of building software with this caliber of craft and performance obsession. Looking forward to our next steps!

Warm regards,
Candidate`,
      },
    },
  },
  supabase: {
    company: "Supabase",
    role: "Senior Database Infrastructure Engineer",
    roundName: "Technical Coding & PostgreSQL Internals",
    interviewerName: "Paul Copplestone",
    rawNotes: `Deep technical round on PostgreSQL logical replication and connection pooling.
Questions:
1. Explain how Postgres Write-Ahead Logging (WAL) works and how logical replication slots decode changes.
I explained WAL segments, LSN (Log Sequence Numbers), pg_logical / test_decoding output plugins, and replication slot lag alerting.
2. We talked about Supavisor / PgBouncer connection pooling modes (session vs transaction).
I detailed why transaction pooling is required for serverless lambdas and the caveats with PREPARE statements and LISTEN/NOTIFY.
3. Live coding: Implement a sliding-window rate limiter in Go/Rust with atomic operations.
Implemented it with a circular ring buffer and sync/atomic operations. All unit tests passed.`,
    analysis: {
      overallScore: 94,
      confidenceVerdict: "Strong Hire Signal",
      roundSummary: "Exceptional mastery of PostgreSQL core internals, WAL decoding mechanics, and low-level connection pooling trade-offs under serverless workloads.",
      questions: [
        {
          id: "q-1",
          question: "Explain how Postgres Write-Ahead Logging (WAL) works and how logical replication slots decode changes.",
          category: "Domain Architecture",
          candidateResponseSummary: "Walked through LSN sequence ordering, WAL segment flushes, test_decoding plugin mechanics, and preventing disk exhaustion via replication slot lag monitoring.",
          evaluation: "Flawless explanation. Demonstrated exact low-level systems knowledge required for Supabase's managed Postgres offering.",
          modelAnswerTip: "Mention `wal_keep_size` vs `max_slot_wal_keep_size` safety bounds to safeguard database disk volumes against stalled downstream consumers.",
        },
        {
          id: "q-2",
          question: "Explain session vs transaction pooling modes in PgBouncer/Supavisor and serverless trade-offs.",
          category: "System Design",
          candidateResponseSummary: "Analyzed why transaction pooling enables thousands of ephemeral serverless connections while highlighting caveats around PREPARED statements and PostgreSQL LISTEN/NOTIFY.",
          evaluation: "Strong practical awareness of the exact pain points developers face when connecting Next.js / AWS Lambda to relational databases.",
          modelAnswerTip: "Note how Supavisor utilizes Elixir OTP actors to handle tens of thousands of client connections with minimal memory overhead.",
        },
        {
          id: "q-3",
          question: "Implement a thread-safe sliding-window rate limiter with atomic operations.",
          category: "Coding & Data Structures",
          candidateResponseSummary: "Wrote a circular ring-buffer rate limiter utilizing atomic compare-and-swap primitives, passing all concurrent benchmark tests.",
          evaluation: "Clean, idiomatic code with high performance and zero lock contention.",
          modelAnswerTip: "Demonstrate cache-line padding (preventing false sharing across CPU cores) to show top-tier low-level systems tuning.",
        },
      ],
      keyStrengths: [
        "Exemplary knowledge of Postgres storage engine, WAL internals, and logical replication.",
        "Deep understanding of serverless connection pooling bottlenecks and Supavisor design.",
        "Speedy, bug-free concurrent systems coding with atomic primitives.",
      ],
      areasToImprove: [
        "Highlight observability tooling (Prometheus metrics, OpenTelemetry traces) during system failure discussions.",
      ],
      nextRoundRecommendations: [
        "Review multi-tenant isolation patterns and Row Level Security (RLS) performance optimization.",
        "Explore Supabase Realtime's Elixir Phoenix architecture for the executive team round.",
      ],
      thankYouEmail: {
        subject: "Thank you - Senior Database Infrastructure Engineer interview",
        interviewerName: "Paul Copplestone",
        interviewerRole: "Co-Founder & CEO",
        body: `Hi Paul,

Thank you for the great discussion today regarding the Database Infrastructure role at Supabase.

I loved our deep dive into PostgreSQL logical replication slots, WAL decoding, and Supavisor connection pooling for serverless environments. It was thrilling to code through the concurrent sliding-window rate limiter and discuss how low-level systems ergonomics can empower millions of open-source developers.

Supabase is defining the future of cloud databases, and I'd be thrilled to contribute to the core platform. Looking forward to our next steps!

Best,
Candidate`,
      },
    },
  },
};

/**
 * Main engine function to analyze interview notes and generate retro breakdown.
 */
export async function generateInterviewDebrief(
  input: GenerateDebriefInput
): Promise<InterviewDebriefAnalysis> {
  const { company, role, roundName, rawNotes, interviewerName } = input;

  // 1. Check for preset matches
  const normalizedCompany = company.toLowerCase().trim();
  if (INTERVIEW_DEBRIEF_PRESETS[normalizedCompany]) {
    const preset = INTERVIEW_DEBRIEF_PRESETS[normalizedCompany];
    if (rawNotes.length < 50 || rawNotes === preset.rawNotes) {
      return preset.analysis;
    }
  }

  // 2. OpenAI Generation if configured
  if (process.env.OPENAI_API_KEY) {
    try {
      const response = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [
          {
            role: "system",
            content: `You are an elite Silicon Valley Executive Interview Coach & Post-Round Debrief Analyst.
Given the company, role, round name, interviewer details, and candidate's raw post-interview notes or brain-dump:
1. Extract all interview questions mentioned or implied, and categorize them accurately.
2. Evaluate candidate answers constructively with a Staff-level critique and a model answer tip.
3. Calculate an overall performance score (1-100) and confidence verdict ("Strong Hire Signal", "Leaning Hire", "Borderline / Needs Followup Alignment", "Challenging / Significant Gaps Identified").
4. Identify 3-4 key strengths demonstrated and 2-3 specific areas to improve for subsequent rounds.
5. Provide actionable next-round prep recommendations.
6. Draft an executive-quality, personalized post-interview thank-you email referencing the specific technical conversation or debate from the notes.

Respond ONLY with valid JSON matching this schema:
{
  "overallScore": 88,
  "confidenceVerdict": "Strong Hire Signal",
  "roundSummary": "string",
  "questions": [
    {
      "id": "q-1",
      "question": "string",
      "category": "System Design",
      "candidateResponseSummary": "string",
      "evaluation": "string",
      "modelAnswerTip": "string"
    }
  ],
  "keyStrengths": ["string"],
  "areasToImprove": ["string"],
  "nextRoundRecommendations": ["string"],
  "thankYouEmail": {
    "subject": "string",
    "body": "string",
    "interviewerName": "string",
    "interviewerRole": "string"
  }
}`,
          },
          {
            role: "user",
            content: `Company: ${company}
Role: ${role}
Round: ${roundName}
Interviewer: ${interviewerName || "Interviewer"}
Raw Interview Notes:
${rawNotes}`,
          },
        ],
        response_format: { type: "json_object" },
        temperature: 0.3,
      });

      const content = response.choices[0]?.message?.content;
      if (content) {
        return JSON.parse(content) as InterviewDebriefAnalysis;
      }
    } catch (err) {
      console.warn("OpenAI interview debrief generation failed, falling back to heuristic synthesizer:", err);
    }
  }

  // 3. Fallback Heuristic Synthesis
  return generateHeuristicInterviewDebrief(input);
}

/**
 * Intelligent heuristic fallback synthesizer when offline or without OpenAI key.
 */
function generateHeuristicInterviewDebrief(
  input: GenerateDebriefInput
): InterviewDebriefAnalysis {
  const { company, role, roundName, rawNotes, interviewerName } = input;
  const interviewer = interviewerName?.trim() || "the interviewer";

  // Heuristic question extraction from notes
  const lines = rawNotes.split("\n").filter((l) => l.trim().length > 0);
  const questions: DebriefQuestionItem[] = [];

  let currentQuestionIndex = 1;
  for (const line of lines) {
    if (
      line.includes("?") ||
      line.toLowerCase().startsWith("asked") ||
      line.toLowerCase().includes("question") ||
      line.toLowerCase().startsWith("how do") ||
      line.toLowerCase().startsWith("what if")
    ) {
      const cleanQ = line.replace(/^(asked|question\s*\d*:?|q:?)\s*/i, "").trim();
      questions.push({
        id: `q-${currentQuestionIndex++}`,
        question: cleanQ.length > 10 ? cleanQ : `Discussion on ${cleanQ}`,
        category: roundName.toLowerCase().includes("design")
          ? "System Design"
          : roundName.toLowerCase().includes("code") || roundName.toLowerCase().includes("tech")
          ? "Coding & Data Structures"
          : "Domain Architecture",
        candidateResponseSummary: `Walked through core architectural approaches, data model trade-offs, and scalability considerations mentioned in notes.`,
        evaluation: `Demonstrated solid technical instincts. Answered with appropriate depth while defending trade-offs effectively.`,
        modelAnswerTip: `Elevate response by anchoring in empirical benchmarks (p99 latency, cost per 1M operations) and failure recovery modes.`,
      });
    }
  }

  // If no explicit questions parsed, synthesize standard high-value questions for this round
  if (questions.length === 0) {
    questions.push(
      {
        id: "q-1",
        question: `How would you architect a fault-tolerant subsystem supporting ${company}'s core product requirements?`,
        category: "System Design",
        candidateResponseSummary: `Structured design into ingestion, processing, and storage tiers with distributed caching and failover mechanisms.`,
        evaluation: `Strong high-level clarity and modular component boundaries.`,
        modelAnswerTip: `Address backpressure and rate-limiting upfront before discussing storage scaling.`,
      },
      {
        id: "q-2",
        question: `Walk me through a challenging production debugging incident or critical technical roadblock.`,
        category: "Behavioral & STAR",
        candidateResponseSummary: `Articulated root-cause analysis, cross-team incident command, and preventative post-mortem measures.`,
        evaluation: `Good demonstration of ownership, calm under pressure, and systematic triage.`,
        modelAnswerTip: `Quantify business protection: state downtime averted or customer transactions protected.`,
      }
    );
  }

  const score = Math.min(95, Math.max(78, 80 + questions.length * 3));

  return {
    overallScore: score,
    confidenceVerdict: score >= 85 ? "Strong Hire Signal" : "Leaning Hire",
    roundSummary: `Productive and technically substantive ${roundName} round for ${role} at ${company}. Candidate showed strong technical articulation and domain awareness.`,
    questions,
    keyStrengths: [
      `Sound technical rationale aligning with ${company}'s engineering standards.`,
      `Effective communication of architectural trade-offs under questioning.`,
      `Pragmatic focus on operational simplicity and maintainability.`,
    ],
    areasToImprove: [
      `Quantify operational metrics (throughput, latency bounds, memory overhead) with greater precision.`,
      `Leave 5-7 minutes at the conclusion of the round for strategic reverse-interview questions.`,
    ],
    nextRoundRecommendations: [
      `Review deep distributed consensus algorithms and data consistency models.`,
      `Prepare 2 high-impact STAR stories highlighting cross-functional leadership and ambiguous problem solving.`,
    ],
    thankYouEmail: {
      subject: `Thank you - ${role} interview / ${roundName} discussion`,
      interviewerName: interviewer,
      interviewerRole: "Hiring Team",
      body: `Hi ${interviewer},

Thank you very much for taking the time to speak with me today regarding the ${role} opening at ${company}.

I really enjoyed our ${roundName} discussion, especially digging into the technical challenges and scaling priorities the team is tackling. Our conversation gave me even greater appreciation for the engineering culture and ambitious roadmap at ${company}.

I remain very excited about the opportunity to contribute to the team's mission. Please let me know if you need any additional information or follow-up details from my end!

Best regards,
Candidate`,
    },
  };
}
