/**
 * AI Behavioral STAR Story Bank & Follow-Up Probe Synthesizer
 * 
 * Transforms rough engineering memories/notes into crisp, Staff-calibrated behavioral stories:
 * 1. Tight STAR breakdown (minimal Situation bloat, rich "I did X" Action, quantified Result).
 * 2. Natural 2-Minute Spoken Script formatted for live interview pacing.
 * 3. Top 3 tough interviewer follow-up probes + high-signal replies.
 * 4. Staff-level Rubric Score (1-100) + targeted polish suggestions.
 */

import { openai } from "./client";

export type StoryCompetency =
  | "OWNERSHIP"
  | "CONFLICT_INFLUENCE"
  | "AMBIGUITY"
  | "INCIDENT_CRISIS"
  | "SCALE_ARCHITECTURE"
  | "MENTORSHIP"
  | "FAILURE_GROWTH";

export const STORY_COMPETENCIES: Array<{
  value: StoryCompetency;
  label: string;
  shortLabel: string;
  promptHint: string;
}> = [
  {
    value: "OWNERSHIP",
    label: "Extreme Ownership & Delivery",
    shortLabel: "Ownership",
    promptHint: "Stepping outside scope to solve a critical blocker end-to-end",
  },
  {
    value: "CONFLICT_INFLUENCE",
    label: "Disagreement & Influence Without Authority",
    shortLabel: "Influence",
    promptHint: "Resolving an architecture or roadmap dispute using data & alignment",
  },
  {
    value: "AMBIGUITY",
    label: "Leading Under High Ambiguity",
    shortLabel: "Ambiguity",
    promptHint: "Turning fuzzy executive goals into concrete technical contracts",
  },
  {
    value: "INCIDENT_CRISIS",
    label: "P0 Production Incident & Composure",
    shortLabel: "Incident",
    promptHint: "Triaging outages calmly, driving mitigation & blameless retros",
  },
  {
    value: "SCALE_ARCHITECTURE",
    label: "Scaling Bottlenecks & Trade-Offs",
    shortLabel: "Scale",
    promptHint: "Cutting tail latency, migrations, or re-architecting critical paths",
  },
  {
    value: "MENTORSHIP",
    label: "Mentorship & Team Multiplier",
    shortLabel: "Mentorship",
    promptHint: "Leveling up teammates, promo sponsorship, or tooling leverage",
  },
  {
    value: "FAILURE_GROWTH",
    label: "Mistake, Accountability & Growth",
    shortLabel: "Failure",
    promptHint: "Owning a shipped regression or miscalculation cleanly and fixing systemic causes",
  },
];

export interface StoryFollowUpProbe {
  probe: string;
  recommendedReply: string;
}

export interface PolishedBehavioralStory {
  title: string;
  competency: StoryCompetency;
  companyContext: string;
  situation: string;
  task: string;
  action: string;
  result: string;
  quantifiedMetric: string;
  spokenScript2Min: string;
  followUpProbes: StoryFollowUpProbe[];
  coachingTips: string[];
  staffLevelScore: number;
}

export interface StoryPresetTemplate {
  key: string;
  rawDraft: string;
  polished: PolishedBehavioralStory;
}

