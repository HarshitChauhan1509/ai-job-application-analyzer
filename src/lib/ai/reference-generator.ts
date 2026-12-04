/**
 * AI Reference Check Manager, Backchannel Strategy & Referee Prep Brief Engine
 * 
 * Helps late-stage candidates pass formal reference checks and executive backchannels cleanly:
 * 1. Permission & Availability Email (respectful check before handing details to recruiters).
 * 2. 1-Page Referee Prep Brief (reminds referee of shared wins, quantified impact, and target role rubric).
 * 3. Predicted Recruiter/HM Reference Call Questions + Growth-Area Framing Guide.
 * 4. Post-Reference Appreciation & Offer Outcome Thank-You Note.
 */

import { openai } from "./client";

export type RefereeRelationship =
  | "FORMER_MANAGER"
  | "TECH_LEAD"
  | "PEER_ENGINEER"
  | "DIRECT_REPORT"
  | "CLIENT_FOUNDER";

export interface PredictedReferenceQuestion {
  question: string;
  whatEvaluatorTests: string;
  calibrationNote: string;
}

export interface ReferencePrepAssets {
  permissionEmailSubject: string;
  permissionEmailBody: string;
  prepBriefSubject: string;
  prepBriefBody: string;
  predictedQuestions: PredictedReferenceQuestion[];
  thankYouNote: string;
  backchannelTips: string[];
}

export interface GenerateReferencePrepInput {
  refereeName: string;
  refereeRole: string;
  refereeCompany: string;
  relationship: string;
  workedTogetherAt?: string;
  workedTogetherYears?: string;
  projectsShared?: string;
  superpowers?: string;
  targetCompany?: string;
  targetRole?: string;
  candidateName?: string;
  candidateHeadline?: string;
}

export interface ReferencePresetContact {
  key: string;
  name: string;
  role: string;
  company: string;
  relationship: RefereeRelationship;
  workedTogetherAt: string;
  workedTogetherYears: string;
  email: string;
  phone: string;
  linkedinUrl: string;
  status: "READY" | "ASKED_PERMISSION" | "CONFIRMED" | "BRIEF_SENT" | "COMPLETED";
  projectsShared: string;
  superpowers: string;
  targetCompany: string;
  targetRole: string;
  assets: ReferencePrepAssets;
}

