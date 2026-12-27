/**
 * AI Production Incident Post-Mortem & SEV-1 RCA Simulator
 *
 * Prepares Staff / Senior Backend / SRE candidates for Incident Command & Blameless
 * Post-Mortem onsite loops (Datadog, Cloudflare, Stripe, Linear):
 * presents timestamped outage timelines + telemetry and evaluates 5-Whys RCA depth,
 * mitigation triage vs root fix, automated guardrail engineering, and blameless voice.
 */

import { openai } from "./client";

export type IncidentDomainTag =
  | "DISTRIBUTED_RETRY_STORM"
  | "DB_MIGRATION_LOCK"
  | "CACHE_STAMPEDE"
  | "AUTH_OUTAGE";

export const INCIDENT_DOMAINS: {
  value: IncidentDomainTag;
  label: string;
  cue: string;
}[] = [
  {
    value: "DISTRIBUTED_RETRY_STORM",
    label: "Cascading Retry Storm",
    cue: "Timeout asymmetry + unjittered exponential retries amplifying downstream degradation",
  },
  {
    value: "DB_MIGRATION_LOCK",
    label: "Postgres AccessExclusive Lock",
    cue: "Blocking ALTER TABLE lock queue starving checkout connection pools",
  },
  {
    value: "CACHE_STAMPEDE",
    label: "Redis Eviction Thundering Herd",
    cue: "Correlated TTL expiration flooding primary DB on popular tenant keys",
  },
  {
    value: "AUTH_OUTAGE",
    label: "JWKS Key Rotation Outage",
    cue: "Clock skew + aggressive negative-cache poisoning rejecting valid API tokens",
  },
];

export interface IncidentTimelineEvent {
  timeUtc: string;
  signal: string;
}

export interface IncidentScenarioSpec {
  id: string;
  title: string;
  severity: "SEV-1" | "SEV-2";
  domainTag: IncidentDomainTag;
  customerImpact: string;
  durationMinutes: number;
  timeline: IncidentTimelineEvent[];
  expectedRcaKeywords: string[];
  modelRootCause: string;
  modelImmediateMitigation: string;
  modelAutomatedGuardrails: string[];
}

export interface IncidentPostMortemEval {
  overallScore: number;
  rcaDepthScore: number;
  guardrailQualityScore: number;
  blamelessToneScore: number;
  verdictLabel: "STAFF_INCIDENT_COMMANDER" | "SOLID_SENIOR_RCA" | "NEEDS_SYSTEMIC_GUARDRAILS";
  strengths: string[];
  blindSpots: string[];
  modelRcaDocument: string;
}

