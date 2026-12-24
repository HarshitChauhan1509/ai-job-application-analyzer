/**
 * AI Live PR / Code Review Simulation Arena
 *
 * Trains Senior & Staff engineers on real-world PR Review interviews (Stripe, Linear, Vercel):
 * inspects line-numbered unified diffs with subtle production bugs + minor nits, and grades
 * candidates on BOTH invariant detection accuracy AND Staff mentorship tone calibration.
 */

import { openai } from "./client";

export type CodeReviewDomainTag =
  | "CONCURRENCY_AUTH"
  | "SQL_TRANSACTION"
  | "REACT_ASYNC"
  | "WEBHOOK_SECURITY";

export type CodeReviewDifficulty = "SENIOR" | "STAFF" | "FOUNDING";

export const CODE_REVIEW_DOMAINS: {
  value: CodeReviewDomainTag;
  label: string;
  focus: string;
}[] = [
  {
    value: "WEBHOOK_SECURITY",
    label: "Billing Webhooks & Idempotency",
    focus: "Signature verification, TOCTOU ledger races, replay safety",
  },
  {
    value: "SQL_TRANSACTION",
    label: "Postgres, Locks & Batch N+1",
    focus: "Transaction boundaries, connection pool exhaustion, bulk mutations",
  },
  {
    value: "REACT_ASYNC",
    label: "React Async Race & State",
    focus: "AbortController cancellation, stale closures, optimistic rollback",
  },
  {
    value: "CONCURRENCY_AUTH",
    label: "AuthZ Boundaries & Caching",
    focus: "IDOR authorization checks, cross-tenant cache poisoning, PII leakage",
  },
];

export interface HiddenPrBug {
  id: string;
  severity: "BLOCKER" | "HIGH" | "NIT";
  lineHint: string;
  title: string;
  keywords: string[];
  explanation: string;
}

export interface CodeReviewPrSpec {
  id: string;
  title: string;
  domainTag: CodeReviewDomainTag;
  difficulty: CodeReviewDifficulty;
  prSummary: string;
  diffText: string;
  hiddenBugs: HiddenPrBug[];
}

export interface CodeReviewEvaluation {
  overallScore: number;
  toneScore: number;
  bugDetectionRate: number;
  verdictLabel: string;
  caughtFindings: string[];
  missedBlockers: {
    title: string;
    severity: "BLOCKER" | "HIGH" | "NIT";
    lineHint: string;
    explanation: string;
  }[];
  nitVsBlockerCalibration: string;
  toneCritique: string;
  modelStaffReview: string;
}

