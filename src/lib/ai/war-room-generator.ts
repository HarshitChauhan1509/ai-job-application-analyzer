/**
 * Pre-Interview War Room & 1-Screen Cheat-Sheet Synthesizer
 * 
 * Fuses Job Descriptions, Attached Resume Strengths, Cached Company Intelligence Dossiers,
 * and Prior Round Debrief Blind Spots into a single, high-contrast pre-call battle brief:
 * 1. Customized 60-Second Elevator Pitch.
 * 2. Critical Technical & Rubric Themes for the upcoming round.
 * 3. Blind-Spot Guardrails (remediating prior-round feedback automatically).
 * 4. 3 Mapped STAR Behavioral / Architecture Stories.
 * 5. High-Leverage Reverse Questions for the Interviewer.
 * 6. Day-Of Readiness Checklist.
 */

import { openai } from "./client";

export type WarRoomRoundType =
  | "RECRUITER_SCREEN"
  | "TECHNICAL_CODING"
  | "SYSTEM_DESIGN"
  | "HIRING_MANAGER"
  | "EXECUTIVE";

export interface WarRoomStarStory {
  title: string;
  targetSkill: string;
  situation: string;
  task: string;
  action: string;
  result: string;
}

export interface WarRoomReverseQuestion {
  question: string;
  whyAsk: string;
}

export interface InterviewWarRoomBrief {
  roundTitle: string;
  elevatorPitch60s: string;
  criticalTechnicalThemes: string[];
  blindSpotGuardrails: string[];
  starStories: WarRoomStarStory[];
  reverseQuestions: WarRoomReverseQuestion[];
  dayOfChecklist: string[];
}

export interface GenerateWarRoomInput {
  company: string;
  role: string;
  roundType: WarRoomRoundType;
  jobDescription?: string;
  requiredSkills?: string[];
  candidateName?: string;
  candidateHeadline?: string;
  candidateSkills?: string[];
  resumeStrengths?: string[];
  pastBlindSpots?: string[];
  dossierTips?: string[];
}

