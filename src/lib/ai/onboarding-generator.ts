/**
 * AI 30-60-90 Day Onboarding & Strategic Ramp-Up Playbook Generator
 * 
 * Equips candidates for both final Hiring Manager/Executive rounds ("Walk me through your first 90 days")
 * and post-offer Week-1 execution by synthesizing:
 * 1. Executive 90-Day Thesis & Promo-Calibration Objective.
 * 2. Phase-by-phase 30 / 60 / 90 Deliverables with Impact Metrics & Stakeholder Owners.
 * 3. Stakeholder Listening Tour (who to meet in Weeks 1-2 & exact high-leverage questions).
 * 4. 60-Second Executive Interview Script ("My First 90 Days").
 */

import { openai } from "./client";

export type FocusTrackType =
  | "STAFF_ARCHITECT"
  | "SENIOR_IC"
  | "FOUNDING_ENGINEER"
  | "TECH_LEAD_EM";

export interface OnboardingDeliverable {
  id: string;
  title: string;
  impactMetric: string;
  stakeholder: string;
}

export interface OnboardingPhaseBlock {
  windowLabel: string; // "Days 1–30", "Days 31–60", "Days 61–90"
  theme: string;
  successCriteria: string;
  deliverables: OnboardingDeliverable[];
}

export interface StakeholderTourTarget {
  persona: string;
  timing: string;
  listeningGoal: string;
  keyQuestions: string[];
}

export interface OnboardingPlaybook {
  executiveMission: string;
  phases: OnboardingPhaseBlock[];
  stakeholderTour: StakeholderTourTarget[];
  first90DaysInterviewScript: string;
  earlyPitfallsToAvoid: string[];
}

export interface GenerateOnboardingInput {
  company: string;
  role: string;
  focusTrack: FocusTrackType;
  jobDescription?: string;
  techStackHints?: string[];
  candidateName?: string;
}

export const ONBOARDING_PRESETS: Record<
  string,
  {
    company: string;
    role: string;
    focusTrack: FocusTrackType;
    playbook: OnboardingPlaybook;
  }
