/**
 * AI Recruiter Screen & Elevator Pitch Narrative Synthesizer
 *
 * Generates time-calibrated spoken "Tell Me About Yourself" scripts (45s, 90s, 3m),
 * compensation band anchoring & early-deflection responses, sticky screen traps
 * ("Why are you leaving?", "Comp expectations?", "Timeline?"), and WPM timing estimates.
 */

import { openai } from "./client";

export type PitchPersona =
  | "FOUNDER_45S"
  | "RECRUITER_90S"
  | "HM_3MIN"
  | "PIVOT_STORY";

export const PITCH_PERSONAS: {
  value: PitchPersona;
  label: string;
  description: string;
}[] = [
  {
    value: "RECRUITER_90S",
    label: "Recruiter 90s Screen",
    description: "Crisp Present -> Past Proof -> Why Here cadence",
  },
  {
    value: "FOUNDER_45S",
    label: "Founder 45s Hook",
    description: "High-agency builder velocity & product ownership",
  },
  {
    value: "HM_3MIN",
    label: "Hiring Manager 3m",
    description: "Architecture scope, metrics & cross-team leverage",
  },
  {
    value: "PIVOT_STORY",
    label: "Career / Scope Pivot",
    description: "Reframing transitions or Staff+ step-up convincingly",
  },
];

export interface StickyScreenAnswer {
  question: string;
  strategy: string;
  script: string;
}

export interface ScreenPitchKit {
  title: string;
  pitch45sFounder: string;
  pitch90sRecruiter: string;
  pitch3mHiringManager: string;
  whyThisCompanyHook: string;
  compDeflectionEarly: string;
  compBandAnchor: string;
  stickyScreenAnswers: StickyScreenAnswer[];
  deliveryCoachingTips: string[];
}

export interface ScreenPitchPreset {
  id: string;
  label: string;
  companyContext: string;
  roleTarget: string;
  pitchPersona: PitchPersona;
  transitionReason: string;
  targetCompBand: string;
  kit: ScreenPitchKit;
}