export const CURATED_INCIDENTS: Record<string, IncidentScenarioSpec> = {
  "retry-storm": {
    id: "retry-storm",
    title: "Checkout API 503 Cascade via Unjittered Client Retries",
    severity: "SEV-1",
    domainTag: "DISTRIBUTED_RETRY_STORM",
    customerImpact: "42% of global checkout requests failed for 37 minutes ($180K stalled GMV).",
    durationMinutes: 37,
    timeline: [
      { timeUtc: "14:02 UTC", signal: "Billing-DB read replica undergoes minor failover; queries slow from 12ms to 1.8s for 45 seconds." },
      { timeUtc: "14:03 UTC", signal: "API-Gateway upstream timeout set to 1.5s cancels requests cleanly, triggering SDK auto-retry (5 immediate retries, 0 jitter)." },
      { timeUtc: "14:05 UTC", signal: "Billing-DB CPU hits 100% despite replica recovery because retry amplification jumped QPS from 8k to 44k." },
      { timeUtc: "14:21 UTC", signal: "On-call restarts API pods; traffic immediately re-saturates pool within 20 seconds." },
      { timeUtc: "14:39 UTC", signal: "Incident mitigated after enabling edge circuit-breaker & shedding non-critical webhook traffic." },
    ],
    expectedRcaKeywords: [
      "retry", "jitter", "backoff", "amplification", "circuit", "breaker", "timeout", "budget", "shed", "pool",
    ],
    modelRootCause:
      "Trigger was a brief 45s DB replica blip, but the systemic root cause was Retry Amplification caused by unjittered 5x SDK retries paired with an upstream timeout shorter than DB query recovery time and no adaptive load-shedding.",
    modelImmediateMitigation:
      "Trip a fast circuit breaker / adaptive load shedder at the gateway layer and push a hot-config reducing client retry count to 1 before restarting stateless workers.",
    modelAutomatedGuardrails: [
      "Enforce token-bucket retry budgets (< 10% excess QPS) + full exponential backoff with jitter in all internal/public SDKs.",
      "Align deadline propagation so DB queries inherit remaining HTTP request context timeout and abort instead of completing orphaned work.",
      "Add synthetic chaos-test CI check verifying replica slowdowns degrade gracefully without 2x+ QPS amplification.",
    ],
  },
  "migration-lock": {
    id: "migration-lock",
    title: "Zero-Traffic App Pool Exhaustion During Schema Migration",
    severity: "SEV-1",
    domainTag: "DB_MIGRATION_LOCK",
    customerImpact: "100% write outage on orders table for 24 minutes across EU-West.",
    durationMinutes: 24,
    timeline: [
      { timeUtc: "09:10 UTC", signal: "Engineer runs `ALTER TABLE orders ADD COLUMN metadata_v2 TEXT;` inside CI deploy hook." },
      { timeUtc: "09:11 UTC", signal: "A long-running 9-minute BI analytics SELECT holds `AccessShareLock` on `orders`; migration queues behind it waiting for `AccessExclusiveLock`." },
      { timeUtc: "09:11 UTC", signal: "Every subsequent app SELECT/INSERT queues *behind* the waiting `AccessExclusiveLock`." },
      { timeUtc: "09:13 UTC", signal: "PgBouncer active connections hit 100%; all checkout writes hang until lock wait clears." },
      { timeUtc: "09:34 UTC", signal: "On-call terminates the blocked ALTER PID; queue drains in 4 seconds." },
    ],
    expectedRcaKeywords: [
      "lock_timeout", "accessexclusive", "queue", "analytics", "replica", "concurrently", "ci", "linter", "pgbouncer",
    ],
    modelRootCause:
      "Unbounded `lock_timeout` on DDL `ALTER TABLE` queued behind a 9-minute analytical query on the primary DB, creating a lock-queue convoy that blocked all application traffic.",
    modelImmediateMitigation:
      "Cancel the blocked `ALTER TABLE` PID (`pg_cancel_backend`) or kill the rogue BI query immediately to drain the waiting lock queue.",
    modelAutomatedGuardrails: [
      "Mandate `SET lock_timeout = '2s'` and `statement_timeout` wrappers via SQL migration linter (`squawk`) in CI blocking unguarded DDL.",
      "Route BI / analytics queries strictly to dedicated read replicas with `max_standby_streaming_delay` isolation.",
      "Require `CREATE INDEX CONCURRENTLY` and expand-contract multi-step migrations for hot OLTP tables.",
    ],
  },
  "cache-stampede": {
    id: "cache-stampede",
    title: "Tenant Key Eviction Thundering Herd on Primary Postgres",
    severity: "SEV-2",
    domainTag: "CACHE_STAMPEDE",
    customerImpact: "p99 dashboard load latency degraded from 85ms to 9.4s for enterprise orgs.",
    durationMinutes: 29,
    timeline: [
      { timeUtc: "18:00 UTC", signal: "Correlated 6-hour Redis TTL expires simultaneously for 18,000 tenant permission blobs populated at 12:00 UTC." },
      { timeUtc: "18:01 UTC", signal: "Thousands of concurrent API requests observe cache miss and fire identical heavy JOIN queries at Postgres." },
      { timeUtc: "18:04 UTC", signal: "Primary DB IOPS hits throttling threshold; cache fill writes take 8s, triggering duplicate misses." },
      { timeUtc: "18:29 UTC", signal: "Latency stabilizes once cold cache keys repopulate and jittered TTL hotfix ships." },
    ],
    expectedRcaKeywords: [
      "ttl", "jitter", "singleflight", "coalesc", "stale", "swr", "thundering", "lock", "prewarm",
    ],
    modelRootCause:
      "Synchronized TTL expiry without jitter combined with missing single-flight request coalescing allowed thousands of duplicate fallback queries to flood Postgres concurrently.",
    modelImmediateMitigation:
      "Enable stale-while-revalidate fallback or temporary per-key mutex/singleflight lock so only 1 worker queries Postgres per expired tenant key.",
    modelAutomatedGuardrails: [
      "Add +/- 15% randomized TTL jitter on every Redis `SET` helper globally.",
      "Wrap hot cache reads with `singleflight` / in-process coalescing + stale-if-error serving on DB timeouts.",
      "Alert when Redis key-miss ratio jumps > 3x baseline over 60 seconds.",
    ],
  },
};

