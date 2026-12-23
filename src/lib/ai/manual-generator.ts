/**
 * AI Executive "Work-With-Me" Operating Manual & Team Charter Generator
 *
 * Synthesizes a candid, zero-buzzword engineering README detailing communication norms,
 * async/sync protocols, RFC & code review bars, conflict resolution rules, and Day-1 expectations
 * for executive Hiring Manager loops, public portfolios (/p/[username]), and team onboarding.
 */

import { openai } from "./client";

export type ManualPersonaTrack =
  | "STAFF_IC"
  | "ENGINEERING_MANAGER"
  | "FOUNDING_ENGINEER"
  | "PRODUCT_ARCHITECT";

export const MANUAL_PERSONA_TRACKS: {
  value: ManualPersonaTrack;
  label: string;
  cue: string;
}[] = [
  {
    value: "STAFF_IC",
    label: "Staff / Principal IC",
    cue: "High-autonomy technical leverage, crisp RFCs, unblocking cross-org bottlenecks",
  },
  {
    value: "ENGINEERING_MANAGER",
    label: "Engineering Manager / TLM",
    cue: "Psychological safety, crisp ownership accountability, shielded focus time",
  },
  {
    value: "FOUNDING_ENGINEER",
    label: "Founding / 0-to-1 Builder",
    cue: "Extreme shipping velocity, reversible decisions, customer-close pragmatism",
  },
  {
    value: "PRODUCT_ARCHITECT",
    label: "Product-Minded Fullstack Lead",
    cue: "Latency budgets, UX craft, end-to-end instrumentation & design partnership",
  },
];

export interface OperatingManualDoc {
  tldrSummary: string;
  coreBeliefs: string[];
  communicationProtocols: {
    urgentChannel: string;
    asyncDefault: string;
    deepWorkHours: string;
    decisionEscalation: string;
  };
  codeReviewAndRfcBar: {
    reviewSpeedTarget: string;
    nitpickPolicy: string;
    rfcExpectation: string;
  };
  feedbackAndConflictNorms: string[];
  whatEnergizesMe: string[];
  whatDrainsMe: string[];
  first30DaysPartnerGuide: string;
  markdownExport: string;
}

export function formatOperatingManualMarkdown(
  title: string,
  candidateName: string,
  doc: OperatingManualDoc
): string {
  return `# ${title}
> **Author:** ${candidateName}

## TL;DR
${doc.tldrSummary}

## Core Engineering Beliefs
${doc.coreBeliefs.map((b) => `- ${b}`).join("\n")}

## Communication & Focus Protocols
- **Urgent / Production Down:** ${doc.communicationProtocols.urgentChannel}
- **Default Collaboration:** ${doc.communicationProtocols.asyncDefault}
- **Deep Work Blocks:** ${doc.communicationProtocols.deepWorkHours}
- **When Disagreeing / Escalating:** ${doc.communicationProtocols.decisionEscalation}

## Code Review & RFC Standards
- **PR Review SLA:** ${doc.codeReviewAndRfcBar.reviewSpeedTarget}
- **Nitpick Rule:** ${doc.codeReviewAndRfcBar.nitpickPolicy}
- **Design Doc Bar:** ${doc.codeReviewAndRfcBar.rfcExpectation}

## Feedback & Conflict Norms
${doc.feedbackAndConflictNorms.map((f) => `- ${f}`).join("\n")}

## Energy Map
### What Gives Me Energy
${doc.whatEnergizesMe.map((e) => `- ${e}`).join("\n")}

### What Drains Momentum
${doc.whatDrainsMe.map((d) => `- ${d}`).join("\n")}

## How to Best Partner With Me in My First 30 Days
${doc.first30DaysPartnerGuide}
`;
}

