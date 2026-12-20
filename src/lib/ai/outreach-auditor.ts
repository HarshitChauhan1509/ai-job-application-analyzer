/**
 * AI Cold Outreach & Referral Message Stress-Tester
 *
 * Audits cold LinkedIn DMs, founder notes, cold emails, and referral asks against
 * executive inbox triage psychology: detects passive/apologetic openers, walls of text,
 * missing proof-of-work numbers, high-friction CTAs, and rewrites 3 ready-to-send variants.
 */

import { openai } from "./client";

export type OutreachChannel =
  | "LINKEDIN_DM"
  | "COLD_EMAIL"
  | "FOUNDER_NOTE"
  | "REFERRAL_ASK";

export const OUTREACH_CHANNELS: {
  value: OutreachChannel;
  label: string;
  idealWords: string;
  anchorTip: string;
}[] = [
  {
    value: "LINKEDIN_DM",
    label: "LinkedIn DM",
    idealWords: "45–75 words",
    anchorTip: "Must fit cleanly on 1 mobile viewport with zero fluff",
  },
  {
    value: "COLD_EMAIL",
    label: "Cold Hiring-Manager Email",
    idealWords: "70–115 words",
    anchorTip: "Lead with 1 crisp company observation + 1 quantified impact bullet",
  },
  {
    value: "FOUNDER_NOTE",
    label: "Founder / CTO Cold Note",
    idealWords: "50–90 words",
    anchorTip: "Founders triage for product taste, ownership speed & concrete build artifacts",
  },
  {
    value: "REFERRAL_ASK",
    label: "Warm / Alumni Referral Ask",
    idealWords: "65–105 words",
    anchorTip: "Provide an easy opt-out and a 2-sentence forwardable blurb",
  },
];

export interface OutreachRedFlag {
  severity: "HIGH" | "MEDIUM" | "LOW";
  signal: string;
  recipientThought: string;
  fix: string;
}

export interface OutreachRewriteVariant {
  id: string;
  label: string;
  angle: string;
  wordCount: number;
  message: string;
}

export interface OutreachAuditReport {
  replyProbabilityScore: number;
  verdictLabel: "HIGH_CONVICTION" | "NEEDS_HOOK" | "SPAM_RISK";
  summaryVerdict: string;
  wordCount: number;
  estimatedReadSeconds: number;
  hookGrade: string;
  proofStrengthScore: number;
  ctaFrictionScore: number;
  strengths: string[];
  redFlags: OutreachRedFlag[];
  subjectLines: string[];
  rewrites: OutreachRewriteVariant[];
  followUpTimingTip: string;
}

