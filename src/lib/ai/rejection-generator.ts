/**
 * AI Rejection Post-Mortem, Feedback Ask & Pipeline Keep-Warm Engine
 * 
 * Turns rejections and late-stage ghosting into structured career leverage:
 * 1. Root-Cause Diagnosis calibrated to stage reached, resume match score, and prior debrief blind spots.
 * 2. Concrete Remediation Actions before the next interview loop.
 * 3. Gracious, non-defensive 1-sentence Calibration Feedback Request email.
 * 4. High-class 6-Month Keep-Warm Re-Engagement template + cooldown tracker.
 */

import { openai } from "./client";

export type RejectionStageReached =
  | "APPLICATION_SCREEN"
  | "RECRUITER_SCREEN"
  | "TECHNICAL_ROUND"
  | "ONSITE_FINAL";

export interface RejectionRemediationStep {
  area: string;
  action: string;
  suggestedToolPath: string;
}

export interface RejectionPostMortemAnalysis {
  signalType: string;
  headlineDiagnosis: string;
  rootCauseHypothesis: string;
  cooldownMonths: number;
  actionableRemediations: RejectionRemediationStep[];
  feedbackRequestEmail: {
    subject: string;
    body: string;
  };
  keepWarmNote: {
    subject: string;
    body: string;
  };
}

export interface GenerateRejectionPostMortemInput {
  company: string;
  role: string;
  stageReached: RejectionStageReached;
  suspectedReason?: string;
  rejectionEmailText?: string;
  candidateName?: string;
  matchScore?: number | null;
  priorDebriefBlindSpots?: string[];
}

export const REJECTION_PRESETS: Record<
  string,
  {
    company: string;
    role: string;
    stageReached: RejectionStageReached;
    rejectionEmailText: string;
    suspectedReason: string;
  }
> = {
  onsite: {
    company: "Stripe",
    role: "Staff Backend Engineer",
    stageReached: "ONSITE_FINAL",
    rejectionEmailText:
      "Thank you for taking the time to complete the final interviews with the Payments Core team. While the panel was impressed by your systems background and distributed trade-offs, we decided to move forward with another finalist whose experience aligns more closely with this specific headcount.",
    suspectedReason:
      "Final loop felt very close—ran short on time at the end of System Design before covering async ledger reconciliation.",
  },
  technical: {
    company: "Vercel",
    role: "Senior Frontend Platform Engineer",
    stageReached: "TECHNICAL_ROUND",
    rejectionEmailText:
      "We appreciate your enthusiasm for Vercel. After reviewing the technical pairing round, the team won't be advancing to the onsite stage at this time. We encourage you to stay in touch for future roles.",
    suspectedReason:
      "Live coding edge cases took slightly too long under Web Worker concurrency debugging.",
  },
  screen: {
    company: "Anthropic",
    role: "Product Engineer",
    stageReached: "APPLICATION_SCREEN",
    rejectionEmailText:
      "Thank you for applying to Anthropic. Due to high volume, we are unable to move forward with your application for this opening.",
    suspectedReason:
      "Applied cold via ATS without tailoring bullets for LLM streaming evals or getting an internal referral.",
  },
};

const STAGE_LABELS: Record<RejectionStageReached, string> = {
  APPLICATION_SCREEN: "Application / ATS Resume Screen",
  RECRUITER_SCREEN: "Recruiter Screen / Background Alignment",
  TECHNICAL_ROUND: "Technical Coding / System Design Screen",
  ONSITE_FINAL: "Final Loop / Hiring Committee",
};

/**
 * Generates a structured rejection post-mortem and recovery communications.
 */
export async function generateRejectionPostMortem(
  input: GenerateRejectionPostMortemInput
): Promise<RejectionPostMortemAnalysis> {
  const candidateName = input.candidateName?.trim() || "Candidate";
  const stageLabel = STAGE_LABELS[input.stageReached] || "Technical Round";

  if (process.env.OPENAI_API_KEY) {
    try {
      const response = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [
          {
            role: "system",
            content: `You are an elite Silicon Valley Executive Career Strategist performing an honest, compassionate, high-leverage Rejection Post-Mortem.
Analyze the stage reached (${stageLabel}), rejection email wording (note: most emails are legal boilerplate), resume match score, and prior debrief blind spots.

Respond ONLY with valid JSON:
{
  "signalType": "ATS_KEYWORD_MISMATCH | NARRATIVE_CALIBRATION | TECHNICAL_DEPTH | COMPETITIVE_RUNNER_UP | TIMING_OR_HEADCOUNT",
  "headlineDiagnosis": "string (crisp 6-10 word takeaway)",
  "rootCauseHypothesis": "string (2-4 sentences explaining most likely drop-off cause without empty platitudes)",
  "cooldownMonths": 6,
  "actionableRemediations": [
    {
      "area": "string",
      "action": "string",
      "suggestedToolPath": "/resumes | /network | /coach | /architect | /trajectory"
    }
  ],
  "feedbackRequestEmail": {
    "subject": "string",
    "body": "string (< 120 words, zero guilt-trip, asks for 1 sentence of calibration feedback)"
  },
  "keepWarmNote": {
    "subject": "string",
    "body": "string (< 130 words, gracious future-focused keep-warm note for after cooldown)"
  }
}`,
          },
          {
            role: "user",
            content: `Company: ${input.company}
Role: ${input.role}
Stage Reached: ${stageLabel}
Candidate Name: ${candidateName}
ATS Resume Match Score: ${input.matchScore ?? "Unknown"}%
Candidate's Suspected Reason / Notes: ${input.suspectedReason || "None provided"}
Prior Debrief Blind Spots: ${
              input.priorDebriefBlindSpots && input.priorDebriefBlindSpots.length > 0
                ? input.priorDebriefBlindSpots.join(" | ")
                : "None logged"
            }
Rejection Email Text:
${input.rejectionEmailText || "Standard rejection notice"}`,
          },
        ],
        response_format: { type: "json_object" },
        temperature: 0.35,
      });

      const content = response.choices[0]?.message?.content;
      if (content) {
        return JSON.parse(content) as RejectionPostMortemAnalysis;
      }
    } catch (error) {
      console.warn("OpenAI rejection post-mortem failed, using heuristic analyzer:", error);
    }
  }

  return generateHeuristicPostMortem(input, candidateName);
}

