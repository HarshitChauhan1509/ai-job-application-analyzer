/**
 * AI Offer Acceptance, Counter-Offer Defense & Resignation Transition Kit
 *
 * Equips closing-stage candidates with:
 * 1. Enthusiastic acceptance & start-date confirmation email
 * 2. Live 1:1 manager resignation script + concise formal notice letter
 * 3. Current-employer counter-offer defense rebuttals (anti-boomerang scripts)
 * 4. High-grace runner-up decline notes (turning competing VPs/recruiters into lifelong allies)
 * 5. Structured 10-day knowledge transfer & exit hygiene checklist
 */

import { openai } from "./client";

export type ExitPosture =
  | "WARM_ALUMNI"
  | "COUNTER_OFFER_DEFENSE"
  | "FIRM_BOUNDARY"
  | "INTERNAL_TRANSFER";

export const EXIT_POSTURES: {
  value: ExitPosture;
  label: string;
  cue: string;
}[] = [
  {
    value: "WARM_ALUMNI",
    label: "Warm Alumni Exit",
    cue: "Grateful parting; preserves manager as a future Tier-1 reference",
  },
  {
    value: "COUNTER_OFFER_DEFENSE",
    label: "Counter-Offer Shield",
    cue: "Pre-arms scripts against urgent 15–20% retention matches & guilt trips",
  },
  {
    value: "FIRM_BOUNDARY",
    label: "Clean & Crisp Boundary",
    cue: "Neutral, unemotional exit from low-trust or burnout environments",
  },
  {
    value: "INTERNAL_TRANSFER",
    label: "Team / Org Transfer",
    cue: "Tactful internal handoff keeping cross-org goodwill intact",
  },
];

export interface CounterOfferObjection {
  managerPitch: string;
  hiddenTrap: string;
  politeFirmScript: string;
}

export interface RunnerUpDeclineEmail {
  company: string;
  subject: string;
  body: string;
}

export interface TransitionChecklistItem {
  id: string;
  dayWindow: string;
  task: string;
  whyItMatters: string;
}

export interface OfferTransitionKit {
  executiveSummary: string;
  acceptanceEmailSubject: string;
  acceptanceEmailBody: string;
  managerCallScript: string;
  formalResignationSubject: string;
  formalResignationBody: string;
  counterOfferDefense: CounterOfferObjection[];
  runnerUpDeclines: RunnerUpDeclineEmail[];
  handoverChecklist: TransitionChecklistItem[];
}

export interface TransitionInputParams {
  acceptedCompany: string;
  acceptedRole: string;
  currentCompany?: string;
  runnerUpCompanies?: string;
  noticeDays: number;
  exitPosture: ExitPosture;
  startDateTarget?: string;
  contextNotes?: string;
}

