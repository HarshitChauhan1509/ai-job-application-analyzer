/**
 * AI Warm Networking, Referral Request & Coffee-Chat Engine
 * 
 * Synthesizes high-converting, low-friction referral collateral tailored to the relationship type:
 * 1. Personalized Referral / Coffee Chat Email (tailored to Colleague, Alumni, Open-Source, Mutual, Founder, Recruiter).
 * 2. Forwardable Third-Person Blurb (ready for referrers to copy-paste into Greenhouse/Lever/Slack).
 * 3. Strict <= 300-character LinkedIn Connection Request Note.
 * 4. 15-Minute Informational Coffee Chat Agenda & 3 high-signal questions.
 * 5. Low-pressure 5-day Follow-Up Nudge.
 */

import { openai } from "./client";

export type RelationshipType =
  | "COLLEAGUE"
  | "ALUMNI"
  | "MUTUAL"
  | "RECRUITER"
  | "FOUNDER"
  | "OPEN_SOURCE";

export interface CoffeeChatAgenda {
  durationMinutes: number;
  opener: string;
  keyQuestions: string[];
  closingAsk: string;
}

export interface ReferralOutreachAssets {
  referralEmailSubject: string;
  referralEmailBody: string;
  forwardableBlurb: string;
  linkedinConnectionNote: string;
  coffeeChatAgenda: CoffeeChatAgenda;
  followUpNudge: string;
  warmthStrategyTips: string[];
}

export interface GenerateReferralAssetsInput {
  contactName: string;
  contactRole: string;
  company: string;
  relationship: string;
  warmthScore: number;
  targetRole?: string;
  candidateName?: string;
  candidateHeadline?: string;
  candidateBio?: string;
  portfolioUrl?: string;
  topSkills?: string[];
  customContext?: string;
}

export interface ReferralPresetContact {
  key: string;
  name: string;
  role: string;
  company: string;
  email: string;
  linkedinUrl: string;
  relationship: RelationshipType;
  warmthScore: number;
  status: "IDENTIFIED" | "OUTREACH_SENT" | "COFFEE_CHAT" | "REFERRED";
  notes: string;
  targetRole: string;
  assets: ReferralOutreachAssets;
}