> = {
  stripe: {
    company: "Stripe",
    role: "Staff Backend Engineer - Payments Core",
    focusTrack: "STAFF_ARCHITECT",
    playbook: {
      executiveMission:
        "Establish deep operational credibility across Payments Core by shadowing live incident rotations in Month 1, authoring a high-consensus reliability RFC in Month 2, and delivering measurable p99 tail-latency and ledger-reconciliation gains across squads by Day 90.",
      phases: [
        {
          windowLabel: "Days 1–30",
          theme: "Codebase Immersion, Production Telemetry & Early PR Credibility",
          successCriteria: "Shipped 3+ non-trivial PRs, shadowed 2 on-call rotations, and completed 8 stakeholder listening chats.",
          deliverables: [
            {
              id: "d30-1",
              title: "Map critical write paths across Ledger Service & Idempotency Gateway",
              impactMetric: "Published updated internal architecture diagram",
              stakeholder: "Principal Engineer Mentor",
            },
            {
              id: "d30-2",
              title: "Shadow secondary on-call triage and ship observability dashboard cleanup",
              impactMetric: "Resolved 2 noisy alerts & documented runbook gaps",
              stakeholder: "Core SRE / Infra Lead",
            },
            {
              id: "d30-3",
              title: "Land first low-risk correctness / edge-case bugfix in settlement retry worker",
              impactMetric: "Zero regression deployment within Week 2",
              stakeholder: "Payments Core Squad",
            },
            {
              id: "d30-4",
              title: "Complete structured 1:1 listening tour across PM, Risk, and Partner Engineering",
              impactMetric: "8 listening notes synthesized into Q2 pain-point map",
              stakeholder: "Cross-Functional Leads",
            },
          ],
        },
        {
          windowLabel: "Days 31–60",
          theme: "Author Consensus Architecture RFC & Own Critical Subsystem",
          successCriteria: "RFC reviewed and approved across sibling teams; milestone 1 of key technical initiative in production.",
          deliverables: [
            {
              id: "d60-1",
              title: "Author RFC on Async Ledger Reconciliation & Dead-Letter Replay Ergonomics",
              impactMetric: "Signed off by Staff/Principal review council",
              stakeholder: "Payments Architecture Group",
            },
            {
              id: "d60-2",
              title: "Drive implementation of adaptive retry backoff with per-partner circuit breakers",
              impactMetric: "35% reduction in retry queue saturation during spikes",
              stakeholder: "Partner Settlement Team",
            },
            {
              id: "d60-3",
              title: "Assume primary on-call rotation ownership and lead 1 post-incident retro",
              impactMetric: "Full autonomous incident commander readiness",
              stakeholder: "Engineering Manager",
            },
            {
              id: "d60-4",
              title: "Mentor 1–2 senior engineers on RFC trade-off framing and load testing",
              impactMetric: "Reusable load-benchmark harness adopted by squad",
              stakeholder: "Senior IC Peers",
            },
          ],
        },
        {
          windowLabel: "Days 61–90",
          theme: "Cross-Team Leverage, Production Rollout & Quarterly Strategy Alignment",
          successCriteria: "Flagship project shipped behind gradual rollout; recognized as trusted technical multiplier.",
          deliverables: [
            {
              id: "d90-1",
              title: "Complete production rollout of RFC Phase 1 across 100% regional settlement traffic",
              impactMetric: "p99 latency reduced by >25ms with 99.995% reconciliation accuracy",
              stakeholder: "Director of Engineering",
            },
            {
              id: "d90-2",
              title: "Co-author Q+1 Technical Roadmap inputs prioritizing systemic tech debt retirement",
              impactMetric: "2 high-ROI reliability bets committed to next quarter OKRs",
              stakeholder: "Product & Engineering Leadership",
            },
            {
              id: "d90-3",
              title: "Run 90-day calibration check-in with Engineering Manager against Staff rubric",
              impactMetric: "Verified trajectory across Scope, Autonomy & Multiplier impact",
              stakeholder: "Engineering Manager",
            },
            {
              id: "d90-4",
              title: "Conduct technical interview calibration shadowing to expand team hiring capacity",
              impactMetric: "Cleared as calibrated System Design interviewer",
              stakeholder: "Recruiting & Hiring Panel",
            },
          ],
        },
      ],
      stakeholderTour: [
        {
          persona: "Direct Engineering Manager",
          timing: "Week 1 (Day 2)",
          listeningGoal: "Align on explicit 90-day expectations and unwritten team norms.",
          keyQuestions: [
            "If we sit down at Day 90, what single outcome makes you say 'hiring you was a slam dunk'?",
            "Which recurring operational headache is quietly stealing squad focus right now?",
          ],
        },
        {
          persona: "Principal / Senior Staff Peer",
          timing: "Week 1–2",
          listeningGoal: "Understand past RFC debates, sacred invariants, and legacy constraints before proposing changes.",
          keyQuestions: [
            "What past architectural decision looks odd on paper today, and what real constraint forced it?",
            "Where does our current testing or staging environment fall short of production traffic reality?",
          ],
        },
        {
          persona: "Product Manager Partner",
          timing: "Week 2",
          listeningGoal: "Map upcoming merchant commitments vs hidden reliability risks.",
          keyQuestions: [
            "Which customer launch over the next 2 quarters carries the highest technical uncertainty?",
            "How do you prefer engineering partners to flag scope vs latency trade-offs early?",
          ],
        },
        {
          persona: "On-Call / SRE Counterpart",
          timing: "Week 2",
          listeningGoal: "Uncover brittle alerts, slow rollbacks, and manual toil.",
          keyQuestions: [
            "Which pager alert wakes engineers up most frequently without clear remediation docs?",
          ],
        },
      ],
      first90DaysInterviewScript:
        "In my first 30 days, I optimize for humility and context: shipping small production PRs within week two, shadowing on-call rotations, and running a listening tour with PM, SRE, and peer Staff engineers to understand legacy constraints before suggesting rewrites. Between Days 31 and 60, I convert those learnings into a consensus RFC targeting the highest-leverage reliability or latency bottleneck and start executing Milestone 1. By Day 90, my goal is to have shipped measurable production impact, cleared primary on-call ownership, and helped shape the next quarter's technical roadmap.",
      earlyPitfallsToAvoid: [
        "Proposing sweeping rewrites in Week 2 before understanding historical incident scars and compliance invariants.",
        "Working in an ivory tower RFC bubble instead of pairing on real squad bugs during Month 1.",
      ],
    },
  },
  linear: {
    company: "Linear",
    role: "Senior Product Engineer - Sync Engine",
    focusTrack: "SENIOR_IC",
    playbook: {
      executiveMission:
        "Master Linear's local-first sync engine and 60fps interaction craft in Month 1, own a high-polish customer workflow end-to-end in Month 2, and measurably lift client responsiveness and workspace scalability by Day 90.",
      phases: [
        {
          windowLabel: "Days 1–30",
          theme: "Sync Store Fluency & Rapid Micro-Craft Wins",
          successCriteria: "Multiple user-visible UI polish PRs shipped and complete trace mastery of optimistic outbox flows.",
          deliverables: [
            {
              id: "l30-1",
              title: "Trace mutation lifecycle from UI action -> IndexedDB -> WebSocket delta rebase",
              impactMetric: "Documented client edge cases & rollback invariants",
              stakeholder: "Sync Engine Lead",
            },
            {
              id: "l30-2",
              title: "Resolve 4–5 customer-reported keyboard navigation or scroll-jank polish tickets",
              impactMetric: "Shipped within first 3 weeks",
              stakeholder: "Product Design Partner",
            },
            {
              id: "l30-3",
              title: "Benchmark client memory & Web Worker indexing on 50k+ issue fixtures",
              impactMetric: "Baseline flamegraph profile captured",
              stakeholder: "Core Frontend Team",
            },
            {
              id: "l30-4",
              title: "Review customer support Slack/feedback channels to internalize user friction",
              impactMetric: "Identified 2 high-impact workflow friction themes",
              stakeholder: "Customer Experience Lead",
            },
          ],
        },
        {
          windowLabel: "Days 31–60",
          theme: "End-to-End Ownership of High-Craft Product Slice",
          successCriteria: "Lead scoping, design pairing, and production rollout of a cohesive feature slice.",
          deliverables: [
            {
              id: "l60-1",
              title: "Partner directly with Designer to prototype & iterate interactive command palette workflows",
              impactMetric: "Sub-16ms frame consistency under rapid keystrokes",
              stakeholder: "Product Designer",
            },
            {
              id: "l60-2",
              title: "Implement offline conflict resilience improvements in Web Worker sync batching",
              impactMetric: "Cut merge CPU overhead by 30% on large workspaces",
              stakeholder: "Sync Team",
            },
            {
              id: "l60-3",
              title: "Write crisp changelog notes & customer demo Loom for release cycle",
              impactMetric: "Zero hotfix rollbacks post-release",
              stakeholder: "Product Lead",
            },
            {
              id: "l60-4",
              title: "Participate in weekly bug triage & bundle-size budget audits",
              impactMetric: "Kept main bundle delta net-neutral",
              stakeholder: "Engineering Peers",
            },
          ],
        },
        {
          windowLabel: "Days 61–90",
          theme: "Performance Multiplier & Autonomous Product Delivery",
          successCriteria: "Running independently with high product taste and fast iteration cadence.",
          deliverables: [
            {
              id: "l90-1",
              title: "Lead architecture & shipping of Q2 flagship local-first capability",
              impactMetric: "Shipped smoothly to 100% of workspaces",
              stakeholder: "Co-founder / Eng Lead",
            },
            {
              id: "l90-2",
              title: "Introduce automated Playwright frame-budget regression benchmark in CI",
              impactMetric: "Guards 60fps interaction invariant automatically",
              stakeholder: "Core Infrastructure",
            },
            {
              id: "l90-3",
              title: "Synthesize 90-day retrospective & pitch top 2 Q3 craft/speed bets",
              impactMetric: "Aligned with product roadmap priorities",
              stakeholder: "Product & Design",
            },
            {
              id: "l90-4",
              title: "Support engineering hiring reviews & live pairing candidate loops",
              impactMetric: "Calibrated across frontend craft rubric",
              stakeholder: "Hiring Team",
            },
          ],
        },
      ],
      stakeholderTour: [
        {
          persona: "Co-founder / Engineering Lead",
          timing: "Week 1",
          listeningGoal: "Internalize product quality bar and speed-vs-polish decision heuristics.",
          keyQuestions: [
            "What makes a shipped feature feel unmistakably 'Linear' vs merely functional?",
            "Where are the biggest latency leaks right now across large customer workspaces?",
          ],
        },
        {
          persona: "Product Design Partner",
          timing: "Week 1–2",
          listeningGoal: "Build tight async design-engineer pairing rhythm.",
          keyQuestions: [
            "How quickly do you like seeing interactive coded prototypes vs static Figma specs?",
          ],
        },
      ],
      first90DaysInterviewScript:
        "During Month 1, I focus on absorbing the local-first sync engine internals and earning immediate trust by shipping high-craft customer polish fixes—targeting subtle keyboard, focus, or latency glitches. By Month 2, I take full end-to-end ownership of a product slice alongside design, shipping sub-16ms interactions without bloating bundle size. By Day 90, I aim to operate completely autonomously as a product-minded engineer delivering flagship roadmap work and guarding client performance budgets.",
      earlyPitfallsToAvoid: [
        "Over-engineering abstraction layers instead of shipping responsive user value quickly.",
        "Adding heavyweight third-party npm dependencies that bloat startup time.",
      ],
    },
  },
};