export const CURATED_PR_REVIEWS: Record<string, CodeReviewPrSpec> = {
  "stripe-webhook-idempotency": {
    id: "stripe-webhook-idempotency",
    title: "feat(billing): handle Stripe invoice.paid & credit user account",
    domainTag: "WEBHOOK_SECURITY",
    difficulty: "STAFF",
    prSummary:
      "Adds the POST /api/webhooks/stripe handler to credit accounts after checkout completes. Author requested an urgent approval to ship before billing cutover.",
    diffText: `diff --git a/src/app/api/webhooks/stripe/route.ts b/src/app/api/webhooks/stripe/route.ts
index 4a19f02..9c21d11 100644
--- a/src/app/api/webhooks/stripe/route.ts
+++ b/src/app/api/webhooks/stripe/route.ts
@@ -1,24 +1,34 @@
 import { NextRequest, NextResponse } from "next/server";
 import { prisma } from "@/lib/db";
 
 export async function POST(req: NextRequest) {
-  return NextResponse.json({ ok: true });
+  const payload = await req.json();
+  const eventType = payload?.type;
+  const userId = payload?.data?.object?.metadata?.userId;
+  const credits = Number(payload?.data?.object?.metadata?.credits || 50);
+
+  if (!userId) {
+    return NextResponse.json({ error: "Missing userId" }, { status: 400 });
+  }
+
+  if (eventType === "checkout.session.completed") {
+    const existing = await prisma.userCredit.findUnique({ where: { userId } });
+    const newBalance = (existing?.balance ?? 0) + credits;
+
+    await prisma.userCredit.update({
+      where: { userId },
+      data: { balance: newBalance },
+    });
+
+    console.log("Granted credits", userId, credits, payload.customer_email);
+  }
+
+  return NextResponse.json({ received: true });
 }`,
    hiddenBugs: [
      {
        id: "bug-sig",
        severity: "BLOCKER",
        lineHint: "Line 5 (req.json)",
        title: "Missing Stripe webhook signature verification (req.text + constructEvent)",
        keywords: ["signature", "constructevent", "verify", "hmac", "raw body", "req.text", "spoof", "unauthenticated"],
        explanation:
          "Without verifying `stripe-signature` against the raw text body (`req.text()`), any attacker can POST a forged JSON payload to mint infinite free credits.",
      },
      {
        id: "bug-idemp",
        severity: "BLOCKER",
        lineHint: "Lines 14-21",
        title: "No webhook event idempotency deduplication (event.id replay attack / Stripe retries)",
        keywords: ["idempoten", "duplicate", "replay", "retry", "event.id", "unique", "twice", "double"],
        explanation:
          "Stripe retries webhooks on network timeouts; without storing `event.id` in a unique ledger table inside the transaction, the user is credited twice on retry.",
      },
      {
        id: "bug-race",
        severity: "HIGH",
        lineHint: "Lines 15-20 (findUnique -> update)",
        title: "Read-modify-write TOCTOU race condition & client-trusted metadata amount",
        keywords: ["race", "atomic", "increment", "transaction", "toctou", "concurrent", "$transaction"],
        explanation:
          "Reading `balance` then updating overwrites concurrent deductions. Use atomic `{ increment: credits }` inside `prisma.$transaction`, and also note `upsert` is safer if `userCredit` row does not exist yet.",
      },
      {
        id: "nit-pii",
        severity: "NIT",
        lineHint: "Line 23 (console.log)",
        title: "Remove customer email PII from stdout logs",
        keywords: ["pii", "email", "console.log", "logger", "nit"],
        explanation: "Avoid logging `customer_email` to plaintext server logs.",
      },
    ],
  },
  "postgres-bulk-importer": {
    id: "postgres-bulk-importer",
    title: "perf(jobs): sync 5,000 external job listings into Postgres",
    domainTag: "SQL_TRANSACTION",
    difficulty: "STAFF",
    prSummary:
      "Replaces sequential sync with parallel database writes to keep the daily Explore Startups feed updated within a serverless cron invocation.",
    diffText: `diff --git a/src/lib/jobs/sync-batch.ts b/src/lib/jobs/sync-batch.ts
index 11b0c41..7e02a89 100644
--- a/src/lib/jobs/sync-batch.ts
+++ b/src/lib/jobs/sync-batch.ts
@@ -1,18 +1,29 @@
 import { prisma } from "@/lib/db";
 
 export async function syncExternalJobs(items: any[]) {
-  for (const item of items) {
-    await prisma.job.create({ data: item });
-  }
+  let inserted = 0;
+  await Promise.all(
+    items.map(async (job) => {
+      const dup = await prisma.job.findFirst({
+        where: { company: job.company, position: job.position },
+      });
+      if (!dup) {
+        await prisma.job.create({
+          data: {
+            company: job.company,
+            position: job.position,
+            description: job.desc,
+            salaryRange: job.salary || "$150k",
+          },
+        });
+        inserted++;
+      }
+    })
+  );
+  return { inserted };
 }`,
    hiddenBugs: [
      {
        id: "bug-pool",
        severity: "BLOCKER",
        lineHint: "Lines 5-22 (unbounded Promise.all)",
        title: "Unbounded Promise.all over 5,000 items exhausts DB connection pool & runs N+1 reads",
        keywords: ["promise.all", "pool", "connection", "n+1", "chunk", "batch", "createmany", "concurrency", "exhaust"],
        explanation:
          "Firing 5,000 concurrent `findFirst` + `create` promises saturates PgBouncer/Postgres max connections and causes pool timeout crashes. Chunk into batches (e.g. 100) or use `createMany({ skipDuplicates: true })` / `INSERT ... ON CONFLICT DO NOTHING`.",
      },
      {
        id: "bug-race-dup",
        severity: "HIGH",
        lineHint: "Lines 7-17 (findFirst -> create)",
        title: "Check-then-insert duplicate race + missing unique constraint",
        keywords: ["unique", "conflict", "upsert", "race", "duplicate", "constraint"],
        explanation:
          "Two concurrent jobs in the same batch with matching `(company, position)` both pass `findFirst` before either writes. Enforce a DB unique index and use upsert/ON CONFLICT.",
      },
      {
        id: "nit-types",
        severity: "NIT",
        lineHint: "Line 3 (items: any[])",
        title: "Replace `any[]` with validated Zod schema / explicit interface",
        keywords: ["any", "type", "zod", "validation", "schema", "nit"],
        explanation: "Use a strict TypeScript interface + field validation before writing untrusted feed objects.",
      },
    ],
  },
  "react-optimistic-search": {
    id: "react-optimistic-search",
    title: "feat(search): live global job filter with client state cache",
    domainTag: "REACT_ASYNC",
    difficulty: "SENIOR",
    prSummary:
      "Adds instant search-as-you-type filtering on the Saved Jobs toolbar. Works on local fast Wi-Fi; needs pre-merge review.",
    diffText: `diff --git a/src/components/jobs/live-search.tsx b/src/components/jobs/live-search.tsx
index 8821d30..e4a2b01 100644
--- a/src/components/jobs/live-search.tsx
+++ b/src/components/jobs/live-search.tsx
@@ -1,19 +1,27 @@
 "use client";
 import { useState, useEffect } from "react";
 
 export function LiveJobSearch({ onResults }: { onResults: (rows: any[]) => void }) {
   const [query, setQuery] = useState("");
+  const [errorHtml, setErrorHtml] = useState("");
+
+  useEffect(() => {
+    if (!query) return;
+    fetch("/api/jobs/search?q=" + query)
+      .then((res) => res.json())
+      .then((data) => onResults(data.jobs))
+      .catch((err) => setErrorHtml("<b>Failed:</b> " + err.message));
+  }, [query, onResults]);
+
   return (
     <div>
       <input value={query} onChange={(e) => setQuery(e.target.value)} />
+      {errorHtml && <div dangerouslySetInnerHTML={{ __html: errorHtml }} />}
     </div>
   );
 }`,
    hiddenBugs: [
      {
        id: "bug-abort",
        severity: "BLOCKER",
        lineHint: "Lines 8-14 (useEffect fetch)",
        title: "Out-of-order async race condition (missing AbortController / cleanup & no encodeURIComponent)",
        keywords: ["abort", "race", "stale", "out of order", "cancel", "cleanup", "encodeuricomponent", "debounce"],
        explanation:
          "Fast typing triggers overlapping requests without `AbortController` or a `cancelled` flag, so a slow earlier request can overwrite fresh search results. Also `query` must be URL-encoded with `encodeURIComponent` and debounced.",
      },
      {
        id: "bug-xss",
        severity: "HIGH",
        lineHint: "Line 19 (dangerouslySetInnerHTML)",
        title: "XSS vector via dangerouslySetInnerHTML & res.ok not checked",
        keywords: ["xss", "dangerouslysetinnerhtml", "sanitize", "res.ok", "status", "loop", "onresults"],
        explanation:
          "`dangerouslySetInnerHTML` with error messages opens XSS risks, `res.ok` isn't checked before `.json()`, and `onResults` in the dependency array will re-trigger fetches every parent render unless memoized.",
      },
      {
        id: "nit-clear",
        severity: "NIT",
        lineHint: "Line 9 (if (!query) return)",
        title: "Clearing input leaves stale results on screen",
        keywords: ["clear", "empty", "stale", "reset", "nit"],
        explanation: "When the user backspaces the input to empty, `onResults([])` or initial list reset is skipped.",
      },
    ],
  },
};

