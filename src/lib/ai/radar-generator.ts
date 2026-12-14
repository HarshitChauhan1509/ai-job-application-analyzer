/**
 * AI Target Company Radar & Backchannel Entry Strategy Engine
 *
 * Tracks high-conviction Dream Companies, surfaces live internal readiness signals
 * (applications, warm contacts, cached dossiers, pitches), and generates targeted
 * backchannel entry wedges and monitoring checklists.
 */

import { openai } from "./client";

export type TargetCompanyTier =
  | "TIER_1_DREAM"
  | "TIER_2_STRONG"
  | "TIER_3_OPPORTUNISTIC";

export type TargetWindowStatus =
  | "HIRING_NOW"
  | "WARM_INTRO_NEEDED"
  | "WAITING_HEADCOUNT"
  | "IN_PIPELINE";

export const TARGET_TIERS: {
  value: TargetCompanyTier;
  label: string;
  badge: string;
}[] = [
  { value: "TIER_1_DREAM", label: "Tier 1 • Dream Target", badge: "Tier 1" },
  { value: "TIER_2_STRONG", label: "Tier 2 • Strong Match", badge: "Tier 2" },
  { value: "TIER_3_OPPORTUNISTIC", label: "Tier 3 • Watchlist", badge: "Tier 3" },
];

export const WINDOW_STATUSES: {
  value: TargetWindowStatus;
  label: string;
}[] = [
  { value: "HIRING_NOW", label: "Actively Hiring Now" },
  { value: "WARM_INTRO_NEEDED", label: "Need Warm Intro / Wedge" },
  { value: "WAITING_HEADCOUNT", label: "Monitoring Headcount" },
  { value: "IN_PIPELINE", label: "Active In Pipeline" },
];

export interface CompanyEntryStrategy {
  entryWedgeTitle: string;
  entryWedgeSummary: string;
  whyFitAngle: string;
  hiringSignalsToWatch: string[];
  actionChecklist: string[];
  directOutreachNote: string;
}

export interface DreamCompanyPreset {
  company: string;
  targetRole: string;
  careersUrl: string;
  tier: TargetCompanyTier;
  windowStatus: TargetWindowStatus;
  notes: string;
  strategy: CompanyEntryStrategy;
}

