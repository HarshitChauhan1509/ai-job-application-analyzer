/**
 * AI Technical Screen & Production Debugging Drill Engine
 *
 * Supplies realistic live-screen debugging/architecture challenges with broken snippets,
 * symptom traces, progressive hints, custom AI drill generation, and rubric scoring.
 */

import { openai } from "./client";

export type DrillCategory =
  | "CONCURRENCY"
  | "DATABASE_PERF"
  | "REACT_FRONTEND"
  | "DISTRIBUTED_SYSTEMS"
  | "AI_SYSTEMS";

export type DrillDifficulty = "SENIOR" | "STAFF" | "FOUNDING";

export const DRILL_CATEGORIES: {
  value: DrillCategory;
  label: string;
  description: string;
}[] = [
  {
    value: "CONCURRENCY",
    label: "Concurrency & Races",
    description: "Locking, idempotency, TOCTOU bugs, backpressure",
  },
  {
    value: "DATABASE_PERF",
    label: "SQL & Index Perf",
    description: "N+1 traps, deadlock cycles, vacuum bloat, p99 plans",
  },
  {
    value: "REACT_FRONTEND",
    label: "React & Sync State",
    description: "Race conditions, stale closures, optimistic rollback",
  },
  {
    value: "DISTRIBUTED_SYSTEMS",
    label: "Distributed Systems",
    description: "Retries, thundering herds, dual-write splits",
  },
  {
    value: "AI_SYSTEMS",
    label: "AI & Stream Safety",
    description: "SSE stream buffering, waterfalls, token guardrails",
  },
];

export interface TechnicalDrillPrompt {
  title: string;
  category: DrillCategory;
  difficulty: DrillDifficulty;
  companyTarget: string;
  scenario: string;
  symptom: string;
  logsOrTrace: string;
  starterCode: string;
  hints: string[];
  keySignalsExpected: string[];
  sampleStrongAnswer?: string;
}

export interface TechnicalDrillEvaluation {
  score: number;
  verdict: string;
  rootCauseCaught: boolean;
  strengths: string[];
  edgeCasesFound: string[];
  missedRisks: string[];
  idealWalkthrough: string;
  improvedCodeSnippet: string;
}

export interface CuratedDrillPack extends TechnicalDrillPrompt {
  id: string;
}