function buildHeuristicManual(params: {
  title: string;
  candidateName: string;
  personaTrack: ManualPersonaTrack;
  coreValues?: string;
  profileHeadline?: string | null;
}): OperatingManualDoc {
  const isEM = params.personaTrack === "ENGINEERING_MANAGER";
  const isFounding = params.personaTrack === "FOUNDING_ENGINEER";
  const extraBelief = params.coreValues?.trim()
    ? `Personal principle emphasized: ${params.coreValues.trim().slice(0, 140)}`
    : null;

  const doc: OperatingManualDoc = {
    tldrSummary: isEM
      ? "I optimize for high-trust clarity, low-meeting async execution, and shipping measurable outcomes without heroics or silent blockers."
      : isFounding
      ? "I bias toward fast customer-facing iteration, reversible architecture bets, and owning problems from database index to user outcome."
      : "I thrive on ambiguous cross-team problems: writing concise 1-page RFCs, pruning accidental complexity, and raising system reliability without blocking shipping velocity.",
    coreBeliefs: [
      "Strong opinions, weakly held — disagree with telemetry and prototypes, commit once aligned.",
      isEM
        ? "Clear context beats micromanagement; every engineer should know why their sprint goal moves the business."
        : "Boring, observable systems beat clever abstractions; optimize first for maintainability at 3 AM.",
      "Deliver bad news fast and early with proposed options — never let silent scope creep fester.",
      ...(extraBelief ? [extraBelief] : []),
    ],
    communicationProtocols: {
      urgentChannel:
        "Slack DM or PagerDuty tag with [URGENT] — if production or a customer launch is blocked, interrupt me immediately.",
      asyncDefault:
        "Public engineering channels + Loom / Notion docs by default so context isn't trapped in 1:1 DMs.",
      deepWorkHours:
        "9:00 AM–12:30 PM protected maker block daily; batch 1:1s and syncs cleanly into afternoons.",
      decisionEscalation:
        "Bring 2 concrete options with tradeoffs and your recommended path; if stalled > 24h, escalate directly for a tie-breaker.",
    },
    codeReviewAndRfcBar: {
      reviewSpeedTarget: "Same-day (< 4 hours) turnaround on small, cohesive PRs under 350 LOC.",
      nitpickPolicy:
        "Automated linters handle formatting; reserve human review comments strictly for invariants, failure modes, and security/perf regressions — tag minor suggestions clearly with [nit] and never block merge on them.",
      rfcExpectation:
        "Any irreversible schema, API, or multi-team change gets a concise 1–2 page RFC listing rejected alternatives and rollback steps.",
    },
    feedbackAndConflictNorms: [
      "Give me candid, direct feedback early in private — I assume positive intent and never treat technical critique as personal.",
      "Prefer synchronous 10-minute huddle over tense 30-comment Slack or PR threads whenever tone gets lost.",
      "Celebrate clean rollbacks and blameless post-mortems that harden tooling rather than adding human checklists.",
    ],
    whatEnergizesMe: [
      "Debugging tricky production bottlenecks alongside teammates with real traces and benchmarks.",
      isFounding
        ? "Rapid feedback loops directly with early design-partner customers."
        : "Mentoring mid-level engineers through their first high-stakes RFC and architecture design.",
      "Deleting redundant code paths and cutting tail latency.",
    ],
    whatDrainsMe: [
      "Status meetings without written pre-reads or clear decision owners.",
      "Ambiguous priorities where everything is flagged P0.",
      "Bikeshedding variable names while real concurrency or UX bugs ship unchecked.",
    ],
    first30DaysPartnerGuide:
      "Send me the gnarliest unloved bug, flaky deploy step, or customer friction point alongside existing architecture notes. Tell me straight when my assumptions miss hidden historical context — I ask lots of 'why' questions purely to learn fast, never to criticize.",
    markdownExport: "",
  };

  doc.markdownExport = formatOperatingManualMarkdown(
    params.title,
    params.candidateName,
    doc
  );
  return doc;
}

/**
 * Synthesizes an executive Work-With-Me Operating Manual via OpenAI (with deterministic fallback).
 */
