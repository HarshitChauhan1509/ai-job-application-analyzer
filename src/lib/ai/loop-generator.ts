/**
 * AI Interview Loop & Panel Strategist Engine
 *
 * Parses multi-round recruiter schedules into interviewer-by-interviewer battle plans,
 * prevents STAR story collision across panel members using saved BehavioralStory items,
 * and synthesizes persona-calibrated rubrics, probes, reverse questions, and red-flag traps.
 */

import { openai } from "./client";

export type LoopStage =
  | "PHONE_LOOP"
  | "TECHNICAL_LOOP"
  | "ONSITE_FINAL"
  | "EXECUTIVE_PANEL";

export const LOOP_STAGES: {
  value: LoopStage;
  label: string;
  description: string;
}[] = [
  {
    value: "PHONE_LOOP",
    label: "Split Screen Loop",
    description: "2-round technical + HM calibration split",
  },
  {
    value: "TECHNICAL_LOOP",
    label: "Technical Deep-Dive",
    description: "Coding, architecture & bug-triage panel",
  },
  {
    value: "ONSITE_FINAL",
    label: "Full Onsite Loop",
    description: "4-5 round cross-functional final panel",
  },
  {
    value: "EXECUTIVE_PANEL",
    label: "Executive / VP Loop",
    description: "Scope, strategy & leadership bar raiser",
  },
];

export interface LoopRoundInput {
  interviewerName?: string;
  interviewerRole: string;
  roundTitle: string;
  durationMinutes?: number;
  focusCompetency?: string;
}

export interface InterviewLoopRoundPlan {
  id: string;
  roundOrder: number;
  roundTitle: string;
  interviewerName: string;
  interviewerRole: string;
  durationMinutes: number;
  focusCompetency: string;
  assignedStoryId: string | null;
  assignedStoryTitle: string;
  storySelectionReason: string;
  customPitchAngle: string;
  evaluationRubric: string[];
  likelyProbes: string[];
  reverseQuestions: string[];
  redFlagTrap: string;
}

export interface InterviewLoopStrategy {
  loopOverview: string;
  storyDistributionNote: string;
  panelThemes: string[];
  rounds: InterviewLoopRoundPlan[];
}

export interface LoopSavedStoryCandidate {
  id: string;
  title: string;
  competency: string;
  quantifiedMetric?: string | null;
  result: string;
  staffLevelScore?: number | null;
}

export interface GenerateLoopInput {
  company: string;
  role: string;
  loopStage: LoopStage;
  rawScheduleText?: string;
  roundsInput?: LoopRoundInput[];
  jobDescription?: string;
  dossierCulture?: string;
  savedStories: LoopSavedStoryCandidate[];
}

export interface LoopPreset {
  id: string;
  label: string;
  company: string;
  role: string;
  loopStage: LoopStage;
  rawScheduleText: string;
  strategy: InterviewLoopStrategy;
}