export const CURATED_DRILL_PACKS: Record<string, CuratedDrillPack> = {
  webhook_idempotency_race: {
    id: "webhook_idempotency_race",
    title: "Payment Credit Top-Up Double-Credit Under Webhook Retries",
    category: "CONCURRENCY",
    difficulty: "STAFF",
    companyTarget: "Stripe / FinTech Infrastructure",
    scenario:
      "When a customer completes checkout, the payment provider calls `/api/webhooks/settled`. Under burst load, customers occasionally receive double wallet credits (~0.6% rate).",
    symptom:
      "Two concurrent webhook retries for the exact same `eventId` both pass the existence check before either commits, crediting the account twice.",
    logsOrTrace: `[14:02:11.104] INFO  worker-2: webhook evt_9942 not in processed_events -> applying +$500
[14:02:11.107] INFO  worker-5: webhook evt_9942 not in processed_events -> applying +$500
[14:02:11.142] INFO  worker-2: balance updated acct_77 (+500) -> 1500
[14:02:11.148] INFO  worker-5: balance updated acct_77 (+500) -> 2000`,
    starterCode: `async function handlePaymentSettled(event: { id: string; accountId: string; amount: number }) {
  const alreadyHandled = await db.processedEvent.findUnique({ where: { id: event.id } });
  if (alreadyHandled) return { status: "ignored" };

  const account = await db.account.findUnique({ where: { id: event.accountId } });
  await db.account.update({
    where: { id: event.accountId },
    data: { balance: account.balance + event.amount },
  });

  await db.processedEvent.create({ data: { id: event.id } });
  return { status: "credited" };
}`,
    hints: [
      "Look closely at what happens when two workers run `findUnique` at the exact same millisecond before `processedEvent.create` finishes.",
      "Notice TWO bugs: (1) check-then-insert TOCTOU race outside an atomic DB transaction, and (2) non-atomic read-modify-write on `account.balance`!",
    ],
    keySignalsExpected: [
      "transaction",
      "unique constraint",
      "increment",
      "toctou",
      "atomic",
      "p2002",
      "double-entry",
    ],
    sampleStrongAnswer:
      "There are two race conditions: (1) a TOCTOU race between `findUnique` and `processedEvent.create`, and (2) a lost-update race doing read-modify-write on `account.balance`. Wrap both inside a single `prisma.$transaction`: insert `processedEvent` first relying on its primary/unique constraint (catching duplicate key P2002 as an idempotent 200), then apply an atomic `{ increment: event.amount }` update or append to an immutable double-entry ledger.",
  },
  postgres_deadlock_outbox: {
    id: "postgres_deadlock_outbox",
    title: "Outbox Worker Contention & P99 Checkout Latency Cliff",
    category: "DATABASE_PERF",
    difficulty: "STAFF",
    companyTarget: "High-Throughput SaaS Core",
    scenario:
      "Every 500ms, 12 worker pods poll a 45M-row `job_events` table to dispatch pending emails and analytics webhooks. API checkout writes share the same table.",
    symptom:
      "Database CPU spiked to 95%, worker queries slowed to 3.4s, and concurrent workers keep grabbing the same pending rows causing deadlocks.",
    logsOrTrace: `ERROR: deadlock detected
DETAIL: Process 4182 waits for ShareLock on transaction 984122; blocked by process 4190.
Query: UPDATE job_events SET status = 'LOCKED' WHERE id IN (SELECT id FROM job_events WHERE status = 'PENDING' ORDER BY created_at LIMIT 50)`,
    starterCode: `-- Worker poll query (runs every 500ms on 12 pods)
SELECT id, payload
FROM job_events
WHERE status = 'PENDING'
ORDER BY created_at ASC
LIMIT 50;

-- Followed by separate query:
UPDATE job_events SET status = 'PROCESSING' WHERE id IN (...);`,
    hints: [
      "What index eliminates scanning 44.9M `COMPLETED` rows when workers only want `PENDING` rows?",
      "PostgreSQL has row-level lock clauses specifically designed for multi-worker queues inside `UPDATE ... RETURNING`.",
    ],
    keySignalsExpected: [
      "skip locked",
      "partial index",
      "for update",
      "cte",
      "partition",
      "vacuum",
    ],
    sampleStrongAnswer:
      "Replace the two-step SELECT+UPDATE with a single CTE using `SELECT id FROM job_events WHERE status = 'PENDING' ORDER BY created_at ASC LIMIT 50 FOR UPDATE SKIP LOCKED` inside an `UPDATE ... RETURNING` so workers never block or deadlock on identical rows. Pair it with a partial index `CREATE INDEX idx_job_events_pending ON job_events (created_at) WHERE status = 'PENDING'` so Postgres skips 44M completed rows, and partition/archive completed rows cleanly to avoid autovacuum bloat.",
  },
  react_stale_race: {
    id: "react_stale_race",
    title: "Async Search Race Overwriting Fresh Results & Filter Drift",
    category: "REACT_FRONTEND",
    difficulty: "SENIOR",
    companyTarget: "Linear / Vercel Product Engineering",
    scenario:
      "Engineers notice that when typing fast into the `Cmd+K` job search modal, older slow queries occasionally overwrite results for the newest query.",
    symptom:
      "User types 'stripe', backspaces to 'str', and 400ms later results for 'stripe' flash and replace 'str'. Component also logs memory warnings after closing.",
    logsOrTrace: `0ms:   search("str") -> network took 120ms (resolved first)
40ms:  search("stripe") -> network took 650ms (slow backend hit)
120ms: setResults(["Stripe", "Stream", "Stride"])
690ms: setResults(["Stripe Inc"]) <-- Stale response won!`,
    starterCode: `function QuickSearch({ query }: { query: string }) {
  const [results, setResults] = useState<string[]>([]);

  useEffect(() => {
    if (!query) return;
    fetch(\`/api/search?q=\${encodeURIComponent(query)}\`)
      .then((r) => r.json())
      .then((data) => setResults(data.items));
  }, [query]);

  return <ResultList items={results} />;
}`,
    hints: [
      "What happens to an in-flight `fetch` if `query` changes before the promise resolves?",
      "How does `AbortController` combine with an effect cleanup flag (and clearing stale results when `query` empties)?",
    ],
    keySignalsExpected: [
      "abortcontroller",
      "cleanup",
      "debounce",
      "race condition",
      "cancelled",
      "aborterror",
    ],
    sampleStrongAnswer:
      "Create an `AbortController` per effect run (passing `signal` to `fetch`) plus a local `let cancelled = false` guard, and return a cleanup function calling `controller.abort()` and setting `cancelled = true`. Also clear `results` when `!query` and ignore `AbortError` in catch, optionally debouncing 150ms–200ms to cut backend churn.",
  },
  llm_stream_timeout: {
    id: "llm_stream_timeout",
    title: "AI Pipeline P95 Latency Waterfall & Broken Partial JSON Recovery",
    category: "AI_SYSTEMS",
    difficulty: "FOUNDING",
    companyTarget: "Anthropic Ecosystem / Series A AI Startup",
    scenario:
      "A resume-to-job match route awaits 4 sequential LLM + DB calls before streaming a response, triggering serverless 15s timeouts and throwing `SyntaxError` on truncated responses.",
    symptom:
      "Median latency is 9.2s, p95 hits Edge/Lambda timeouts, and 5% of requests crash when `JSON.parse` fails mid-token.",
    logsOrTrace: `[18:11:02] STEP 1: extractSkills(resume) -> 2,400ms
[18:11:04] STEP 2: extractJD(job) -> 2,100ms
[18:11:06] STEP 3: fetchCompanyDossier -> 1,900ms
[18:11:08] STEP 4: synthesizePitch -> Timeout / Unexpected end of JSON input`,
    starterCode: `export async function POST(req: Request) {
  const { resumeText, jobText, company } = await req.json();

  const skills = await llmExtract(resumeText);
  const jdSignals = await llmExtract(jobText);
  const dossier = await fetchDossier(company);
  const matchReport = await llmSynthesize({ skills, jdSignals, dossier });

  return Response.json(JSON.parse(matchReport));
}`,
    hints: [
      "Look at the dependency graph between `llmExtract(resumeText)`, `llmExtract(jobText)`, and `fetchDossier(company)`.",
      "What safeguards prevent uncaught `JSON.parse` crashes and unbounded latency if one enrichment step degrades?",
    ],
    keySignalsExpected: [
      "promise.all",
      "parallel",
      "timeout",
      "zod",
      "fallback",
      "schema",
      "cache",
    ],
    sampleStrongAnswer:
      "Parallelize the 3 independent upstream steps (`skills`, `jdSignals`, `dossier`) via `Promise.allSettled` with bounded per-call `AbortSignal.timeout` so dossier failures degrade gracefully instead of blocking the critical path. Enforce `response_format: { type: 'json_object' }` with Zod schema validation + graceful try/catch fallback, cache extracted JD signals by job ID hash, and route simple extraction steps to fast mini models.",
  },
};