const PASSIVE_FILLER_PATTERNS: { pattern: RegExp; phrase: string; fix: string }[] = [
  {
    pattern: /\bhope (?:this|you(?:'re| are)|all is)\b/i,
    phrase: '"Hope this finds you well / Hope you are doing well"',
    fix: "Delete the throat-clearing opener and start immediately with why them + why now.",
  },
  {
    pattern: /\bjust (?:reaching out|following up|wanted to|checking in)\b/i,
    phrase: '"Just reaching out / just wanted to..."',
    fix: 'Drop "just" — it signals low status and invites instant archive.',
  },
  {
    pattern: /\bpick your brain\b/i,
    phrase: '"Pick your brain"',
    fix: "Replace uncompensated advice requests with a specific 1-question prompt or binary CTA.",
  },
  {
    pattern: /\bwould love to chat|love to connect|grab a coffee\b/i,
    phrase: '"Would love to chat / grab coffee"',
    fix: "Busy VPs delete open-ended chat asks; offer a concrete 10-min scope or ask if they are the right owner.",
  },
  {
    pattern: /\battached (?:is|please find) my resume\b/i,
    phrase: '"Attached is my resume"',
    fix: "Never attach resumes cold unless requested — share a 1-line link to shipped proof or 1 metric.",
  },
  {
    pattern: /\blet me know your thoughts|at your earliest convenience\b/i,
    phrase: '"Let me know your thoughts"',
    fix: 'End with a low-friction binary question (e.g., "Worth a 10-min sync Thu, or is another lead owning Infra?").',
  },
];

function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

function buildHeuristicAudit(params: {
  channel: OutreachChannel;
  recipientRole: string;
  companyTarget?: string;
  subjectLine?: string;
  draftText: string;
}): OutreachAuditReport {
  const company = params.companyTarget?.trim() || "your team";
  const role = params.recipientRole.trim() || "Engineering Leader";
  const text = params.draftText.trim();
  const words = countWords(text);
  const readSeconds = Math.max(4, Math.round((words / 220) * 60));

  const metricMatches = text.match(/\b\d+(?:\.\d+)?(?:%|x|ms|s|k|m|b|\+)\b/gi) || [];
  const hasUrl = /https?:\/\/\S+|github\.com\/\S+/i.test(text);
  const hasSpecificHook = company !== "your team" && text.toLowerCase().includes(company.toLowerCase());

  const redFlags: OutreachRedFlag[] = [];
  for (const rule of PASSIVE_FILLER_PATTERNS) {
    if (rule.pattern.test(text)) {
      redFlags.push({
        severity: "HIGH",
        signal: `Weak cliché detected: ${rule.phrase}`,
        recipientThought: "Looks like a mass template or generic informational interview request.",
        fix: rule.fix,
      });
    }
  }

  const maxHealthyWords = params.channel === "LINKEDIN_DM" ? 85 : params.channel === "FOUNDER_NOTE" ? 105 : 130;
  if (words > maxHealthyWords) {
    redFlags.push({
      severity: "HIGH",
      signal: `Wall-of-text length (${words} words; target <= ${maxHealthyWords})`,
      recipientThought: "Too long to skim on a phone between meetings — archived for later (never).",
      fix: "Cut the bio paragraph in half and surface your single sharpest metric in line 2.",
    });
  }

  if (metricMatches.length === 0) {
    redFlags.push({
      severity: "HIGH",
      signal: "Zero quantified engineering outcomes in the draft",
      recipientThought: "No concrete signal separating you from 200 other applicants.",
      fix: "Inject 1 hard number (latency drop, throughput scale, infra savings, or ARR shipped).",
    });
  }

  if (!hasSpecificHook && params.companyTarget) {
    redFlags.push({
      severity: "MEDIUM",
      signal: `Draft never mentions specific context on ${company}`,
      recipientThought: "Copy-pasted blast sent to 50 companies.",
      fix: `Anchor sentence 1 in a concrete launch, engineering blog post, or bottleneck at ${company}.`,
    });
  }

  if (!/[?]$/.test(text.split(/\n/).filter(Boolean).pop()?.trim() || "")) {
    redFlags.push({
      severity: "MEDIUM",
      signal: "CTA does not end with a clean question",
      recipientThought: "Unclear what reply takes less than 15 seconds.",
      fix: "Close with one sharp yes/no question.",
    });
  }

  let score = 78;
  score -= redFlags.filter((r) => r.severity === "HIGH").length * 14;
  score -= redFlags.filter((r) => r.severity === "MEDIUM").length * 7;
  if (metricMatches.length >= 2) score += 8;
  if (hasUrl) score += 5;
  if (words >= 35 && words <= maxHealthyWords) score += 7;
  score = Math.max(18, Math.min(96, score));

  const verdictLabel: OutreachAuditReport["verdictLabel"] =
    score >= 75 ? "HIGH_CONVICTION" : score >= 50 ? "NEEDS_HOOK" : "SPAM_RISK";

  const strengths: string[] = [];
  if (metricMatches.length > 0) {
    strengths.push(`Includes ${metricMatches.length} quantified proof signal(s) (${metricMatches.slice(0, 3).join(", ")})`);
  }
  if (words <= maxHealthyWords) {
    strengths.push(`Crisp length (${words} words) fits comfortably inside mobile inbox preview`);
  }
  if (hasUrl) {
    strengths.push("Links directly to live proof-of-work / code artifact");
  }
  if (strengths.length === 0) {
    strengths.push("Direct tone intent is clear — rewriting hook and proof metric will unlock replies");
  }

  const shortMsg = `Hi — saw ${company}'s recent push on core platform reliability. I recently cut p99 API latency by 48% and led a zero-downtime Postgres sharding rollout at scale. Exploring ${role.toLowerCase().includes("cto") || role.toLowerCase().includes("founder") ? "Founding/Staff" : "Staff"} roles — worth a 10-min chat this week, or is someone else leading hiring for this?`;

  const proofMsg = `Re: ${company}'s engineering roadmap — two shipped outcomes relevant to your team:\n• Reduced distributed queue tail latency 48% (p99 410ms -> 210ms) at 35k RPS.\n• Authored the migration RFC and shipped automated canary rollbacks cutting MTTR 65%.\n\nHappy to send a 2-min Loom or architecture writeup if ${company} is hiring Senior/Staff builders this quarter — open to a quick chat Thu?`;

  const bumpMsg = `Quick bump so this doesn't slip in your inbox — happy to keep it zero-effort: here is a 2-line forwardable summary if you'd ever pass my profile to the ${company} hiring lead, or feel free to say "not right now" and I won't follow up again.`;

  return {
    replyProbabilityScore: score,
    verdictLabel,
    summaryVerdict:
      verdictLabel === "HIGH_CONVICTION"
        ? `Strong signal-to-noise ratio for a ${role}. Minor CTA polish can squeeze another 5–10% reply lift.`
        : verdictLabel === "NEEDS_HOOK"
        ? `Readable intent, but passive filler or missing hard metrics keeps this around a 12% reply rate. Lead with 1 shipped outcome.`
        : `High risk of instant inbox archive (${words} words / generic opener). Trim by 45% and front-load quantified proof.`,
    wordCount: words,
    estimatedReadSeconds: readSeconds,
    hookGrade: metricMatches.length >= 1 && redFlags.length <= 1 ? "A-" : redFlags.length <= 2 ? "B-" : "C",
    proofStrengthScore: Math.min(95, 38 + metricMatches.length * 22 + (hasUrl ? 12 : 0)),
    ctaFrictionScore: redFlags.some((r) => /CTA|chat|brain|thoughts/i.test(r.signal)) ? 44 : 84,
    strengths,
    redFlags:
      redFlags.length > 0
        ? redFlags
        : [
            {
              severity: "LOW",
              signal: "Solid baseline structure",
              recipientThought: "Clear who you are and why you reached out.",
              fix: "Test the 45-word mobile variant alongside your primary draft to see which gets faster replies.",
            },
          ],
    subjectLines: [
      `${company} Infra / cut p99 latency 48% at 35k RPS`,
      `Quick question re: ${company}'s platform scale`,
      `Referral / ${role} — shipped zero-downtime Postgres migration`,
    ],
    rewrites: [
      {
        id: "ultra-short",
        label: "45-Word Mobile Skim",
        angle: "Zero throat-clearing, crisp proof metric + low-friction binary CTA",
        wordCount: countWords(shortMsg),
        message: shortMsg,
      },
      {
        id: "proof-hook",
        label: "Technical Proof-of-Work Hook",
        angle: "Pairs 2 bulleted metrics with an optional async Loom/RFC artifact",
        wordCount: countWords(proofMsg),
        message: proofMsg,
      },
      {
        id: "bump-forward",
        label: "Low-Friction 5-Day Bump",
        angle: "Graceful opt-out + forwardable escalation for busy engineering leads",
        wordCount: countWords(bumpMsg),
        message: bumpMsg,
      },
    ],
    followUpTimingTip:
      params.channel === "REFERRAL_ASK"
        ? "Follow up once after 4 business days with a pre-written 2-sentence forwardable blurb so they can refer you in 15 seconds."
        : "Send Tue–Thu between 8:15–9:30 AM recipient local time; send one crisp bump 5 days later referencing a concrete artifact.",
  };
}

/**
 * Stress-tests a cold outreach DM, founder email, or referral ask via OpenAI (with heuristic fallback).
 */
export async function runOutreachStressTest(params: {
  channel: OutreachChannel;
  recipientRole: string;
  companyTarget?: string;
  subjectLine?: string;
  draftText: string;
}): Promise<OutreachAuditReport> {
  const heuristic = buildHeuristicAudit(params);

  if (!process.env.OPENAI_API_KEY || process.env.OPENAI_API_KEY === "dummy-key-for-build") {
    return heuristic;
  }

  try {
    const channelMeta =
      OUTREACH_CHANNELS.find((c) => c.value === params.channel) || OUTREACH_CHANNELS[0];

    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      temperature: 0.4,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content: `You are an elite Engineering Executive Coach & Technical Recruiter who has triaged 50,000+ cold LinkedIn DMs, cold founder notes, and referral emails.
Audit the candidate's draft ruthlessly for mobile readability, passive/begging phrasing, proof-of-work specificity, and CTA friction.
Respond strictly in JSON matching this schema:
{
  "replyProbabilityScore": number (0-100),
  "verdictLabel": "HIGH_CONVICTION" | "NEEDS_HOOK" | "SPAM_RISK",
  "summaryVerdict": string,
  "hookGrade": "A" | "A-" | "B+" | "B" | "B-" | "C" | "D",
  "proofStrengthScore": number (0-100),
  "ctaFrictionScore": number (0-100),
  "strengths": string[],
  "redFlags": [{ "severity": "HIGH" | "MEDIUM" | "LOW", "signal": string, "recipientThought": string, "fix": string }],
  "subjectLines": string[] (3 crisp email subjects under 55 chars),
  "rewrites": [
    { "id": "ultra-short", "label": "45-Word Mobile Skim", "angle": string, "message": string },
    { "id": "proof-hook", "label": "Technical Proof-of-Work Hook", "angle": string, "message": string },
    { "id": "bump-forward", "label": "Low-Friction 5-Day Bump", "angle": string, "message": string }
  ],
  "followUpTimingTip": string
}
Preserve all real numbers/projects from the candidate's draft in rewrites, and eliminate all clichés ("hope this finds you well", "just reaching out", "pick your brain").`,
        },
        {
          role: "user",
          content: `Channel: ${channelMeta.label} (ideal length: ${channelMeta.idealWords})
Recipient Role: ${params.recipientRole}
Company Target: ${params.companyTarget || "Not specified"}
Subject Line: ${params.subjectLine || "(none provided)"}
Word Count: ${heuristic.wordCount}

DRAFT MESSAGE:
${params.draftText}`,
        },
      ],
    });

    const content = completion.choices[0]?.message?.content;
    if (!content) return heuristic;

    const parsed = JSON.parse(content) as Partial<OutreachAuditReport>;
    const rewrites: OutreachRewriteVariant[] = Array.isArray(parsed.rewrites) && parsed.rewrites.length >= 2
      ? parsed.rewrites.map((rw, idx) => ({
          id: rw.id || `variant-${idx + 1}`,
          label: rw.label || `Variant ${idx + 1}`,
          angle: rw.angle || "",
          wordCount: countWords(rw.message || ""),
          message: rw.message || "",
        }))
      : heuristic.rewrites;

    return {
      replyProbabilityScore:
        typeof parsed.replyProbabilityScore === "number"
          ? Math.max(5, Math.min(99, Math.round(parsed.replyProbabilityScore)))
          : heuristic.replyProbabilityScore,
      verdictLabel:
        parsed.verdictLabel === "HIGH_CONVICTION" ||
        parsed.verdictLabel === "NEEDS_HOOK" ||
        parsed.verdictLabel === "SPAM_RISK"
          ? parsed.verdictLabel
          : heuristic.verdictLabel,
      summaryVerdict: parsed.summaryVerdict || heuristic.summaryVerdict,
      wordCount: heuristic.wordCount,
      estimatedReadSeconds: heuristic.estimatedReadSeconds,
      hookGrade: parsed.hookGrade || heuristic.hookGrade,
      proofStrengthScore:
        typeof parsed.proofStrengthScore === "number"
          ? Math.max(0, Math.min(100, Math.round(parsed.proofStrengthScore)))
          : heuristic.proofStrengthScore,
      ctaFrictionScore:
        typeof parsed.ctaFrictionScore === "number"
          ? Math.max(0, Math.min(100, Math.round(parsed.ctaFrictionScore)))
          : heuristic.ctaFrictionScore,
      strengths:
        Array.isArray(parsed.strengths) && parsed.strengths.length > 0
          ? parsed.strengths
          : heuristic.strengths,
      redFlags:
        Array.isArray(parsed.redFlags) && parsed.redFlags.length > 0
          ? parsed.redFlags
          : heuristic.redFlags,
      subjectLines:
        Array.isArray(parsed.subjectLines) && parsed.subjectLines.length > 0
          ? parsed.subjectLines.slice(0, 3)
          : heuristic.subjectLines,
      rewrites,
      followUpTimingTip: parsed.followUpTimingTip || heuristic.followUpTimingTip,
    };
  } catch (error) {
    console.error("Error running AI outreach stress test, using heuristic:", error);
    return heuristic;
  }
}