export const LOOP_PRESETS: Record<string, LoopPreset> = {
  stripe_onsite: {
    id: "stripe_onsite",
    label: "Stripe • Staff Payments Loop (4 Rounds)",
    company: "Stripe",
    role: "Staff Backend Engineer - Payments Core",
    loopStage: "ONSITE_FINAL",
    rawScheduleText: `10:00 AM - Alex Chen (Principal Engineer) - Distributed Systems & Ledger Architecture (60m)
11:15 AM - Priya Nair (Engineering Manager, Money Movement) - Execution, Ownership & Incident Leadership (45m)
1:00 PM - Jordan Lee (Group Product Manager) - Cross-Functional Tradeoffs & Ambiguity (45m)
2:00 PM - David Kim (VP of Engineering) - Technical Strategy & Bar Raiser (45m)`,
    strategy: {
      loopOverview:
        "Stripe's Staff onsite calibrates rigorously across architectural correctness under retries, calm operational ownership during financial-impact incidents, and zero-ego partnership with Product. Panelists share written debrief packets directly afterward—every round must surface distinct proof points.",
      storyDistributionNote:
        "Zero-collision story allocation: Principal Engineer receives deep system architecture & latency data; EM receives SEV-1 blast-radius containment; PM receives roadmap friction & consensus negotiation; VP receives multi-quarter platform ambiguity.",
      panelThemes: [
        "Strict correctness & idempotency before premature microservices splitting",
        "Operational rigor: p99 tail latencies, backpressure, and financial reconciliation audits",
        "Influence without authority across compliance, product, and sibling infrastructure teams",
      ],
      rounds: [
        {
          id: "round-1",
          roundOrder: 1,
          roundTitle: "Distributed Systems & Ledger Architecture",
          interviewerName: "Alex Chen",
          interviewerRole: "Principal Engineer",
          durationMinutes: 60,
          focusCompetency: "SCALE_ARCHITECTURE",
          assignedStoryId: null,
          assignedStoryTitle: "Zero-Downtime Event Ledger Re-Architecture (40k TPS)",
          storySelectionReason:
            "Principal ICs probe real failure modes; anchor on immutable append-only invariants and PostgreSQL lock contention mitigation.",
          customPitchAngle:
            "Lead with concrete bottleneck telemetry, write-amplification tradeoffs, and why you kept transactional boundaries in Postgres rather than splitting state prematurely.",
          evaluationRubric: [
            "Can reason cleanly about idempotency keys, outbox patterns, and partial network failures",
            "Quantifies storage/network bounds before selecting queues or sharding keys",
            "Discusses rollback safety and canary verification in live payment traffic",
          ],
          likelyProbes: [
            "What happened if a downstream partner timed out after committing locally?",
            "How did you prevent lock queues during burst traffic retries?",
            "Which alternative design did you reject and why?",
          ],
          reverseQuestions: [
            "Where are the toughest consistency vs. latency compromises in Payments Core right now?",
            "How does the principal group review high-blast-radius RFCs without slowing team velocity?",
          ],
          redFlagTrap:
            "Hand-waving 'eventual consistency' on money movement flows or jumping to Kafka without justifying ordering and replay invariants.",
        },
        {
          id: "round-2",
          roundOrder: 2,
          roundTitle: "Execution, Ownership & Incident Leadership",
          interviewerName: "Priya Nair",
          interviewerRole: "Engineering Manager, Money Movement",
          durationMinutes: 45,
          focusCompetency: "INCIDENT_CRISIS",
          assignedStoryId: null,
          assignedStoryTitle: "Black Friday Payment Gateway Retry Storm Mitigation",
          storySelectionReason:
            "Engineering Managers evaluate calm incident command, stakeholder comms, and systemic post-incident guardrails.",
          customPitchAngle:
            "Highlight how you isolated the thundering-herd root cause in 12 minutes, halted cascading failures, and shipped automated load-shedding rules permanently.",
          evaluationRubric: [
            "Takes direct accountability without blaming upstream dependencies or junior teammates",
            "Demonstrates structured incident triage and executive-ready status updates",
            "Converts firefighting wins into lasting SLO alerts and automated circuit breakers",
          ],
          likelyProbes: [
            "How did you communicate customer impact to leadership while telemetry was still noisy?",
            "What engineering process failed that allowed the retry storm into production?",
          ],
          reverseQuestions: [
            "How do your teams balance feature roadmap commitments against reliability and tech-debt paydown?",
            "What distinguished the strongest Staff partner you've worked with on Money Movement?",
          ],
          redFlagTrap:
            "Framing heroics ('I stayed up 36 hours fixing it') instead of systemic blast-radius reduction and blameless postmortems.",
        },
        {
          id: "round-3",
          roundOrder: 3,
          roundTitle: "Cross-Functional Tradeoffs & Ambiguity",
          interviewerName: "Jordan Lee",
          interviewerRole: "Group Product Manager",
          durationMinutes: 45,
          focusCompetency: "CONFLICT_INFLUENCE",
          assignedStoryId: null,
          assignedStoryTitle: "Resolving Monorepo vs. Microservice Platform Friction",
          storySelectionReason:
            "PMs test whether you unblock business launches with pragmatic scoping rather than purist technical vetoes.",
          customPitchAngle:
            "Show how you reframed an engineering vs. product stalemate around SLA data and delivered a phased compromise that hit launch SLA early.",
          evaluationRubric: [
            "Translates backend constraints into user trust, latency, and conversion metrics",
            "Proactively proposes smaller high-leverage milestones rather than saying 'no'",
          ],
          likelyProbes: [
            "Tell me about a time you disagreed with a PM on launch scope and had to align quickly.",
            "How do you decide when reliability debt truly blocks a commercial release?",
          ],
          reverseQuestions: [
            "Where is merchant demand pulling product faster than current platform primitives comfortably support?",
            "How early do Staff ICs co-author PRDs with Product in your squad?",
          ],
          redFlagTrap:
            "Sounding adversarial toward Product timelines or speaking only in internal infra jargon disconnected from merchant impact.",
        },
        {
          id: "round-4",
          roundOrder: 4,
          roundTitle: "Technical Strategy & Bar Raiser",
          interviewerName: "David Kim",
          interviewerRole: "VP of Engineering",
          durationMinutes: 45,
          focusCompetency: "AMBIGUITY",
          assignedStoryId: null,
          assignedStoryTitle: "Bootstrapping AI Compliance Engine from Zero Spec",
          storySelectionReason:
            "VPs want org-wide scope: aligning legal, infra, and execs under high ambiguity and building leverage across multiple teams.",
          customPitchAngle:
            "Emphasize how you turned a vague board-level mandate into clear 30-day validation gates, unblocked regulatory sign-off, and created a reusable platform.",
          evaluationRubric: [
            "Multi-quarter strategic judgment: knows what NOT to build first",
            "Elevates adjacent teams through RFC standards, hiring bar, and mentorship",
          ],
          likelyProbes: [
            "What technical bet did you champion that failed or had to be reversed within 6 months?",
            "How do you multiply the output of 4–5 senior engineers without becoming a review bottleneck?",
          ],
          reverseQuestions: [
            "If this Staff role outperforms expectations in 12 months, what inflection point changed for the org?",
            "What architectural bottleneck across engineering keeps you most focused heading into next year?",
          ],
          redFlagTrap:
            "Goes too deep into low-level code trivia with a VP instead of articulating org leverage, risk framing, and hiring/mentorship impact.",
        },
      ],
    },
  },
  linear_final: {
    id: "linear_final",
    label: "Linear • Product Engineer Loop (4 Rounds)",
    company: "Linear",
    role: "Senior Product Engineer - Sync Engine",
    loopStage: "ONSITE_FINAL",
    rawScheduleText: `9:30 AM - Sofia Lindqvist (Founding Product Engineer) - Local-First Craft & Sync Architecture (60m)
10:45 AM - Marcus Vance (Design Lead) - UI Polish, Keyboard Flows & Product Taste (45m)
1:00 PM - Elena Rostova (Staff Infrastructure Engineer) - Edge Persistence & Perf Debugging (45m)
2:00 PM - Karri Saarinen Style Bar Raiser (Co-Founder / Head of Eng) - Autonomy & Engineering Craft (45m)`,
    strategy: {
      loopOverview:
        "Linear's panel rewards rare product taste paired with deep client/sync systems mastery. Interviewers reject bloat, over-process, and slow UX—every story should prove obsession with speed (<50ms interactions), crisp code, and autonomous ownership.",
      storyDistributionNote:
        "Each interviewer focuses on a distinct craft axis: client architecture, visual/interaction polish, debugging tough production bottlenecks, and high-autonomy shipping without heavyweight PM handholding.",
      panelThemes: [
        "Sub-50ms perceived responsiveness via optimistic state and IndexedDB/SQLite sync",
        "High-trust autonomous execution without heavy Jira ceremonies",
        "Design engineering empathy: micro-interactions, shortcuts, zero visual jitter",
      ],
      rounds: [
        {
          id: "round-1",
          roundOrder: 1,
          roundTitle: "Local-First Craft & Sync Architecture",
          interviewerName: "Sofia Lindqvist",
          interviewerRole: "Founding Product Engineer",
          durationMinutes: 60,
          focusCompetency: "SCALE_ARCHITECTURE",
          assignedStoryId: null,
          assignedStoryTitle: "Zero-Jank Optimistic Sync Queue & Partial Hydration",
          storySelectionReason:
            "Founding engineers check how deeply you understand local cache invalidation, delta sync, and conflict resolution.",
          customPitchAngle:
            "Walk directly through memory bounds, delta serialization tradeoffs, and deterministic mutation rollbacks.",
          evaluationRubric: [
            "Deep fluency in optimistic UI reconciliation and conflict ordering",
            "Pragmatic simplicity over heavy third-party state frameworks",
          ],
          likelyProbes: [
            "How do you handle schema migrations on thousands of stale offline tabs?",
            "Where does IndexedDB latency surprise engineers at 100k+ records?",
          ],
          reverseQuestions: [
            "Which parts of the sync graph currently give the client team the hardest edge cases?",
            "How do you keep client bundle size disciplined as workspace features expand?",
          ],
          redFlagTrap:
            "Assuming network round-trips on user interactions instead of local-first optimistic updates.",
        },
        {
          id: "round-2",
          roundOrder: 2,
          roundTitle: "UI Polish, Keyboard Flows & Product Taste",
          interviewerName: "Marcus Vance",
          interviewerRole: "Design Lead",
          durationMinutes: 45,
          focusCompetency: "CONFLICT_INFLUENCE",
          assignedStoryId: null,
          assignedStoryTitle: "Co-Designing Keyboard-First Command Workflow Under Tight Constraints",
          storySelectionReason:
            "Designers want engineers who notice misaligned pixels, propose simpler UX flows, and treat polish as core functionality.",
          customPitchAngle:
            "Showcase a collaboration where your prototype improved interaction speed and eliminated 2 unnecessary modal steps.",
          evaluationRubric: [
            "Sweats spacing, focus rings, keyboard accessibility, and spring physics",
            "Contributes product ideas rather than passively waiting for Figma handoffs",
          ],
          likelyProbes: [
            "Tell me about a time you pushed back on a design because interaction feel suffered.",
            "What makes a developer tool feel 'fast' beyond Lighthouse metrics?",
          ],
          reverseQuestions: [
            "How tight is the prototype-to-production feedback loop between design and product engineering?",
            "Where do you think the hardest UX complexity lies as Linear serves larger orgs?",
          ],
          redFlagTrap:
            "Treating UI polish as 'icing on top later' or blindly asking for pixel specs for trivial states.",
        },
        {
          id: "round-3",
          roundOrder: 3,
          roundTitle: "Edge Persistence & Perf Debugging",
          interviewerName: "Elena Rostova",
          interviewerRole: "Staff Infrastructure Engineer",
          durationMinutes: 45,
          focusCompetency: "INCIDENT_CRISIS",
          assignedStoryId: null,
          assignedStoryTitle: "Eliminating P99 GraphQL & Worker Cold-Start Contention",
          storySelectionReason:
            "Infra peers evaluate systematic profiling with flamegraphs rather than guesswork.",
          customPitchAngle:
            "Share exact profiling steps, reproduction harness, and measurable p99 drop.",
          evaluationRubric: [
            "Data-driven root cause analysis under concurrency",
            "Clean shutdown paths and observability discipline",
          ],
          likelyProbes: [
            "Walk me through the hardest Heisenbug you tracked down in production.",
          ],
          reverseQuestions: [
            "How is production telemetry structured so product engineers see sync regressions immediately?",
          ],
          redFlagTrap:
            "Restarting services or adding caching layers before reproducing the underlying contention.",
        },
        {
          id: "round-4",
          roundOrder: 4,
          roundTitle: "Autonomy & Engineering Craft",
          interviewerName: "Head of Engineering",
          interviewerRole: "Co-Founder / Engineering Lead",
          durationMinutes: 45,
          focusCompetency: "OWNERSHIP",
          assignedStoryId: null,
          assignedStoryTitle: "Owning End-to-End Customer Workflow from Problem Discovery to GA",
          storySelectionReason:
            "Linear hires 'managers of one' who ship directly with customers without middle layers.",
          customPitchAngle:
            "Demonstrate direct customer interviews, crisp written proposals, and shipping fast iterations solo or in 2-person pods.",
          evaluationRubric: [
            "High agency, zero handholding, sharp product intuition",
            "Strong taste for what belongs in core vs noise to reject",
          ],
          likelyProbes: [
            "How do you decide what NOT to build when enterprise customers ask for complex toggles?",
          ],
          reverseQuestions: [
            "How do you preserve speed and high craft bar as engineering headcount grows?",
          ],
          redFlagTrap:
            "Needing multi-week sprint rituals, heavy ticket triage, or dedicated PM specs to stay productive.",
        },
      ],
    },
  },
  ai_founding: {
    id: "ai_founding",
    label: "Series A AI • Founding Engineer Loop (3 Rounds)",
    company: "Anthropic-Ecosystem / AI Startup",
    role: "Founding Fullstack & AI Systems Engineer",
    loopStage: "TECHNICAL_LOOP",
    rawScheduleText: `10:00 AM - Samira Kapoor (CTO / Co-Founder) - Agent Architecture & Eval Harnesses (60m)
11:15 AM - Lucas Meyer (Founding Product Lead) - 0-to-1 Customer Velocity & Iteration (45m)
1:00 PM - Noah Brooks (CEO / Co-Founder) - Ownership, Grit & Founding Mindset (45m)`,
    strategy: {
      loopOverview:
        "Founding loops test speed with production discipline: can you ship an AI workflow end-to-end in 48 hours AND guard against hallucination/latency regressions via deterministic evals?",
      storyDistributionNote:
        "Three complementary proof arcs: LLM evals & reliability engineering (CTO), rapid customer-driven pivoting (Product), and existential resilience/ownership under zero playbook (CEO).",
      panelThemes: [
        "Eval-driven AI engineering: measuring accuracy, latency, and token cost objectively",
        "Customer urgency: turning design-partner pain into shipped features inside 72 hours",
        "Generalist ownership across Postgres, Next.js streaming, queues, and prompt pipelines",
      ],
      rounds: [
        {
          id: "round-1",
          roundOrder: 1,
          roundTitle: "Agent Architecture & Eval Harnesses",
          interviewerName: "Samira Kapoor",
          interviewerRole: "CTO / Co-Founder",
          durationMinutes: 60,
          focusCompetency: "SCALE_ARCHITECTURE",
          assignedStoryId: null,
          assignedStoryTitle: "Production AI Pipeline Guardrails & Cost/Latency Routing",
          storySelectionReason:
            "CTO wants evidence you move beyond fragile prompt wrappers into observable, testable systems.",
          customPitchAngle:
            "Highlight structured JSON validation, model-tier routing, and regression eval suites gating deploys.",
          evaluationRubric: [
            "Treats prompts/models as probabilistic subsystems needing fallback & tracing",
            "Pragmatic infrastructure without premature K8s complexity",
          ],
          likelyProbes: [
            "How do you prevent prompt regressions from quietly breaking edge customers?",
            "When do you drop from frontier models to smaller models or deterministic rules?",
          ],
          reverseQuestions: [
            "What eval failure mode is most costly for your paying customers right now?",
            "Where are token latency budgets tightest in your core agent loop?",
          ],
          redFlagTrap:
            "Over-engineering vector stores or multi-agent swarms before nailing single-pass context retrieval and evals.",
        },
        {
          id: "round-2",
          roundOrder: 2,
          roundTitle: "0-to-1 Customer Velocity & Iteration",
          interviewerName: "Lucas Meyer",
          interviewerRole: "Founding Product Lead",
          durationMinutes: 45,
          focusCompetency: "AMBIGUITY",
          assignedStoryId: null,
          assignedStoryTitle: "Shipping Production Customer Copilot from Raw Call Recordings in 10 Days",
          storySelectionReason:
            "Early-stage startups survive on talking directly to customers and trimming bloated scopes.",
          customPitchAngle:
            "Explain how you validated demand with ugly prototypes in 48h before investing in durable schema/UI.",
          evaluationRubric: [
            "High urgency, direct user empathy, comfort with shifting specs",
            "Ships slice-by-slice into production safely",
          ],
          likelyProbes: [
            "Tell me about a feature you built that customers ignored—and how quickly you pivoted.",
          ],
          reverseQuestions: [
            "How closely do founding engineers join live customer onboarding calls here?",
          ],
          redFlagTrap:
            "Waiting for finalized design systems or thorough QA teams before shipping early customer workflows.",
        },
        {
          id: "round-3",
          roundOrder: 3,
          roundTitle: "Ownership, Grit & Founding Mindset",
          interviewerName: "Noah Brooks",
          interviewerRole: "CEO / Co-Founder",
          durationMinutes: 45,
          focusCompetency: "FAILURE_GROWTH",
          assignedStoryId: null,
          assignedStoryTitle: "Recovering from a Key Launch Miss & Rebuilding Customer Trust",
          storySelectionReason:
            "Founders hire teammates who stay steady when deals slip or prod breaks on launch morning.",
          customPitchAngle:
            "Be candid about what you misjudged, how fast you owned it with stakeholders, and the concrete shift in how you operate today.",
          evaluationRubric: [
            "Low ego, extreme accountability, mission conviction",
            "Stamina and judgment across ambiguous tradeoffs",
          ],
          likelyProbes: [
            "Why leave a comfortable Big Tech or predictable role for early-stage ambiguity now?",
          ],
          reverseQuestions: [
            "What milestone separates Seed-stage hustle from winning the category in 18 months?",
          ],
          redFlagTrap:
            "Framing startup equity purely as lottery upside without passion for the customer problem.",
        },
      ],
    },
  },
};