function buildHeuristicTransitionKit(params: TransitionInputParams): OfferTransitionKit {
  const accepted = params.acceptedCompany.trim();
  const role = params.acceptedRole.trim();
  const current = params.currentCompany?.trim() || "my current company";
  const startLabel = params.startDateTarget?.trim() || "two weeks from final background clearance";

  const parsedRunnerUps = (params.runnerUpCompanies || "")
    .split(/[,;\n]/)
    .map((s) => s.trim())
    .filter(Boolean);

  const runnerUpList = parsedRunnerUps.length > 0 ? parsedRunnerUps : ["Competing Finalist Team"];

  const counterOfferDefense: CounterOfferObjection[] = [
    {
      managerPitch: `"Hold on — before you resign, what if we match ${accepted}'s base salary and promote you next cycle?"`,
      hiddenTrap:
        "75–85% of engineers who accept reactive counter-offers still leave or get managed out within 12 months because trust around loyalty is permanently altered, and structural scope/roadmap issues remain unchanged.",
      politeFirmScript: `"I genuinely appreciate how much you value my work here, and that means a lot. My decision isn't driven solely by short-term compensation — I'm moving for the specific architectural scope at ${accepted} and have already committed my word to their team. Let's focus these next ${params.noticeDays} days on handing off cleanly."`,
    },
    {
      managerPitch: `"Leaving right before the Q3 launch is going to put the team in a terrible bind — can you delay your start date by 6 weeks?"`,
      hiddenTrap:
        "Elastic departure dates trigger offer recission risk at the new employer and rarely fix chronic understaffing.",
      politeFirmScript: `"I care deeply about the launch succeeding, which is why I'm documenting our runbooks, feature flags, and open PRs starting today. My start date with ${accepted} is locked, so let's prioritize the top 3 risk areas this week so the squad stays fully unblocked."`,
    },
    {
      managerPitch: `"Why didn't you tell me you were unhappy? I thought we were aligned."`,
      hiddenTrap:
        "Getting pulled into a defensive post-mortem turns an exit conversation adversarial and burns your future reference.",
      politeFirmScript: `"You've been great to work with — I wasn't actively running away from this team. This specific ${role} opportunity at ${accepted} aligns directly with my long-term technical path, and I wanted to tell you face-to-face as soon as my decision was final."`,
    },
  ];

  const runnerUpDeclines: RunnerUpDeclineEmail[] = runnerUpList.map((comp) => ({
    company: comp,
    subject: `Thank you & decision update — ${role} at ${comp}`,
    body: `Hi [Hiring Manager / Recruiter Name],

Thank you so much for the time, candor, and thoughtful technical conversations throughout the ${role} loop at ${comp}. Meeting the engineering team was genuinely a highlight of my search.

After weighing all factors closely, I've decided to accept another offer that aligns best with my immediate family/scope constraints. This was not an easy decision — I walked away with huge respect for what you're building at ${comp}.

I'd love to stay connected on LinkedIn and cheer on the team's upcoming launches. Wishing you and the group a strong quarter ahead!

Warmly,
[Your Name]`,
  }));

  return {
    executiveSummary: `Complete ${params.noticeDays}-day exit, acceptance & anti-counter-offer playbook for joining ${accepted} as ${role}${params.currentCompany ? ` from ${current}` : ""}.`,
    acceptanceEmailSubject: `Excited to accept! — ${role} Offer at ${accepted}`,
    acceptanceEmailBody: `Hi [Recruiter / Hiring Manager Name],

I'm thrilled to formally accept the offer for ${role} at ${accepted}! Thank you both for the clear conversations and thoughtful loop — I'm genuinely excited to build with the team.

I've signed the offer agreement in the portal. Assuming standard background check clearance stays on track, I'm targeting ${startLabel} as my start date (allowing a clean ${params.noticeDays}-day transition at ${current}).

Please let me know if you need any equipment preferences, payroll onboarding forms, or I-9 details in advance.

Best,
[Your Name]`,
    managerCallScript: `Opening (first 30 seconds — keep warm & unambiguous):
"Hey [Manager Name], thanks for hopping on. I have some bittersweet news to share directly with you first — I've accepted an offer for a ${role} position at ${accepted}, and my last day here will be [Last Date, ${params.noticeDays} days out]."

Pause & let them react without over-explaining. Then add:
"I've learned a ton working with you and the team at ${current}. Over the next ${Math.max(5, Math.round(params.noticeDays * 0.7))} business days, my #1 priority is making sure every service I own has clear runbooks, open PRs are landed cleanly, and zero knowledge walks out the door."`,
    formalResignationSubject: `Resignation Notice — [Your Name] (Last Day: [Final Date])`,
    formalResignationBody: `Hi [Manager Name] and HR,

Following our conversation today, please accept this email as formal notice of my resignation from my position at ${current}. My final day will be [Final Date] (${params.noticeDays} days' notice).

Thank you for the opportunities and mentorship during my time on the team. I will dedicate my remaining days to documenting architecture context, wrapping up active deliverables, and ensuring a smooth transition for everyone.

Please let me know the standard offboarding steps for laptop return, final paycheck, and PTO payout.

Sincerely,
[Your Name]`,
    counterOfferDefense,
    runnerUpDeclines,
    handoverChecklist: [
      {
        id: "tk-1",
        dayWindow: "Before Giving Notice",
        task: "Confirm written countersigned offer & clear background check contingencies at " + accepted,
        whyItMatters: "Never resign on a verbal offer; protect against freezes or delayed start dates.",
      },
      {
        id: "tk-2",
        dayWindow: "Before Giving Notice",
        task: "Download personal W-2s, pay stubs, 401k/equity grant agreements & performance review metrics (no proprietary company code/IP)",
        whyItMatters: "Email access gets revoked immediately on termination notice in many companies.",
      },
      {
        id: "tk-3",
        dayWindow: "Day 1",
        task: "Deliver resignation verbally in a live 1:1 with your direct manager BEFORE sending the formal email to HR",
        whyItMatters: "Preserves high trust so your manager stays an enthusiastic future reference.",
      },
      {
        id: "tk-4",
        dayWindow: "Day 1–2",
        task: "Send warm, personalized decline emails to runner-up companies (" + runnerUpList.join(", ") + ")",
        whyItMatters: "Closing loops fast keeps hiring VPs and recruiters eager to fast-track you in 2 years.",
      },
      {
        id: "tk-5",
        dayWindow: "Days 3–7",
        task: "Transfer on-call rotation ownership, Terraform/cloud permissions, and record 2 short Loom architecture walkthroughs",
        whyItMatters: "Eliminates post-exit Slack pings and cement your Staff reputation as a high-craft builder.",
      },
      {
        id: "tk-6",
        dayWindow: `Day ${params.noticeDays}`,
        task: "Connect on LinkedIn with 4–5 key peers/staff engineers & share personal contact email before badge/laptop return",
        whyItMatters: "Compounds your warm backchannel network for your entire career.",
      },
    ],
  };
}

/**
 * Generates an executive Offer Acceptance, Counter-Offer Defense & Resignation Transition Kit.
 */