/**
 * Generates a custom outage scenario via OpenAI (with domain template fallback).
 */
export async function generateCustomIncidentScenario(params: {
  domainTag: IncidentDomainTag;
  severity: "SEV-1" | "SEV-2";
  topic?: string;
}): Promise<IncidentScenarioSpec> {
  const domainFallback: Record<IncidentDomainTag, IncidentScenarioSpec> = {
    DISTRIBUTED_RETRY_STORM: CURATED_INCIDENTS["retry-storm"],
    DB_MIGRATION_LOCK: CURATED_INCIDENTS["migration-lock"],
    CACHE_STAMPEDE: CURATED_INCIDENTS["cache-stampede"],
    AUTH_OUTAGE: {
      ...CURATED_INCIDENTS["retry-storm"],
      id: "auth-outage-custom",
      title: params.topic?.trim() || "JWKS Key Rotation & Negative Cache Auth Outage",
      domainTag: "AUTH_OUTAGE",
      severity: params.severity,
    },
  };

  const fallback = domainFallback[params.domainTag];

  if (!process.env.OPENAI_API_KEY || process.env.OPENAI_API_KEY === "dummy-key-for-build") {
    return {
      ...fallback,
      severity: params.severity,
      title: params.topic?.trim() || fallback.title,
    };
  }

  try {
    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      temperature: 0.4,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content: `You design realistic Staff/SRE Production Incident Post-Mortem interview scenarios.
Respond strictly in JSON matching this schema:
{
  "title": string,
  "customerImpact": string,
  "durationMinutes": number,
  "timeline": [{ "timeUtc": string, "signal": string }] (4-5 crisp telemetry timestamps),
  "expectedRcaKeywords": string[] (6-10 lowercase technical terms),
  "modelRootCause": string,
  "modelImmediateMitigation": string,
  "modelAutomatedGuardrails": string[] (3 automated/systemic guardrails, never "tell engineers to be careful")
}`,
        },
        {
          role: "user",
          content: `Domain: ${params.domainTag}
Severity: ${params.severity}
Custom Scenario Focus: ${params.topic?.trim() || "High-scale SaaS production system"}`,
        },
      ],
    });

    const content = completion.choices[0]?.message?.content;
    if (!content) return fallback;

    const parsed = JSON.parse(content) as Partial<IncidentScenarioSpec>;
    return {
      id: `custom-${Date.now()}`,
      title: parsed.title || fallback.title,
      severity: params.severity,
      domainTag: params.domainTag,
      customerImpact: parsed.customerImpact || fallback.customerImpact,
      durationMinutes:
        typeof parsed.durationMinutes === "number" ? parsed.durationMinutes : fallback.durationMinutes,
      timeline:
        Array.isArray(parsed.timeline) && parsed.timeline.length >= 3
          ? parsed.timeline
          : fallback.timeline,
      expectedRcaKeywords:
        Array.isArray(parsed.expectedRcaKeywords) && parsed.expectedRcaKeywords.length >= 3
          ? parsed.expectedRcaKeywords
          : fallback.expectedRcaKeywords,
      modelRootCause: parsed.modelRootCause || fallback.modelRootCause,
      modelImmediateMitigation:
        parsed.modelImmediateMitigation || fallback.modelImmediateMitigation,
      modelAutomatedGuardrails:
        Array.isArray(parsed.modelAutomatedGuardrails) && parsed.modelAutomatedGuardrails.length > 0
          ? parsed.modelAutomatedGuardrails
          : fallback.modelAutomatedGuardrails,
    };
  } catch (error) {
    console.error("Error generating custom incident scenario:", error);
    return fallback;
  }
}