export interface GenerateCustomDrillInput {
  category: DrillCategory;
  difficulty: DrillDifficulty;
  companyTarget?: string;
  focusTopic?: string;
}

function buildHeuristicCustomDrill(input: GenerateCustomDrillInput): TechnicalDrillPrompt {
  const base =
    Object.values(CURATED_DRILL_PACKS).find((d) => d.category === input.category) ||
    CURATED_DRILL_PACKS.webhook_idempotency_race;

  if (!input.focusTopic && !input.companyTarget) {
    return {
      ...base,
      difficulty: input.difficulty,
    };
  }

  return {
    title: `${input.focusTopic?.trim() || input.category.replace(/_/g, " ")} Screen Drill`,
    category: input.category,
    difficulty: input.difficulty,
    companyTarget: input.companyTarget?.trim() || "Staff Engineering Panel",
    scenario: `You are reviewing a high-traffic service handling ${input.focusTopic || input.category.replace(/_/g, " ").toLowerCase()} for ${input.companyTarget || "a scaling engineering org"}. Identify the hidden bottleneck/bug and propose a safe fix.`,
    symptom: base.symptom,
    logsOrTrace: base.logsOrTrace,
    starterCode: base.starterCode,
    hints: base.hints,
    keySignalsExpected: base.keySignalsExpected,
    sampleStrongAnswer: base.sampleStrongAnswer,
  };
}

/**
 * Generates a fresh custom debugging / live screen drill tailored to a category & company target.
 */