export const SCREEN_PITCH_PRESETS: Record<string, ScreenPitchPreset> = {
  stripe_staff: {
    id: "stripe_staff",
    label: "Stripe • Staff Infrastructure Narrative",
    companyContext: "Stripe",
    roleTarget: "Staff Backend Engineer - Payments Core",
    pitchPersona: "RECRUITER_90S",
    transitionReason: "Looking for deeper multi-region distributed correctness scope",
    targetCompBand: "$360k - $420k Total Comp",
    kit: {
      title: "Stripe Staff Infrastructure Screen Kit",
      pitch45sFounder:
        "I'm a Staff-track backend architect who spent the last six years building high-throughput, strictly consistent ledger and webhook systems. Most recently I re-architected an idempotent payment outbox processing 40k RPS with 99.995% durability and cut p99 latency by 64%. I'm speaking with Stripe because correctness under real-world retry storms is exactly where I do my highest-leverage work.",
      pitch90sRecruiter:
        "Today I lead distributed core systems at my current fintech platform, overseeing payment settlement reliability across multi-region PostgreSQL and worker pools serving $1.8B+ annually. Before stepping into a Staff scope, I owned high-volume event pipelines and led incident response standardization across four backend squads—reducing Sev-1 mean time to mitigation by over half. Earlier in my career I shipped full-stack merchant checkout APIs, which gave me deep empathy for downstream developer ergonomics. I'm selectively exploring Staff opportunities now because I want to solve global money-movement invariants at Stripe's scale alongside teams where API craft and correctness truly matter.",
      pitch3mHiringManager:
        "My work centers on turning ambiguous reliability problems into durable systems with simple operational boundaries. Currently, I architect core ledger and webhook delivery infrastructure—most notably replacing brittle dual-writes and Redis locks with a partitioned PostgreSQL transactional outbox that sustained 40k RPS at sub-500ms p99 while eliminating duplicate settlements. Beyond code, I drove RFC alignment across Product, Compliance, and SRE so quarterly feature velocity actually sped up once retry safety became automatic. What draws me to Payments Core specifically is tackling partner failover and idempotency invariants across international rails—exactly the problem domain where my background translates on day one.",
      whyThisCompanyHook:
        "Few engineering organizations treat financial infrastructure correctness and developer DX with equal intensity—Stripe's public RFC engineering culture and reliability bar on real global GDP flows make it uniquely energizing.",
      compDeflectionEarly:
        "Before locking into an exact number, I'd love to focus on mutual fit and confirm whether the role maps to L4/Staff scope as our conversations progress. Once I understand the full package mix across base and equity, I'm confident we'll align cleanly within market.",
      compBandAnchor:
        "Based on Staff benchmarks for payments infrastructure and my current pipeline conversations, I'm targeting total compensation in the $360k to $420k range, structured across base and meaningful equity—though I'm open to seeing the complete compensation philosophy once the team feels like the right match.",
      stickyScreenAnswers: [
        {
          question: "Why are you looking to leave your current role?",
          strategy: "Pull toward mission & larger Staff architecture scope; zero frustration toward current team.",
          script:
            "I've loved shipping our core ledger overhaul over the last two years, and the system now runs smoothly without daily heroics. Looking ahead to my next 3–5 years, I want to operate at a global multi-region scale where Staff engineering problems around financial reliability are the core product—not an internal side stream.",
        },
        {
          question: "What is your interview timeline & competing pipeline?",
          strategy: "Signal active high-value momentum without sounding rushed or artificial.",
          script:
            "I'm being intentional and only interviewing with three engineering-led orgs right now—I have two technical screens wrapping up next week, so my window over the next three weeks aligns very well for a full loop if we move forward.",
        },
      ],
      deliveryCoachingTips: [
        "Hold ~135 WPM: pause cleanly between Present, Past Proof ($1.8B+ / -64% p99), and Why Stripe.",
        "Never volunteer your current salary or current bonus floor during the initial recruiter screen.",
      ],
    },
  },
  ai_founding: {
    id: "ai_founding",
    label: "Series A AI • Founding Builder Pitch",
    companyContext: "Seed / Series A AI Startup",
    roleTarget: "Founding Fullstack & AI Systems Engineer",
    pitchPersona: "FOUNDER_45S",
    transitionReason: "Leaving Big Tech cadence for 0-to-1 customer speed & direct ownership",
    targetCompBand: "$190k - $230k Base + 0.5% - 1.2% Equity",
    kit: {
      title: "Founding AI Engineer Screen Kit",
      pitch45sFounder:
        "I build full-stack TypeScript and AI agent workflows end-to-end—most recently shipping an eval-gated LLM pipeline in Next.js + Postgres that cut inference costs by 58% while raising strict JSON reliability to 99.8%. I love taking a raw design-partner call on Tuesday and shipping a deterministic production feature by Thursday.",
      pitch90sRecruiter:
        "Currently I lead end-to-end product infrastructure on our AI copilot suite, owning everything from React streaming UX down to PostgreSQL schemas and automated LLM regression evals. Over the past year I built a complexity-routing inference gateway that cut monthly token bills by 58% and dropped p95 latency below 1.2s for interactive workflows. Before that I worked across developer-tool startups shipping self-serve onboarding and billing infrastructure from scratch. I'm moving away from slower big-org layers so I can partner directly with founders and customers at 0-to-1 velocity.",
      pitch3mHiringManager:
        "My sweet spot sits at the intersection of crisp UX craft and deterministic AI reliability. Too many AI products ship slick demos that break silently on messy customer inputs—so in my current role I introduced a 400-case golden evaluation gate in CI paired with parallelized context fetching and mini-vs-frontier routing. That pushed schema compliance to 99.8% while doubling team shipping speed. Beyond AI pipes, I'm comfortable owning customer discovery calls, schema migrations, and front-end polish solo or in a two-engineer pod.",
      whyThisCompanyHook:
        "You're solving a workflow problem where product speed and eval discipline create a real moat rather than wrapping chat prompts—joining pre-Series B lets me shape both technical foundations and customer traction directly.",
      compDeflectionEarly:
        "At an early-stage company I weigh equity upside and founding trajectory heavily alongside cash, so let's make sure the role scope and team chemistry click first—then we can calibrate mix across cash and ownership transparently.",
      compBandAnchor:
        "For a Founding Engineer scope, I'm looking in the $190k to $230k cash band paired with meaningful early equity around 0.5% to 1.2% depending on stage, with full flexibility on structuring the mix cleanly.",
      stickyScreenAnswers: [
        {
          question: "Why leave a stable large company for early startup risk?",
          strategy: "Prove prior scrappy output & low-ego shipping cadence rather than romanticizing startups.",
          script:
            "Every peak growth sprint in my career happened on small 3–6 person teams directly talking to users. Right now I spend more energy navigating quarterly alignment decks than shipping product—moving early puts me right back where customer urgency drives every engineering decision.",
        },
        {
          question: "How comfortable are you wearing multiple hats (infra + frontend)?",
          strategy: "Anchor with a concrete recent solo vertical slice.",
          script:
            "That's already how I operate: last quarter I handled the Postgres schema, background workers, TypeScript API, and React UI for a live analytics copilot from scratch in two weeks with paying design partners.",
        },
      ],
      deliveryCoachingTips: [
        "Emphasize concrete shipping cadence ('Tuesday call -> Thursday prod') over abstract architecture buzzwords.",
        "Ask one sharp question about paying design-partner retention to show builder instincts.",
      ],
    },
  },
  senior_pivot: {
    id: "senior_pivot",
    label: "Senior IC -> Tech Lead / Staff Pivot",
    companyContext: "Linear / Vercel",
    roleTarget: "Staff / Senior Product Systems Engineer",
    pitchPersona: "PIVOT_STORY",
    transitionReason: "Ready for cross-squad technical strategy after leading platform turnaround",
    targetCompBand: "$260k - $320k Total Comp",
    kit: {
      title: "Senior-to-Staff Scope Step-Up Pitch Kit",
      pitch45sFounder:
        "I'm a senior product-systems engineer known for rescuing slow critical paths—most recently cutting workspace boot time from 4.2s to 310ms via an IndexedDB local-first delta sync engine across four engineering squads.",
      pitch90sRecruiter:
        "Over the last five years I've built high-density web applications across TypeScript, React, and PostgreSQL, with my recent focus shifting into cross-team technical architecture. Last year I initiated and led our local-first sync overhaul—eliminating 82% of redundant API read load and cutting UI interaction latency under 35ms—while mentoring six senior/mid engineers through RFC reviews. Now I'm looking for a Staff-track or high-autonomy Senior role where owning multi-quarter performance and product taste is explicit from day one.",
      pitch3mHiringManager:
        "Even when my formal title has been Senior Engineer, my strongest wins come from spotting systemic bottlenecks before leadership schedules them. For example, noticing enterprise workspaces stall on cold boot, I drafted a concise 3-page RFC proposing WebWorker-backed delta sync, proved it on one high-friction surface in five days, and guided three sister squads onto the shared primitive. I bring that mix of pragmatic prototype proof and crisp writing so teams ship faster without heavyweight process.",
      whyThisCompanyHook:
        "Your product feels noticeably faster than every competitor in the category—shipping craft that engineers respect daily is the exact environment where I thrive.",
      compDeflectionEarly:
        "Compensation will follow smoothly once we confirm whether my background calibrates best at Senior or Staff within your rubric—happy to revisit exact ranges right after the technical loop.",
      compBandAnchor:
        "Depending on final leveling between Senior II and Staff, I'm targeting roughly $260k to $320k total annual compensation, open to discussing equity mix once leveling is clear.",
      stickyScreenAnswers: [
        {
          question: "Have you operated officially at Staff level before?",
          strategy: "Own title honestly while pointing immediately to Staff-scope artifacts (RFCs, multi-team adoption metrics).",
          script:
            "Officially my title has been Senior Engineer, because our org reserved Staff for 150+ org spans—however, my last two quarters were pure Staff scope: authoring cross-squad RFCs adopted by 18 engineers, unblocking database bottlenecks, and mentoring senior hires.",
        },
        {
          question: "Do you prefer hands-on coding or architecture / management?",
          strategy: "Reassure builder hands-on velocity paired with leverage.",
          script:
            "Hands-on coding ~70–80% of the week is non-negotiable for me—architecture only stays honest when you live inside the codebase and PR flow alongside the team.",
        },
      ],
      deliveryCoachingTips: [
        "Avoid apologizing for a Senior title—frame Staff scope immediately through RFC ownership and org-wide metrics.",
      ],
    },
  },
};