export const REFERENCE_PRESETS: ReferencePresetContact[] = [
  {
    key: "manager-stripe",
    name: "Rachel Hoffman",
    role: "Director of Platform Engineering",
    company: "CloudScale Labs",
    relationship: "FORMER_MANAGER",
    workedTogetherAt: "CloudScale Labs",
    workedTogetherYears: "2022–2024 (2.5 yrs)",
    email: "rachel.h.example@cloudscale.io",
    phone: "+1 (415) 555-0182",
    linkedinUrl: "https://linkedin.com/in/rachel-hoffman-example",
    status: "CONFIRMED",
    projectsShared: "Led multi-region Postgres shard migration (zero downtime) and rebuilt idempotent webhook dispatcher to 20k+ events/sec.",
    superpowers: "Ownership under incidents, pragmatic architecture trade-offs, mentoring 4 mid-level engineers to Senior.",
    targetCompany: "Stripe",
    targetRole: "Staff Backend Engineer - Payments Core",
    assets: {
      permissionEmailSubject: "Quick favor — Reference check for Staff Backend role at Stripe?",
      permissionEmailBody: `Hi Rachel,

Hope things are going smoothly with the platform org at CloudScale!

I'm wrapping up final-stage interviews for a Staff Backend Engineer role on Stripe's Payments Core team, and the recruiter asked for 2–3 leadership references (specifically a former engineering manager). Given how closely we partnered on the multi-region Postgres migration and webhook dispatcher, you immediately came to mind.

Would you feel comfortable serving as a reference over the next week or two? The call is typically a 20-minute chat with Stripe's hiring manager or recruiter. Zero pressure if your calendar is packed—if you're open to it, I'll send over a crisp 1-page prep brief so you don't have to dig through old performance reviews!

Best,
Candidate`,
      prepBriefSubject: "Prep Brief for Stripe Reference Call (20 mins) — Shared Wins & Context",
      prepBriefBody: `Hi Rachel,

Thank you again for agreeing to chat with the Stripe team! To save you any prep work, here is a quick 1-page cheat sheet covering the role and our shared projects at CloudScale Labs:

TARGET ROLE CONTEXT:
• Company / Team: Stripe — Payments Core (Staff Backend Engineer)
• What they evaluate heavily: Distributed systems correctness (idempotency, consistency under retries), operational rigor during incidents, and technical leadership across squads.

3 SHARED PROJECTS & METRICS TO REFERENCE (IF HELPFUL):
1. Idempotent Webhook Dispatcher Rewrite: Scaled delivery throughput to 20k+ events/sec with 99.99% durability and cut p99 tail latency by ~60%.
2. Zero-Downtime Multi-Region Postgres Sharding: Designed logical replication cutover plan and rollback safeguards across production customer traffic.
3. Incident Command & Mentorship: Served as primary incident commander for P0 database contention issues and mentored 4 engineers through promo cycles.

MY GROWTH AREA (SO WE'RE ALIGNED):
If asked "Where can Candidate grow next?", an honest framing I've been actively working on is delegating deep debugging early instead of jumping into P1 hotfixes myself—making more room for junior peers to build incident muscle.

Appreciate your support hugely—let me know if you need the recruiter's scheduling link resent!

Best,
Candidate`,
      predictedQuestions: [
        {
          question: "How would you rate Candidate's systems judgment and technical depth relative to the best Staff engineers you've managed?",
          whatEvaluatorTests: "Verifies whether your Staff-level scope was genuine authorship vs. riding coattails.",
          calibrationNote: "Ask Rachel to cite 1 specific design doc decision (e.g., choosing logical replication + idempotency constraints) where your judgment saved months of rework.",
        },
        {
          question: "How does Candidate react when a high-visibility project hits unexpected production turbulence or shifting exec priorities?",
          whatEvaluatorTests: "Emotional regulation, low ego, and incident composure.",
          calibrationNote: "Remind her of the calm triage cadence and blameless post-mortem you drove during the CloudScale database lock incident.",
        },
        {
          question: "What is one genuine area where Candidate can grow over the next 12 months?",
          whatEvaluatorTests: "Evaluators distrust fake 'works too hard' answers; they check for coachability vs. fatal collaboration flaws.",
          calibrationNote: "Align on an authentic Staff-transition growth area: stepping back earlier from hands-on P1 debugging so team members can earn ownership.",
        },
      ],
      thankYouNote: `Hi Rachel — Thank you so much for taking the time to speak with the Stripe hiring manager this week! Truly grateful for your sponsorship and feedback over the years. I'll keep you posted once the final offer decision lands!`,
      backchannelTips: [
        "Always get explicit email confirmation BEFORE handing phone/email details to a recruiter.",
        "Pre-align honestly on the 'growth area' question so your manager gives a thoughtful, coachable answer rather than pausing awkwardly.",
        "Match manager references to hiring manager calls and peer/tech-lead references to Staff IC calls.",
      ],
    },
  },
  {
    key: "cto-startup",
    name: "Arjun Mehta",
    role: "Co-Founder & CTO",
    company: "VectorFlow AI",
    relationship: "CLIENT_FOUNDER",
    workedTogetherAt: "VectorFlow AI (Seed -> Series A)",
    workedTogetherYears: "2020–2022 (2 yrs)",
    email: "arjun.example@vectorflow.ai",
    phone: "+1 (650) 555-0149",
    linkedinUrl: "https://linkedin.com/in/arjun-mehta-example",
    status: "BRIEF_SENT",
    projectsShared: "Founding engineer #3; shipped initial real-time telemetry ingestion API and enterprise RBAC permissions from zero to $1.2M ARR.",
    superpowers: "Zero-to-one product velocity, talking directly to design-partner customers, full-stack ownership.",
    targetCompany: "Linear",
    targetRole: "Senior Product Engineer",
    assets: {
      permissionEmailSubject: "Quick reference check for Senior Product Engineer role at Linear?",
      permissionEmailBody: `Hi Arjun,

Hope VectorFlow's Series B momentum is crushing it!

I'm in final-stage discussions with Linear for a Senior Product Engineer role. Because they prize founding-engineer speed, customer empathy, and end-to-end product craft, I'd love to list you as a founder reference reflecting our Seed-to-Series-A sprint at VectorFlow.

Would you be up for a quick 15–20 minute call (or email form) with their hiring lead sometime next week? Let me know and I'll send a short recap of our key milestones so it's effortless on your end.

Cheers,
Candidate`,
      prepBriefSubject: "Linear Reference Prep Brief (15 mins) — VectorFlow Milestones",
      prepBriefBody: `Hi Arjun,

Huge thanks for backing me with Linear! Here's a concise summary for your call:

• Target Role: Linear — Senior Product Engineer
• Key Themes Linear Cares About: High craft & 60fps UX polish, extreme product autonomy (minimal PM handholding), and fast customer-driven iteration.
• Shared Wins at VectorFlow:
  1. Built real-time telemetry ingestion pipeline + customer dashboard from scratch (first $1.2M ARR milestone).
  2. Paired directly with 10+ enterprise design partners on Slack to diagnose edge cases and ship same-day fixes.
  3. Owned both backend API design and sub-50ms frontend reactive updates.
• Growth Area Alignment: Balancing rapid MVP shipping velocity with comprehensive automated integration test coverage early on.

Thanks again, Arjun—really appreciate it!

Best,
Candidate`,
      predictedQuestions: [
        {
          question: "Would you hire Candidate again tomorrow as one of your first engineers?",
          whatEvaluatorTests: "The single highest-signal startup founder question ('enthusiastic yes' vs. polite hesitation).",
          calibrationNote: "Send Arjun the exact revenue milestone ($1.2M ARR) and customer sprint moments that made your partnership work.",
        },
        {
          question: "How independently could Candidate take an ambiguous customer problem from idea to production without PM specs?",
          whatEvaluatorTests: "Product engineering agency and design taste.",
          calibrationNote: "Highlight direct Slack threads with design partners where you scoped and shipped fixes end-to-end.",
        },
      ],
      thankYouNote: `Hi Arjun — huge thanks for hopping on the call with Linear! Always grateful for your mentorship since the VectorFlow days. Will update you as soon as news comes back!`,
      backchannelTips: [
        "Founders are short on time—keep Prep Brief bullets under 250 words so they can skim 2 minutes before the call.",
        "Warn founders if a company sends a structured async survey link (e.g., Checkr / Crosschq / Ashby) vs. a live phone screen.",
      ],
    },
  },
];