export async function generateCustomTechnicalDrill(
  input: GenerateCustomDrillInput
): Promise<TechnicalDrillPrompt> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey || apiKey === "dummy-key-for-build") {
    return buildHeuristicCustomDrill(input);
  }

  try {
    const prompt = `Create a realistic 25-minute live technical interview debugging/refactoring drill.

Category: ${input.category}
Difficulty: ${input.difficulty}
Company Target: ${input.companyTarget || "Top Tech / High-Growth Startup"}
Focus Topic: ${input.focusTopic || "Production bottleneck or subtle concurrency/perf bug"}

Return strict JSON matching:
{
  "title": "concise technical bug title",
  "category": "${input.category}",
  "difficulty": "${input.difficulty}",
  "companyTarget": "${input.companyTarget || "Staff Tech Panel"}",
  "scenario": "2-3 sentence production scenario",
  "symptom": "1-2 sentence observed failure/latency symptom",
  "logsOrTrace": "4-6 lines realistic stack/latency/lock trace",
  "starterCode": "12-20 lines concise TypeScript or SQL snippet containing 1-2 realistic Staff-level flaws",
  "hints": ["progressive hint 1", "stronger hint 2"],
  "keySignalsExpected": ["keyword1", "keyword2", "keyword3", "keyword4"],
  "sampleStrongAnswer": "clear 3-4 sentence Staff-level root-cause and fix walkthrough"
}`;

    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "system",
          content:
            "You are a Principal Engineer authoring high-signal live technical screen debugging challenges. Always return strict valid JSON.",
        },
        { role: "user", content: prompt },
      ],
      response_format: { type: "json_object" },
      temperature: 0.45,
    });

    const raw = completion.choices[0]?.message?.content;
    if (!raw) return buildHeuristicCustomDrill(input);

    const parsed = JSON.parse(raw) as Partial<TechnicalDrillPrompt>;
    const fallback = buildHeuristicCustomDrill(input);

    return {
      title: parsed.title?.trim() || fallback.title,
      category: input.category,
      difficulty: input.difficulty,
      companyTarget: parsed.companyTarget?.trim() || fallback.companyTarget,
      scenario: parsed.scenario?.trim() || fallback.scenario,
      symptom: parsed.symptom?.trim() || fallback.symptom,
      logsOrTrace: parsed.logsOrTrace?.trim() || fallback.logsOrTrace,
      starterCode: parsed.starterCode?.trim() || fallback.starterCode,
      hints:
        Array.isArray(parsed.hints) && parsed.hints.length > 0
          ? parsed.hints.slice(0, 3)
          : fallback.hints,
      keySignalsExpected:
        Array.isArray(parsed.keySignalsExpected) && parsed.keySignalsExpected.length > 0
          ? parsed.keySignalsExpected.slice(0, 8)
          : fallback.keySignalsExpected,
      sampleStrongAnswer: parsed.sampleStrongAnswer?.trim() || fallback.sampleStrongAnswer,
    };
  } catch (error) {
    console.warn("[drill-generator] Falling back to heuristic drill:", error);
    return buildHeuristicCustomDrill(input);
  }
}

function evaluateHeuristicDrill(
  prompt: TechnicalDrillPrompt,
  candidateSolution: string
): TechnicalDrillEvaluation {
  const lower = candidateSolution.toLowerCase();
  const matchedSignals = prompt.keySignalsExpected.filter((sig) =>
    lower.includes(sig.toLowerCase())
  );
  const ratio =
    prompt.keySignalsExpected.length > 0
      ? matchedSignals.length / prompt.keySignalsExpected.length
      : 0.5;
  const lengthBonus = candidateSolution.trim().length > 180 ? 12 : 4;
  const score = Math.max(42, Math.min(96, Math.round(45 + ratio * 45 + lengthBonus)));
  const rootCauseCaught = score >= 68 || matchedSignals.length >= 2;

  return {
    score,
    verdict:
      score >= 85
        ? "Strong Hire (Staff Signal)"
        : score >= 70
          ? "Hire / Solid Senior Signal"
          : "Borderline — Missing Core Invariant",
    rootCauseCaught,
    strengths: [
      matchedSignals.length > 0
        ? `Identified critical engineering concepts: ${matchedSignals.join(", ")}.`
        : "Structured response addressing the runtime symptom directly.",
      "Considered production impact rather than local syntax only.",
    ],
    edgeCasesFound:
      matchedSignals.length > 0
        ? matchedSignals.map((m) => `Addressed '${m}' edge case`)
        : ["Highlighted high-level failure mode"],
    missedRisks: prompt.keySignalsExpected
      .filter((s) => !matchedSignals.includes(s))
      .slice(0, 3)
      .map((missing) => `Explicitly verify behavior around: ${missing}`),
    idealWalkthrough:
      prompt.sampleStrongAnswer ||
      "Pinpoint the shared mutable state or unbounded blocking path first, verify invariant safety under concurrent retries, and validate with targeted telemetry.",
    improvedCodeSnippet: prompt.starterCode,
  };
}

