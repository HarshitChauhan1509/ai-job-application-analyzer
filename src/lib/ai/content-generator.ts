/**
 * AI Technical Thought-Leadership & Inbound Engineering Post Studio
 *
 * Converts raw engineering notes, Technical Case Studies (/studies), and STAR stories
 * into zero-fluff builder posts (LinkedIn engineering breakdown, 5-part X/Twitter thread,
 * and Substack/Dev.to outline) designed to trigger inbound founder & VP DMs.
 */

import { openai } from "./client";

export type PostContentAngle =
  | "ARCHITECTURE_TRADEOFF"
  | "POST_INCIDENT_LESSON"
  | "BENCHMARK_CASE"
  | "CONTRARIAN_TAKE";

export type PostAudienceBar =
  | "CTOS_AND_FOUNDERS"
  | "STAFF_PEERS"
  | "AI_ENGINEERS";

export const POST_CONTENT_ANGLES: {
  value: PostContentAngle;
  label: string;
  cue: string;
}[] = [
  {
    value: "ARCHITECTURE_TRADEOFF",
    label: "Architecture Tradeoff Breakdown",
    cue: "Why we chose simpler/durable infra X over hyped framework Y",
  },
  {
    value: "POST_INCIDENT_LESSON",
    label: "Hard-Won Production Bug Story",
    cue: "What failed at scale, the subtle invariant missed, and the real fix",
  },
  {
    value: "BENCHMARK_CASE",
    label: "Latency / Cost Benchmark Drop",
    cue: "Before/after numbers, profiling trace discovery & concrete ROI",
  },
  {
    value: "CONTRARIAN_TAKE",
    label: "Senior Contrarian Opinion",
    cue: "Clear stance backed by production scars — sparks thoughtful debate",
  },
];

export interface TechnicalPostBundle {
  inboundSignalScore: number;
  hookCritique: string;
  linkedinPost: string;
  linkedinFirstComment: string;
  xThreadTweets: string[];
  blogPostTitles: string[];
  blogOutlineSections: string[];
}

function buildHeuristicPostBundle(params: {
  title: string;
  angle: PostContentAngle;
  sourceNotes: string;
  audienceBar: PostAudienceBar;
  portfolioUrl?: string | null;
}): TechnicalPostBundle {
  const titleClean = params.title.trim();
  const metricMatch = params.sourceNotes.match(/\b\d+(?:\.\d+)?(?:%|ms|x|k|rps|s|mb)\b/gi) || [];
  const leadMetric = metricMatch[0] || "2x";
  const linkSuffix = params.portfolioUrl || "https://careerpilot.app/p/your-handle";

  const linkedinPost = `Most teams over-engineer around "${titleClean}" too early.

When we hit production bottlenecks (${leadMetric} shift on our critical path), the tempting move was adding extra queues, microservices, or heavy abstractions. Instead, we stripped complexity back to first principles:

1. Isolate the true invariant: measure p99 saturation at the database/network boundary before touching application code.
2. Choose boring durability: explicit idempotency keys + bounded concurrency pools outperformed ad-hoc async retries.
3. Verify under load: automated integration tests + repeatable benchmarks proved the fix before rollout.

Summary notes from shipping this:
${params.sourceNotes.trim().slice(0, 220)}${params.sourceNotes.length > 220 ? "..." : ""}

Full breakdown + architecture diagram in the comments — curious how others here handle this tradeoff at scale.`;

  const linkedinFirstComment = `Deep-dive architecture notes, tradeoff table & Mermaid topology here -> ${linkSuffix}`;

  const xThreadTweets = [
    `1/ We ran into a brutal scaling wall on ${titleClean} (${leadMetric} impact). Instead of adding more moving parts, we simplified the core invariant. Here is the 60-second teardown 🧵`,
    `2/ The hidden trap: surface metrics looked healthy, while tail latency and lock contention silently compounded under burst traffic.`,
    `3/ Key tradeoff: we rejected complex distributed coordination in favor of bounded batching + strict transactional idempotency.`,
    `4/ Result: deterministic recovery, clean CI verification tests, and predictable behavior during traffic spikes.`,
    `5/ Full architecture notes & case study write-up linked here: ${linkSuffix}`,
  ];

  return {
    inboundSignalScore: metricMatch.length > 0 ? 88 : 76,
    hookCritique:
      metricMatch.length > 0
        ? `Strong concrete anchor (${metricMatch.slice(0, 2).join(", ")}) with zero corporate buzzwords or engagement-bait clichés.`
        : "Solid builder framing — adding one hard before/after latency or cost number in line 1 will boost CTO saves.",
    linkedinPost,
    linkedinFirstComment,
    xThreadTweets,
    blogPostTitles: [
      `How We Solved ${titleClean} Without Adding Microservice Bloat`,
      `${titleClean}: Tradeoffs, Benchmarks, and What Broke First`,
      `Production Notes: The Invariant Behind ${titleClean}`,
    ],
    blogOutlineSections: [
      "1. The Constraint & Why Naive Approaches Failed",
      "2. Architecture Options Evaluated (and Why We Rejected the Overbuilt Path)",
      "3. Implementation Details & Concurrency/Failure Edge Cases",
      "4. Before vs. After Benchmarks & Takeaways",
    ],
  };
}

/**
 * Generates multi-platform builder content via OpenAI (with zero-fluff fallback).
 */