const RELATIONSHIP_LABELS: Record<string, string> = {
  FORMER_MANAGER: "Former Direct Manager",
  TECH_LEAD: "Staff / Principal Tech Lead",
  PEER_ENGINEER: "Senior Peer Engineer",
  DIRECT_REPORT: "Former Direct Report",
  CLIENT_FOUNDER: "Founder / CTO / Executive",
};

/**
 * Generates customized Reference Permission Email, 1-Page Prep Brief, Predicted Qs & Thank-You Note.
 */
export async function generateReferencePrepAssets(
  input: GenerateReferencePrepInput
): Promise<ReferencePrepAssets> {
  const candidateName = input.candidateName?.trim() || "Candidate";
  const relLabel = RELATIONSHIP_LABELS[input.relationship] || "former colleague";
  const targetCompany = input.targetCompany?.trim() || "my target company";
  const targetRole = input.targetRole?.trim() || "Senior/Staff Software Engineer";

  if (process.env.OPENAI_API_KEY) {
    try {
      const response = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [
          {
            role: "system",
            content: `You are an elite Silicon Valley Executive Career Coach specializing in late-stage reference check calibration and backchannel preparation.
Generate customized reference collateral for a ${relLabel} (${input.refereeName}, ${input.refereeRole} at ${input.refereeCompany}).

Rules:
1. "permissionEmailBody": Warm, polite check asking permission BEFORE sharing their contact details with the recruiter for ${targetRole} at ${targetCompany}. Offer a 1-page prep brief.
2. "prepBriefBody": Clean, scannable 1-page recap summarizing the target role's evaluation priorities, 2-3 specific shared projects/wins (${input.projectsShared || "technical architecture & delivery"}), superpowers (${input.superpowers || "ownership & velocity"}), and an honest, non-red-flag growth area framing.
3. "predictedQuestions": 3 realistic questions evaluators ask a ${relLabel}, explaining what the interviewer is really testing + how the referee should calibrate their answer.
4. "thankYouNote": Short warm note to send once the reference call completes.
5. "backchannelTips": 2-3 high-signal strategic tips for managing this reference relationship.

Respond ONLY with valid JSON:
{
  "permissionEmailSubject": "string",
  "permissionEmailBody": "string",
  "prepBriefSubject": "string",
  "prepBriefBody": "string",
  "predictedQuestions": [
    {
      "question": "string",
      "whatEvaluatorTests": "string",
      "calibrationNote": "string"
    }
  ],
  "thankYouNote": "string",
  "backchannelTips": ["string"]
}`,
          },
          {
            role: "user",
            content: `Candidate: ${candidateName} (${input.candidateHeadline || "Senior Software Engineer"})
Target Company: ${targetCompany}
Target Role: ${targetRole}

Referee: ${input.refereeName} (${input.refereeRole} @ ${input.refereeCompany})
Relationship: ${relLabel}
Worked Together At: ${input.workedTogetherAt || input.refereeCompany} (${input.workedTogetherYears || "Previous team"})
Shared Projects / Metrics: ${input.projectsShared || "Core production systems architecture and feature delivery"}
Candidate Superpowers Observed: ${input.superpowers || "High ownership, calm incident resolution, clean systems architecture"}`,
          },
        ],
        response_format: { type: "json_object" },
        temperature: 0.35,
      });

      const content = response.choices[0]?.message?.content;
      if (content) {
        return JSON.parse(content) as ReferencePrepAssets;
      }
    } catch (error) {
      console.warn("OpenAI reference prep synthesis failed, falling back to heuristic generator:", error);
    }
  }

  return generateHeuristicReferencePrep(input, relLabel, candidateName, targetCompany, targetRole);
}

