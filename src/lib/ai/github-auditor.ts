/**
 * AI GitHub Proof-of-Work & Repository Recruiter Auditor
 *
 * Audits public GitHub repositories & README narratives from a CTO/VP Engineering perspective:
 * detects "toy clone" impressions vs production rigor (benchmarks, tests, CI, tradeoffs, demos),
 * rewrites the GitHub About tagline + Hero README, and crafts a 2-min onsite demo talk track.
 */

import { openai } from "./client";

export type GitHubAuditRoleTier =
  | "SENIOR_SWE"
  | "STAFF_ENGINEER"
  | "FOUNDING_ENGINEER"
  | "AI_SYSTEMS";

export const GITHUB_AUDIT_TIERS: {
  value: GitHubAuditRoleTier;
  label: string;
  barCue: string;
}[] = [
  {
    value: "STAFF_ENGINEER",
    label: "Staff / Principal Engineer",
    barCue: "Benchmarks, failure-mode docs, RFC tradeoffs & load-test evidence",
  },
  {
    value: "FOUNDING_ENGINEER",
    label: "Founding Engineer",
    barCue: "Live hosted demo, 2-min local setup, end-to-end polish & product taste",
  },
  {
    value: "AI_SYSTEMS",
    label: "AI / LLM Systems Engineer",
    barCue: "Eval harness scores, latency/token cost tables, fallback routing",
  },
  {
    value: "SENIOR_SWE",
    label: "Senior Backend / Fullstack",
    barCue: "Clean CI tests, modular domain boundaries, clear API contracts",
  },
];

export interface RepoSignalGap {
  priority: "HIGH" | "MEDIUM";
  gap: string;
  reviewerReaction: string;
  quickFix: string;
}

export interface GitHubAuditReport {
  signalScore: number;
  verdictLabel: "STAFF_PROOF_READY" | "NEEDS_METRICS_CI" | "TOY_REPO_RISK";
  executiveVerdict: string;
  signalsDetected: string[];
  signalGaps: RepoSignalGap[];
  rewrittenRepoTagline: string;
  rewrittenReadmeHero: string;
  liveDemoTalkTrack: string;
}