const TRACK_LABELS: Record<FocusTrackType, string> = {
  STAFF_ARCHITECT: "Staff Systems Architect (Scope, RFCs, Cross-Org Leverage)",
  SENIOR_IC: "Senior Product / IC Engineer (Autonomous Delivery & Craft)",
  FOUNDING_ENGINEER: "Founding Engineer (0-to-1 Velocity, Customers & Ownership)",
  TECH_LEAD_EM: "Tech Lead / Engineering Manager (Team Cadence & Hiring)",
};

/**
 * Generates a customized 30-60-90 day strategic onboarding & interview playbook.
 */
export async function generateOnboardingPlan(
  input: GenerateOnboardingInput
): Promise<OnboardingPlaybook> {
  const normalizedCompany = input.company.trim().toLowerCase();
  if (
    ONBOARDING_PRESETS[normalizedCompany] &&
    ONBOARDING_PRESETS[normalizedCompany].focusTrack === input.focusTrack &&
    !input.jobDescription
  ) {
    return ONBOARDING_PRESETS[normalizedCompany].playbook;
  }

  const trackLabel = TRACK_LABELS[input.focusTrack] || TRACK_LABELS.SENIOR_IC;

  if (process.env.OPENAI_API_KEY) {
    try {
      const response = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [
          {
            role: "system",
            content: `You are an elite Silicon Valley Executive Onboarding Coach.
Design a crisp, high-agency 30-60-90 Day Ramp-Up Playbook calibrated to the target role track: ${trackLabel}.

Respond ONLY with valid JSON matching:
{
  "executiveMission": "string (2 crisp sentences)",
  "phases": [
    {
      "windowLabel": "Days 1–30",
      "theme": "string",
      "successCriteria": "string",
      "deliverables": [
        {
          "id": "d30-1",
          "title": "string",
          "impactMetric": "string",
          "stakeholder": "string"
        }
      ]
    },
    { "windowLabel": "Days 31–60", "theme": "...", "successCriteria": "...", "deliverables": [...] },
    { "windowLabel": "Days 61–90", "theme": "...", "successCriteria": "...", "deliverables": [...] }
  ],
  "stakeholderTour": [
    {
      "persona": "string",
      "timing": "string",
      "listeningGoal": "string",
      "keyQuestions": ["string", "string"]
    }
  ],
  "first90DaysInterviewScript": "string (110-140 word spoken pitch)",
  "earlyPitfallsToAvoid": ["string", "string"]
}`,
          },
          {
            role: "user",
            content: `Company: ${input.company}
Role: ${input.role}
Track: ${trackLabel}
Candidate: ${input.candidateName || "Candidate"}
Tech Stack / Company Context: ${input.techStackHints?.join(", ") || "Modern cloud SaaS / full-stack engineering"}
Job Description Excerpt:
${input.jobDescription ? input.jobDescription.slice(0, 1800) : "Standard engineering responsibilities"}`,
          },
        ],
        response_format: { type: "json_object" },
        temperature: 0.35,
      });

      const content = response.choices[0]?.message?.content;
      if (content) {
        return JSON.parse(content) as OnboardingPlaybook;
      }
    } catch (error) {
      console.warn("OpenAI onboarding plan synthesis failed, falling back to heuristic generator:", error);
    }
  }

  return generateHeuristicOnboardingPlan(input, trackLabel);
}