export interface GeneratePitchInput {
  companyContext: string;
  roleTarget: string;
  pitchPersona: PitchPersona;
  transitionReason?: string;
  targetCompBand?: string;
  candidateHeadline?: string;
  topStoriesSummary?: string[];
  jobDescription?: string;
  dossierSummary?: string;
}

/**
 * Estimates crisp conversational delivery duration at ~135 WPM.
 */
export function estimateSpeakingSeconds(text: string): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  if (words === 0) return 0;
  return Math.max(5, Math.round((words / 135) * 60));
}

function buildHeuristicPitchKit(input: GeneratePitchInput): ScreenPitchKit {
  const company = input.companyContext.trim();
  const role = input.roleTarget.trim();
  const compBand = input.targetCompBand?.trim() || "competitive market total comp for this scope";
  const reason =
    input.transitionReason?.trim() ||
    `seeking deeper ownership solving high-scale technical challenges at ${company}`;
  const headline =
    input.candidateHeadline?.trim() ||
    "senior software engineer specializing in resilient full-stack and distributed systems";
  const topProof =
    input.topStoriesSummary?.[0] ||
    "re-architected a high-throughput core service delivering measurable latency and reliability gains";

  return {
    title: `${company} — ${role} Screen Kit`,
    pitch45sFounder: `I'm a ${headline}. Most recently, I ${topProof}. I'm excited about ${company}'s ${role} opening because it sits directly at the intersection of high-leverage system ownership and fast user impact.`,
    pitch90sRecruiter: `Right now, I focus on ${headline}. Over my recent tenure, my standout project was where I ${topProof}, partnering closely across engineering and product to move core reliability metrics without slowing shipping speed. Earlier in my background, I built foundational backend and user-facing primitives end-to-end. At this stage, I'm intentionally focused on ${reason}, which makes ${company}'s ${role} seat a standout match.`,
    pitch3mHiringManager: `Across my career as a ${headline}, I've leaned hardest into ambiguous engineering bottlenecks where architecture clarity unlocks product velocity. A concrete example: ${topProof}. Beyond shipping the implementation cleanly, I drove alignment through concise RFCs, measurable telemetry alerts, and mentorship across teammates. Looking at ${company}'s ${role} challenges, I'm energized to bring that same bias for durable execution and pragmatic scoping right from month one.`,
    whyThisCompanyHook: `${company} stands out for pairing genuine engineering rigor with high-momentum product execution—two things I optimize for before committing to any multi-year role.`,
    compDeflectionEarly: `Before pinning down exact numbers, I'd love to learn more about team scope, leveling, and total comp structure across base and equity so we align on the right band once mutual fit is clear.`,
    compBandAnchor: `Based on benchmarks for ${role} scope and active conversations in my pipeline, I'm targeting ${compBand}, with full openness depending on equity mix and leveling.`,
    stickyScreenAnswers: [
      {
        question: "Why are you exploring new roles right now?",
        strategy: "Keep framing 100% forward-looking toward impact & mission.",
        script: `My current systems are in a strong, stable state, and heading into my next chapter I want to lean deeply into ${reason}—and ${company} stood out immediately.`,
      },
      {
        question: "What timeline are you working with?",
        strategy: "Signal healthy selective demand without sounding rushed.",
        script:
          "I'm intentionally keeping my search tight to a small handful of high-conviction teams and currently wrapping initial screens over the next 2–3 weeks.",
      },
    ],
    deliveryCoachingTips: [
      "Smile subtly at the start of the 90s intro and hit your headline metric within the first 25 seconds.",
      "Deliver compensation band answers calmly without over-explaining or apologizing.",
    ],
  };
}