export async function generateTechnicalPostBundle(params: {
  title: string;
  angle: PostContentAngle;
  sourceNotes: string;
  audienceBar: PostAudienceBar;
  portfolioUrl?: string | null;
}): Promise<TechnicalPostBundle> {
  const heuristic = buildHeuristicPostBundle(params);

  if (!process.env.OPENAI_API_KEY || process.env.OPENAI_API_KEY === "dummy-key-for-build") {
    return heuristic;
  }

  try {
    const angleMeta =
      POST_CONTENT_ANGLES.find((a) => a.value === params.angle) ||
      POST_CONTENT_ANGLES[0];

    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      temperature: 0.45,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content: `You are an elite Staff Engineering Technical Editor turning raw build notes and case studies into high-signal inbound engineering posts.
STRICT RULES:
- ZERO LinkedIn clichés ("I'm humbled", "Agree?", "Excited to announce", cringe broetry or rocket spam).
- Write like an authentic Staff/Founding engineer sharing concrete systems tradeoffs and metrics.
- Put any external URL in "linkedinFirstComment" rather than inside "linkedinPost".
Respond strictly in JSON matching this schema:
{
  "inboundSignalScore": number (0-100),
  "hookCritique": string,
  "linkedinPost": string (160-260 words, concrete tradeoffs & engineering numbers),
  "linkedinFirstComment": string,
  "xThreadTweets": string[] (5 concise numbered tweets),
  "blogPostTitles": string[] (3 crisp titles),
  "blogOutlineSections": string[] (4 structured sections)
}`,
        },
        {
          role: "user",
          content: `Topic Title: ${params.title}
Angle: ${angleMeta.label} (${angleMeta.cue})
Target Reader: ${params.audienceBar}
Portfolio / Case Study Link: ${params.portfolioUrl || "Not published yet"}

SOURCE ENGINEERING NOTES:
${params.sourceNotes}`,
        },
      ],
    });

    const content = completion.choices[0]?.message?.content;
    if (!content) return heuristic;

    const parsed = JSON.parse(content) as Partial<TechnicalPostBundle>;
    return {
      inboundSignalScore:
        typeof parsed.inboundSignalScore === "number"
          ? Math.max(20, Math.min(99, Math.round(parsed.inboundSignalScore)))
          : heuristic.inboundSignalScore,
      hookCritique: parsed.hookCritique || heuristic.hookCritique,
      linkedinPost: parsed.linkedinPost || heuristic.linkedinPost,
      linkedinFirstComment:
        parsed.linkedinFirstComment || heuristic.linkedinFirstComment,
      xThreadTweets:
        Array.isArray(parsed.xThreadTweets) && parsed.xThreadTweets.length >= 3
          ? parsed.xThreadTweets
          : heuristic.xThreadTweets,
      blogPostTitles:
        Array.isArray(parsed.blogPostTitles) && parsed.blogPostTitles.length > 0
          ? parsed.blogPostTitles
          : heuristic.blogPostTitles,
      blogOutlineSections:
        Array.isArray(parsed.blogOutlineSections) && parsed.blogOutlineSections.length > 0
          ? parsed.blogOutlineSections
          : heuristic.blogOutlineSections,
    };
  } catch (error) {
    console.error("Error generating technical post bundle via OpenAI, using heuristic:", error);
    return heuristic;
  }
}

export interface ContentPostPresetSample {
  id: string;
  label: string;
  title: string;
  angle: PostContentAngle;
  audienceBar: PostAudienceBar;
  sourceNotes: string;
  bundle: TechnicalPostBundle;
}

const PRESET_LEDGER_NOTES = `Cut double-entry ledger reconciliation p99 latency by 58% (from 340ms to 142ms at 18k RPS) by replacing distributed 2PC locks with Postgres SKIP LOCKED transactional outbox batching + deterministic idempotency keys.`;
const PRESET_SYNC_NOTES = `Reduced cold start IndexedDB hydration by 62% across 180k daily active workspaces by checkpointing incremental delta frames instead of shipping full table snapshots on reconnect.`;

export const CONTENT_POST_PRESETS: Record<string, ContentPostPresetSample> = {
  "ledger-skip-locked": {
    id: "ledger-skip-locked",
    label: "Postgres SKIP LOCKED Outbox (58% Latency Drop)",
    title: "Cutting Ledger p99 58% by Deleting Distributed Locks",
    angle: "BENCHMARK_CASE",
    audienceBar: "CTOS_AND_FOUNDERS",
    sourceNotes: PRESET_LEDGER_NOTES,
    bundle: buildHeuristicPostBundle({
      title: "Cutting Ledger p99 58% by Deleting Distributed Locks",
      angle: "BENCHMARK_CASE",
      audienceBar: "CTOS_AND_FOUNDERS",
      sourceNotes: PRESET_LEDGER_NOTES,
    }),
  },
  "local-sync-delta": {
    id: "local-sync-delta",
    label: "Local-First Sync Engine Compaction (62% Boot Lift)",
    title: "Why Full Snapshot Syncs Choked Our IndexedDB Client Engine",
    angle: "ARCHITECTURE_TRADEOFF",
    audienceBar: "STAFF_PEERS",
    sourceNotes: PRESET_SYNC_NOTES,
    bundle: buildHeuristicPostBundle({
      title: "Why Full Snapshot Syncs Choked Our IndexedDB Client Engine",
      angle: "ARCHITECTURE_TRADEOFF",
      audienceBar: "STAFF_PEERS",
      sourceNotes: PRESET_SYNC_NOTES,
    }),
  },
};