function buildHeuristicPostMortemEval(params: {
  scenario: IncidentScenarioSpec;
  candidateWriteupText: string;
}): IncidentPostMortemEval {
  const lower = params.candidateWriteupText.toLowerCase();
  const matchedKeywords = params.scenario.expectedRcaKeywords.filter((kw) =>
    lower.includes(kw.toLowerCase())
  );

  const keywordRatio = matchedKeywords.length / Math.max(1, params.scenario.expectedRcaKeywords.length);
  const rcaDepthScore = Math.max(35, Math.min(96, Math.round(42 + keywordRatio * 54)));

  const hasAutomatedGuardrail = /\b(ci|lint|timeout|circuit|jitter|automated|canary|alert|singleflight|lock_timeout|rate limit)\b/i.test(
    lower
  );
  const hasWeakChecklist = /\b(be careful|remind devs|double check|manual review only|human error)\b/i.test(
    lower
  );
  const hasBlameLanguage = /\b(fault of|stupid|careless engineer|incompetent|negligent)\b/i.test(
    lower
  );

  let guardrailQualityScore = hasAutomatedGuardrail ? 86 : 52;
  if (hasWeakChecklist) guardrailQualityScore -= 24;
  guardrailQualityScore = Math.max(25, Math.min(97, guardrailQualityScore));

  let blamelessToneScore = hasBlameLanguage ? 42 : 90;
  if (params.candidateWriteupText.length > 180) blamelessToneScore = Math.min(96, blamelessToneScore + 4);

  const overallScore = Math.round(
    rcaDepthScore * 0.45 + guardrailQualityScore * 0.35 + blamelessToneScore * 0.2
  );

  const verdictLabel: IncidentPostMortemEval["verdictLabel"] =
    overallScore >= 80
      ? "STAFF_INCIDENT_COMMANDER"
      : overallScore >= 58
      ? "SOLID_SENIOR_RCA"
      : "NEEDS_SYSTEMIC_GUARDRAILS";

  const strengths: string[] = [];
  if (matchedKeywords.length > 0) {
    strengths.push(`Identified key failure mechanisms (${matchedKeywords.slice(0, 4).join(", ")})`);
  }
  if (hasAutomatedGuardrail) {
    strengths.push("Proposed enforceable engineering guardrails (CI checks, timeouts, circuit breakers) instead of human reminders");
  }
  if (!hasBlameLanguage) {
    strengths.push("Maintained a blameless systemic framing focused on architecture invariants");
  }

  const blindSpots: string[] = [];
  const missingTerms = params.scenario.expectedRcaKeywords.filter(
    (kw) => !lower.includes(kw.toLowerCase())
  );
  if (missingTerms.length > 0) {
    blindSpots.push(
      `Did not explicitly address deeper failure nodes: ${missingTerms.slice(0, 4).join(", ")}`
    );
  }
  if (hasWeakChecklist) {
    blindSpots.push(
      'Flagged "try harder / manual checklist" remediation — Staff post-mortems convert human mistakes into automated CI/runtime constraints.'
    );
  }
  if (!/\b(rollback|mitigat|stop|drain|disable|shed)\b/i.test(lower)) {
    blindSpots.push("Separate 'Immediate Stop-the-Bleeding Mitigation' (5 min) cleanly from long-term root-cause fixes.");
  }

  const modelRcaDocument = `## Executive Summary (${params.scenario.severity} — ${params.scenario.durationMinutes}m)
${params.scenario.customerImpact}

## Root Cause (5-Whys)
${params.scenario.modelRootCause}

## Immediate Mitigation (Stop the Bleeding)
${params.scenario.modelImmediateMitigation}

## Systemic Automated Guardrails
${params.scenario.modelAutomatedGuardrails.map((g) => `- ${g}`).join("\n")}`;

  return {
    overallScore,
    rcaDepthScore,
    guardrailQualityScore,
    blamelessToneScore,
    verdictLabel,
    strengths:
      strengths.length > 0
        ? strengths
        : ["Clear initial outage diagnosis — expand with explicit 5-Whys chain and automated CI/runtime guardrails."],
    blindSpots:
      blindSpots.length > 0
        ? blindSpots
        : ["Solid Staff-level RCA depth; pair each action item with an owner team and SLO target date."],
    modelRcaDocument,
  };
}