export const WAR_ROOM_PRESETS: Record<string, {
  company: string;
  role: string;
  roundType: WarRoomRoundType;
  brief: InterviewWarRoomBrief;
}> = {
  stripe: {
    company: "Stripe",
    role: "Staff Backend Engineer - Payments Core",
    roundType: "SYSTEM_DESIGN",
    brief: {
      roundTitle: "Stripe System Design: Reliability, Idempotency & Multi-Region Ledgers",
      elevatorPitch60s:
        "I'm a Staff-track backend architect who spent the last six years building high-throughput, strictly consistent event and payment infrastructure. Most recently I scaled an idempotent webhook and ledger pipeline to 20k+ events/sec with 99.99% durability, cutting p99 tail latency by 60% via PostgreSQL transactional boundaries and adaptive circuit breaking. I'm excited by Stripe Payments Core because correctness under messy network retries is where distributed systems theory turns directly into global economic trust.",
      criticalTechnicalThemes: [
        "End-to-end Idempotency Keys: client retry races (< 50ms), in-flight locking states (HTTP 409 vs cached replay), and atomic database unique constraints.",
        "Double-Entry Bookkeeping Invariants: append-only immutable debit/credit rows—never mutable balance overwrites under concurrent updates.",
        "Saga Orchestration vs 2PC across FX conversion & partner bank rails with bounded quote reservation TTLs.",
        "Backpressure, Dead-Letter Queues (DLQs), and asynchronous ledger reconciliation jobs for disaster recovery.",
      ],
      blindSpotGuardrails: [
        "Budget the last 8–10 minutes explicitly for asynchronous reconciliation & ledger auditing (don't spend 45 mins only on the happy-path write API).",
        "Call out jittered exponential backoff + circuit breakers for flaky upstream bank/card processors before the interviewer prompts for failure modes.",
      ],
      starStories: [
        {
          title: "Zero-Downtime Multi-Region Postgres Cutover",
          targetSkill: "Distributed Data Consistency",
          situation: "Single-region primary Postgres reached 85% write saturation during peak settlement windows.",
          task: "Migrate top merchant partitions to an isolated regional shard with < 1s cutover impact and zero lost writes.",
          action: "Implemented dual-write shadow verification via logical replication slots, checksum reconciliation workers, and atomic feature-flagged read switching.",
          result: "Completed cutover with zero duplicate charges, cutting p99 write latency from 140ms to 32ms.",
        },
        {
          title: "Resolving Architectural Dispute via Empirical Benchmarks",
          targetSkill: "Staff Technical Leadership",
          situation: "Principal architect proposed adding a distributed Kafka Streams tier that added 3 weeks of operational complexity.",
          task: "Evaluate trade-offs objectively without derailing cross-team velocity.",
          action: "Ran a 48-hour benchmark spike comparing PostgreSQL SKIP LOCKED workers vs Kafka Streams at 3x projected peak load.",
          result: "Data proved Postgres workers hit 25k/sec cleanly with zero new infra; shipped 5 weeks ahead of Q3 deadline.",
        },
        {
          title: "Webhook Retry Storm & Thundering Herd Mitigation",
          targetSkill: "Fault Tolerance & Backpressure",
          situation: "Downstream merchant outages triggered cascading worker saturation across shared queues.",
          task: "Isolate noisy tenants while guaranteeing strict delivery SLAs for healthy merchants.",
          action: "Introduced per-merchant token-bucket isolation, exponential jitter, and automatic circuit breakers routing unhealthy endpoints to slow-lane DLQs.",
          result: "Eliminated queue-wide incidents for 14 consecutive months with 99.99% delivery completion.",
        },
      ],
      reverseQuestions: [
        {
          question: "When Payments Core introduces a new partner settlement rail, where do subtle ledger reconciliation edge cases still surface most often?",
          whyAsk: "Signals deep operational empathy beyond textbook distributed diagrams.",
        },
        {
          question: "How does Stripe balance strict transactional consistency in the core ledger against regional latency budgets for international traffic?",
          whyAsk: "Demonstrates Staff-level fluency in CAP trade-offs tailored to Stripe's global footprint.",
        },
        {
          question: "What does an exceptional first 90 days look like for a Staff Backend Engineer joining this squad?",
          whyAsk: "Calibrates expectations and uncovers hidden priority bottlenecks.",
        },
      ],
      dayOfChecklist: [
        "Open Excalidraw / Miro scratchpad tab and verify screen-share permissions.",
        "Keep a sticky note with rough capacity math constants (10k RPS ~= 864M req/day, 1KB payload).",
        "Confirm microphone clarity, quiet room, and backup hotspot ready.",
        "Have your public Proof-of-Work portfolio link copied if asked for code walkthroughs.",
        "Pre-write 3–4 reverse questions in a scratchpad window beside Zoom.",
      ],
    },
  },
  linear: {
    company: "Linear",
    role: "Senior Frontend Engineer - Sync Engine",
    roundType: "TECHNICAL_CODING",
    brief: {
      roundTitle: "Linear Technical Pairing: 60fps UI Craft, Local-First Sync & Memory Budgets",
      elevatorPitch60s:
        "I'm a product-obsessed frontend and systems engineer focused on making complex web applications feel instantaneous. Over the past five years I designed local-first IndexedDB state stores, Web Worker indexing pipelines, and virtualized keyboard-first interfaces running at locked 60fps across 50,000+ entities. I admire Linear's craftsmanship bar—specifically treating latency budgets as a core product feature rather than an afterthought.",
      criticalTechnicalThemes: [
        "Optimistic Outbox Mutations: updating reactive client stores immediately, reconciling server ACKs, and handling clean rollbacks on conflicts.",
        "Main-Thread Purity: offloading heavy sorting, search filtering, and CRDT delta merges into Web Workers.",
        "DOM & V8 Heap Tiering: windowed virtualization + LRU eviction of archived records into IndexedDB.",
        "Keyboard-Driven Command Ergonomics: deterministic focus management, hotkey conflict resolution, and ARIA tree accessibility.",
      ],
      blindSpotGuardrails: [
        "Explicitly draw the Web Worker boundary in the first 5 minutes when designing large workspace search or sync.",
        "Address Lamport timestamp / client clock skew nuances if discussing Last-Write-Wins conflict resolution.",
      ],
      starStories: [
        {
          title: "Cutting Workspace Interaction Latency from 310ms to 11ms",
          targetSkill: "Client Performance & Sync Architecture",
          situation: "Enterprise customers with 25k+ records experienced 1.8s load stalls and visible scroll jank.",
          task: "Achieve instant sub-16ms interactions and full offline mutation resilience.",
          action: "Replaced ad-hoc React Query caches with an IndexedDB local store, Web Worker index builder, and incremental binary delta sync.",
          result: "Reduced p95 interaction latency from 310ms to 11ms and doubled frontend squad feature delivery speed.",
        },
        {
          title: "Zero-Flicker Undo/Redo Over Optimistic WebSocket Queues",
          targetSkill: "State Machine Rigor",
          situation: "Rapid keyboard edits caused out-of-order server acknowledgments to overwrite user intent.",
          task: "Guarantee deterministic client state reconciliation across flaky connections.",
          action: "Built a transactional command stack tagging mutations with monotonic client sequence IDs before server rebase.",
          result: "Eliminated lost edits completely across mobile & high-latency sessions.",
        },
      ],
      reverseQuestions: [
        {
          question: "Where do you currently see the sharpest tension between keeping Linear's client bundle minimal and expanding Sync Engine v2 capabilities?",
          whyAsk: "Shows genuine familiarity with Linear's engineering blog and bundle discipline.",
        },
        {
          question: "How do product engineers partner directly with designers during rapid micro-interaction polish?",
          whyAsk: "Highlights shared obsession with craft and autonomy.",
        },
      ],
      dayOfChecklist: [
        "Test CoderPad / local VS Code pairing environment and TypeScript strict config.",
        "Mute system notifications and close heavy background browser tabs for smooth screen share.",
        "Keep complexity quick-reference handy (IndexedDB cursor batching, RAF scheduling).",
        "Prepare clean edge-case test assertions while coding live.",
      ],
    },
  },
};