function inferCompetencyFromRole(role: string, title: string): string {
  const combined = `${role} ${title}`.toLowerCase();
  if (
    combined.includes("system") ||
    combined.includes("architect") ||
    combined.includes("principal") ||
    combined.includes("infra") ||
    combined.includes("scale")
  ) {
    return "SCALE_ARCHITECTURE";
  }
  if (
    combined.includes("incident") ||
    combined.includes("debug") ||
    combined.includes("reliability") ||
    combined.includes("sre") ||
    combined.includes("ops")
  ) {
    return "INCIDENT_CRISIS";
  }
  if (
    combined.includes("pm") ||
    combined.includes("product") ||
    combined.includes("design") ||
    combined.includes("cross") ||
    combined.includes("partner")
  ) {
    return "CONFLICT_INFLUENCE";
  }
  if (
    combined.includes("vp") ||
    combined.includes("cto") ||
    combined.includes("ceo") ||
    combined.includes("founder") ||
    combined.includes("exec") ||
    combined.includes("strategy")
  ) {
    return "AMBIGUITY";
  }
  if (
    combined.includes("mentor") ||
    combined.includes("coach") ||
    combined.includes("manager") ||
    combined.includes("em") ||
    combined.includes("lead")
  ) {
    return "MENTORSHIP";
  }
  if (combined.includes("failure") || combined.includes("bar raiser")) {
    return "FAILURE_GROWTH";
  }
  return "OWNERSHIP";
}