/**
 * Generates a custom PR diff challenge via OpenAI (or falls back to domain template).
 */
export async function generateCustomCodeReviewPR(params: {
  domainTag: CodeReviewDomainTag;
  difficulty: CodeReviewDifficulty;
  topic?: string;
}): Promise<Omit<CodeReviewPrSpec, "id">> {
  const domainFallbackMap: Record<CodeReviewDomainTag, CodeReviewPrSpec> = {
    WEBHOOK_SECURITY: CURATED_PR_REVIEWS["stripe-webhook-idempotency"],
    SQL_TRANSACTION: CURATED_PR_REVIEWS["postgres-bulk-importer"],
    REACT_ASYNC: CURATED_PR_REVIEWS["react-optimistic-search"],
    CONCURRENCY_AUTH: CURATED_PR_REVIEWS["stripe-webhook-idempotency"],
  };

  const fallback = domainFallbackMap[params.domainTag];

  if (!process.env.OPENAI_API_KEY || process.env.OPENAI_API_KEY === "dummy-key-for-build") {
    return {
      title: params.topic?.trim()
        ? `feat(review): ${params.topic.trim()}`
        : fallback.title,
      domainTag: params.domainTag,
      difficulty: params.difficulty,
      prSummary: fallback.prSummary,
      diffText: fallback.diffText,
      hiddenBugs: fallback.hiddenBugs,
    };
  }

  try {
    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      temperature: 0.45,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content: `You create realistic Staff-level GitHub Pull Request Code Review interview challenges.
Generate a 20-35 line unified git diff containing 2 subtle production BLOCKER/HIGH bugs (security, concurrency, SQL/pool, or state race) and 1 minor NIT.
Respond strictly in JSON matching this schema:
{
  "title": string (conventional commit PR title),
  "prSummary": string (1-2 sentence author context),
  "diffText": string (realistic unified diff with @@ header and + / - lines),
  "hiddenBugs": [{
    "id": string,
    "severity": "BLOCKER" | "HIGH" | "NIT",
    "lineHint": string,
    "title": string,
    "keywords": string[] (5-8 lowercase search stems),
    "explanation": string
  }]
}`,
        },
        {
          role: "user",
          content: `Domain: ${params.domainTag}
Difficulty: ${params.difficulty}
Custom Topic Focus: ${params.topic?.trim() || "Production TypeScript / Next.js / Postgres backend system"}`,
        },
      ],
    });

    const content = completion.choices[0]?.message?.content;
    if (!content) {
      return {
        title: fallback.title,
        domainTag: params.domainTag,
        difficulty: params.difficulty,
        prSummary: fallback.prSummary,
        diffText: fallback.diffText,
        hiddenBugs: fallback.hiddenBugs,
      };
    }

    const parsed = JSON.parse(content) as Partial<Omit<CodeReviewPrSpec, "id">>;
    return {
      title: parsed.title || fallback.title,
      domainTag: params.domainTag,
      difficulty: params.difficulty,
      prSummary: parsed.prSummary || fallback.prSummary,
      diffText: parsed.diffText && parsed.diffText.length > 40 ? parsed.diffText : fallback.diffText,
      hiddenBugs:
        Array.isArray(parsed.hiddenBugs) && parsed.hiddenBugs.length >= 2
          ? parsed.hiddenBugs
          : fallback.hiddenBugs,
    };
  } catch (error) {
    console.error("Error generating custom PR review challenge, using fallback:", error);
    return {
      title: fallback.title,
      domainTag: params.domainTag,
      difficulty: params.difficulty,
      prSummary: fallback.prSummary,
      diffText: fallback.diffText,
      hiddenBugs: fallback.hiddenBugs,
    };
  }
}

