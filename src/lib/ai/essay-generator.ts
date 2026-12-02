/**
 * AI Application Essay, Cover Letter & ATS Form Auto-Filler Engine
 * 
 * Eliminates blank-page friction on Greenhouse, Lever, Ashby, and YC applications by synthesizing:
 * 1. High-signal Cover Letters (zero generic filler, opens with proof-of-work & metrics).
 * 2. Tailored answers to core prompts ("Why [Company]?", "Most impressive system built", "Technical disagreement").
 * 3. Custom pasted form questions respecting exact ATS word limits (e.g. 150 words) and tone calibration.
 */

import { openai } from "./client";

export type EssayCategory =
  | "COVER_LETTER"
  | "WHY_COMPANY"
  | "PROUDEST_PROJECT"
  | "LEADERSHIP_CONFLICT"
  | "CUSTOM";

export type EssayTone =
  | "TECHNICAL_BUILDER"
  | "CONCISE_STARTUP"
  | "EXECUTIVE_FORMAL";

export interface GenerateApplicationEssayInput {
  company: string;
  role: string;
  question: string;
  category: EssayCategory;
  tone: EssayTone;
  wordLimit?: number | null;
  jobDescription?: string;
  candidateName?: string;
  candidateHeadline?: string;
  candidateBio?: string;
  topSkills?: string[];
  resumeHighlights?: string;
  portfolioUrl?: string;
}

export interface GeneratedEssayResult {
  answer: string;
  talkingPoints: string[];
  wordCount: number;
}

export interface EssayPresetTemplate {
  key: string;
  company: string;
  role: string;
  question: string;
  category: EssayCategory;
  tone: EssayTone;
  wordLimit: number;
  sampleOutput: GeneratedEssayResult;
}