/**
 * Parses a pasted recruiter email or calendar itinerary into structured interviewer rounds.
 */
export function parseScheduleLinesToRounds(rawScheduleText?: string): LoopRoundInput[] {
  const text = (rawScheduleText || "").trim();
  if (!text) {
    return [
      {
        interviewerName: "Panel Lead",
        interviewerRole: "Staff Software Engineer",
        roundTitle: "System Design & Architecture",
        durationMinutes: 60,
        focusCompetency: "SCALE_ARCHITECTURE",
      },
      {
        interviewerName: "Engineering Manager",
        interviewerRole: "Engineering Manager",
        roundTitle: "Behavioral Leadership & Ownership",
        durationMinutes: 45,
        focusCompetency: "OWNERSHIP",
      },
      {
        interviewerName: "Product Partner",
        interviewerRole: "Senior Product Manager",
        roundTitle: "Cross-Functional Alignment",
        durationMinutes: 45,
        focusCompetency: "CONFLICT_INFLUENCE",
      },
      {
        interviewerName: "Director / VP",
        interviewerRole: "VP of Engineering",
        roundTitle: "Executive Vision & Bar Raiser",
        durationMinutes: 45,
        focusCompetency: "AMBIGUITY",
      },
    ];
  }

  const lines = text
    .split(/\r?\n/)
    .map((line) => line.replace(/^[-*•\d.)]+\s*/, "").trim())
    .filter((line) => line.length >= 6);

  const parsed: LoopRoundInput[] = [];
  for (const line of lines.slice(0, 7)) {
    // Strip leading time block such as "10:00 AM -" or "14:00 -"
    const cleaned = line.replace(/^\d{1,2}(:\d{2})?\s*(am|pm)?\s*[-–|:]\s*/i, "").trim();
    const durationMatch = cleaned.match(/(\d{2,3})\s*(m|min|mins|minutes)\b/i);
    const durationMinutes = durationMatch ? Number(durationMatch[1]) : 45;
    const withoutDuration = cleaned.replace(/\(\s*\d{2,3}\s*(m|min|mins|minutes)\s*\)/gi, "").trim();

    // Extract optional role in parentheses: "Alex Chen (Principal Engineer) - System Design"
    const parenMatch = withoutDuration.match(/^([^(–-]+?)\s*\(([^)]+)\)\s*(?:[-–:]\s*(.+))?$/);
    if (parenMatch) {
      const interviewerName = parenMatch[1].trim();
      const interviewerRole = parenMatch[2].trim();
      const roundTitle = (parenMatch[3] || `${interviewerRole} Discussion`).trim();
      parsed.push({
        interviewerName,
        interviewerRole,
        roundTitle,
        durationMinutes,
        focusCompetency: inferCompetencyFromRole(interviewerRole, roundTitle),
      });
      continue;
    }

    const parts = withoutDuration.split(/\s*[-–|:]\s*/).filter(Boolean);
    if (parts.length >= 2) {
      const interviewerName = parts[0].trim();
      const interviewerRole = parts.length >= 3 ? parts[1].trim() : parts[0].trim();
      const roundTitle = parts[parts.length - 1].trim();
      parsed.push({
        interviewerName,
        interviewerRole,
        roundTitle,
        durationMinutes,
        focusCompetency: inferCompetencyFromRole(interviewerRole, roundTitle),
      });
    } else {
      parsed.push({
        interviewerName: `Interviewer ${parsed.length + 1}`,
        interviewerRole: withoutDuration.slice(0, 48),
        roundTitle: withoutDuration,
        durationMinutes,
        focusCompetency: inferCompetencyFromRole(withoutDuration, withoutDuration),
      });
    }
  }

  return parsed.length > 0 ? parsed : parseScheduleLinesToRounds("");
}