function evaluateWithHeuristic(params: {
  title: string;
  hiddenBugs: HiddenPrBug[];
  candidateReviewText: string;
}): CodeReviewEvaluation {
  const lower = params.candidateReviewText.toLowerCase();
  const caughtFindings: string[] = [];
  const missedBlockers: CodeReviewEvaluation["missedBlockers"] = [];

  for (const bug of params.hiddenBugs) {
    const matched = bug.keywords.some((kw) => lower.includes(kw.toLowerCase()));
    if (matched) {
      caughtFindings.push(`[${bug.severity}] Caught: ${bug.title} (${bug.lineHint})`);
    } else {
      missedBlockers.push({
        title: bug.title,
        severity: bug.severity,
        lineHint: bug.lineHint,
        explanation: bug.explanation,
      });
    }
  }

  const totalBugs = Math.max(1, params.hiddenBugs.length);
  const bugDetectionRate = Math.round((caughtFindings.length / totalBugs) * 100);

  // Check Staff mentorship tone & nit/blocker separation
  const hasConstructiveFraming = /\b(suggest|consider|could we|nit|blocker|why|because|risk|recommend|happy to)\b/i.test(
    params.candidateReviewText
  );
  const hasHarshTone = /\b(terrible|garbage|broken|obviously|stupid|lazy|wtf|horrible)\b/i.test(
    params.candidateReviewText
  );
  const differentiatesSeverity =
    /\bblocker|critical|must fix\b/i.test(params.candidateReviewText) ||
    /\bnit\b/i.test(params.candidateReviewText);

  let toneScore = 76;
  if (hasConstructiveFraming) toneScore += 14;
  if (differentiatesSeverity) toneScore += 8;
  if (hasHarshTone) toneScore -= 30;
  toneScore = Math.max(25, Math.min(98, toneScore));

  const overallScore = Math.round(bugDetectionRate * 0.72 + toneScore * 0.28);
  const verdictLabel =
    overallScore >= 82
      ? "STRONG_HIRE_STAFF"
      : overallScore >= 58
      ? "LEAN_HIRE_SOLID"
      : "NEEDS_INVARIANT_DEPTH";

  const modelLines = params.hiddenBugs
    .map(
      (b) =>
        `**[${b.severity}] ${b.title} (${b.lineHint})**\n${b.explanation}`
    )
    .join("\n\n");

  return {
    overallScore,
    toneScore,
    bugDetectionRate,
    verdictLabel,
    caughtFindings:
      caughtFindings.length > 0
        ? caughtFindings
        : ["Submitted initial review observations — work on surfacing concrete invariant failures first."],
    missedBlockers,
    nitVsBlockerCalibration: differentiatesSeverity
      ? "Good separation of blocking invariants vs non-blocking `[nit]` style suggestions."
      : "Explicitly label comments as `[Blocker]` vs `[Nit]` so the PR author knows what actually blocks merge.",
    toneCritique: hasHarshTone
      ? "Avoid loaded adjectives; critique the failure mode in the code diff rather than the author."
      : hasConstructiveFraming
      ? "Collaborative, high-trust Staff review voice that explains *why* each invariant matters."
      : "Frame blockers around concrete production failure modes (data corruption, security, latency) and propose a concise fix snippet.",
    modelStaffReview: `Great direction getting ${params.title} moving! Before we merge, let's tighten a couple of production invariants:\n\n${modelLines}\n\nHappy to jump on a 5-min huddle if any of these tradeoffs need extra context.`,
  };
}

