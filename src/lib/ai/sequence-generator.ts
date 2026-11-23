import { openai } from "./client";

export interface SequenceStepDraft {
  stepNumber: 1 | 2 | 3;
  dayOffset: number; // 0, 4, 9
  stepName: string;
  subject: string;
  body: string;
  purpose: string;
  talkingPoints: string[];
}

export interface SequenceGenerationInput {
  company: string;
  position: string;
  jobDescription?: string;
  recipientName?: string;
  recipientRole?: string; // "Founder", "CTO", "Engineering Manager"
  candidateName: string;
  candidateSkills: string[];
  topProject?: {
    name: string;
    description?: string;
    url?: string;
  };
  publicPortfolioUrl?: string;
}

export interface SequenceGenerationResult {
  steps: SequenceStepDraft[];
  companyMissionPitch: string;
  recommendedCadenceDays: number[];
}

/**
 * Synthesizes a structured 3-touchpoint cold outreach and follow-up sequence
 */
export async function generateOutreachSequence(
  input: SequenceGenerationInput
): Promise<SequenceGenerationResult> {
  const recipient = input.recipientName || (input.recipientRole ? `${input.recipientRole}` : "Team");
  const topSkills = input.candidateSkills.slice(0, 4).join(", ") || "TypeScript, Next.js, PostgreSQL";
  const projectDetail = input.topProject
    ? `${input.topProject.name}: ${input.topProject.description || "Production system"}`
    : "Distributed fullstack systems and offline-first state synchronization engines";

  if (process.env.OPENAI_API_KEY && process.env.OPENAI_API_KEY !== "dummy-key-for-build") {
    try {
      const prompt = `You are a legendary tech founder outreach strategist and outbound recruiter who writes high-converting engineering cold email sequences.
Generate a structured 3-touchpoint sequence for a candidate pitching a hiring lead:

Candidate Name: ${input.candidateName}
Target Company: ${input.company}
Target Position: ${input.position}
Recipient: ${recipient} (${input.recipientRole || "Hiring Lead"})
Candidate Core Skills: ${topSkills}
Featured Proof-of-Work Project: ${projectDetail}
Portfolio URL: ${input.publicPortfolioUrl || "https://careerpilot.app/p/demo"}

Requirements:
- Step 1 (Day 0: Initial Hook & Proof-of-Work Pitch): Under 140 words. Grounded in target company's engineering challenge, references candidate's project and portfolio, ends with a casual low-pressure question.
- Step 2 (Day 4: Technical Value-Add Bump): Under 90 words. Threaded subject ("Re: ..."). Adds a concrete technical thought or nuance about their stack or architecture without being pushy.
- Step 3 (Day 9: Graceful Closing-the-Loop): Under 60 words. Threaded subject. Respectful "closing the loop / breakup" note, acknowledging busy sprint priorities and leaving the door open.

Return strict, valid JSON matching this schema:
{
  "companyMissionPitch": "Brief 1-sentence analysis of why the candidate fits this company",
  "recommendedCadenceDays": [0, 4, 9],
  "steps": [
    {
      "stepNumber": 1,
      "dayOffset": 0,
      "stepName": "Initial Hook & Proof-of-Work",
      "subject": "Compelling subject line without spam words",
      "body": "Email body",
      "purpose": "Why this email converts",
      "talkingPoints": ["Point 1", "Point 2"]
    },
    {
      "stepNumber": 2,
      "dayOffset": 4,
      "stepName": "Technical Value-Add Bump",
      "subject": "Re: [Step 1 subject]",
      "body": "Email body",
      "purpose": "Adds technical value instead of generic 'just bumping this'",
      "talkingPoints": ["Point 1", "Point 2"]
    },
    {
      "stepNumber": 3,
      "dayOffset": 9,
      "stepName": "Graceful Closing-the-Loop",
      "subject": "Re: [Step 1 subject]",
      "body": "Email body",
      "purpose": "Low pressure, preserves goodwill, creates urgency by taking the offer away",
      "talkingPoints": ["Point 1"]
    }
  ]
}`;

      const response = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [{ role: "user", content: prompt }],
        response_format: { type: "json_object" },
        temperature: 0.7,
      });

      const content = response.choices[0]?.message?.content;
      if (content) {
        const parsed = JSON.parse(content);
        if (parsed.steps && parsed.steps.length === 3) {
          return {
            steps: parsed.steps,
            companyMissionPitch: parsed.companyMissionPitch || `${input.candidateName}'s background in ${topSkills} aligns closely with ${input.company}'s engineering goals.`,
            recommendedCadenceDays: parsed.recommendedCadenceDays || [0, 4, 9],
          };
        }
      }
    } catch (err) {
      console.warn("[SequenceGenerator] OpenAI generation error, using deterministic synthesis:", err);
    }
  }

  // Deterministic high-signal fallback
  return generateFallbackSequence(input, recipient, topSkills, projectDetail);
}