export interface OutreachPresetSample {
  id: string;
  label: string;
  channel: OutreachChannel;
  recipientRole: string;
  companyTarget: string;
  subjectLine: string;
  draftText: string;
  report: OutreachAuditReport;
}

const PRESET_1_DRAFT = `Hi Marcus — hope this finds you well! I am just reaching out because I saw your Series A announcement and I am really passionate about developer infrastructure. Attached is my resume. I have 6 years of experience building distributed backend services in Go and TypeScript and would love to pick your brain or grab a quick coffee sometime at your earliest convenience. Let me know your thoughts!`;

const PRESET_2_DRAFT = `Hey Sarah — loved Linear's recent engineering post on local-first sync engine compaction. At my current fintech team I cut client IndexedDB sync boot latency by 62% across 180k daily workspaces and built our optimistic mutation rollback layer. Saw your Staff Product Engineer opening — worth a 10-min chat Thu/Fri, or is another EM owning the sync squad?`;

const PRESET_3_DRAFT = `Hi Priya, long time no talk since university! Hope everything at Stripe is going great. I'm thinking about applying for the Senior Payments Infrastructure Engineer role and noticed you've been on the core ledger team for two years. Could you possibly refer me? I'm happy to send over my resume and chat whenever you have free time. Thanks so much!`;