function generateHeuristicPostMortem(
  input: GenerateRejectionPostMortemInput,
  candidateName: string
): RejectionPostMortemAnalysis {
  const { company, role, stageReached, matchScore, priorDebriefBlindSpots, suspectedReason } = input;

  if (stageReached === "APPLICATION_SCREEN") {
    return {
      signalType: "ATS_KEYWORD_MISMATCH",
      headlineDiagnosis: "Top-of-Funnel Filtering / Cold ATS Bottleneck",
      rootCauseHypothesis: `Rejections at the initial application stage rarely reflect true engineering capability—they signal either cold ATS queue saturation${
        matchScore && matchScore < 80 ? ` (ATS fit scored ${matchScore}%)` : ""
      } or lack of an internal advocate forwarding your profile directly to the hiring manager.`,
      cooldownMonths: 3,
      actionableRemediations: [
        {
          area: "ATS Resume Alignment",
          action: `Generate a role-specific tailored variant explicitly mirroring ${company}'s core stack and metrics.`,
          suggestedToolPath: "/resumes",
        },
        {
          area: "Warm Referral Bypass",
          action: `Map 1–2 alumni, ex-colleagues, or OSS peers at ${company} before submitting to the portal next time.`,
          suggestedToolPath: "/network",
        },
        {
          area: "Direct Founder / HM Outreach",
          action: "Send a 3-sentence proof-of-work pitch alongside ATS applications.",
          suggestedToolPath: "/applications",
        },
      ],
      feedbackRequestEmail: {
        subject: `Thank you — ${role} application at ${company}`,
        body: `Hi ${company} Recruiting Team,

Thank you for letting me know regarding the ${role} opening. I remain a big admirer of what ${company} is building and would love to stay on your radar as the team grows.

If you happen to have 15 seconds, was there a specific background requirement my resume missed so I can calibrate better for future openings? Completely understand if volume prevents replying—wishing the team a great quarter!

Best,
${candidateName}`,
      },
      keepWarmNote: {
        subject: `Checking back in — ${role} / new launches at ${company}`,
        body: `Hi there,

Hope your quarter at ${company} is going well! We were in touch a few months ago regarding the ${role} team. Since then, I've shipped several new production projects directly aligned with your stack (portfolio link below).

Would love to stay connected and keep an eye out for upcoming engineering openings next quarter!

Best,
${candidateName}`,
      },
    };
  }

  if (stageReached === "RECRUITER_SCREEN") {
    return {
      signalType: "NARRATIVE_CALIBRATION",
      headlineDiagnosis: "Role Scope, Compensation Band, or Pitch Calibration Gap",
      rootCauseHypothesis: `Advancing past resume review proves your technical baseline qualified, while dropping at the recruiter screen typically points to level/comp band mismatch, unclear 60-second positioning, or hiring urgency favoring an immediate domain match.`,
      cooldownMonths: 4,
      actionableRemediations: [
        {
          area: "60-Second Elevator Pitch",
          action: "Tighten your narrative around exact scope, ownership metrics, and target role fit using the War Room studio.",
          suggestedToolPath: "/coach",
        },
        {
          area: "Level & Compensation Calibration",
          action: `Cross-check ${company}'s Levels.fyi bands in the Company Intel Dossier before quoting target numbers early.`,
          suggestedToolPath: "/applications",
        },
      ],
      feedbackRequestEmail: {
        subject: `Thank you + quick question (${role} at ${company})`,
        body: `Hi [Recruiter Name],

Thank you for taking the time to speak with me and for updating me on the ${role} search.

I really enjoyed learning about ${company}'s roadmap. If you have a brief moment, I'd be grateful for one sentence of candid feedback on whether the gap was technical domain alignment, leveling, or timing—it helps me sharpen my focus ahead.

Thanks again, and hope our paths cross soon!

Best,
${candidateName}`,
      },
      keepWarmNote: {
        subject: `Staying connected — ${company} engineering roles`,
        body: `Hi [Recruiter Name],

Hope things are moving smoothly at ${company}! Wanted to drop a quick hello after our chat earlier this year regarding the ${role} opening. If new headcount opens up aligned with my distributed systems & full-stack background, I'd love to reconnect.

Best,
${candidateName}`,
      },
    };
  }

  if (stageReached === "ONSITE_FINAL") {
    const spotHint =
      priorDebriefBlindSpots && priorDebriefBlindSpots.length > 0
        ? ` Logged debrief notes also highlighted: "${priorDebriefBlindSpots[0]}".`
        : "";
    return {
      signalType: "COMPETITIVE_RUNNER_UP",
      headlineDiagnosis: "Late-Stage Finalist — Narrow Calibration or Runner-Up Margin",
      rootCauseHypothesis: `Reaching the final onsite at ${company} confirms you cleared the technical bar. Final-stage decisions often come down to razor-thin headcount competition (1 slot across 2–3 strong finalists) or minor Staff-level depth nuances.${spotHint}${
        suspectedReason ? ` Candidate note: ${suspectedReason}` : ""
      }`,
      cooldownMonths: 6,
      actionableRemediations: [
        {
          area: "Deepen System Architecture Polish",
          action: "Run 2 full end-to-end architecture walkthroughs focusing on failure modes, reconciliation, and pacing.",
          suggestedToolPath: "/architect",
        },
        {
          area: "Executive STAR Quantification",
          action: "Rehearse concise high-ROI leadership metrics in AI Voice Coach before your next final loop.",
          suggestedToolPath: "/coach",
        },
        {
          area: "6-Month Re-Entry Pipeline",
          action: `Mark ${company}'s 6-month re-entry date and maintain light contact with your interviewers on LinkedIn.`,
          suggestedToolPath: "/network",
        },
      ],
      feedbackRequestEmail: {
        subject: `Thank you & quick note — ${role} final loop`,
        body: `Hi [Recruiter / Hiring Manager Name],

Thank you for the update and for coordinating such a thoughtful final interview loop at ${company}. Meeting the team confirmed how strong the engineering culture is, and I appreciate everyone's time.

Since I genuinely enjoyed the conversations, I'd love to stay on ${company}'s radar for future team openings. If the panel shared a single actionable growth area I could sharpen over the next few months, I would truly value hearing it—no pressure at all!

Wishing you and the team a great finish to the quarter,
${candidateName}`,
      },
      keepWarmNote: {
        subject: `Checking back in — 6 months after ${company} final loop`,
        body: `Hi [Hiring Manager / Recruiter Name],

Hope you and the ${company} team are doing great! It's been about six months since our ${role} conversations, and I've kept following ${company}'s recent launches closely.

Over the past two quarters I've deepened my production work in [Key System / Architecture Area]. Since I loved meeting the team earlier this year, I'd be thrilled to reconnect if you're hiring again this half!

Warm regards,
${candidateName}`,
      },
    };
  }

  // Default: TECHNICAL_ROUND
  const blindHint =
    priorDebriefBlindSpots && priorDebriefBlindSpots.length > 0
      ? ` Prior debrief telemetry pointed to: "${priorDebriefBlindSpots[0]}".`
      : "";
  return {
    signalType: "TECHNICAL_DEPTH",
    headlineDiagnosis: "Technical / System Design Calibration Bar Miss",
    rootCauseHypothesis: `Dropping right after the technical screen indicates your resume and narrative passed initial filtering, but the panel wanted tighter execution on live edge cases, complexity pacing, or deep system trade-offs.${blindHint}${
      suspectedReason ? ` Context noted: ${suspectedReason}` : ""
    }`,
    cooldownMonths: 6,
    actionableRemediations: [
      {
        area: "Targeted Technical Drills",
        action: `Drill ${company}-style coding & system design prompts inside Question Bank and Architect Studio.`,
        suggestedToolPath: "/coach/questions",
      },
      {
        area: "Skill Gap Roadmap",
        action: "Verify whether any architectural gap needs a focused Proof-of-Work build over the next 4 weeks.",
        suggestedToolPath: "/trajectory",
      },
    ],
    feedbackRequestEmail: {
      subject: `Thank you — ${role} technical interview at ${company}`,
      body: `Hi [Recruiter Name],

Thank you for updating me on the ${role} process and for setting up the technical round.

I really enjoyed the technical discussion with the engineering team. If the interviewer happened to note one specific area I should focus on sharpening before future loops, I'd be grateful for a quick line of feedback—no problem at all if policy restricts sharing details.

Best regards,
${candidateName}`,
    },
    keepWarmNote: {
      subject: `Reconnecting — ${company} Engineering`,
      body: `Hi [Recruiter Name],

Hope all is well at ${company}! Checking back in several months after our ${role} technical screen. I've since shipped major distributed & full-stack systems projects and would love to be considered if new roles open up!

Best,
${candidateName}`,
    },
  };
}