/**
 * Evaluates a candidate's blameless SEV-1 post-mortem & RCA write-up via OpenAI (or heuristic fallback).
 */
export async function evaluateIncidentPostMortem(params: {
  scenario: IncidentScenarioSpec;
  candidateWriteupText: string;
}): Promise<IncidentPostMortemEval> {
  const heuristic = buildHeuristicPostMortemEval(params);

  if (!process.env.OPENAI_API_KEY || process.env.OPENAI_API_KEY === "dummy-key-for-build") {
    return heuristic;
  }

  try {
    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      temperature: 0.3,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content: `You are a Principal SRE / Staff Reliability Architect grading a candidate's Production Incident Post-Mortem round.
Reward systemic root-cause depth (5-Whys), immediate mitigation separation, automated CI/runtime guardrails (penalize "tell devs to be careful"), and blameless tone.
Respond strictly in JSON matching this schema:
{
  "overallScore": number (0-100),
  "rcaDepthScore": number (0-100),
  "guardrailQualityScore": number (0-100),
  "blamelessToneScore": number (0-100),
  "verdictLabel": "STAFF_INCIDENT_COMMANDER" | "SOLID_SENIOR_RCA" | "NEEDS_SYSTEMIC_GUARDRAILS",
  "strengths": string[],
  "blindSpots": string[],
  "modelRcaDocument": string (polished Markdown blameless post-mortem)
}`,
        },
        {
          role: "user",
          content: `INCIDENT: ${params.scenario.title} (${params.scenario.severity})
IMPACT: ${params.scenario.customerImpact}
TIMELINE:
${params.scenario.timeline.map((t) => `${t.timeUtc}: ${t.signal}`).join("\n")}

EXPECTED ROOT CAUSE CONTEXT: ${params.scenario.modelRootCause}

CANDIDATE POST-MORTEM WRITE-UP:
${params.candidateWriteupText}`,
        },
      ],
    });

    const content = completion.choices[0]?.message?.content;
    if (!content) return heuristic;

    const parsed = JSON.parse(content) as Partial<IncidentPostMortemEval>;
    return {
      overallScore:
        typeof parsed.overallScore === "number"
          ? Math.max(0, Math.min(100, Math.round(parsed.overallScore)))
          : heuristic.overallScore,
      rcaDepthScore:
        typeof parsed.rcaDepthScore === "number"
          ? Math.max(0, Math.min(100, Math.round(parsed.rcaDepthScore)))
          : heuristic.rcaDepthScore,
      guardrailQualityScore:
        typeof parsed.guardrailQualityScore === "number"
          ? Math.max(0, Math.min(100, Math.round(parsed.guardrailQualityScore)))
          : heuristic.guardrailQualityScore,
      blamelessToneScore:
        typeof parsed.blamelessToneScore === "number"
          ? Math.max(0, Math.min(100, Math.round(parsed.blamelessToneScore)))
          : heuristic.blamelessToneScore,
      verdictLabel: parsed.verdictLabel || heuristic.verdictLabel,
      strengths:
        Array.isArray(parsed.strengths) && parsed.strengths.length > 0
          ? parsed.strengths
          : heuristic.strengths,
      blindSpots:
        Array.isArray(parsed.blindSpots) && parsed.blindSpots.length > 0
          ? parsed.blindSpots
          : heuristic.blindSpots,
      modelRcaDocument: parsed.modelRcaDocument || heuristic.modelRcaDocument,
    };
  } catch (error) {
    console.error("Error grading incident post-mortem via OpenAI, using heuristic:", error);
    return heuristic;
  }
}