function generateHeuristicOnboardingPlan(
  input: GenerateOnboardingInput,
  trackLabel: string
): OnboardingPlaybook {
  const { company, role, focusTrack } = input;
  const isStaffOrLead = focusTrack === "STAFF_ARCHITECT" || focusTrack === "TECH_LEAD_EM";
  const isFounding = focusTrack === "FOUNDING_ENGINEER";

  return {
    executiveMission: `Ramp cleanly at ${company} as ${role} (${trackLabel.split("(")[0].trim()}) by earning technical trust through early shipped PRs in Month 1, driving a flagship deliverable or architecture RFC in Month 2, and locking in measurable production velocity and roadmap alignment by Day 90.`,
    phases: [
      {
        windowLabel: "Days 1–30",
        theme: "System Context, Early PR Velocity & Listening Tour",
        successCriteria: `Shipped 3+ production changes at ${company} and mapped core bottlenecks with key stakeholders.`,
        deliverables: [
          {
            id: "h30-1",
            title: `Trace ${company}'s core production request paths, CI/CD workflow, and telemetry dashboards`,
            impactMetric: "Onboarding architecture notes shared back to update team wiki",
            stakeholder: "Onboarding Buddy / Peer",
          },
          {
            id: "h30-2",
            title: "Ship 2–3 high-signal bug fixes or developer-ergonomics wins within first 15 days",
            impactMetric: "Merged cleanly with automated test coverage",
            stakeholder: "Core Squad",
          },
          {
            id: "h30-3",
            title: "Shadow primary incident/on-call triage & production release sign-offs",
            impactMetric: "Completed end-to-end release checklist verification",
            stakeholder: "Infra / Release Owner",
          },
          {
            id: "h30-4",
            title: "Run 6–8 structured 1:1 listening chats across Engineering, Product, and Support",
            impactMetric: "Synthesized top 3 recurring friction points",
            stakeholder: "Cross-Functional Partners",
          },
        ],
      },
      {
        windowLabel: "Days 31–60",
        theme: isStaffOrLead
          ? "Drive High-Consensus RFC & Lead Core Initiative"
          : isFounding
          ? "Own Zero-to-One Customer Workflow End-to-End"
          : "Autonomous Feature Ownership & Reliability Hardening",
        successCriteria: "Flagship initiative scoped, reviewed, and hitting initial production milestones.",
        deliverables: [
          {
            id: "h60-1",
            title: isStaffOrLead
              ? `Author technical RFC resolving top bottleneck uncovered during Month 1`
              : `Lead scoping and shipping of first major ${role} product/system slice`,
            impactMetric: "Design approved & Milestone 1 deployed to staging/prod",
            stakeholder: "Engineering Manager & Peers",
          },
          {
            id: "h60-2",
            title: "Join primary on-call rotation and close out 1–2 systemic latency or reliability bugs",
            impactMetric: "Measurable improvement in p95 endpoint speed or error rate",
            stakeholder: "Platform Reliability Lead",
          },
          {
            id: "h60-3",
            title: isFounding
              ? "Pair directly with 3–5 design partner customers to tighten UX/API edge cases"
              : "Contribute high-bar PR reviews and share engineering demo during team all-hands",
            impactMetric: "Positive stakeholder & peer review velocity",
            stakeholder: "Product Manager",
          },
          {
            id: "h60-4",
            title: "Hold Day-45 calibration check-in with Manager to verify impact pacing",
            impactMetric: "Explicit alignment on Q1/Q2 expectation rubric",
            stakeholder: "Engineering Manager",
          },
        ],
      },
      {
        windowLabel: "Days 61–90",
        theme: "Production Impact, Multiplier Leverage & Next-Quarter Roadmap",
        successCriteria: "Operating as a trusted autonomous contributor driving measurable team metrics.",
        deliverables: [
          {
            id: "h90-1",
            title: "Complete production rollout of Month-2 flagship project with observability & alerts",
            impactMetric: "100% traffic served smoothly with verified success KPIs",
            stakeholder: "Engineering Leadership",
          },
          {
            id: "h90-2",
            title: `Pitch 2 data-backed technical or product bets for ${company}'s upcoming quarterly plan`,
            impactMetric: "Adopted into team Q+1 roadmap backlog",
            stakeholder: "PM & Tech Leads",
          },
          {
            id: "h90-3",
            title: "Automate one recurring developer workflow pain point (CI speed, test fixture, or docs)",
            impactMetric: "Compounds daily shipping velocity for entire squad",
            stakeholder: "Engineering Team",
          },
          {
            id: "h90-4",
            title: "Complete 90-day performance & promotion-trajectory review + shadow hiring loops",
            impactMetric: "Clear path calibrated for next-level growth",
            stakeholder: "Engineering Manager",
          },
        ],
      },
    ],
    stakeholderTour: [
      {
        persona: "Hiring Manager / Direct Manager",
        timing: "Week 1 (Day 2)",
        listeningGoal: "Anchor explicitly on how success at Day 30 and Day 90 will be measured.",
        keyQuestions: [
          `What single deliverable by Day 90 would create the biggest relief for you and the team?`,
          "Which communication cadence (async docs vs quick Slack/syncs) works best for you?",
        ],
      },
      {
        persona: "Senior / Staff Peer Engineer",
        timing: "Week 1–2",
        listeningGoal: "Learn unwritten architectural constraints before advocating changes.",
        keyQuestions: [
          "What part of the codebase feels riskiest to touch right now, and why?",
          "If you had an extra engineer for two weeks with zero meetings, what would you fix first?",
        ],
      },
      {
        persona: "Product / Customer Stakeholder",
        timing: "Week 2",
        listeningGoal: "Align engineering priorities with upcoming customer deliverables.",
        keyQuestions: [
          "Where do engineering estimates and product expectations drift most frequently today?",
        ],
      },
    ],
    first90DaysInterviewScript: `In my first 30 days at ${company}, I focus equally on context and quick wins: understanding legacy architecture constraints through a listening tour across engineering and product while shipping early, well-tested production PRs by Week 2. In Days 31 through 60, I transition from learning to ownership—taking full lead on a high-priority deliverable or architecture RFC, stepping into on-call readiness, and running a Day-45 calibration check-in with my manager. By Day 90, my aim is to ship measurable customer/latency impact into production and contribute sharp, data-backed inputs to the next quarter's roadmap.`,
    earlyPitfallsToAvoid: [
      "Criticizing legacy architecture choices before learning the historical trade-offs that created them.",
      "Waiting weeks for the 'perfect big project' instead of shipping small, high-trust PRs in Week 1–2.",
    ],
  };
}