export const REFERRAL_PRESETS: ReferralPresetContact[] = [
  {
    key: "stripe-colleague",
    name: "Elena Rostova",
    role: "Staff Software Engineer, Ledger Core",
    company: "Stripe",
    email: "elena.r.example@stripe.com",
    linkedinUrl: "https://linkedin.com/in/elena-rostova-example",
    relationship: "COLLEAGUE",
    warmthScore: 5,
    status: "COFFEE_CHAT",
    targetRole: "Staff Backend Engineer - Payments Core",
    notes: "Worked together on the distributed webhook delivery service in 2023. Super helpful mentor; offered to intro to the Payments Core EM.",
    assets: {
      referralEmailSubject: "Quick catch-up + Staff Backend Engineer role at Stripe?",
      referralEmailBody: `Hi Elena,

Hope you're doing well and enjoying the Ledger Core challenges at Stripe!

I noticed the Staff Backend Engineer opening on the Payments Core team and immediately thought of our time scaling the distributed webhook delivery pipeline together. Given your perspective inside the org, I'd love to catch up for 15 minutes this week to hear how the team is approaching ledger idempotency and multi-currency scaling—and if you feel comfortable submitting a referral, I'd truly appreciate it.

I've pasted a quick forwardable blurb below so it takes zero effort if you decide to pass my profile along. Either way, no pressure at all—would love to grab a virtual coffee soon!

Best,
Candidate`,
      forwardableBlurb: `Candidate is a high-agency backend architect (ex-distributed webhook systems) who scaled event delivery pipelines to 20k+ events/sec with 99.99% durability and sub-40ms p99 latency. Deep hands-on expertise in TypeScript, Go, PostgreSQL idempotency engines, and Redis/Kafka fault tolerance. Portfolio & live system designs: https://careerpilot.app/p/demo`,
      linkedinConnectionNote:
        "Hi Elena! Hope all is great on Ledger Core at Stripe. Seeing the Payments Core Staff Backend role reminded me of our webhook scaling work—would love to reconnect and get your candid take on the team!",
      coffeeChatAgenda: {
        durationMinutes: 15,
        opener: "2-min catch-up on shared former team milestones & her transition onto Ledger Core.",
        keyQuestions: [
          "What has been the steepest architectural learning curve moving from mid-stage webhooks to Stripe's multi-region ledger guarantees?",
          "On Payments Core, how does Staff engineering influence split between RFC design leadership vs. hands-on critical path coding?",
          "Is there a specific reliability or throughput bottleneck the team is prioritizing over the next two quarters?",
        ],
        closingAsk: "Ask if she'd be comfortable dropping your forwardable blurb into Greenhouse or Slack with the hiring manager.",
      },
      followUpNudge: `Hi Elena — bumping this gently in case your week has been buried in RFC reviews! Totally understand if you're slammed; even a quick 2-line take on the Payments Core team culture would be hugely helpful.`,
      warmthStrategyTips: [
        "Lead with shared project context before mentioning the open requisition.",
        "Always include the third-person forwardable blurb so strong ties can refer you in under 30 seconds.",
        "Offer a gracious out ('no pressure at all') to keep the relationship psychologically safe.",
      ],
    },
  },
  {
    key: "linear-oss",
    name: "Marcus Lindqvist",
    role: "Senior Product Engineer",
    company: "Linear",
    email: "marcus.l.example@linear.app",
    linkedinUrl: "https://linkedin.com/in/marcus-lindqvist-example",
    relationship: "OPEN_SOURCE",
    warmthScore: 4,
    status: "OUTREACH_SENT",
    targetRole: "Senior Frontend Engineer - Sync Engine",
    notes: "Reviewed two of my PRs on the IndexedDB / CRDT delta-sync benchmarks repo. Engaged on X/Twitter about local-first UIs.",
    assets: {
      referralEmailSubject: "Local-first sync benchmarks + Linear Senior Frontend role",
      referralEmailBody: `Hi Marcus,

Thanks again for your sharp feedback on those IndexedDB delta-sync benchmark PRs—switching the worker serialization batch cut frame drops noticeably.

I saw Linear has an opening for a Senior Frontend Engineer on the Sync Engine team. Since I've been building local-first reactive stores and optimistic outbox queues closely aligned with Linear's architecture, I'd love 15 minutes to learn how you balance CRDT memory overhead with 60fps interaction budgets. If it seems like a strong fit, would you be open to referring me internally?

Added a 3-line summary below for convenience. Thanks so much for considering!

Best,
Candidate`,
      forwardableBlurb: `Candidate specializes in 60fps local-first web architectures (TypeScript, React, IndexedDB, CRDTs/Yjs, Web Workers) and previously contributed benchmark optimizations for client-side delta sync. Built zero-jank virtualized workspaces handling 50k+ entities. Portfolio & benchmarks: https://careerpilot.app/p/demo`,
      linkedinConnectionNote:
        "Hey Marcus! Loved your feedback on the IndexedDB delta-sync PRs. Seeing Linear's Sync Engine Frontend role made me eager to connect and hear how you keep client state snappy at scale.",
      coffeeChatAgenda: {
        durationMinutes: 15,
        opener: "Reference the specific open-source CRDT / IndexedDB serialization thread you collaborated on.",
        keyQuestions: [
          "How does the sync team profile main-thread vs. Web Worker boundary costs across large customer workspaces?",
          "What's the trickiest conflict-resolution edge case you've shipped in production this year?",
          "How do product engineers at Linear partner with design without heavyweight sprint ceremonies?",
        ],
        closingAsk: "Ask whether a direct link to a live local-first demo repo would help strengthen an internal referral.",
      },
      followUpNudge: `Hey Marcus — wanted to follow up briefly on my note about the Sync Engine role. Happy to share a 2-minute Loom walkthrough of the local-first state store I built if helpful before you decide on a referral!`,
      warmthStrategyTips: [
        "Anchor open-source peers in concrete code or PR interactions rather than generic praise.",
        "Highlight interactive demos or benchmarks—product-focused companies prize craft and velocity proof.",
      ],
    },
  },
  {
    key: "vercel-alumni",
    name: "Priya Nair",
    role: "Engineering Manager, Edge Runtime",
    company: "Vercel",
    email: "priya.n.example@vercel.com",
    linkedinUrl: "https://linkedin.com/in/priya-nair-example",
    relationship: "ALUMNI",
    warmthScore: 3,
    status: "IDENTIFIED",
    targetRole: "Senior Distributed Systems Engineer",
    notes: "University CS alumni (Class of '19). Spoke at the alumni panel on Edge isolate cold starts.",
    assets: {
      referralEmailSubject: "Fellow CS alum — Edge Runtime talk & Distributed Systems role",
      referralEmailBody: `Hi Priya,

Fellow CS alum here—I caught your recent alumni panel remarks on trimming Edge isolate cold-start latencies and really appreciated the breakdown on V8 snapshot warmups.

I'm currently exploring Senior Distributed Systems roles and noticed Vercel is hiring on the platform side. With my background building multi-region API gateways and low-latency caching layers, I'd be grateful for a quick 15-minute chat to hear your perspective on the team's 2027 technical roadmap—and if aligned, any guidance on applying or getting referred.

Included a quick summary below so you can skim my background in 10 seconds. Appreciate your time!

Warm regards,
Candidate`,
      forwardableBlurb: `Candidate is a Senior Systems Engineer (CS Alum) experienced in multi-region edge caching, Go/Rust proxy routing, and p99 latency optimization. Reduced cold-start overhead by 45% across production serverless workloads. Proof-of-work portfolio: https://careerpilot.app/p/demo`,
      linkedinConnectionNote:
        "Hi Priya! Fellow CS alum—loved your panel insights on Edge isolate cold starts. Seeing Vercel's Distributed Systems role, I'd value 15 mins to hear your take on the platform team.",
      coffeeChatAgenda: {
        durationMinutes: 15,
        opener: "Shared university alumni tie + one specific takeaway from her Edge isolate talk.",
        keyQuestions: [
          "What differentiated engineers who thrived on the Edge Runtime team during your tenure as EM?",
          "How do you structure reliability vs. developer-experience trade-offs in sub-10ms routing layers?",
          "Are there specific distributed systems fundamentals your team weights heaviest in technical loops?",
        ],
        closingAsk: "Ask for candid advice on whether your systems portfolio aligns before asking directly for a referral.",
      },
      followUpNudge: `Hi Priya — checking back in briefly! I'd still love 10-15 minutes to learn from your experience leading the Edge Runtime team whenever your schedule clears up.`,
      warmthStrategyTips: [
        "For medium-warmth alumni ties (3/5), ask for 15-minute insight first rather than leading with a cold referral demand.",
        "Reference a specific talk, post, or shared campus connection to verify authenticity.",
      ],
    },
  },
];