function generateFallbackSequence(
  input: SequenceGenerationInput,
  recipient: string,
  topSkills: string,
  projectDetail: string
): SequenceGenerationResult {
  const step1Subject = `${input.company} + ${input.position} | ${input.candidateName}'s background`;

  const step1Body = `Hi ${recipient},

I've been closely following what you're building at ${input.company} and wanted to reach out directly regarding the ${input.position} role.

I specialize in ${topSkills}. Recently, I engineered ${projectDetail}, focusing on high availability, clean abstractions, and sub-second latency.

You can inspect my code and interactive projects on my portfolio: ${input.publicPortfolioUrl || "https://careerpilot.app"}

Would you be open to a brief 10-minute chat sometime next week to discuss how I can contribute to ${input.company}'s upcoming roadmap?

Best regards,
${input.candidateName}`;

  const step2Body = `Hi ${recipient},

Following up on my previous note. I was thinking further about ${input.company}'s technical scale—specifically around state synchronization and data reliability under load.

In my recent work, implementing optimistic client cache updates cut perceived query latency by over 60% while maintaining strict idempotency. I'd love to share a few observations that might be helpful for your team.

No rush at all—let me know if you have 10 minutes open later this week.

Best,
${input.candidateName}`;

  const step3Body = `Hi ${recipient},

I know how demanding sprint schedules and product launches are, so I'll keep this brief to close the loop on my end.

If the timing isn't right for ${input.company} right now, no worries whatsoever. If priorities shift or a senior technical opening comes up down the road, please don't hesitate to reach back out.

Wishing you and the ${input.company} team continued success with your product milestones!

Best,
${input.candidateName}`;

  return {
    companyMissionPitch: `Direct technical synergy between ${input.candidateName}'s work in ${topSkills} and ${input.company}'s ${input.position} requirements.`,
    recommendedCadenceDays: [0, 4, 9],
    steps: [
      {
        stepNumber: 1,
        dayOffset: 0,
        stepName: "Initial Hook & Proof-of-Work",
        subject: step1Subject,
        body: step1Body,
        purpose: "Direct, metric-grounded pitch highlighting relevant code repos and public portfolio.",
        talkingPoints: [
          "Points directly to proven technical implementations",
          "Low-friction 10-minute casual call ask",
        ],
      },
      {
        stepNumber: 2,
        dayOffset: 4,
        stepName: "Technical Value-Add Bump",
        subject: `Re: ${step1Subject}`,
        body: step2Body,
        purpose: "Adds architectural value and specific technical ideas instead of a generic bump.",
        talkingPoints: [
          "Demonstrates proactive problem solving for their stack",
          "Keeps momentum alive with polite curiosity",
        ],
      },
      {
        stepNumber: 3,
        dayOffset: 9,
        stepName: "Graceful Closing-the-Loop",
        subject: `Re: ${step1Subject}`,
        body: step3Body,
        purpose: "Removes sales pressure, preserves relationship capital, and prompts quick responses.",
        talkingPoints: [
          "Takes the pitch away gracefully, triggering recruiter replies",
          "Leaves the door open for future unadvertised roles",
        ],
      },
    ],
  };
}