function selectUniqueStoryForRound(
  focusCompetency: string,
  savedStories: LoopSavedStoryCandidate[],
  usedStoryIds: Set<string>
): LoopSavedStoryCandidate | null {
  if (savedStories.length === 0) return null;
  const unused = savedStories.filter((s) => !usedStoryIds.has(s.id));
  const pool = unused.length > 0 ? unused : savedStories;

  const exactMatch = pool.find((s) => s.competency === focusCompetency);
  const chosen = exactMatch || pool[0];
  usedStoryIds.add(chosen.id);
  return chosen;
}

function buildHeuristicLoopStrategy(
  input: GenerateLoopInput,
  roundsInput: LoopRoundInput[]
): InterviewLoopStrategy {
  const usedStoryIds = new Set<string>();
  const rounds: InterviewLoopRoundPlan[] = roundsInput.map((r, idx) => {
    const focus = r.focusCompetency || inferCompetencyFromRole(r.interviewerRole, r.roundTitle);
    const matchedStory = selectUniqueStoryForRound(focus, input.savedStories, usedStoryIds);
    const roleLower = r.interviewerRole.toLowerCase();

    const isExec =
      roleLower.includes("vp") ||
      roleLower.includes("cto") ||
      roleLower.includes("ceo") ||
      roleLower.includes("director") ||
      roleLower.includes("founder");
    const isPM = roleLower.includes("product") || roleLower.includes("pm") || roleLower.includes("design");

    return {
      id: `round-${idx + 1}`,
      roundOrder: idx + 1,
      roundTitle: r.roundTitle,
      interviewerName: r.interviewerName || `Panelist ${idx + 1}`,
      interviewerRole: r.interviewerRole,
      durationMinutes: r.durationMinutes || 45,
      focusCompetency: focus,
      assignedStoryId: matchedStory ? matchedStory.id : null,
      assignedStoryTitle: matchedStory
        ? matchedStory.title
        : `${focus.replace(/_/g, " ")} Deep-Dive Case Study`,
      storySelectionReason: matchedStory
        ? `Unique vault match (${matchedStory.competency.replace(/_/g, " ")}) — reserved exclusively for ${r.interviewerName || r.interviewerRole} so no debrief repeats occur.`
        : `No unused saved STAR story matched ${focus.replace(/_/g, " ")}; frame a distinct quantifiable project for this persona.`,
      customPitchAngle: matchedStory
        ? `Anchor on outcome (${matchedStory.quantifiedMetric || matchedStory.result.slice(0, 90)}) calibrated specifically for a ${r.interviewerRole}.`
        : `Open with a 90-second executive summary tying your architecture/leadership decisions directly to ${input.company}'s ${input.role} bar.`,
      evaluationRubric: isExec
        ? [
            "Org-level technical judgment and multi-quarter sequencing tradeoffs",
            "Cross-team influence, hiring bar awareness, and low-ego ownership",
            "Clarity distilling messy technical risk for leadership",
          ]
        : isPM
          ? [
              "Translating system constraints into customer latency, trust, and shipping scope",
              "Constructive alignment during roadmap contention without defensive silos",
              "Pragmatic MVP slicing under firm launch commitments",
            ]
          : [
              "First-principles failure mode analysis, invariants, and observability depth",
              "Concrete decision ownership with before/after telemetry metrics",
              "Clean tradeoff articulation vs. premature over-engineering",
            ],
      likelyProbes: [
        `Looking back at this ${r.roundTitle} effort, which assumption proved wrong after launch?`,
        `How would you adapt this approach given ${input.company}'s scale and reliability bar?`,
      ],
      reverseQuestions: [
        `As ${r.interviewerRole}, what differentiates a good engineer from an exceptional one on this loop within their first 6 months?`,
        `What is the biggest bottleneck facing your team adjacent to ${r.roundTitle.toLowerCase()} right now?`,
      ],
      redFlagTrap: isExec
        ? "Diving into syntax trivia or local implementation details instead of org leverage, prioritization, and strategic risks."
        : isPM
          ? "Speaking in pure backend jargon or blaming Product scope changes without proposing phased technical options."
          : "Using vague 'we built' framing instead of clearly owning architectural tradeoffs and exact production metrics.",
    };
  });

  return {
    loopOverview: `${input.company} (${input.role}) — ${rounds.length}-round ${input.loopStage.replace(/_/g, " ").toLowerCase()} calibrated for zero narrative overlap across panelists.`,
    storyDistributionNote:
      input.savedStories.length > 0
        ? `Distributed ${Math.min(rounds.length, input.savedStories.length)} distinct stories from your STAR Story Bank across ${rounds.length} rounds to eliminate panel debrief collisions.`
        : `Your STAR Story Bank is currently empty—add 3-4 stories in /coach/stories to auto-bind exact scripts into each interviewer slot.`,
    panelThemes: [
      `Consistent ${input.role} signal across technical depth, cross-team alignment, and calm ownership`,
      "No repeated anecdotes across rounds—each panelist sees a fresh competency dimension",
      "Sharp, role-calibrated reverse questions prepared for every panel slot",
    ],
    rounds,
  };
}