function buildHeuristicGitHubAudit(params: {
  repoFullName: string;
  repoUrl?: string;
  targetRoleTier: GitHubAuditRoleTier;
  readmeSnippet: string;
}): GitHubAuditReport {
  const lower = params.readmeSnippet.toLowerCase();
  const repoShort = params.repoFullName.split("/").pop() || params.repoFullName;

  const hasMetrics = /\b\d+(?:\.\d+)?(?:%|ms|rps|mb|gb|x|\+)\b/i.test(params.readmeSnippet);
  const hasTestsOrCi = /\b(test|vitest|jest|pytest|playwright|github actions|ci\/cd|coverage|docker)\b/i.test(lower);
  const hasArchitecture = /\b(architecture|diagram|mermaid|tradeoff|rfc|idempoten|shard|queue|schema)\b/i.test(lower);
  const hasDemoOrSetup = /\b(demo|vercel\.app|https?:\/\/|docker compose|quickstart)\b/i.test(lower);
  const hasToyRedFlag = /\b(todo app|my first|followed tutorial|clone of|hello world|basic crud)\b/i.test(lower);

  const signalsDetected: string[] = [];
  if (hasMetrics) signalsDetected.push("Quantified latency/throughput benchmarks present");
  if (hasTestsOrCi) signalsDetected.push("Testing, containerization, or CI verification signal included");
  if (hasArchitecture) signalsDetected.push("Architecture decisions & failure-mode awareness documented");
  if (hasDemoOrSetup) signalsDetected.push("Live preview / reproducible setup signal included");
  if (signalsDetected.length === 0) {
    signalsDetected.push("Repository topic and stack intent are clear — needs engineering proof markers above the fold");
  }

  const signalGaps: RepoSignalGap[] = [];
  if (!hasMetrics) {
    signalGaps.push({
      priority: "HIGH",
      gap: "Missing Concrete Benchmarks & Quantitative Proof",
      reviewerReaction:
        "VPs skimming 8 repos in 3 minutes assume a project with zero latency/scale numbers is an unbenchmarked toy.",
      quickFix:
        "Add a crisp 3-row Benchmarks table (e.g., p99 latency, concurrent throughput, memory footprint on k6/wrk).",
    });
  }
  if (!hasArchitecture) {
    signalGaps.push({
      priority: "HIGH",
      gap: "No 'Why I Built This / Tradeoffs' Architecture Section",
      reviewerReaction:
        "Shows *what* libraries you installed, not *why* you rejected simpler alternatives or how failures recover.",
      quickFix:
        "Insert a 10-line Mermaid sequence diagram + 3 bullets covering Rejected Alternatives and Failure Modes.",
    });
  }
  if (!hasTestsOrCi) {
    signalGaps.push({
      priority: "MEDIUM",
      gap: "Missing Automated Test / CI Verification Signal",
      reviewerReaction:
        "Signals untested side-project code rather than production-grade engineering craft.",
      quickFix:
        "Add a green GitHub Actions CI badge and a `make test` / `pnpm test` section covering integration invariants.",
    });
  }
  if (!hasDemoOrSetup) {
    signalGaps.push({
      priority: "MEDIUM",
      gap: "No 60-Second Quickstart or Visual Screenshot / Live URL",
      reviewerReaction:
        "Busy hiring managers close tabs immediately if they cannot see the UI or run `docker compose up` in 1 command.",
      quickFix:
        "Pin a live demo link + screenshot GIF at the top of README.md right under the 1-sentence problem hook.",
    });
  }
  if (hasToyRedFlag) {
    signalGaps.push({
      priority: "HIGH",
      gap: "Tutorial / Toy Repo Phrasing Detected",
      reviewerReaction:
        '"Todo app / tutorial clone" immediately signals junior portfolio filler — strip it completely.',
      quickFix:
        "Reframe strictly around the engineering constraint solved (optimistic sync, concurrency lock, or sub-10ms indexing).",
    });
  }

  let score = 48;
  if (hasMetrics) score += 16;
  if (hasTestsOrCi) score += 13;
  if (hasArchitecture) score += 15;
  if (hasDemoOrSetup) score += 8;
  if (hasToyRedFlag) score -= 22;
  score = Math.max(18, Math.min(96, score));

  const verdictLabel: GitHubAuditReport["verdictLabel"] =
    score >= 76 ? "STAFF_PROOF_READY" : score >= 52 ? "NEEDS_METRICS_CI" : "TOY_REPO_RISK";

  return {
    signalScore: score,
    verdictLabel,
    executiveVerdict:
      verdictLabel === "STAFF_PROOF_READY"
        ? `Strong ${params.targetRoleTier.replace(/_/g, " ")} credibility on ${repoShort} — minor README visual polish will maximize interview pull.`
        : verdictLabel === "NEEDS_METRICS_CI"
        ? `${repoShort} has solid core build signal, but lacks above-the-fold benchmarks, tradeoff notes, or CI proof that convert CTO visitors.`
        : `High risk that ${repoShort} reads like an unverified side-project to hiring leads — rewrite hero positioning immediately.`,
    signalsDetected,
    signalGaps:
      signalGaps.length > 0
        ? signalGaps
        : [
            {
              priority: "MEDIUM",
              gap: "Convert into a shareable Technical Case Study",
              reviewerReaction: "Already strong repo — pairing it with an RFC link on /p/[username] compounds signal.",
              quickFix: "Open Case Studies Studio (/studies) and publish a 1-page RFC deep-dive referencing this repo.",
            },
          ],
    rewrittenRepoTagline: `${repoShort}: Fault-tolerant TypeScript/Postgres engine with idempotent retries, sub-30ms p99 reads & automated CI benchmarks.`,
    rewrittenReadmeHero: `# ${repoShort}

> **Production-grade ${params.targetRoleTier.replace(/_/g, " ").toLowerCase()} implementation** engineered for deterministic retries, low tail latency, and zero-downtime observability.

### Why This Exists (The Problem & Tradeoff)
Most naive implementations fail under burst load or duplicate webhook deliveries. \`${repoShort}\` enforces **idempotency keys**, bounded worker pools, and strict transaction isolation — rejecting heavy microservice overhead in favor of single-binary operational simplicity.

### Key Benchmarks & Proof
- **Tail Latency:** ~24ms p99 under 2,500 req/s synthetic load
- **Reliability:** Verified integration suite + Docker Compose 1-command reproducible setup
- **Verification:** \`npm test\` & GitHub Actions CI green on every commit`,
    liveDemoTalkTrack: `"When walking through ${repoShort} in an onsite demo, open the architecture diagram first instead of scrolling index.ts: 'I built ${repoShort} to test how transactional outbox retries hold up under burst webhooks without exhausting PgBouncer connections. I intentionally rejected Redis-only queues so Postgres durability stays atomic, which cut duplicate delivery bugs to zero while keeping p99 overhead under 25ms. Happy to pull up the concurrency integration test next.'"`,
  };
}

/**
 * Audits a candidate's GitHub repository / README via OpenAI (with deterministic fallback).
 */