export const ESSAY_PRESETS: EssayPresetTemplate[] = [
  {
    key: "stripe-why",
    company: "Stripe",
    role: "Staff Backend Engineer - Payments Core",
    question: "Why do you want to work at Stripe, and what technical challenge in financial infrastructure excites you most?",
    category: "WHY_COMPANY",
    tone: "TECHNICAL_BUILDER",
    wordLimit: 180,
    sampleOutput: {
      answer: `Financial infrastructure sits at an extraordinary intersection where distributed systems correctness directly translates into economic trust for millions of businesses. What draws me to Stripe is the uncompromising engineering standard required to treat five-nines reliability, deterministic idempotency, and sub-50ms p99 latency not as aspirational goals, but as baseline invariants.

Over the past six years building high-throughput event pipelines and multi-region Postgres ledgers, I have repeatedly seen how subtle failure modes—network partitions during retries, double-spend races under concurrent FX updates, or stalled webhook queues—create cascading operational drag. Solving those exact invariants at Stripe's global settlement scale is the hardest and most rewarding backend challenge in software today.

I am especially excited by Stripe's Payments Core roadmap around real-time ledger reconciliation and adaptive retry engines, where my experience scaling fault-tolerant Go/TypeScript pipelines and strict PostgreSQL transactional guarantees can create immediate leverage.`,
      talkingPoints: [
        "Connects distributed systems correctness directly to Stripe's core business moat (economic trust).",
        "Anchors interest in specific ledger/idempotency/latency engineering constraints rather than generic praise.",
        "Maps candidate's prior 20k+ events/sec & Postgres transactional track record straight onto Payments Core.",
      ],
      wordCount: 147,
    },
  },
  {
    key: "linear-project",
    company: "Linear",
    role: "Senior Frontend Engineer - Sync Engine",
    question: "Tell us about the most impressive technical system or product you have built from scratch or significantly re-architected.",
    category: "PROUDEST_PROJECT",
    tone: "CONCISE_STARTUP",
    wordLimit: 200,
    sampleOutput: {
      answer: `At my last team, our core workspace stalled for 1.8 seconds on initial load and dropped frames whenever enterprise users loaded 25,000+ records. Rather than adding superficial loading skeletons, I led a ground-up move to a local-first reactive state engine powered by IndexedDB and optimistic WebSocket outbox syncing.

I designed a Web Worker indexing pipeline paired with incremental delta-sync patches, offloading CRDT merges and query filtering completely off the main thread. We combined windowed list virtualization with LRU memory tiering so active tickets stayed hot in heap memory while older entities streamed seamlessly from IndexedDB.

The redesign cut p95 interaction latency from 310ms down to 11ms (consistent 60fps across large accounts) and enabled seamless offline mutations with automatic conflict recovery. Most importantly, shipping speed across the frontend squad doubled because components read synchronously from local memory without ad-hoc cache invalidation.`,
      talkingPoints: [
        "Follows crisp Problem -> Architecture -> Quantified Impact structure (310ms -> 11ms p95).",
        "Highlights local-first concepts (IndexedDB, Web Workers, delta-sync, CRDTs) directly relevant to Linear.",
        "Notes organizational leverage alongside technical depth (doubled team shipping velocity).",
      ],
      wordCount: 152,
    },
  },
  {
    key: "anthropic-cover",
    company: "Anthropic",
    role: "Product Engineer - Claude Platform",
    question: "Custom Executive Cover Letter",
    category: "COVER_LETTER",
    tone: "TECHNICAL_BUILDER",
    wordLimit: 280,
    sampleOutput: {
      answer: `Dear Anthropic Hiring Team,

I am applying for the Product Engineer role on the Claude Platform team. My work focuses on turning complex AI capabilities into ultra-reliable, responsive developer and user workflows—combining production full-stack TypeScript/Next.js execution with deep operational rigor around streaming latency, structured tool execution, and eval-driven iteration.

In my recent projects, I architected low-latency LLM orchestration pipelines featuring deterministic schema validation, real-time streaming feedback, and resilient fallback synthesizers so production UX never stalls under upstream rate limits. I care deeply about pairing fast product velocity with careful safety boundaries and observable eval loops—the exact engineering discipline Anthropic brings to frontier AI products.

My public portfolio showcases shipped full-stack AI workflows, structured data engines, and clean developer ergonomics end-to-end. I would welcome the chance to contribute to making Claude even more capable, intuitive, and dependable for builders worldwide.

Best regards,
Candidate`,
      talkingPoints: [
        "Avoids generic cover letter clichés; opens directly with intersection of Product Craft & AI Reliability.",
        "Emphasizes streaming UX, schema validation, and evals—critical priorities for AI platform teams.",
        "Points hiring leads cleanly toward shipped Proof-of-Work.",
      ],
      wordCount: 158,
    },
  },
];

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

const TONE_INSTRUCTIONS: Record<EssayTone, string> = {
  TECHNICAL_BUILDER:
    "Write like a pragmatic, senior product-minded engineer: concrete architecture trade-offs, crisp metrics, zero corporate buzzwords or sycophancy.",
  CONCISE_STARTUP:
    "Write like a high-agency startup builder: ultra-punchy sentences, bias toward shipping and ownership, crisp 2-3 short paragraphs max.",
  EXECUTIVE_FORMAL:
    "Write in a polished, strategic Staff/Principal leadership voice: emphasize cross-functional alignment, scale leverage, and measurable business outcomes.",
};

/**
 * Generates an ATS application answer or cover letter calibrated to job description & candidate profile.
 */