/**
 * Generates a full interviewer-by-interviewer battle strategy with STAR story collision avoidance.
 */
export async function generateInterviewLoopStrategy(
  input: GenerateLoopInput
): Promise<InterviewLoopStrategy> {
  const roundsInput =
    input.roundsInput && input.roundsInput.length > 0
      ? input.roundsInput
      : parseScheduleLinesToRounds(input.rawScheduleText);

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey || apiKey === "dummy-key-for-build") {
    return buildHeuristicLoopStrategy(input, roundsInput);
  }

  try {
    const prompt = `You are a Staff-level Engineering Interview Loop Strategist helping a candidate prepare for a multi-round interview panel at ${input.company} for ${input.role} (Stage: ${input.loopStage}).

Parsed Panel Rounds (${roundsInput.length} rounds):
${roundsInput
  .map(
    (r, idx) =>
      `${idx + 1}. ${r.roundTitle} | Interviewer: ${r.interviewerName || "Panelist"} (${r.interviewerRole}) | Duration: ${r.durationMinutes || 45}m | Focus: ${r.focusCompetency || "OWNERSHIP"}`
  )
  .join("\n")}

Candidate's Saved STAR Story Bank (${input.savedStories.length} stories):
${
  input.savedStories.length > 0
    ? input.savedStories
        .map(
          (s) =>
            `- ID: ${s.id} | Title: "${s.title}" | Competency: ${s.competency} | Metric: ${s.quantifiedMetric || "N/A"} | Score: ${s.staffLevelScore || 80}/100 | Summary: ${s.result.slice(0, 140)}`
        )
        .join("\n")
    : "No saved STAR stories yet."
}

Job Context:
${input.jobDescription ? input.jobDescription.slice(0, 1000) : "Not provided"}
Company Intelligence Culture:
${input.dossierCulture ? input.dossierCulture.slice(0, 600) : "Not provided"}

CRITICAL ANTI-COLLISION RULE:
Interviewers compare notes in the final debrief. NEVER assign the same saved story ID to two different rounds when distinct saved stories are available. Pick the single strongest matching saved story ID (or null if none fit / vault empty) for each round.

Return strict JSON matching:
{
  "loopOverview": "2-3 sentence executive summary of what this panel is optimizing for",
  "storyDistributionNote": "1-2 sentences explaining how stories were allocated with zero overlap",
  "panelThemes": ["theme 1", "theme 2", "theme 3"],
  "rounds": [
    {
      "id": "round-1",
      "roundOrder": 1,
      "roundTitle": "exact round title",
      "interviewerName": "interviewer name",
      "interviewerRole": "interviewer title/role",
      "durationMinutes": 45,
      "focusCompetency": "OWNERSHIP|CONFLICT_INFLUENCE|AMBIGUITY|INCIDENT_CRISIS|SCALE_ARCHITECTURE|MENTORSHIP|FAILURE_GROWTH",
      "assignedStoryId": "exact story id from list or null",
      "assignedStoryTitle": "exact title of assigned story or recommended bespoke story title",
      "storySelectionReason": "why this story fits this interviewer persona",
      "customPitchAngle": "how to frame the opening 60s for this specific persona",
      "evaluationRubric": ["criterion 1", "criterion 2", "criterion 3"],
      "likelyProbes": ["likely question 1", "likely question 2"],
      "reverseQuestions": ["smart question 1 for this interviewer", "smart question 2"],
      "redFlagTrap": "specific pitfall to avoid with this interviewer role"
    }
  ]
}`;

    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "system",
          content:
            "You are an elite Staff+ executive interview strategist. Always return valid JSON with strictly non-overlapping assignedStoryId assignments across rounds whenever enough stories exist.",
        },
        { role: "user", content: prompt },
      ],
      response_format: { type: "json_object" },
      temperature: 0.4,
    });

    const raw = completion.choices[0]?.message?.content;
    if (!raw) return buildHeuristicLoopStrategy(input, roundsInput);

    const parsed = JSON.parse(raw) as Partial<InterviewLoopStrategy>;
    if (!Array.isArray(parsed.rounds) || parsed.rounds.length === 0) {
      return buildHeuristicLoopStrategy(input, roundsInput);
    }

    const validStoryIds = new Set(input.savedStories.map((s) => s.id));
    const seenAssignedIds = new Set<string>();

    const sanitizedRounds: InterviewLoopRoundPlan[] = parsed.rounds.map((r, idx) => {
      let chosenId: string | null =
        typeof r.assignedStoryId === "string" && validStoryIds.has(r.assignedStoryId)
          ? r.assignedStoryId
          : null;

      // Enforce zero-collision fallback if AI repeated a story ID despite instructions
      if (chosenId && seenAssignedIds.has(chosenId)) {
        const alternative = input.savedStories.find((s) => !seenAssignedIds.has(s.id));
        chosenId = alternative ? alternative.id : null;
      }
      if (chosenId) seenAssignedIds.add(chosenId);

      const matchedObj = chosenId
        ? input.savedStories.find((s) => s.id === chosenId)
        : null;

      return {
        id: r.id || `round-${idx + 1}`,
        roundOrder: typeof r.roundOrder === "number" ? r.roundOrder : idx + 1,
        roundTitle: r.roundTitle || roundsInput[idx]?.roundTitle || `Round ${idx + 1}`,
        interviewerName:
          r.interviewerName || roundsInput[idx]?.interviewerName || `Panelist ${idx + 1}`,
        interviewerRole:
          r.interviewerRole || roundsInput[idx]?.interviewerRole || "Engineering Interviewer",
        durationMinutes:
          typeof r.durationMinutes === "number"
            ? r.durationMinutes
            : roundsInput[idx]?.durationMinutes || 45,
        focusCompetency:
          r.focusCompetency || roundsInput[idx]?.focusCompetency || "OWNERSHIP",
        assignedStoryId: chosenId,
        assignedStoryTitle:
          matchedObj?.title || r.assignedStoryTitle || "Targeted Architecture & Leadership Example",
        storySelectionReason:
          r.storySelectionReason ||
          "Selected to complement earlier rounds without duplicating narrative examples.",
        customPitchAngle:
          r.customPitchAngle ||
          "Lead with concrete system constraints, quantified outcome, and direct decision ownership.",
        evaluationRubric:
          Array.isArray(r.evaluationRubric) && r.evaluationRubric.length > 0
            ? r.evaluationRubric.slice(0, 4)
            : ["Technical rigor and structured decision framing", "Clear personal ownership"],
        likelyProbes:
          Array.isArray(r.likelyProbes) && r.likelyProbes.length > 0
            ? r.likelyProbes.slice(0, 3)
            : ["What alternative designs did you reject and why?"],
        reverseQuestions:
          Array.isArray(r.reverseQuestions) && r.reverseQuestions.length > 0
            ? r.reverseQuestions.slice(0, 3)
            : [`What defines an exceptional first 90 days for this role from your perspective?`],
        redFlagTrap:
          r.redFlagTrap || "Avoid vague team generalizations ('we did X'); own your exact decisions.",
      };
    });

    return {
      loopOverview:
        parsed.loopOverview ||
        `${input.company} (${input.role}) multi-round strategy aligned across your panel.`,
      storyDistributionNote:
        parsed.storyDistributionNote ||
        "Unique STAR stories assigned across rounds to maximize panel breadth.",
      panelThemes:
        Array.isArray(parsed.panelThemes) && parsed.panelThemes.length > 0
          ? parsed.panelThemes.slice(0, 4)
          : ["Clear ownership", "Technical rigor", "Cross-functional impact"],
      rounds: sanitizedRounds,
    };
  } catch (error) {
    console.warn("[loop-generator] Falling back to heuristic loop strategy:", error);
    return buildHeuristicLoopStrategy(input, roundsInput);
  }
}