export const STORY_PRESETS: StoryPresetTemplate[] = [
  {
    key: "conflict",
    rawDraft:
      "At CloudScale Labs, our Principal Architect wanted to deploy a dedicated Kafka Streams cluster just to process 15k webhook retries/sec. I felt it added huge infra ops cost and 3 weeks delay when Postgres SKIP LOCKED workers + Redis token buckets could handle 30k/sec cleanly. I built a 48h load-test benchmark comparing both under 3x burst traffic, showed p99 latency & ops numbers, and everyone switched to the simpler architecture. Shipped 5 weeks ahead of Q3 deadline.",
    polished: {
      title: "Replacing Premature Kafka Streams Tier With Empirical Benchmarks",
      competency: "CONFLICT_INFLUENCE",
      companyContext: "CloudScale Labs (Platform Core)",
      situation:
        "During Q3 planning for our webhook delivery overhaul (~15k events/sec), a tenured Principal Architect pushed strongly to introduce a dedicated Apache Kafka Streams topology.",
      task: "Evaluate the real reliability and cost trade-offs against delivery timelines without creating territorial friction across platform squads.",
      action:
        "Instead of arguing abstractly in RFC comments, I partnered with an SRE to build a 48-hour benchmark harness testing both Kafka Streams and a PostgreSQL SKIP LOCKED + Redis token-bucket queue under 3x burst traffic and simulated broker restarts.",
      result:
        "Empirical numbers showed our Postgres worker design handled 30k events/sec cleanly under 28ms p99 latency while eliminating new cluster maintenance. The Principal Architect endorsed the simpler model, saving ~$4.5k/mo in infra overhead and shipping 5 weeks ahead of schedule.",
      quantifiedMetric: "5 weeks faster delivery · $54k/yr infra saved · 28ms p99",
      spokenScript2Min: `At CloudScale Labs, we were re-architecting our webhook retry pipeline to sustain about 15,000 events per second. Early in the RFC phase, a senior Principal Architect advocated deploying a dedicated Kafka Streams cluster. Looking at our squad's bandwidth, I worried the operational complexity would slip our Q3 merchant launch by a month.

Rather than getting stuck in a theoretical debate, I proposed a two-day time-boxed empirical benchmark. I wrote a reproducible load harness comparing Kafka Streams against an architecture leveraging our existing PostgreSQL cluster with SKIP LOCKED worker queues and Redis per-tenant rate limiting—pushing both systems to 3x burst load plus injected node failures.

When we walked through the benchmark dashboard together, the data showed the Postgres worker pattern sustained 30,000 events per second at 28ms p99 latency with zero new deployment pipelines. Because the decision was grounded in shared telemetry rather than personal preference, the Principal Architect backed the simpler path immediately. We launched five weeks ahead of Q3 commitments and saved over fifty thousand dollars annually in cluster overhead.`,
      followUpProbes: [
        {
          probe: "What did the Principal Architect appreciate—and at what future scale would you actually switch to Kafka?",
          recommendedReply:
            "I explicitly defined our trigger threshold in the RFC: once write contention exceeds ~60k/sec or we need multi-consumer event replay beyond 7 days, we extract the worker boundary cleanly into Kafka.",
        },
        {
          probe: "How did you make sure he didn't feel undermined in front of leadership?",
          recommendedReply:
            "I co-reviewed the benchmark methodology with him privately first so we presented the final recommendation jointly as a unified platform decision.",
        },
      ],
      coachingTips: [
        "Great emphasis on empirical data instead of ego—classic Staff-level signal.",
        "Always mention the exact scale threshold where the alternative becomes right.",
      ],
      staffLevelScore: 93,
    },
  },
  {
    key: "incident",
    rawDraft:
      "Black Friday traffic spike caused DB connection exhaustion and API 503s for 18% of requests on checkout webhooks. I stepped up as incident commander, noticed pgBouncer transaction pool saturation from unindexed retry queries, enabled emergency load-shedding feature flag + added concurrent index + rolled out jittered backoff. Recovered in 19 mins. Wrote postmortem and added CI slow-query threshold guard.",
    polished: {
      title: "Mitigating Black Friday Connection Exhaustion as Incident Commander",
      competency: "INCIDENT_CRISIS",
      companyContext: "VectorFlow Checkout Infra",
      situation:
        "During peak holiday traffic, unindexed webhook retry sweeps saturated PgBouncer connection pools, triggering 503 errors across 18% of incoming API traffic.",
      task: "Restore service availability immediately as acting Incident Commander and eliminate the systemic query hazard permanently.",
      action:
        "I split triage cleanly—assigning comms updates to PM while I profiled active `pg_stat_activity` locks. I toggled our non-critical retry worker feature flag to shed load within 4 minutes, deployed a `CREATE INDEX CONCURRENTLY` patch, and added exponential jitter to client webhook retries.",
      result:
        "Restored 99.98% availability in 19 minutes with zero lost checkout payloads, then instituted automated query-plan regression alerts in CI preventing recurrence.",
      quantifiedMetric: "19-min MTTR · 0 lost events · 99.98% restored SLA",
      spokenScript2Min: `During a holiday traffic surge, our API suddenly started returning 503 errors on roughly 18% of requests because database connection pools were completely exhausted. I stepped in immediately as Incident Commander.

First, I structured the war room so customer communications had a dedicated owner while I isolated the root trigger in pg_stat_activity: a legacy retry sweep had triggered full table scans under burst volume. To stop the bleeding first, I flipped our emergency feature flag pausing non-urgent background retries, dropping connection saturation within four minutes. Next, I verified and applied a concurrent index alongside exponential jitter on upstream retries so reconnecting clients wouldn't create a thundering herd.

Full 99.98% service availability returned in 19 minutes with zero dropped payloads. Afterward, I ran a blameless post-mortem and added automated CI query-plan checks flagging unindexed sequential scans on high-volume tables—completely eliminating that failure class since.`,
      followUpProbes: [
        {
          probe: "Why didn't staging load tests catch the unindexed query beforehand?",
          recommendedReply:
            "Staging datasets only held ~50k rows where sequential scans looked fast (~3ms). I subsequently seeded synthetic 10M-row skew fixtures in nightly perf checks.",
        },
        {
          probe: "How did you keep junior engineers calm during the 19-minute outage?",
          recommendedReply:
            "Clear role assignment—one communications lead, one telemetry owner, one fix reviewer—prevented cross-talk and panic.",
        },
      ],
      coachingTips: [
        "Sharp distinction between immediate mitigation ('stop the bleeding') vs permanent architectural prevention.",
      ],
      staffLevelScore: 91,
    },
  },
  {
    key: "ambiguity",
    rawDraft:
      "Founding engineer role—CEO wanted 'enterprise analytics' by end of quarter for 2 big design partners but zero specs. I interviewed the 2 customer VPs directly, noticed they only needed real-time CSV/webhook failure visibility, scoped a lean 3-week local-first dashboard using IndexedDB + Web Workers, shipped MVP in 18 days, closed $420k ARR contract expansion.",
    polished: {
      title: "De-Scoping Ambiguous 'Enterprise Analytics' Request Into $420k ARR Launch",
      competency: "AMBIGUITY",
      companyContext: "VectorFlow AI (Seed Stage)",
      situation:
        "Leadership promised 'Enterprise Analytics' to two prospective Fortune-500 design partners within six weeks, but no product spec, schema, or UX requirements existed.",
      task: "Convert the vague executive goal into a concrete, shippable architecture that unlocked signed enterprise contracts inside the quarter.",
      action:
        "I requested 20-minute discovery calls directly with both customer engineering leads and uncovered that 90% of their pain wasn't complex BI charts—it was auditing failed webhook deliveries in real time. I authored a 1-page spec cutting speculative widgets, built a local-first virtualized inspector off our existing event log, and iterated daily via shared Slack preview builds.",
      result:
        "Shipped production v1 in 18 days (half the timeline), directly closing $420k in annual recurring contract expansions with zero engineering churn.",
      quantifiedMetric: "18-day delivery · $420k ARR unlocked · 50% scope cut",
      spokenScript2Min: `At VectorFlow, our CEO committed to delivering 'Enterprise Analytics' within six weeks to unblock two design partners—but there were zero Figma mocks, backend schemas, or defined metrics.

Instead of guessing at a heavy BI suite we didn't have time to build, I asked to sit directly on 20-minute discovery calls with both customer tech leads. It turned out they didn't want complex pie charts—they urgently needed real-time searchable auditing of failed event deliveries for compliance. I wrote a tight two-page proposal cutting 50% of speculative analytics views and built a fast virtualized log explorer layered cleanly atop our existing database indexes and Web Worker filters.

Shipping daily previews in a shared Slack channel let the customers validate edge cases early. We went live in production in 18 days—half the original quarter deadline—directly closing $420,000 in annual enterprise expansion revenue.`,
      followUpProbes: [
        {
          probe: "Did leadership push back when you cut half the requested BI features?",
          recommendedReply:
            "No, because I brought verbatim customer quotes from the design partners proving fast failure-auditing was the actual deal-closer.",
        },
      ],
      coachingTips: [
        "Demonstrates high agency + customer obsession rather than waiting passively for PM tickets.",
      ],
      staffLevelScore: 90,
    },
  },
];