function generateHeuristicReferencePrep(
  input: GenerateReferencePrepInput,
  relLabel: string,
  candidateName: string,
  targetCompany: string,
  targetRole: string
): ReferencePrepAssets {
  const firstName = input.refereeName.split(" ")[0] || input.refereeName;
  const org = input.workedTogetherAt || input.refereeCompany;
  const shared =
    input.projectsShared?.trim() ||
    `Core system architecture, cross-team execution, and high-reliability production launches at ${org}.`;
  const powers =
    input.superpowers?.trim() ||
    "High ownership, crisp technical trade-offs, and calm cross-functional collaboration.";

  return {
    permissionEmailSubject: `Quick favor — Reference check for ${targetRole} at ${targetCompany}?`,
    permissionEmailBody: `Hi ${firstName},

Hope everything is going great with you at ${input.refereeCompany}!

I'm wrapping up final conversations for a ${targetRole} role at ${targetCompany}, and they've asked for 2–3 references who know my engineering work closely. Given our partnership at ${org}, I'd be honored to list you as a ${relLabel.toLowerCase()} reference.

Would you feel comfortable hopping on a brief 15–20 minute call with their hiring team over the next week or so? Totally understand if you're swamped—if you're open to it, I'll follow up with a concise 1-page prep brief covering the role and our shared projects so it takes zero prep work on your end.

Best regards,
${candidateName}`,
    prepBriefSubject: `Reference Call Prep Brief (${targetCompany} — ${targetRole})`,
    prepBriefBody: `Hi ${firstName},

Thanks so much for backing me with the ${targetCompany} team! Here is a quick 1-page cheat sheet to save you time before the call:

TARGET ROLE CONTEXT:
• Company / Role: ${targetCompany} — ${targetRole}
• Core Focus: Strong engineering judgment, autonomous execution, and reliable production systems.

SHARED PROJECTS & IMPACT (${org}${input.workedTogetherYears ? ` · ${input.workedTogetherYears}` : ""}):
• ${shared}

KEY STRENGTHS TO HIGHLIGHT:
• ${powers}

GROWTH AREA FRAMING (SO WE'RE ALIGNED):
If asked "Where can ${candidateName} grow over the next year?", a fair framing is continuing to delegate deep implementation/debugging earlier as system scope grows so teammates build ownership alongside me.

Really appreciate your support—I'll update you right away once things wrap up!

Best,
${candidateName}`,
    predictedQuestions: [
      {
        question: `In what context did you work with ${candidateName}, and how did their technical performance compare to peers?`,
        whatEvaluatorTests: "Verifies depth of collaboration and checks for top-decile impact.",
        calibrationNote: `Ask ${firstName} to reference concrete project outcomes (${shared}) rather than general adjectives.`,
      },
      {
        question: `How does ${candidateName} handle technical disagreements or high-pressure deadlines?`,
        whatEvaluatorTests: "Evaluates coachability, ego control, and incident composure.",
        calibrationNote: "Point them toward a calm architecture discussion or production incident you resolved smoothly together.",
      },
      {
        question: `What is one area where ${candidateName} could grow or where you'd coach them next?`,
        whatEvaluatorTests: "Separates scripted praise from candid, coachable leadership self-awareness.",
        calibrationNote: "Pre-align on an authentic next-level stretch skill (e.g., broader org delegation or early stakeholder framing).",
      },
    ],
    thankYouNote: `Hi ${firstName} — thank you again for taking the time to speak with the ${targetCompany} team! Truly appreciate your sponsorship and support. I'll keep you posted as soon as we finalize next steps!`,
    backchannelTips: [
      "Always wait for explicit written consent before submitting a referee's phone or email to an ATS portal.",
      "Send the 1-page Prep Brief 24–48 hours before the scheduled call so shared metrics are top-of-mind.",
      "Follow up with a thank-you note and share the final offer outcome once signed.",
    ],
  };
}