const RELATIONSHIP_LABELS: Record<string, string> = {
  COLLEAGUE: "former direct colleague",
  ALUMNI: "fellow school/company alumni",
  MUTUAL: "mutual network connection",
  RECRUITER: "internal technical recruiter",
  FOUNDER: "founder or executive lead",
  OPEN_SOURCE: "open-source or GitHub peer",
};

/**
 * Generates relationship-calibrated referral outreach assets via OpenAI or heuristic fallback.
 */
export async function generateReferralOutreachAssets(
  input: GenerateReferralAssetsInput
): Promise<ReferralOutreachAssets> {
  const candidateName = input.candidateName?.trim() || "Candidate";
  const targetRole = input.targetRole?.trim() || `Engineering role at ${input.company}`;
  const relLabel = RELATIONSHIP_LABELS[input.relationship] || "professional connection";
  const skillsSummary =
    input.topSkills && input.topSkills.length > 0
      ? input.topSkills.slice(0, 6).join(", ")
      : "TypeScript, Distributed Systems, PostgreSQL, React/Next.js";

  if (process.env.OPENAI_API_KEY) {
    try {
      const response = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [
          {
            role: "system",
            content: `You are an elite Silicon Valley Executive Career Strategist specializing in warm referrals and backchannel networking.
Generate high-signal, zero-cringe networking and referral assets calibrated to the candidate's relationship warmth (${input.warmthScore}/5) and tie type (${relLabel}).

Rules:
1. "referralEmailBody": Concise (< 160 words), warm, low-friction, references the shared tie or role context, and gives an easy out ("no pressure"). Mention that a forwardable blurb is below.
2. "forwardableBlurb": Third-person 2-3 sentence summary highlighting measurable impact, core stack, and portfolio URL (${input.portfolioUrl || "available on request"}) so the referrer can paste it directly into an internal ATS referral form.
3. "linkedinConnectionNote": MUST be strictly <= 290 characters. Natural, specific, no buzzwords.
4. "coffeeChatAgenda": 15-minute call structure with opener, 3 deeply thoughtful company/role questions, and a tactful closing ask.
5. "followUpNudge": Polite 2-3 sentence follow-up sent 5 days later.
6. "warmthStrategyTips": 2-3 tactical tips tailored to warmth score ${input.warmthScore}/5.

Respond ONLY with valid JSON matching:
{
  "referralEmailSubject": "string",
  "referralEmailBody": "string",
  "forwardableBlurb": "string",
  "linkedinConnectionNote": "string",
  "coffeeChatAgenda": {
    "durationMinutes": 15,
    "opener": "string",
    "keyQuestions": ["string", "string", "string"],
    "closingAsk": "string"
  },
  "followUpNudge": "string",
  "warmthStrategyTips": ["string", "string"]
}`,
          },
          {
            role: "user",
            content: `Contact: ${input.contactName} (${input.contactRole} at ${input.company})
Relationship: ${relLabel} (Warmth Score: ${input.warmthScore}/5)
Target Role: ${targetRole}
Candidate: ${candidateName} — ${input.candidateHeadline || "Senior Software Engineer"}
Candidate Bio / Context: ${input.candidateBio || "Full-stack & distributed systems engineer with strong shipping track record."}
Top Skills: ${skillsSummary}
Portfolio URL: ${input.portfolioUrl || "N/A"}
Additional Notes / Shared Context: ${input.customContext || "None provided"}`,
          },
        ],
        response_format: { type: "json_object" },
        temperature: 0.35,
      });

      const content = response.choices[0]?.message?.content;
      if (content) {
        const parsed = JSON.parse(content) as ReferralOutreachAssets;
        // Guarantee LinkedIn note stays safely under 300 characters
        if (parsed.linkedinConnectionNote && parsed.linkedinConnectionNote.length > 295) {
          parsed.linkedinConnectionNote = parsed.linkedinConnectionNote.slice(0, 292) + "...";
        }
        return parsed;
      }
    } catch (error) {
      console.warn("OpenAI referral generation failed, falling back to heuristic synthesizer:", error);
    }
  }

  return generateHeuristicReferralAssets(input, relLabel, skillsSummary, candidateName, targetRole);
}