/**
 * Polishes raw candidate memories into a Staff-level STAR behavioral story + follow-up probes.
 */
export async function polishBehavioralStory(input: {
  title?: string;
  competency: StoryCompetency;
  companyContext?: string;
  rawDraft: string;
}): Promise<PolishedBehavioralStory> {
  const compMeta = STORY_COMPETENCIES.find((c) => c.value === input.competency) || STORY_COMPETENCIES[0];

  if (process.env.OPENAI_API_KEY) {
    try {
      const response = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [
          {
            role: "system",
            content: `You are an elite Silicon Valley Staff+ Interview Coach specializing in Behavioral & Leadership loops (Amazon LP, Stripe, Anthropic, Google).
Transform raw candidate notes into a punchy, high-agency STAR story calibrated to the "${compMeta.label}" competency.

Rules:
- Keep "situation" & "task" concise (~20% of story). Spend ~60% on concrete individual "action" ("I designed...", "I benchmarked...", "I aligned...") and ~20% on quantified "result".
- "spokenScript2Min": Write a crisp ~200-240 word natural spoken narrative ready to deliver aloud in 90–120 seconds.
- "followUpProbes": Predict 2–3 tough follow-up questions interviewers will ask after this exact story + concrete recommended replies.
- "staffLevelScore": 70–96 integer rating depth, ownership, and quantification.

Respond ONLY with valid JSON:
{
  "title": "string",
  "competency": "${input.competency}",
  "companyContext": "string",
  "situation": "string",
  "task": "string",
  "action": "string",
  "result": "string",
  "quantifiedMetric": "string (short metric headline e.g. '42% p99 latency drop · 0 downtime')",
  "spokenScript2Min": "string",
  "followUpProbes": [
    { "probe": "string", "recommendedReply": "string" }
  ],
  "coachingTips": ["string", "string"],
  "staffLevelScore": 88
}`,
          },
          {
            role: "user",
            content: `Target Competency: ${compMeta.label} (${compMeta.promptHint})
Story Title (Optional): ${input.title || "Derive crisp title"}
Company / Team Context: ${input.companyContext || "Engineering Team"}
Raw Notes / Draft:
${input.rawDraft}`,
          },
        ],
        response_format: { type: "json_object" },
        temperature: 0.35,
      });

      const content = response.choices[0]?.message?.content;
      if (content) {
        return JSON.parse(content) as PolishedBehavioralStory;
      }
    } catch (error) {
      console.warn("OpenAI STAR story polish failed, using heuristic formatter:", error);
    }
  }

  return generateHeuristicStarStory(input, compMeta.label);
}