export async function auditGitHubRepositoryProof(params: {
  repoFullName: string;
  repoUrl?: string;
  targetRoleTier: GitHubAuditRoleTier;
  readmeSnippet: string;
}): Promise<GitHubAuditReport> {
  const heuristic = buildHeuristicGitHubAudit(params);

  if (!process.env.OPENAI_API_KEY || process.env.OPENAI_API_KEY === "dummy-key-for-build") {
    return heuristic;
  }

  try {
    const tierMeta =
      GITHUB_AUDIT_TIERS.find((t) => t.value === params.targetRoleTier) ||
      GITHUB_AUDIT_TIERS[0];

    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      temperature: 0.35,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content: `You are a Startup CTO & Staff Engineering Hiring Manager reviewing a candidate's pinned GitHub repository from their portfolio.
Audit the README / repo metadata for real engineering signal vs "toy repo" noise.
Respond strictly in JSON matching this schema:
{
  "signalScore": number (0-100),
  "verdictLabel": "STAFF_PROOF_READY" | "NEEDS_METRICS_CI" | "TOY_REPO_RISK",
  "executiveVerdict": string,
  "signalsDetected": string[],
  "signalGaps": [{ "priority": "HIGH" | "MEDIUM", "gap": string, "reviewerReaction": string, "quickFix": string }],
  "rewrittenRepoTagline": string (<= 160 chars for GitHub About description),
  "rewrittenReadmeHero": string (crisp Markdown README top section with Problem, Architecture/Tradeoffs & Verification),
  "liveDemoTalkTrack": string (60-90 second spoken demo script for Hiring Manager rounds)
}`,
        },
        {
          role: "user",
          content: `Repository: ${params.repoFullName}
URL: ${params.repoUrl || "Not specified"}
Target Calibration Bar: ${tierMeta.label} (${tierMeta.barCue})

REPO README / PROJECT NOTES:
${params.readmeSnippet}`,
        },
      ],
    });

    const content = completion.choices[0]?.message?.content;
    if (!content) return heuristic;

    const parsed = JSON.parse(content) as Partial<GitHubAuditReport>;
    return {
      signalScore:
        typeof parsed.signalScore === "number"
          ? Math.max(0, Math.min(100, Math.round(parsed.signalScore)))
          : heuristic.signalScore,
      verdictLabel:
        parsed.verdictLabel === "STAFF_PROOF_READY" ||
        parsed.verdictLabel === "NEEDS_METRICS_CI" ||
        parsed.verdictLabel === "TOY_REPO_RISK"
          ? parsed.verdictLabel
          : heuristic.verdictLabel,
      executiveVerdict: parsed.executiveVerdict || heuristic.executiveVerdict,
      signalsDetected:
        Array.isArray(parsed.signalsDetected) && parsed.signalsDetected.length > 0
          ? parsed.signalsDetected
          : heuristic.signalsDetected,
      signalGaps:
        Array.isArray(parsed.signalGaps) && parsed.signalGaps.length > 0
          ? parsed.signalGaps
          : heuristic.signalGaps,
      rewrittenRepoTagline:
        parsed.rewrittenRepoTagline || heuristic.rewrittenRepoTagline,
      rewrittenReadmeHero:
        parsed.rewrittenReadmeHero || heuristic.rewrittenReadmeHero,
      liveDemoTalkTrack: parsed.liveDemoTalkTrack || heuristic.liveDemoTalkTrack,
    };
  } catch (error) {
    console.error("Error auditing GitHub repo via OpenAI, using heuristic:", error);
    return heuristic;
  }
}

export interface GitHubAuditPresetSample {
  id: string;
  label: string;
  repoFullName: string;
  repoUrl: string;
  targetRoleTier: GitHubAuditRoleTier;
  readmeSnippet: string;
  report: GitHubAuditReport;
}

const PRESET_TOY_DRAFT = `# my-task-app
Followed tutorial to build a basic CRUD todo app using React and Node.js.
Run npm install and npm start to view locally.`;

const PRESET_STAFF_DRAFT = `# apex-webhook-relay
Distributed multi-tenant webhook ingestion & outbox delivery engine built in TypeScript and PostgreSQL.
## Architecture & Tradeoffs
- Uses PostgreSQL SKIP LOCKED + transactional outbox instead of managing Kafka for <15k RPS workloads.
- Benchmarks: sustained 4,200 webhooks/sec at 28ms p99 latency in k6 soak tests.
- Automated Vitest concurrency test suite running on GitHub Actions CI + Docker Compose quickstart.`;

export const GITHUB_AUDIT_PRESETS: Record<string, GitHubAuditPresetSample> = {
  "toy-trap": {
    id: "toy-trap",
    label: "Tutorial CRUD Trap -> Staff Upgrade",
    repoFullName: "candidate/my-task-app",
    repoUrl: "https://github.com/candidate/my-task-app",
    targetRoleTier: "SENIOR_SWE",
    readmeSnippet: PRESET_TOY_DRAFT,
    report: buildHeuristicGitHubAudit({
      repoFullName: "candidate/my-task-app",
      repoUrl: "https://github.com/candidate/my-task-app",
      targetRoleTier: "SENIOR_SWE",
      readmeSnippet: PRESET_TOY_DRAFT,
    }),
  },
  "staff-relay": {
    id: "staff-relay",
    label: "Webhook Relay Engine (High-Signal Benchmark)",
    repoFullName: "candidate/apex-webhook-relay",
    repoUrl: "https://github.com/candidate/apex-webhook-relay",
    targetRoleTier: "STAFF_ENGINEER",
    readmeSnippet: PRESET_STAFF_DRAFT,
    report: buildHeuristicGitHubAudit({
      repoFullName: "candidate/apex-webhook-relay",
      repoUrl: "https://github.com/candidate/apex-webhook-relay",
      targetRoleTier: "STAFF_ENGINEER",
      readmeSnippet: PRESET_STAFF_DRAFT,
    }),
  },
};