/**
 * Generates an executive Screen & Elevator Pitch Vault Kit using OpenAI gpt-4o-mini or heuristic fallback.
 */
export async function generateScreenPitchKit(
  input: GeneratePitchInput
): Promise<ScreenPitchKit> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey || apiKey === "dummy-key-for-build") {
    return buildHeuristicPitchKit(input);
  }

  try {
    const prompt = `Create a tailored Recruiter Screen, Hiring Manager Pitch & Sticky Screen Q&A Kit for a candidate.

Company: ${input.companyContext}
Target Role: ${input.roleTarget}
Primary Persona Style: ${input.pitchPersona}
Candidate Headline: ${input.candidateHeadline || "Senior / Staff Software Engineer"}
Transition Context: ${input.transitionReason || "Seeking larger technical leverage and mission alignment"}
Target Comp Band: ${input.targetCompBand || "Competitive market Senior/Staff range"}
Top Saved Career Proof Points:
${input.topStoriesSummary && input.topStoriesSummary.length > 0 ? input.topStoriesSummary.join("\n") : "Strong production scale & reliability wins"}
Job Context: ${input.jobDescription ? input.jobDescription.slice(0, 800) : "Not provided"}
Company Intelligence: ${input.dossierSummary ? input.dossierSummary.slice(0, 400) : "Not provided"}

Return strict JSON matching:
{
  "title": "short descriptive kit title",
  "pitch45sFounder": "~90-105 word crisp founder/coffee-chat hook",
  "pitch90sRecruiter": "~185-210 word Present -> Past Proof -> Why Here spoken recruiter intro",
  "pitch3mHiringManager": "~300-350 word Hiring Manager technical scope & architecture depth pitch",
  "whyThisCompanyHook": "2 compelling tailored sentences on why this company & stage",
  "compDeflectionEarly": "polite 2-sentence script to defer exact numbers until leveling is mutual",
  "compBandAnchor": "confident 2-sentence script anchoring target comp band smoothly",
  "stickyScreenAnswers": [
    {
      "question": "Why are you exploring new opportunities right now?",
      "strategy": "1-sentence tactical rationale",
      "script": "natural spoken 2-3 sentence answer"
    },
    {
      "question": "What is your interview timeline / competing pipeline?",
      "strategy": "1-sentence tactical rationale",
      "script": "natural spoken 2-sentence answer"
    }
  ],
  "deliveryCoachingTips": ["tip 1", "tip 2"]
}`;

    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "system",
          content:
            "You are an executive Staff+ engineering career coach. Craft natural, conversational, zero-fluff spoken screen scripts tailored to the candidate's real proof points. Return strict valid JSON.",
        },
        { role: "user", content: prompt },
      ],
      response_format: { type: "json_object" },
      temperature: 0.45,
    });

    const raw = completion.choices[0]?.message?.content;
    if (!raw) return buildHeuristicPitchKit(input);

    const parsed = JSON.parse(raw) as Partial<ScreenPitchKit>;
    const fallback = buildHeuristicPitchKit(input);

    return {
      title: parsed.title?.trim() || fallback.title,
      pitch45sFounder: parsed.pitch45sFounder?.trim() || fallback.pitch45sFounder,
      pitch90sRecruiter: parsed.pitch90sRecruiter?.trim() || fallback.pitch90sRecruiter,
      pitch3mHiringManager:
        parsed.pitch3mHiringManager?.trim() || fallback.pitch3mHiringManager,
      whyThisCompanyHook:
        parsed.whyThisCompanyHook?.trim() || fallback.whyThisCompanyHook,
      compDeflectionEarly:
        parsed.compDeflectionEarly?.trim() || fallback.compDeflectionEarly,
      compBandAnchor: parsed.compBandAnchor?.trim() || fallback.compBandAnchor,
      stickyScreenAnswers:
        Array.isArray(parsed.stickyScreenAnswers) &&
        parsed.stickyScreenAnswers.length > 0
          ? parsed.stickyScreenAnswers.slice(0, 4)
          : fallback.stickyScreenAnswers,
      deliveryCoachingTips:
        Array.isArray(parsed.deliveryCoachingTips) &&
        parsed.deliveryCoachingTips.length > 0
          ? parsed.deliveryCoachingTips.slice(0, 4)
          : fallback.deliveryCoachingTips,
    };
  } catch (error) {
    console.warn("[pitch-generator] Falling back to heuristic screen pitch:", error);
    return buildHeuristicPitchKit(input);
  }
}