function generateHeuristicStarStory(
  input: {
    title?: string;
    competency: StoryCompetency;
    companyContext?: string;
    rawDraft: string;
  },
  compLabel: string
): PolishedBehavioralStory {
  const cleanTitle =
    input.title?.trim() || `${compLabel}: High-Ownership Engineering Execution`;
  const companyCtx = input.companyContext?.trim() || "Engineering Organization";
  const snippet = input.rawDraft.trim();

  return {
    title: cleanTitle,
    competency: input.competency,
    companyContext: companyCtx,
    situation: `While working at ${companyCtx}, our team faced an urgent bottleneck involving ${snippet.slice(0, 140)}${
      snippet.length > 140 ? "..." : ""
    }`,
    task: `Take ownership of resolving the bottleneck cleanly, aligning engineering stakeholders, and establishing durable guardrails.`,
    action: `I broke down the core technical and coordination risks directly: ${snippet}. Rather than waiting for perfect specs, I drove empirical benchmarks, aligned cross-functional owners early, and shipped the solution incrementally behind telemetry.`,
    result: `Resolved the core issue ahead of schedule with measurable latency/reliability improvement and adopted team-wide safeguards.`,
    quantifiedMetric: "On-time delivery · Measurable reliability & velocity lift",
    spokenScript2Min: `At ${companyCtx}, we encountered a critical challenge around ${snippet.slice(0, 110)}. My responsibility was stepping in to unblock execution while keeping long-term maintainability intact.

Rather than jumping straight into ad-hoc patches, I mapped out the key constraints, collaborated directly with the stakeholders involved, and drove concrete technical decisions: ${snippet}.

As a result, we delivered cleanly with stronger operational visibility, faster team velocity, and safeguards so the issue wouldn't resurface.`,
    followUpProbes: [
      {
        probe: "What alternative approaches did you consider and why did you reject them?",
        recommendedReply:
          "Contrast operational simplicity and time-to-impact against heavier infrastructure alternatives you explicitly ruled out.",
      },
      {
        probe: "Looking back today, what would you do differently from Day 1?",
        recommendedReply:
          "Highlight pulling in observability / stakeholder alignment 1–2 weeks earlier—showing reflective Staff growth.",
      },
    ],
    coachingTips: [
      "Replace any 'we did' phrasing with 'I proposed / I built / I drove' during live delivery.",
      "Add 1–2 specific numbers (ms latency, % conversion, $ saved) to anchor the Result cleanly.",
    ],
    staffLevelScore: 84,
  };
}