const ROUND_LABELS: Record<WarRoomRoundType, string> = {
  RECRUITER_SCREEN: "Recruiter Screen & Narrative Calibration",
  TECHNICAL_CODING: "Live Coding & Practical Algorithms",
  SYSTEM_DESIGN: "System Design & Distributed Architecture",
  HIRING_MANAGER: "Hiring Manager & Behavioral Deep-Dive",
  EXECUTIVE: "Executive / Founder Loop & Culture Alignment",
};

/**
 * Generates a high-density Pre-Interview War Room Briefing Sheet.
 */
export async function generateInterviewWarRoom(
  input: GenerateWarRoomInput
): Promise<InterviewWarRoomBrief> {
  const normalizedCompany = input.company.trim().toLowerCase();
  if (
    WAR_ROOM_PRESETS[normalizedCompany] &&
    (!input.pastBlindSpots || input.pastBlindSpots.length === 0) &&
    !input.jobDescription
  ) {
    const preset = WAR_ROOM_PRESETS[normalizedCompany];
    if (preset.roundType === input.roundType) {
      return preset.brief;
    }
  }

  const candidateName = input.candidateName?.trim() || "Candidate";
  const roundLabel = ROUND_LABELS[input.roundType] || "Technical Interview Round";
  const skillsStr =
    input.candidateSkills && input.candidateSkills.length > 0
      ? input.candidateSkills.slice(0, 8).join(", ")
      : "TypeScript, React, Next.js, Node.js, PostgreSQL, Distributed Systems";

  if (process.env.OPENAI_API_KEY) {
    try {
      const response = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [
          {
            role: "system",
            content: `You are an elite Silicon Valley Interview Coach preparing a candidate 30 minutes before a high-stakes interview round.
Fuse all available signals (Job Description, Candidate Skills, Company Intelligence Tips, and Prior Round Debrief Blind Spots) into a razor-sharp 1-screen War Room Cheat Sheet.

Respond ONLY with valid JSON:
{
  "roundTitle": "string",
  "elevatorPitch60s": "string (110-145 words spoken naturally by candidate)",
  "criticalTechnicalThemes": ["string (4 concrete round-specific technical or rubric focus points)"],
  "blindSpotGuardrails": ["string (2-3 concrete reminders turning prior feedback or common traps into strengths)"],
  "starStories": [
    {
      "title": "string",
      "targetSkill": "string",
      "situation": "string",
      "task": "string",
      "action": "string",
      "result": "string"
    }
  ],
  "reverseQuestions": [
    {
      "question": "string",
      "whyAsk": "string"
    }
  ],
  "dayOfChecklist": ["string (4-5 crisp readiness steps)"]
}`,
          },
          {
            role: "user",
            content: `Company: ${input.company}
Role: ${input.role}
Round Type: ${roundLabel}
Candidate: ${candidateName} — ${input.candidateHeadline || "Senior Software Engineer"}
Candidate Core Skills: ${skillsStr}
Resume Highlights: ${input.resumeStrengths?.slice(0, 5).join("; ") || "End-to-end scalable systems delivery"}
Job Required Skills: ${input.requiredSkills?.slice(0, 10).join(", ") || "Full-stack & distributed systems engineering"}
Prior Round Blind Spots to Fix Today: ${
              input.pastBlindSpots && input.pastBlindSpots.length > 0
                ? input.pastBlindSpots.join(" | ")
                : "None logged yet — enforce strong pacing and proactive failure-mode discussion."
            }
Company Intelligence Tips: ${
              input.dossierTips && input.dossierTips.length > 0
                ? input.dossierTips.slice(0, 5).join(" | ")
                : "Emphasize pragmatic trade-offs, customer metrics, and ownership."
            }
Job Description Excerpt:
${input.jobDescription ? input.jobDescription.slice(0, 1800) : "Not provided"}`,
          },
        ],
        response_format: { type: "json_object" },
        temperature: 0.3,
      });

      const content = response.choices[0]?.message?.content;
      if (content) {
        return JSON.parse(content) as InterviewWarRoomBrief;
      }
    } catch (error) {
      console.warn("OpenAI war room generation failed, falling back to heuristic synthesizer:", error);
    }
  }

  return generateHeuristicWarRoomBrief(input, roundLabel, skillsStr);
}