export const DREAM_COMPANY_PRESETS: DreamCompanyPreset[] = [
  {
    company: "Stripe",
    targetRole: "Staff Software Engineer - Payments Infrastructure",
    careersUrl: "https://stripe.com/jobs/search",
    tier: "TIER_1_DREAM",
    windowStatus: "WARM_INTRO_NEEDED",
    notes: "Target Money Movement & Ledger Reliability pods; attach outbox RFC case study.",
    strategy: {
      entryWedgeTitle: "Reliability RFC Proof-of-Work + Former Peer Referral",
      entryWedgeSummary:
        "Stripe's Staff hiring bar values explicit distributed-systems invariants and crisp written artifacts over cold generic ATS submissions.",
      whyFitAngle:
        "Lead directly with production idempotency, transactional outbox throughput, and P99 latency wins matching Stripe Payments Core priorities.",
      hiringSignalsToWatch: [
        "New Staff / Principal requisitions under Payments Core or Billing Infrastructure",
        "Engineering blog RFC posts detailing ledger partitioning or retry-storm mitigations",
        "2nd-degree alumni connections from fintech or cloud infrastructure teams",
      ],
      actionChecklist: [
        "Publish your Idempotent Payment Outbox Case Study live on /p/[username]",
        "Identify 2 Staff engineers in Network & Referrals (/network) for a concise technical note",
        "Generate a Stripe Company Dossier & Screen Pitch before reaching out",
      ],
      directOutreachNote:
        "Hi [Name] — I've followed Payments Core's recent write-ups on idempotency and failure isolation closely. I recently led a PostgreSQL transactional outbox overhaul processing 40k RPS with zero double-settlements, and documented the tradeoffs cleanly here: [Portfolio Link]. I'd love 10 minutes or a brief note on how your team evaluates Staff infra hires right now.",
    },
  },
  {
    company: "Linear",
    targetRole: "Senior Product Engineer - Sync & Workspace Craft",
    careersUrl: "https://linear.app/careers",
    tier: "TIER_1_DREAM",
    windowStatus: "HIRING_NOW",
    notes: "Showcase local-first IndexedDB sync work + obsession with sub-50ms keyboard workflows.",
    strategy: {
      entryWedgeTitle: "Craft-Focused Product Teardown + Direct Engineer Loom/Note",
      entryWedgeSummary:
        "Linear bypasses traditional corporate recruiter funnels for engineers who show rare UX craft paired with local-first sync fluency.",
      whyFitAngle:
        "High-autonomy 'manager of one' execution owning React rendering performance, WebWorker delta sync, and zero-jitter UI interactions.",
      hiringSignalsToWatch: [
        "Product Engineer or Sync Engine openings in North America / Europe remote hubs",
        "Changelog releases shipping large enterprise workspace speedups",
      ],
      actionChecklist: [
        "Attach a live interactive Case Study showing <35ms optimistic state latency",
        "Send a 5-sentence note directly to a Founding/Product Engineer sharing one crisp sync insight",
      ],
      directOutreachNote:
        "Hi [Name] — As a daily Linear user, the responsiveness across 50k+ issue workspaces inspired how I architected our WebWorker + IndexedDB delta sync engine (<35ms mutations, 82% fewer API reads). I wrote up the architecture tradeoffs here: [Portfolio Link] and would love to chat about Product Engineer openings.",
    },
  },
  {
    company: "Anthropic",
    targetRole: "Member of Technical Staff - Applied AI Systems",
    careersUrl: "https://www.anthropic.com/careers",
    tier: "TIER_1_DREAM",
    windowStatus: "HIRING_NOW",
    notes: "Highlight deterministic eval harnesses, structured output reliability & latency routing.",
    strategy: {
      entryWedgeTitle: "Eval-Driven Engineering & Production Reliability Signal",
      entryWedgeSummary:
        "Highlight disciplined empirical evaluation harnesses, structured schema guardrails, and safety-first latency engineering rather than hype.",
      whyFitAngle:
        "Proven track record turning probabilistic LLM workflows into deterministic, cost-efficient production systems backed by automated golden eval gates.",
      hiringSignalsToWatch: [
        "Product Engineering, Claude API Infrastructure, and Developer Platform listings",
        "Open research/engineering notes on tool-use evaluation and agent reliability",
      ],
      actionChecklist: [
        "Tailor primary resume emphasizing AI eval pipelines, latency benchmarks, and TypeScript/Python scale",
        "Complete the AI Waterfall Tech Screen Drill (/coach/drills) and publish eval Case Study",
      ],
      directOutreachNote:
        "Hi [Name] — I build deterministic AI product infrastructure and recently cut multi-model inference costs by 58% using a 400-case golden eval CI gate and complexity routing. Given Anthropic's focus on reliable agent tooling, I'd love to share my case study write-up and explore Applied AI Engineering roles.",
    },
  },
  {
    company: "Vercel",
    targetRole: "Staff Software Engineer - Next.js / Edge Compute",
    careersUrl: "https://vercel.com/careers",
    tier: "TIER_2_STRONG",
    windowStatus: "WAITING_HEADCOUNT",
    notes: "Follow Next.js core contributors and streaming edge runtime work.",
    strategy: {
      entryWedgeTitle: "Open-Source Ecosystem Signal + Edge Perf Benchmarks",
      entryWedgeSummary:
        "Engage visibly with real edge-streaming bottlenecks, App Router caching edge cases, and OSS repros before applying.",
      whyFitAngle:
        "Deep production mastery of Next.js App Router internals, serverless cold-start trimming, and developer tooling ergonomics.",
      hiringSignalsToWatch: [
        "Build/Compute, Turbopack, and Fluid Compute engineering headcount expansion",
        "RFC discussions on Next.js GitHub repositories",
      ],
      actionChecklist: [
        "Open 1-2 high-signal minimal repros or performance PRs in ecosystem repos",
        "Keep Screen Pitch focused on developer ergonomics & p95 edge compute latency",
      ],
      directOutreachNote:
        "Hi [Name] — Building heavily on Next.js App Router at scale pushed us to eliminate SSR waterfall bottlenecks and halve streaming TTFB. Sharing a quick technical deep-dive I authored ([Portfolio Link])—would love to connect ahead of upcoming Compute/DX roles at Vercel.",
    },
  },
];

export interface GenerateCompanyEntryInput {
  company: string;
  targetRole: string;
  tier: TargetCompanyTier;
  candidateHeadline?: string;
  topCaseStudyTitle?: string;
  warmContactsCount?: number;
  notes?: string;
}