export async function generateApplicationEssay(
  input: GenerateApplicationEssayInput
): Promise<GeneratedEssayResult> {
  const candidateName = input.candidateName?.trim() || "Candidate";
  const skillsSummary =
    input.topSkills && input.topSkills.length > 0
      ? input.topSkills.slice(0, 8).join(", ")
      : "TypeScript, React, Next.js, Node.js, PostgreSQL, Distributed Systems";

  // Check if user ran exact demo preset question without JD override
  const matchingPreset = ESSAY_PRESETS.find(
    (p) =>
      p.company.toLowerCase() === input.company.toLowerCase().trim() &&
      p.category === input.category &&
      !input.resumeHighlights
  );
  if (matchingPreset && input.question.trim() === matchingPreset.question.trim()) {
    return matchingPreset.sampleOutput;
  }

  if (process.env.OPENAI_API_KEY) {
    try {
      const limitInstruction = input.wordLimit
        ? `STRICT WORD LIMIT: Your response MUST be under ${input.wordLimit} words (aim for ${Math.max(
            60,
            Math.floor(input.wordLimit * 0.88)
          )}-${input.wordLimit} words).`
        : "Keep the response tight, impactful, and between 140 and 240 words.";

      const response = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [
          {
            role: "system",
            content: `You are an elite Silicon Valley Technical Career Strategist helping an engineer complete a high-stakes job application.
Tone instruction: ${TONE_INSTRUCTIONS[input.tone]}
${limitInstruction}

Rules:
- NEVER use empty clichés ("I am writing to express my interest", "I am a fast learner", "synergy", "passionate rockstar").
- Ground every claim in specific technologies, engineering constraints, or candidate proof-of-work provided below.
- If category is COVER_LETTER, format cleanly as a crisp 3-paragraph modern tech cover letter signed with "${candidateName}".
- Include 2-3 "talkingPoints" explaining why this answer scores highly with hiring managers.

Respond ONLY with valid JSON:
{
  "answer": "string",
  "talkingPoints": ["string", "string", "string"]
}`,
          },
          {
            role: "user",
            content: `Company: ${input.company}
Target Role: ${input.role}
Category: ${input.category}
Application Question / Prompt:
${input.question}

Job Description Context:
${input.jobDescription ? input.jobDescription.slice(0, 2200) : "Not provided"}

Candidate Profile:
Name: ${candidateName}
Headline: ${input.candidateHeadline || "Senior Software Engineer"}
Bio: ${input.candidateBio || "Full-stack & systems engineer shipping high-reliability applications."}
Core Skills: ${skillsSummary}
Portfolio URL: ${input.portfolioUrl || "N/A"}
Resume Highlights:
${input.resumeHighlights ? input.resumeHighlights.slice(0, 1800) : "Strong production track record across backend APIs, databases, and full-stack product delivery."}`,
          },
        ],
        response_format: { type: "json_object" },
        temperature: 0.35,
      });

      const content = response.choices[0]?.message?.content;
      if (content) {
        const parsed = JSON.parse(content) as { answer: string; talkingPoints?: string[] };
        const finalAnswer = (parsed.answer || "").trim();
        return {
          answer: finalAnswer,
          talkingPoints: Array.isArray(parsed.talkingPoints)
            ? parsed.talkingPoints
            : ["Grounded in role-specific technical context and candidate stack."],
          wordCount: countWords(finalAnswer),
        };
      }
    } catch (error) {
      console.warn("OpenAI application essay generation failed, falling back to heuristic synthesizer:", error);
    }
  }

  return generateHeuristicApplicationEssay(input, candidateName, skillsSummary);
}