export async function generateOperatingManual(params: {
  title: string;
  candidateName: string;
  personaTrack: ManualPersonaTrack;
  coreValues?: string;
  profileHeadline?: string | null;
  storyHighlights?: string[];
}): Promise<OperatingManualDoc> {
  const heuristic = buildHeuristicManual(params);

  if (!process.env.OPENAI_API_KEY || process.env.OPENAI_API_KEY === "dummy-key-for-build") {
    return heuristic;
  }

  try {
    const trackMeta =
      MANUAL_PERSONA_TRACKS.find((t) => t.value === params.personaTrack) ||
      MANUAL_PERSONA_TRACKS[0];

    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      temperature: 0.4,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content: `You are an Executive Engineering Leadership Coach crafting a candid, memorable "Work-With-Me" Operating Manual (User Manual / README) for an engineering candidate.
Avoid hollow corporate buzzwords. Make communication norms, PR review SLAs, escalation rules, and energy triggers concrete and human.
Respond strictly in JSON matching this schema:
{
  "tldrSummary": string,
  "coreBeliefs": string[] (3-4 crisp items),
  "communicationProtocols": {
    "urgentChannel": string,
    "asyncDefault": string,
    "deepWorkHours": string,
    "decisionEscalation": string
  },
  "codeReviewAndRfcBar": {
    "reviewSpeedTarget": string,
    "nitpickPolicy": string,
    "rfcExpectation": string
  },
  "feedbackAndConflictNorms": string[] (3 items),
  "whatEnergizesMe": string[] (3 items),
  "whatDrainsMe": string[] (3 items),
  "first30DaysPartnerGuide": string
}`,
        },
        {
          role: "user",
          content: `Manual Title: ${params.title}
Candidate Name: ${params.candidateName}
Persona Track: ${trackMeta.label} (${trackMeta.cue})
Headline: ${params.profileHeadline || "Senior/Staff Software Engineer"}
Candidate Traits / Values Input: ${params.coreValues || "Async clarity, fast shipping, blameless postmortems"}
Verified Leadership Stories: ${(params.storyHighlights || []).slice(0, 3).join("; ") || "None linked"}`,
        },
      ],
    });

    const content = completion.choices[0]?.message?.content;
    if (!content) return heuristic;

    const parsed = JSON.parse(content) as Partial<OperatingManualDoc>;
    const merged: OperatingManualDoc = {
      tldrSummary: parsed.tldrSummary || heuristic.tldrSummary,
      coreBeliefs:
        Array.isArray(parsed.coreBeliefs) && parsed.coreBeliefs.length > 0
          ? parsed.coreBeliefs
          : heuristic.coreBeliefs,
      communicationProtocols: {
        urgentChannel:
          parsed.communicationProtocols?.urgentChannel ||
          heuristic.communicationProtocols.urgentChannel,
        asyncDefault:
          parsed.communicationProtocols?.asyncDefault ||
          heuristic.communicationProtocols.asyncDefault,
        deepWorkHours:
          parsed.communicationProtocols?.deepWorkHours ||
          heuristic.communicationProtocols.deepWorkHours,
        decisionEscalation:
          parsed.communicationProtocols?.decisionEscalation ||
          heuristic.communicationProtocols.decisionEscalation,
      },
      codeReviewAndRfcBar: {
        reviewSpeedTarget:
          parsed.codeReviewAndRfcBar?.reviewSpeedTarget ||
          heuristic.codeReviewAndRfcBar.reviewSpeedTarget,
        nitpickPolicy:
          parsed.codeReviewAndRfcBar?.nitpickPolicy ||
          heuristic.codeReviewAndRfcBar.nitpickPolicy,
        rfcExpectation:
          parsed.codeReviewAndRfcBar?.rfcExpectation ||
          heuristic.codeReviewAndRfcBar.rfcExpectation,
      },
      feedbackAndConflictNorms:
        Array.isArray(parsed.feedbackAndConflictNorms) &&
        parsed.feedbackAndConflictNorms.length > 0
          ? parsed.feedbackAndConflictNorms
          : heuristic.feedbackAndConflictNorms,
      whatEnergizesMe:
        Array.isArray(parsed.whatEnergizesMe) && parsed.whatEnergizesMe.length > 0
          ? parsed.whatEnergizesMe
          : heuristic.whatEnergizesMe,
      whatDrainsMe:
        Array.isArray(parsed.whatDrainsMe) && parsed.whatDrainsMe.length > 0
          ? parsed.whatDrainsMe
          : heuristic.whatDrainsMe,
      first30DaysPartnerGuide:
        parsed.first30DaysPartnerGuide || heuristic.first30DaysPartnerGuide,
      markdownExport: "",
    };

    merged.markdownExport = formatOperatingManualMarkdown(
      params.title,
      params.candidateName,
      merged
    );
    return merged;
  } catch (error) {
    console.error("Error generating operating manual, using heuristic:", error);
    return heuristic;
  }
}

export interface ManualPresetSample {
  id: string;
  label: string;
  title: string;
  personaTrack: ManualPersonaTrack;
  coreValues: string;
  doc: OperatingManualDoc;
}

export const OPERATING_MANUAL_PRESETS: Record<string, ManualPresetSample> = {
  "staff-ic": {
    id: "staff-ic",
    label: "Staff / Principal IC README",
    title: "Working With Me — Staff Platform Architect",
    personaTrack: "STAFF_IC",
    coreValues:
      "Concise 1-page RFCs, unblocking cross-org architecture debt, high PR review speed, direct candid feedback.",
    doc: buildHeuristicManual({
      title: "Working With Me — Staff Platform Architect",
      candidateName: "Staff Engineer",
      personaTrack: "STAFF_IC",
      coreValues:
        "Concise 1-page RFCs, unblocking cross-org architecture debt, high PR review speed, direct candid feedback.",
    }),
  },
  "eng-manager": {
    id: "eng-manager",
    label: "Engineering Manager Team Charter",
    title: "Team Operating Manual — Engineering Manager",
    personaTrack: "ENGINEERING_MANAGER",
    coreValues:
      "Protected maker blocks, explicit decision ownership, early bad-news escalation, blameless reliability culture.",
    doc: buildHeuristicManual({
      title: "Team Operating Manual — Engineering Manager",
      candidateName: "Engineering Manager",
      personaTrack: "ENGINEERING_MANAGER",
      coreValues:
        "Protected maker blocks, explicit decision ownership, early bad-news escalation, blameless reliability culture.",
    }),
  },
};