export const OUTREACH_AUDIT_PRESETS: Record<string, OutreachPresetSample> = {
  "founding-cto": {
    id: "founding-cto",
    label: "Founding Eng -> Seed CTO (Passive Draft)",
    channel: "FOUNDER_NOTE",
    recipientRole: "Co-Founder & CTO",
    companyTarget: "Veloce Infra",
    subjectLine: "Interested in Founding Engineer role at Veloce",
    draftText: PRESET_1_DRAFT,
    report: buildHeuristicAudit({
      channel: "FOUNDER_NOTE",
      recipientRole: "Co-Founder & CTO",
      companyTarget: "Veloce Infra",
      subjectLine: "Interested in Founding Engineer role at Veloce",
      draftText: PRESET_1_DRAFT,
    }),
  },
  "staff-vp-dm": {
    id: "staff-vp-dm",
    label: "Staff Sync Eng -> VP Eng (High-Signal DM)",
    channel: "LINKEDIN_DM",
    recipientRole: "VP of Engineering",
    companyTarget: "Linear",
    subjectLine: "",
    draftText: PRESET_2_DRAFT,
    report: buildHeuristicAudit({
      channel: "LINKEDIN_DM",
      recipientRole: "VP of Engineering",
      companyTarget: "Linear",
      draftText: PRESET_2_DRAFT,
    }),
  },
  "alumni-referral": {
    id: "alumni-referral",
    label: "Senior SWE -> Alumni Referral Ask",
    channel: "REFERRAL_ASK",
    recipientRole: "Senior Systems Engineer",
    companyTarget: "Stripe",
    subjectLine: "Quick hello + Stripe Payments Infra question",
    draftText: PRESET_3_DRAFT,
    report: buildHeuristicAudit({
      channel: "REFERRAL_ASK",
      recipientRole: "Senior Systems Engineer",
      companyTarget: "Stripe",
      subjectLine: "Quick hello + Stripe Payments Infra question",
      draftText: PRESET_3_DRAFT,
    }),
  },
};