function generateHeuristicWarRoomBrief(
  input: GenerateWarRoomInput,
  roundLabel: string,
  skillsStr: string
): InterviewWarRoomBrief {
  const { company, role, roundType, requiredSkills, pastBlindSpots } = input;
  const topReq =
    requiredSkills && requiredSkills.length > 0
      ? requiredSkills.slice(0, 4).join(", ")
      : skillsStr;

  const blindSpotGuardrails =
    pastBlindSpots && pastBlindSpots.length > 0
      ? pastBlindSpots.map((b) => `Guardrail from prior debrief: ${b}`)
      : [
          "Reserve the final 6–8 minutes explicitly for reverse-interview questions and trade-off summaries.",
          "State assumptions, latency/throughput targets, and failure recovery modes upfront before deep-diving.",
        ];

  const themeMap: Record<WarRoomRoundType, string[]> = {
    RECRUITER_SCREEN: [
      `Crisp narrative linking your past ${skillsStr} impact directly to ${company}'s ${role} mission.`,
      `Clear answer to "Why ${company}, and why now?" anchored in product & engineering scale.`,
      "Aligned compensation band framing (anchor on market Total Comp without boxing yourself early).",
      "Clear timeline transparency regarding other active processes.",
    ],
    TECHNICAL_CODING: [
      `Clean, idiomatic implementation focusing on readability, modular helpers, and ${topReq}.`,
      "Clarify input constraints, edge cases (nulls, duplicates, scale), and Big-O trade-offs before typing.",
      "Proactively trace through dry-run test cases out loud to catch off-by-one or concurrency bugs.",
      "Communicate continuously—treat the live session like collaborative engineering pairing.",
    ],
    SYSTEM_DESIGN: [
      `End-to-end architecture tailored to ${company}: API contracts, data schema, caching & partitioning.`,
      "Quantify bottlenecks cleanly (RPS, storage growth, p99 latency SLAs) before choosing storage engines.",
      "Highlight idempotency, rate limiting, backpressure queues, and single-point-of-failure mitigation.",
      `Map design trade-offs directly to ${topReq} operational simplicity.`,
    ],
    HIRING_MANAGER: [
      "Deep STAR stories proving ownership, technical judgment under ambiguity, and measurable business ROI.",
      "Candid articulation of a past technical mistake or conflict resolved via empirical data.",
      `Demonstrating cross-functional alignment across product, design, and infra for ${company}.`,
      "Forward-looking 90-day curiosity about the team's highest-leverage bottlenecks.",
    ],
    EXECUTIVE: [
      `Long-term strategic alignment with ${company}'s market moat, engineering culture, and product roadmap.`,
      "Staff+ leverage principles: multiplying team velocity, RFC mentorship, and pragmatic risk management.",
      "Authentic cultural values story demonstrating humility, curiosity, and high agency.",
      "Thoughtful founder/exec reverse questions on 12-month technical bets.",
    ],
  };

  return {
    roundTitle: `${company} — ${roundLabel}`,
    elevatorPitch60s: `I'm a product-minded engineer specializing in ${skillsStr}, focused on translating complex technical bottlenecks into fast, reliable user experiences. Over my recent projects I've architected high-throughput APIs, resilient relational data models, and low-latency full-stack workflows that measurably improved latency and team shipping speed. What excites me most about ${company}'s ${role} opening is the chance to apply my experience in ${topReq} directly to high-leverage challenges at scale.`,
    criticalTechnicalThemes: themeMap[roundType] || themeMap.SYSTEM_DESIGN,
    blindSpotGuardrails,
    starStories: [
      {
        title: `Scaling Critical Path Latency & Reliability`,
        targetSkill: requiredSkills?.[0] || "Systems Performance",
        situation: "Core production workflow suffered p95 latency spikes and occasional timeout failures under burst traffic.",
        task: "Diagnose root bottlenecks and stabilize reliability without disrupting ongoing feature releases.",
        action: `Profiled database query locks, introduced targeted caching/indexing and idempotent background processing using ${skillsStr.split(",")[0]?.trim() || "TypeScript"}.`,
        result: "Cut p95 response latency by >55% and eliminated timeout errors across peak load.",
      },
      {
        title: `Driving Consensus on Complex Architecture Trade-Offs`,
        targetSkill: "Technical Leadership & Collaboration",
        situation: "Team was split between introducing heavy new infrastructure vs evolving the existing modular boundary.",
        task: "Unblock engineering alignment quickly using objective production metrics.",
        action: "Built a focused 48-hour benchmark prototype comparing operational overhead, tail latency, and dev velocity.",
        result: "Aligned all stakeholders around the simpler, faster path and delivered 4 weeks ahead of target.",
      },
      {
        title: `End-to-End Delivery Under Ambiguous Product Scope`,
        targetSkill: "High Ownership Execution",
        situation: "New strategic customer capability launched with open-ended specs and tight delivery window.",
        task: "Define clean technical contracts and ship production-hardened MVP with observability.",
        action: "Scoped phased milestones, collaborated directly with stakeholders on edge cases, and shipped instrumented rollout.",
        result: "Achieved smooth zero-incident launch and rapid customer adoption.",
      },
    ],
    reverseQuestions: [
      {
        question: `What is the hardest technical or scaling bottleneck the ${role} squad expects to tackle over the next two quarters?`,
        whyAsk: "Uncovers real immediate priorities so you can position your strengths directly against them.",
      },
      {
        question: `When engineers look back after their first 6 months at ${company}, what separates high performers on this team?`,
        whyAsk: "Signals strong outcome-orientation and teaches you the team's unwritten rubric.",
      },
      {
        question: "How does the team balance shipping product velocity with paying down architectural tech debt?",
        whyAsk: "Tests engineering health and shows pragmatic Staff-level judgment.",
      },
    ],
    dayOfChecklist: [
      "Verify audio, webcam framing, and silent notification mode 10 minutes prior.",
      `Re-read ${company}'s job requirements (${topReq}) and keep your elevator pitch handy.`,
      "Open a clean whiteboard/scratchpad window if expecting live design or coding.",
      "Keep your Proof-of-Work portfolio link ready to share if relevant.",
    ],
  };
}