function buildHeuristicEntryStrategy(
  input: GenerateCompanyEntryInput
): CompanyEntryStrategy {
  const company = input.company.trim();
  const role = input.targetRole.trim();
  const proofHook = input.topCaseStudyTitle
    ? `your published Case Study ("${input.topCaseStudyTitle}")`
    : "a crisp quantified engineering case study on your public portfolio";

  return {
    entryWedgeTitle:
      (input.warmContactsCount || 0) > 0
        ? `Warm Internal Backchannel + ${proofHook}`
        : `Direct Hiring-Lead Proof Note + Targeted Referral Wedge`,
    entryWedgeSummary: `For ${company} (${input.tier.replace(/_/g, " ")}), combine a tailored proof artifact linking measurable impact with targeted outreach to engineering leads hiring for ${role}.`,
    whyFitAngle: `Position your background (${input.candidateHeadline || "Senior/Staff Fullstack & Distributed Systems"}) directly against ${company}'s core scalability and velocity bottlenecks.`,
    hiringSignalsToWatch: [
      `New ${role} or adjacent infrastructure requisitions opening on ${company}'s careers page`,
      `${company} engineering blog posts, major product launches, or funding announcements signaling team expansion`,
      `2nd-degree alumni or open-source maintainers currently on ${company}'s engineering org`,
    ],
    actionChecklist: [
      `Ensure ${proofHook} is published live and linked in your outreach`,
      `Generate a ${company} Company Dossier & Screen Pitch Kit before initiating warm intros`,
      `Identify 2 engineering managers or Staff peers at ${company} via Network & Referrals`,
    ],
    directOutreachNote: `Hi [Name] — I've been following ${company}'s product velocity closely, especially where your team is scaling ${role} workflows. Most recently I ${input.candidateHeadline ? `worked as ${input.candidateHeadline} and` : ""} documented a production architecture deep-dive ([Portfolio Link]) that directly parallels challenges at ${company}. Would welcome a quick 10-minute chat when headcount opens.`,
  };
}

/**
 * Generates an actionable backchannel entry strategy for a Dream Target Company.
 */
export async function generateCompanyEntryStrategy(
  input: GenerateCompanyEntryInput
): Promise<CompanyEntryStrategy> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey || apiKey === "dummy-key-for-build") {
    return buildHeuristicEntryStrategy(input);
  }

  try {
    const prompt = `Build a high-leverage Company Entry & Backchannel Strategy for landing an interview at a target company.

Company: ${input.company}
Target Role: ${input.targetRole}
Priority Tier: ${input.tier}
Candidate Headline: ${input.candidateHeadline || "Senior / Staff Software Engineer"}
Featured Case Study Proof: ${input.topCaseStudyTitle || "None published yet"}
Warm Contacts Already at Company: ${input.warmContactsCount ?? 0}
Candidate Notes: ${input.notes || "None"}

Return strict JSON matching:
{
  "entryWedgeTitle": "short 5-8 word name for the primary backchannel angle",
  "entryWedgeSummary": "2 sentences explaining the highest-probability way past cold ATS filters here",
  "whyFitAngle": "2 sentences positioning candidate strengths for this specific company stage",
  "hiringSignalsToWatch": ["signal 1", "signal 2", "signal 3"],
  "actionChecklist": ["concrete step 1", "concrete step 2", "concrete step 3"],
  "directOutreachNote": "concise 3-4 sentence DM/email note to an engineering lead or founder"
}`;

    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "system",
          content:
            "You are an executive tech career strategist helping engineers break into top dream companies via warm referrals and proof-of-work wedges. Return strict valid JSON.",
        },
        { role: "user", content: prompt },
      ],
      response_format: { type: "json_object" },
      temperature: 0.4,
    });

    const raw = completion.choices[0]?.message?.content;
    if (!raw) return buildHeuristicEntryStrategy(input);

    const parsed = JSON.parse(raw) as Partial<CompanyEntryStrategy>;
    const fallback = buildHeuristicEntryStrategy(input);

    return {
      entryWedgeTitle: parsed.entryWedgeTitle?.trim() || fallback.entryWedgeTitle,
      entryWedgeSummary: parsed.entryWedgeSummary?.trim() || fallback.entryWedgeSummary,
      whyFitAngle: parsed.whyFitAngle?.trim() || fallback.whyFitAngle,
      hiringSignalsToWatch:
        Array.isArray(parsed.hiringSignalsToWatch) &&
        parsed.hiringSignalsToWatch.length > 0
          ? parsed.hiringSignalsToWatch.slice(0, 4)
          : fallback.hiringSignalsToWatch,
      actionChecklist:
        Array.isArray(parsed.actionChecklist) && parsed.actionChecklist.length > 0
          ? parsed.actionChecklist.slice(0, 4)
          : fallback.actionChecklist,
      directOutreachNote:
        parsed.directOutreachNote?.trim() || fallback.directOutreachNote,
    };
  } catch (error) {
    console.warn("[radar-generator] Falling back to heuristic entry strategy:", error);
    return buildHeuristicEntryStrategy(input);
  }
}