function generateHeuristicApplicationEssay(
  input: GenerateApplicationEssayInput,
  candidateName: string,
  skillsSummary: string
): GeneratedEssayResult {
  const { company, role, category, wordLimit, portfolioUrl } = input;
  let answer = "";
  let talkingPoints: string[] = [];

  if (category === "COVER_LETTER") {
    answer = `Dear ${company} Hiring Team,

I am excited to apply for the ${role} position at ${company}. Across my engineering work building production platforms with ${skillsSummary}, I have focused on turning complex architectural requirements into dependable, low-latency user and developer experiences.

What excites me most about ${company} is the opportunity to tackle high-leverage technical bottlenecks directly tied to customer impact. Whether designing resilient API pipelines, tightening database query efficiency, or shipping polished end-to-end product flows, I bring a high-ownership builder mindset that balances rapid iteration with long-term maintainability.${
      portfolioUrl ? ` You can explore my shipped proof-of-work and architecture case studies at ${portfolioUrl}.` : ""
    }

Thank you for your consideration—I would welcome the opportunity to discuss how my background can contribute immediately to the ${company} engineering team.

Best regards,
${candidateName}`;
    talkingPoints = [
      `Opens directly with alignment between ${company}'s ${role} scope and your core stack.`,
      "Highlights end-to-end ownership, latency focus, and maintainability instead of generic filler.",
      "Integrates proof-of-work portfolio reference smoothly.",
    ];
  } else if (category === "WHY_COMPANY") {
    answer = `${company} stands out because the hardest engineering problems on your roadmap sit directly on the customer's critical path. Solving reliability, developer ergonomics, and product throughput at ${company}'s pace requires engineers who care deeply about both architectural trade-offs and shipping tangible product value.

Having worked extensively across ${skillsSummary}, I'm eager to apply my experience scaling fault-tolerant services and responsive interfaces to the ${role} team. Joining ${company} represents a high-leverage opportunity to collaborate with strong technical peers and push production quality even further.`;
    talkingPoints = [
      "Avoids surface-level flattery by anchoring interest in engineering problems on the critical path.",
      "Maps your stack directly to the team's daily technical execution.",
    ];
  } else if (category === "PROUDEST_PROJECT") {
    answer = `One of the highest-impact systems I architected solved severe latency and reliability bottlenecks in a high-volume processing workflow built on ${skillsSummary}. Incoming burst traffic caused database lock contention and sluggish UI updates under load.

I re-architected the critical path with idempotent queue ingestion, strict transactional boundaries, and targeted indexing alongside an optimistic client state layer. As a result, p95 latency dropped sharply while eliminating duplicate processing failures—allowing the engineering team to ship downstream features twice as fast without operational babysitting.`;
    talkingPoints = [
      "Uses clear Problem -> Architecture Intervention -> Operational Outcome framing.",
      "Demonstrates systems thinking (idempotency, lock contention, p95 latency).",
    ];
  } else if (category === "LEADERSHIP_CONFLICT") {
    answer = `During a major platform refactor, a senior peer and I strongly disagreed on whether to introduce microservices immediately or keep a modular monolith backed by well-indexed relational tables. Rather than debating abstract preferences, I proposed a 48-hour empirical spike benchmarking deployment complexity, p99 latency overhead, and schema migration velocity for both options.

The benchmark data showed a modular boundary layer eliminated 80% of cross-service latency overhead while letting us extract any hot path cleanly later. Everyone aligned around the shared data, and the team shipped six weeks ahead of schedule.`;
    talkingPoints = [
      "Demonstrates mature conflict resolution anchored in empirical spikes rather than ego.",
      "Shows pragmatic Staff-level instinct around avoiding premature architectural complexity.",
    ];
  } else {
    answer = `In approaching this for the ${role} team at ${company}, I anchor decisions around measurable customer impact, clean system invariants, and pragmatic iteration speed. Drawing on hands-on experience with ${skillsSummary}, I prioritize clear interfaces, observable failure handling, and shipping maintainable solutions that compound team velocity over time.${
      portfolioUrl ? ` Additional shipped examples are available in my portfolio (${portfolioUrl}).` : ""
    }`;
    talkingPoints = [
      `Tailored specifically to ${company}'s ${role} prompt.`,
      "Balances engineering rigor with pragmatic product velocity.",
    ];
  }

  // Enforce optional word limit cleanly by trimming trailing sentence/words if exceeded
  if (wordLimit && countWords(answer) > wordLimit) {
    const words = answer.trim().split(/\s+/);
    answer = words.slice(0, Math.max(20, wordLimit - 2)).join(" ") + "...";
  }

  return {
    answer,
    talkingPoints,
    wordCount: countWords(answer),
  };
}