export async function generateOfferTransitionKit(
  params: TransitionInputParams
): Promise<OfferTransitionKit> {
  const heuristic = buildHeuristicTransitionKit(params);

  if (!process.env.OPENAI_API_KEY || process.env.OPENAI_API_KEY === "dummy-key-for-build") {
    return heuristic;
  }

  try {
    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      temperature: 0.35,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content: `You are an Executive Career Strategist helping a Senior/Staff engineer navigate offer acceptance, graceful competing-offer declines, counter-offer traps, and high-trust resignation exits.
Respond strictly in JSON matching this schema:
{
  "executiveSummary": string,
  "acceptanceEmailSubject": string,
  "acceptanceEmailBody": string,
  "managerCallScript": string,
  "formalResignationSubject": string,
  "formalResignationBody": string,
  "counterOfferDefense": [{ "managerPitch": string, "hiddenTrap": string, "politeFirmScript": string }],
  "runnerUpDeclines": [{ "company": string, "subject": string, "body": string }],
  "handoverChecklist": [{ "id": string, "dayWindow": string, "task": string, "whyItMatters": string }]
}
Keep emails concise, emotionally intelligent, zero corporate fluff, and preserve all company names supplied.`,
        },
        {
          role: "user",
          content: `Accepted Company: ${params.acceptedCompany}
Accepted Role: ${params.acceptedRole}
Current Company: ${params.currentCompany || "Current Employer"}
Runner-Up Competing Companies: ${params.runnerUpCompanies || "None specified"}
Notice Period Days: ${params.noticeDays}
Exit Posture: ${params.exitPosture}
Target Start Date: ${params.startDateTarget || "Standard 2 weeks post clearance"}
Context Notes: ${params.contextNotes || "Standard engineering transition"}`,
        },
      ],
    });

    const content = completion.choices[0]?.message?.content;
    if (!content) return heuristic;

    const parsed = JSON.parse(content) as Partial<OfferTransitionKit>;
    return {
      executiveSummary: parsed.executiveSummary || heuristic.executiveSummary,
      acceptanceEmailSubject:
        parsed.acceptanceEmailSubject || heuristic.acceptanceEmailSubject,
      acceptanceEmailBody: parsed.acceptanceEmailBody || heuristic.acceptanceEmailBody,
      managerCallScript: parsed.managerCallScript || heuristic.managerCallScript,
      formalResignationSubject:
        parsed.formalResignationSubject || heuristic.formalResignationSubject,
      formalResignationBody:
        parsed.formalResignationBody || heuristic.formalResignationBody,
      counterOfferDefense:
        Array.isArray(parsed.counterOfferDefense) && parsed.counterOfferDefense.length > 0
          ? parsed.counterOfferDefense
          : heuristic.counterOfferDefense,
      runnerUpDeclines:
        Array.isArray(parsed.runnerUpDeclines) && parsed.runnerUpDeclines.length > 0
          ? parsed.runnerUpDeclines
          : heuristic.runnerUpDeclines,
      handoverChecklist:
        Array.isArray(parsed.handoverChecklist) && parsed.handoverChecklist.length > 0
          ? parsed.handoverChecklist.map((item, idx) => ({
              id: item.id || `tk-${idx + 1}`,
              dayWindow: item.dayWindow || "Transition",
              task: item.task || "",
              whyItMatters: item.whyItMatters || "",
            }))
          : heuristic.handoverChecklist,
    };
  } catch (error) {
    console.error("Error generating offer transition kit, using heuristic fallback:", error);
    return heuristic;
  }
}

export interface TransitionPresetSample {
  id: string;
  label: string;
  input: TransitionInputParams;
  kit: OfferTransitionKit;
}

const TRANSITION_PRESET_CONFIGS: Record<string, { label: string; input: TransitionInputParams }> = {
  "counter-shield": {
    label: "Senior -> Staff Offer + Counter-Offer Shield (Stripe / BigCo)",
    input: {
      acceptedCompany: "Stripe",
      acceptedRole: "Staff Backend Engineer",
      currentCompany: "LegacyFin Corp",
      runnerUpCompanies: "Linear, Datadog",
      noticeDays: 14,
      exitPosture: "COUNTER_OFFER_DEFENSE",
      startDateTarget: "3 weeks out (including 1 week recharge)",
      contextNotes: "Current manager may offer a reactive retention bump due to Q3 billing project.",
    },
  },
  "startup-warm-exit": {
    label: "Warm Alumni Exit -> Series A Founding Role",
    input: {
      acceptedCompany: "Veloce AI",
      acceptedRole: "Founding Systems Engineer",
      currentCompany: "CloudScale Systems",
      runnerUpCompanies: "Vercel",
      noticeDays: 14,
      exitPosture: "WARM_ALUMNI",
      startDateTarget: "Next month 1st Monday",
      contextNotes: "Great relationship with EM and Staff peers; want to keep door open and get strong references.",
    },
  },
};

export const TRANSITION_KIT_PRESETS: Record<string, TransitionPresetSample> = Object.fromEntries(
  Object.entries(TRANSITION_PRESET_CONFIGS).map(([id, cfg]) => [
    id,
    {
      id,
      label: cfg.label,
      input: cfg.input,
      kit: buildHeuristicTransitionKit(cfg.input),
    },
  ])
);