function generateHeuristicReferralAssets(
  input: GenerateReferralAssetsInput,
  relLabel: string,
  skillsSummary: string,
  candidateName: string,
  targetRole: string
): ReferralOutreachAssets {
  const firstName = input.contactName.split(" ")[0] || input.contactName;
  const contextLine = input.customContext?.trim()
    ? `Given ${input.customContext.trim()}, I especially value your perspective.`
    : `Seeing your work as ${input.contactRole} at ${input.company} made me eager to reconnect.`;

  const isHighWarmth = input.warmthScore >= 4;
  const askSentence = isHighWarmth
    ? `If you feel comfortable submitting an internal referral, I'd truly appreciate it—I've added a quick forwardable blurb below to make it effortless.`
    : `Would you be open to a brief 15-minute chat so I can learn about the team's engineering culture before deciding whether to apply or ask for a referral?`;

  const rawLinkedin = `Hi ${firstName}! As a ${relLabel}, I've been following your work as ${input.contactRole} at ${input.company}. Exploring the ${targetRole} opening and would love to connect and swap notes!`;
  const linkedinConnectionNote =
    rawLinkedin.length > 295 ? rawLinkedin.slice(0, 292) + "..." : rawLinkedin;

  return {
    referralEmailSubject: `${isHighWarmth ? "Catching up + " : ""}${targetRole} at ${input.company}`,
    referralEmailBody: `Hi ${firstName},

Hope your week is going well! ${contextLine}

I recently noticed the ${targetRole} opening at ${input.company}. With my hands-on background in ${skillsSummary}, the team's technical direction looks like a strong match. ${askSentence}

No pressure at all if your week is packed—either way, I'd love to stay in touch!

Best,
${candidateName}`,
    forwardableBlurb: `${candidateName} (${input.candidateHeadline || "Senior Software Engineer"}) brings deep production expertise across ${skillsSummary}, with a track record of shipping scalable systems and high-velocity product architecture.${
      input.portfolioUrl ? ` Proof-of-work portfolio: ${input.portfolioUrl}` : ""
    }`,
    linkedinConnectionNote,
    coffeeChatAgenda: {
      durationMinutes: 15,
      opener: `2-minute intro grounding in your ${relLabel} connection and appreciating ${firstName}'s time.`,
      keyQuestions: [
        `What is the biggest technical or scaling problem ${input.company}'s engineering team is prioritizing over the next 6 months?`,
        `From your vantage point as ${input.contactRole}, what distinguishes engineers who thrive quickly on the ${targetRole} team?`,
        `How does collaboration between product, infrastructure, and leadership work day-to-day?`,
      ],
      closingAsk: isHighWarmth
        ? `Thank ${firstName} and confirm they have the forwardable blurb + resume link for the referral portal.`
        : `Thank ${firstName} for the candid insight and ask if they'd feel comfortable introducing you or submitting a referral.`,
    },
    followUpNudge: `Hi ${firstName} — just bumping this gently in case it got buried in inbox triage! Completely understand if schedules are tight; even a quick two-sentence perspective on ${input.company}'s team would mean a lot.`,
    warmthStrategyTips: [
      isHighWarmth
        ? "High warmth (4-5/5): Be direct and make referring you take < 30 seconds using the forwardable blurb."
        : "Lower/medium warmth (1-3/5): Ask for a 15-minute informational chat first to earn rapport before asking for a referral.",
      "Avoid attaching giant generic cover letters—link your live proof-of-work portfolio and concise 3-line blurb instead.",
      "Wait 5 business days before sending a single polite follow-up bump.",
    ],
  };
}