/**
 * Evaluates candidate's debugging diagnosis & refactor walkthrough against Staff interviewer rubrics.
 */
export async function evaluateTechnicalDrillSolution(params: {
  prompt: TechnicalDrillPrompt;
  candidateSolution: string;
}): Promise<TechnicalDrillEvaluation> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey || apiKey === "dummy-key-for-build") {
    return evaluateHeuristicDrill(params.prompt, params.candidateSolution);
  }

  try {
    const promptText = `Grade this engineering candidate's debugging & architecture walkthrough as a Staff Interviewer.

Drill Title: ${params.prompt.title}
Category: ${params.prompt.category} (${params.prompt.difficulty})
Scenario: ${params.prompt.scenario}
Symptom: ${params.prompt.symptom}
Buggy Code:
${params.prompt.starterCode}

Expected Key Signals: ${params.prompt.keySignalsExpected.join(", ")}

Candidate's Proposed Diagnosis & Fix:
${params.candidateSolution}

Return strict JSON matching:
{
  "score": 85,
  "verdict": "Strong Hire (Staff) | Hire (Senior) | Needs Deeper Invariants",
  "rootCauseCaught": true,
  "strengths": ["strength 1", "strength 2"],
  "edgeCasesFound": ["edge case 1", "edge case 2"],
  "missedRisks": ["missed risk 1", "missed risk 2"],
  "idealWalkthrough": "concise Staff-level explanation of root cause, invariants, and rollout safety",
  "improvedCodeSnippet": "clean production-safe corrected code snippet"
}`;

    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "system",
          content:
            "You are a calibrated Staff Software Engineer interviewer. Grade accurately, point out missing concurrency/scale invariants, and always return valid JSON.",
        },
        { role: "user", content: promptText },
      ],
      response_format: { type: "json_object" },
      temperature: 0.3,
    });

    const raw = completion.choices[0]?.message?.content;
    if (!raw) return evaluateHeuristicDrill(params.prompt, params.candidateSolution);

    const parsed = JSON.parse(raw) as Partial<TechnicalDrillEvaluation>;
    const fallback = evaluateHeuristicDrill(params.prompt, params.candidateSolution);

    return {
      score:
        typeof parsed.score === "number"
          ? Math.max(10, Math.min(100, Math.round(parsed.score)))
          : fallback.score,
      verdict: parsed.verdict?.trim() || fallback.verdict,
      rootCauseCaught:
        typeof parsed.rootCauseCaught === "boolean"
          ? parsed.rootCauseCaught
          : fallback.rootCauseCaught,
      strengths:
        Array.isArray(parsed.strengths) && parsed.strengths.length > 0
          ? parsed.strengths.slice(0, 4)
          : fallback.strengths,
      edgeCasesFound:
        Array.isArray(parsed.edgeCasesFound) && parsed.edgeCasesFound.length > 0
          ? parsed.edgeCasesFound.slice(0, 4)
          : fallback.edgeCasesFound,
      missedRisks: Array.isArray(parsed.missedRisks)
        ? parsed.missedRisks.slice(0, 4)
        : fallback.missedRisks,
      idealWalkthrough: parsed.idealWalkthrough?.trim() || fallback.idealWalkthrough,
      improvedCodeSnippet:
        parsed.improvedCodeSnippet?.trim() || fallback.improvedCodeSnippet,
    };
  } catch (error) {
    console.warn("[drill-generator] Falling back to heuristic grading:", error);
    return evaluateHeuristicDrill(params.prompt, params.candidateSolution);
  }
}