/**
 * Evaluates a candidate's submitted PR review against planted invariants and Staff tone bar.
 */
export async function evaluateCandidateCodeReview(params: {
  title: string;
  diffText: string;
  hiddenBugs: HiddenPrBug[];
  candidateReviewText: string;
}): Promise<CodeReviewEvaluation> {
  const heuristic = evaluateWithHeuristic(params);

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
          content: `You are a Principal Engineer grading a candidate's Pull Request Code Review round.
Score them strictly on:
1) Detecting the hidden production blockers vs missing them.
2) Separating [Blocker] bugs from [Nit] polish.
3) Collaborative Staff mentorship tone.
Respond strictly in JSON matching this schema:
{
  "overallScore": number (0-100),
  "toneScore": number (0-100),
  "bugDetectionRate": number (0-100),
  "verdictLabel": "STRONG_HIRE_STAFF" | "LEAN_HIRE_SOLID" | "NEEDS_INVARIANT_DEPTH",
  "caughtFindings": string[],
  "missedBlockers": [{ "title": string, "severity": "BLOCKER" | "HIGH" | "NIT", "lineHint": string, "explanation": string }],
  "nitVsBlockerCalibration": string,
  "toneCritique": string,
  "modelStaffReview": string
}`,
        },
        {
          role: "user",
          content: `PR Title: ${params.title}

DIFF REVIEWED:
${params.diffText}

PLANTED GROUND-TRUTH BUGS:
${JSON.stringify(params.hiddenBugs, null, 2)}

CANDIDATE SUBMITTED REVIEW:
${params.candidateReviewText}`,
        },
      ],
    });

    const content = completion.choices[0]?.message?.content;
    if (!content) return heuristic;

    const parsed = JSON.parse(content) as Partial<CodeReviewEvaluation>;
    return {
      overallScore:
        typeof parsed.overallScore === "number"
          ? Math.max(0, Math.min(100, Math.round(parsed.overallScore)))
          : heuristic.overallScore,
      toneScore:
        typeof parsed.toneScore === "number"
          ? Math.max(0, Math.min(100, Math.round(parsed.toneScore)))
          : heuristic.toneScore,
      bugDetectionRate:
        typeof parsed.bugDetectionRate === "number"
          ? Math.max(0, Math.min(100, Math.round(parsed.bugDetectionRate)))
          : heuristic.bugDetectionRate,
      verdictLabel: parsed.verdictLabel || heuristic.verdictLabel,
      caughtFindings:
        Array.isArray(parsed.caughtFindings) && parsed.caughtFindings.length > 0
          ? parsed.caughtFindings
          : heuristic.caughtFindings,
      missedBlockers: Array.isArray(parsed.missedBlockers)
        ? parsed.missedBlockers
        : heuristic.missedBlockers,
      nitVsBlockerCalibration:
        parsed.nitVsBlockerCalibration || heuristic.nitVsBlockerCalibration,
      toneCritique: parsed.toneCritique || heuristic.toneCritique,
      modelStaffReview: parsed.modelStaffReview || heuristic.modelStaffReview,
    };
  } catch (error) {
    console.error("Error grading code review via OpenAI, using heuristic:", error);
    return heuristic;
  }
}
