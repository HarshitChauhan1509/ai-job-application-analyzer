"use server";

import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { QUESTION_BANK } from "@/lib/interview-questions-bank";

export interface SearchResultItem {
  id: string;
  title: string;
  subtitle: string;
  badge?: string;
  url: string;
  category: "navigation" | "applications" | "jobs" | "resumes" | "interviews" | "actions";
}

export async function globalSearchAction(query: string = ""): Promise<{
  success: boolean;
  results: SearchResultItem[];
  publicPortfolioUrl?: string | null;
}> {
  try {
    const user = await getCurrentUser();
    const userId = user?.id;

    const q = query.trim().toLowerCase();

    // 1. Core Quick Navigation Pages
    const pages: SearchResultItem[] = [
      {
        id: "nav-dash",
        title: "Dashboard Overview",
        subtitle: "Key metrics, application pipeline & recent activity",
        url: "/dashboard",
        category: "navigation",
        badge: "Page",
      },
      {
        id: "nav-explore",
        title: "Explore Curated Startups",
        subtitle: "Verified tech roles with salary ranges and equity stakes",
        url: "/jobs/explore",
        category: "navigation",
        badge: "Hot",
      },
      {
        id: "nav-apps",
        title: "Application Pipeline Tracker",
        subtitle: "Kanban board tracking Saved, Applied, Interview, and Offer stages",
        url: "/applications",
        category: "navigation",
        badge: "Pipeline",
      },
      {
        id: "nav-offers",
        title: "Offer Evaluator & Negotiation Strategist",
        subtitle: "Model Year 1 Total Comp (TC), simulate equity upside, and craft counter-offers",
        url: "/offers",
        category: "navigation",
        badge: "Offers",
      },
      {
        id: "nav-analytics",
        title: "Funnel & Conversion Analytics",
        subtitle: "Pipeline drop-off, ATS correlation, and response velocity metrics",
        url: "/analytics",
        category: "navigation",
        badge: "Analytics",
      },
      {
        id: "nav-digest",
        title: "Weekly Executive Career Digest",
        subtitle: "Weekly automated briefing on active pipeline velocity, overdue nudges, and top matches",
        url: "/digest",
        category: "navigation",
        badge: "Digest",
      },
      {
        id: "nav-resumes",
        title: "Resumes & Tailor Studio",
        subtitle: "Upload master resumes and generate role-specific ATS variants",
        url: "/resumes",
        category: "navigation",
        badge: "Hub",
      },
      {
        id: "nav-jobs",
        title: "Saved Jobs & Postings",
        subtitle: "Manage imported job descriptions and assess fit",
        url: "/jobs",
        category: "navigation",
        badge: "Page",
      },
      {
        id: "nav-job-decoder",
        title: "Job Description Red-Flag & Signal Decoder",
        subtitle: "Translate JD euphemisms, detect wishlist reqs & verify scope before applying",
        url: "/jobs/decoder",
        category: "navigation",
        badge: "Decoder",
      },
      {
        id: "nav-coach",
        title: "AI Voice Interview Coach",
        subtitle: "Simulate natural speech technical and behavioral practice loops",
        url: "/coach",
        category: "navigation",
        badge: "AI Coach",
      },
      {
        id: "nav-question-bank",
        title: "Company Interview Question Bank",
        subtitle: "Curated system design & behavioral packs (Stripe, Linear, Supabase, Vercel)",
        url: "/coach/questions",
        category: "navigation",
        badge: "Packs",
      },
      {
        id: "nav-story-bank",
        title: "STAR Story Bank & Behavioral Matrix",
        subtitle: "7-pillar competency coverage, 2-minute spoken scripts & follow-up probes",
        url: "/coach/stories",
        category: "navigation",
        badge: "STAR Bank",
      },
      {
        id: "nav-interview-loop",
        title: "Interview Loop & Panel Strategist",
        subtitle: "Map multi-round onsite panels with zero-collision STAR story assignments",
        url: "/coach/loop",
        category: "navigation",
        badge: "Panel Loop",
      },
      {
        id: "nav-case-studies",
        title: "Engineering Case Studies & Proof-of-Work",
        subtitle: "Draft RFC-style architecture case studies and publish live to /p/[username]",
        url: "/studies",
        category: "navigation",
        badge: "Case Studies",
      },
      {
        id: "nav-tech-drills",
        title: "Technical Screen & Debugging Drill Arena",
        subtitle: "Practice timed concurrency, SQL deadlock, React race & LLM waterfall drills",
        url: "/coach/drills",
        category: "navigation",
        badge: "Drills",
      },
      {
        id: "nav-code-review-sim",
        title: "Live PR & Code Review Simulation Arena",
        subtitle: "Catch webhook/SQL/React bugs inside unified diffs and get graded on Staff tone",
        url: "/coach/reviews",
        category: "navigation",
        badge: "PR Review",
      },
      {
        id: "nav-incident-postmortem",
        title: "SEV-1 Incident Post-Mortem & RCA Simulator",
        subtitle: "Drill blameless 5-Whys outage diagnosis, mitigation triage & automated guardrails",
        url: "/coach/postmortem",
        category: "navigation",
        badge: "SEV-1 RCA",
      },
      {
        id: "nav-hiring-committee",
        title: "Hiring Committee & Bar-Raiser Verdict Simulator",
        subtitle: "Run a 4-reviewer packet calibration across STAR, drills, PR reviews & SEV-1 RCAs",
        url: "/coach/hiring-committee",
        category: "navigation",
        badge: "Bar Raiser",
      },
      {
        id: "nav-screen-pitches",
        title: "Recruiter Screen & Elevator Pitch Vault",
        subtitle: "45s/90s/3m spoken intros, comp band deflection & sticky screen traps",
        url: "/coach/pitches",
        category: "navigation",
        badge: "Pitches",
      },
      {
        id: "nav-offer-compare",
        title: "Multi-Offer Decision Matrix & Equity Risk Comparator",
        subtitle: "Compare 0.25x/1x/3x 4-yr comp scenarios & cross-offer counter leverage",
        url: "/offers/compare",
        category: "navigation",
        badge: "Compare",
      },
      {
        id: "nav-company-radar",
        title: "Target Company Radar & Dream-Role Watchlist",
        subtitle: "Track dream companies, warm contact readiness & backchannel entry wedges",
        url: "/radar",
        category: "navigation",
        badge: "Radar",
      },
      {
        id: "nav-search-sprints",
        title: "Weekly Search Sprints & Velocity Coach",
        subtitle: "Set 7-day execution quotas across outreach, drills & proof with AI retros",
        url: "/sprints",
        category: "navigation",
        badge: "Sprints",
      },
      {
        id: "nav-leveling-audit",
        title: "Engineering Leveling & Down-Level Risk Auditor",
        subtitle: "Calibrate STAR stories, RFCs & drills against L5/L6/L7/EM hiring rubrics",
        url: "/leveling",
        category: "navigation",
        badge: "Leveling",
      },
      {
        id: "nav-company-diligence",
        title: "Reverse-Interview & Culture Due-Diligence Studio",
        subtitle: "Detect re-org churn, CI toil, promo freezes & generate probing interviewer questions",
        url: "/coach/diligence",
        category: "navigation",
        badge: "Diligence",
      },
      {
        id: "nav-contract-audit",
        title: "Offer Terms, Equity & Contract Redline Auditor",
        subtitle: "Scan 90-day PTEW, sign-on clawbacks, 83(b)/AMT & PIIA side-project IP traps",
        url: "/offers/contracts",
        category: "navigation",
        badge: "Redlines",
      },
      {
        id: "nav-equity-waterfall",
        title: "Startup Equity, 409A & Exit Waterfall Simulator",
        subtitle: "Model dilution, liq-pref overhangs, ISO AMT exposure, PTEW traps & QSBS net cash",
        url: "/offers/equity",
        category: "navigation",
        badge: "Equity",
      },
      {
        id: "nav-brag-doc",
        title: "Engineering Brag Doc & Quantified Impact Vault",
        subtitle: "Distill raw shipped work notes into XYZ bullets, promo blurbs & 30s screen hooks",
        url: "/profile/brag-doc",
        category: "navigation",
        badge: "Brag Doc",
      },
      {
        id: "nav-rfc-critic",
        title: "AI Staff RFC & Architecture Design-Doc Critic",
        subtitle: "Adversarial Principal Engineer review for dual-writes, rollbacks & FinOps simplicity",
        url: "/architect/rfc-critic",
        category: "navigation",
        badge: "RFC Critic",
      },
      {
        id: "nav-narrative-shield",
        title: "Career Pivot, Layoff & Tenure Narrative Shield",
        subtitle: "25s spoken scripts, ATS notes & adversarial probes for gaps, layoffs & EM-to-IC pivots",
        url: "/coach/narrative-shield",
        category: "navigation",
        badge: "Shield",
      },
      {
        id: "nav-offer-transition",
        title: "Offer Acceptance & Resignation Transition Kit",
        subtitle: "Lock in accepted offers, parry current-employer counter-offers & decline runner-ups",
        url: "/offers/transition",
        category: "navigation",
        badge: "Transition",
      },
      {
        id: "nav-resume-eye-scan",
        title: "6-Second Recruiter Eye-Scan & Rejection Auditor",
        subtitle: "Simulate 6s skim above the fold, purge cliché fluff & rewrite top-third summary",
        url: "/resumes/audit",
        category: "navigation",
        badge: "Eye-Scan",
      },
      {
        id: "nav-improve",
        title: "STAR Resume Improver",
        subtitle: "Optimize bullet points using the Google X-Y-Z formula",
        url: "/improve",
        category: "navigation",
        badge: "AI Tool",
      },
      {
        id: "nav-brand",
        title: "AI LinkedIn & Personal Brand Studio",
        subtitle: "Optimize LinkedIn headline, Hook-Story-Offer About summary, and recruiter keywords",
        url: "/brand",
        category: "navigation",
        badge: "Brand",
      },
      {
        id: "nav-operating-manual",
        title: 'Executive "Work-With-Me" Operating Manual',
        subtitle: "Build collaboration & RFC standards README and publish live to /p/[username]",
        url: "/brand/manual",
        category: "navigation",
        badge: "README",
      },
      {
        id: "nav-brand-content",
        title: "Inbound Engineering Post & Thread Studio",
        subtitle: "Convert case studies & war stories into zero-fluff LinkedIn posts & X threads",
        url: "/brand/content",
        category: "navigation",
        badge: "Content",
      },
      {
        id: "nav-github-audit",
        title: "GitHub Proof-of-Work & Repo Recruiter Auditor",
        subtitle: "Audit pinned repos, add benchmarks/CI proof & rewrite GitHub README hero",
        url: "/profile/github-audit",
        category: "navigation",
        badge: "GitHub",
      },
      {
        id: "nav-architect",
        title: "AI System Architect & Take-Home Studio",
        subtitle: "Deconstruct take-home prompts into architecture diagrams, data models, and READMEs",
        url: "/architect",
        category: "navigation",
        badge: "Architect",
      },
      {
        id: "nav-capacity-estimator",
        title: "System Design Capacity & Scale Estimator",
        subtitle: "Calculate DAU -> QPS, 5-yr disk TB, Redis RAM, Kafka shards & whiteboard scripts",
        url: "/architect/estimator",
        category: "navigation",
        badge: "Estimator",
      },
      {
        id: "nav-trajectory",
        title: "AI Career Trajectory & Skill Gap Roadmapper",
        subtitle: "Model your pathway to Staff, Founding Engineer, or Tech Lead with 4-quarter proof-of-work roadmaps",
        url: "/trajectory",
        category: "navigation",
        badge: "Roadmap",
      },
      {
        id: "nav-network",
        title: "Warm Networking & Referral CRM",
        subtitle: "Track alumni, colleagues, and hiring champions with forwardable referral blurbs & coffee agendas",
        url: "/network",
        category: "navigation",
        badge: "Referrals",
      },
      {
        id: "nav-outreach-audit",
        title: "Cold Outreach & Referral Stress-Tester",
        subtitle: "Score DM/email reply odds, purge passive filler, and get 3 proof-anchored rewrites",
        url: "/network/auditor",
        category: "navigation",
        badge: "Outreach",
      },
      {
        id: "nav-references",
        title: "Reference Check Manager & Prep Vault",
        subtitle: "Manage manager & CTO references, send 1-page Prep Briefs, and align on evaluation questions",
        url: "/references",
        category: "navigation",
        badge: "References",
      },
      {
        id: "nav-onboarding",
        title: "30-60-90 Day Onboarding & Ramp-Up Studio",
        subtitle: "Design strategic 90-day plans, listening tours, and 'First 90 Days' executive interview scripts",
        url: "/onboarding",
        category: "navigation",
        badge: "90-Day Plan",
      },
      {
        id: "nav-billing",
        title: "Billing & AI Credits",
        subtitle: "Manage subscription plans, check balances, and top up credits",
        url: "/dashboard/billing",
        category: "navigation",
        badge: "Billing",
      },
      {
        id: "nav-profile",
        title: "Candidate Profile & Portfolio",
        subtitle: "Manage public portfolio, GitHub proof-of-work, and timeline",
        url: "/profile",
        category: "navigation",
        badge: "Profile",
      },
    ];

    // Quick AI Actions
    const quickActions: SearchResultItem[] = [
      {
        id: "act-clip-job",
        title: "Clip / Import Job Description",
        subtitle: "Paste raw job spec or URL to auto-extract skills and add to Kanban",
        url: "/applications?action=clip",
        category: "actions",
        badge: "1-Click",
      },
      {
        id: "act-install-extension",
        title: "Install Browser Extension (Chrome / Edge)",
        subtitle: "1-Click clip job postings directly from LinkedIn, Indeed, Greenhouse, and Lever",
        url: "/applications?action=extension",
        category: "actions",
        badge: "Extension",
      },
      {
        id: "act-tailor-resume",
        title: "Tailor Resume for Role",
        subtitle: "Generate an ATS-optimized, single-page printable PDF resume",
        url: "/resumes",
        category: "actions",
        badge: "Resume",
      },
      {
        id: "act-mock-interview",
        title: "Start Voice Mock Interview",
        subtitle: "Launch a speech-tracked simulation with senior STAR answers",
        url: "/coach",
        category: "actions",
        badge: "Practice",
      },
      {
        id: "act-question-bank",
        title: "Explore Question Bank (Stripe, Linear, Supabase)",
        subtitle: "Practice company-specific interview prompts with 1-click voice coach",
        url: "/coach/questions",
        category: "actions",
        badge: "Packs",
      },
      {
        id: "act-sync-mailbox",
        title: "Sync Recruiter Mailbox",
        subtitle: "Scan connected Gmail inbox for interview invites and ATS updates",
        url: "/applications?action=sync",
        category: "actions",
        badge: "Gmail",
      },
      {
        id: "act-evaluate-offer",
        title: "Evaluate Job Offer & Compensation",
        subtitle: "Calculate TC breakdown, model startup equity upside, and unlock counter-offers",
        url: "/offers",
        category: "actions",
        badge: "Offers",
      },
      {
        id: "act-outreach-sequence",
        title: "Launch 3-Step Outbound Sequence",
        subtitle: "Stage cold pitch, technical value-add bump, and closing-the-loop follow-up",
        url: "/applications",
        category: "actions",
        badge: "Outreach",
      },
      {
        id: "act-architect",
        title: "Deconstruct System Design / Take-Home Prompt",
        subtitle: "Synthesize full architecture topology, API contracts, and submission README",
        url: "/architect",
        category: "actions",
        badge: "Architect",
      },
      {
        id: "act-export-data",
        title: "Export Pipeline to CSV / Career Backup (JSON)",
        subtitle: "Download Excel-ready spreadsheet of pipeline stages, contacts, and complete data graph",
        url: "/applications?action=export",
        category: "actions",
        badge: "Export",
      },
      {
        id: "act-import-csv",
        title: "Import Applications from CSV (Simplify, Huntr, Teal)",
        subtitle: "Batch migrate external job tracker spreadsheets into live Kanban pipeline",
        url: "/applications?action=import",
        category: "actions",
        badge: "Migration",
      },
      {
        id: "act-company-dossier",
        title: "Decode Company Interview Loop & Intelligence Dossier",
        subtitle: "Uncover 5-stage evaluation cadence, CoderPad prompts, Levels.fyi bands, and culture sentiment",
        url: "/applications",
        category: "actions",
        badge: "Company Intel",
      },
      {
        id: "act-trajectory",
        title: "Model 4-Quarter Career Trajectory & Skill Gaps",
        subtitle: "Deconstruct missing architectural skills and plan proof-of-work project milestones",
        url: "/trajectory",
        category: "actions",
        badge: "Roadmap",
      },
      {
        id: "act-interview-debrief",
        title: "Log Post-Interview Debrief & Generate Thank-You Email",
        subtitle: "Extract questions, evaluate answers against Staff rubrics, and dispatch personalized thank-you note",
        url: "/applications",
        category: "actions",
        badge: "Debrief",
      },
      {
        id: "act-referral-blurb",
        title: "Draft Warm Referral Pitch & Forwardable Blurb",
        subtitle: "Synthesize relationship-calibrated referral emails, LinkedIn notes, and 15-min coffee chat agendas",
        url: "/network",
        category: "actions",
        badge: "Referrals",
      },
      {
        id: "act-application-essays",
        title: "Draft Cover Letter & ATS Form Answers (Why Us? / Essays)",
        subtitle: "Generate 3-in-1 application essay packs and Greenhouse/Ashby/YC form answers with word limits",
        url: "/applications",
        category: "actions",
        badge: "Cover Letter",
      },
      {
        id: "act-daily-autopilot",
        title: "AI Daily Battle Plan & Autopilot Action Queue",
        subtitle: "Review urgent follow-ups, pending thank-you notes, warm referrals, and prioritized daily tasks",
        url: "/dashboard",
        category: "actions",
        badge: "Autopilot",
      },
      {
        id: "act-reference-prep",
        title: "Build 1-Page Referee Prep Brief & Consent Email",
        subtitle: "Align former managers & tech leads on quantified projects and predicted reference questions",
        url: "/references",
        category: "actions",
        badge: "References",
      },
      {
        id: "act-war-room",
        title: "Launch Pre-Interview War Room & 1-Screen Cheat Sheet",
        subtitle: "Fuse JD, resume, company dossier, and prior debrief blind spots into a pre-call battle brief",
        url: "/applications",
        category: "actions",
        badge: "War Room",
      },
      {
        id: "act-rejection-postmortem",
        title: "Run Rejection Post-Mortem & Request Calibration Feedback",
        subtitle: "Analyze drop-off triggers, track 6-month cooldowns, and send keep-warm notes",
        url: "/applications",
        category: "actions",
        badge: "Recovery",
      },
      {
        id: "act-onboarding-plan",
        title: "Build 30-60-90 Day Onboarding & Ramp-Up Playbook",
        subtitle: "Synthesize Month 1–3 milestones, stakeholder listening tour, and executive interview pitch",
        url: "/onboarding",
        category: "actions",
        badge: "90-Day Plan",
      },
      {
        id: "act-story-polish",
        title: "Polish Behavioral STAR Story & Predict Probes",
        subtitle: "Convert raw memories into quantified Staff stories & 2-min spoken scripts",
        url: "/coach/stories",
        category: "actions",
        badge: "STAR Bank",
      },
      {
        id: "act-interview-loop",
        title: "Map Multi-Round Interview Loop & Assign Stories",
        subtitle: "Parse onsite recruiter schedules, prevent debrief story collisions & prep panelist rubrics",
        url: "/coach/loop",
        category: "actions",
        badge: "Panel Loop",
      },
      {
        id: "act-case-study",
        title: "Create Engineering Case Study & Publish to Portfolio",
        subtitle: "Transform raw architecture notes or STAR stories into Mermaid RFCs & metrics",
        url: "/studies",
        category: "actions",
        badge: "Case Studies",
      },
      {
        id: "act-tech-drill",
        title: "Run Timed Production Debugging & Tech Screen Drill",
        subtitle: "Solve Stripe/Linear/Postgres incident traces with AI rubric grading",
        url: "/coach/drills",
        category: "actions",
        badge: "Drills",
      },
      {
        id: "act-screen-pitch",
        title: "Craft Recruiter Screen Narrative & Comp Anchor Kit",
        subtitle: "Build 45s/90s/3m spoken intros & salary deflection answers",
        url: "/coach/pitches",
        category: "actions",
        badge: "Pitches",
      },
      {
        id: "act-offer-compare",
        title: "Compare Competing Job Offers & Equity Upside",
        subtitle: "Score liquid cash vs 0.25x/1x/3x equity and build counter-offer leverage",
        url: "/offers/compare",
        category: "actions",
        badge: "Compare",
      },
      {
        id: "act-company-radar",
        title: "Add Dream Company to Target Radar & Build Entry Wedge",
        subtitle: "Sync warm referrals, dossiers & promote target roles into your pipeline",
        url: "/radar",
        category: "actions",
        badge: "Radar",
      },
      {
        id: "act-search-sprint",
        title: "Start Weekly Search Sprint & Diagnose Execution Velocity",
        subtitle: "Calibrate leading indicators across applications, outreach & prep drills",
        url: "/sprints",
        category: "actions",
        badge: "Sprints",
      },
      {
        id: "act-leveling-audit",
        title: "Run L5/L6/L7 Engineering Leveling & Risk Audit",
        subtitle: "Detect hiring committee down-level traps across your CareerPilot proof dossier",
        url: "/leveling",
        category: "actions",
        badge: "Leveling",
      },
      {
        id: "act-company-diligence",
        title: "Audit Company Org Health & Prep Reverse-Interview Questions",
        subtitle: "Uncover burnout, promo barriers & equity traps before accepting an offer",
        url: "/coach/diligence",
        category: "actions",
        badge: "Diligence",
      },
      {
        id: "act-contract-audit",
        title: "Scan Offer Fine Print & Draft Equity Redline Emails",
        subtitle: "Catch 90-day exercise windows, clawbacks & broad PIIA IP capture",
        url: "/offers/contracts",
        category: "actions",
        badge: "Redlines",
      },
      {
        id: "act-resume-eye-scan",
        title: "Run 6-Second Recruiter Eye-Scan on Resume",
        subtitle: "Detect title dilution, quantify density & rewrite your top-third summary",
        url: "/resumes/audit",
        category: "actions",
        badge: "Eye-Scan",
      },
      {
        id: "act-outreach-audit",
        title: "Stress-Test Cold DM, Founder Note or Referral Email",
        subtitle: "Catch archive clichés, score reply probability & generate 45-word mobile rewrites",
        url: "/network/auditor",
        category: "actions",
        badge: "Outreach",
      },
      {
        id: "act-capacity-estimator",
        title: "Model System Design Capacity & Back-of-the-Envelope QPS",
        subtitle: "Size shards, Redis hot cache, 5-yr replicated storage & scale bottlenecks",
        url: "/architect/estimator",
        category: "actions",
        badge: "Estimator",
      },
      {
        id: "act-offer-transition",
        title: "Build Offer Acceptance, Counter-Offer Shield & Resignation Kit",
        subtitle: "Prep 1:1 exit script, HR notice, runner-up declines & handover checklist",
        url: "/offers/transition",
        category: "actions",
        badge: "Transition",
      },
      {
        id: "act-operating-manual",
        title: 'Create "Work-With-Me" Operating Manual & Team Charter',
        subtitle: "Document comms SLAs, PR review bar & 30-day onboarding style for HM rounds",
        url: "/brand/manual",
        category: "actions",
        badge: "README",
      },
      {
        id: "act-code-review-sim",
        title: "Practice Live PR & Code Review Interview Simulation",
        subtitle: "Inspect unified diffs, tag [Blocker] vs [Nit] issues & benchmark mentorship tone",
        url: "/coach/reviews",
        category: "actions",
        badge: "PR Review",
      },
      {
        id: "act-github-audit",
        title: "Audit GitHub Repo Proof-of-Work & Rewrite README Hero",
        subtitle: "Detect toy-project traps, craft Staff benchmarks & generate 2-min demo scripts",
        url: "/profile/github-audit",
        category: "actions",
        badge: "GitHub",
      },
      {
        id: "act-job-decoder",
        title: "Decode Job Description Red Flags & Euphemisms",
        subtitle: "Scan JDs for burnout/wishlist cues & prep screen verification questions",
        url: "/jobs/decoder",
        category: "actions",
        badge: "Decoder",
      },
      {
        id: "act-incident-postmortem",
        title: "Practice Blameless SEV-1 Incident Post-Mortem & RCA Round",
        subtitle: "Diagnose retry storms & DB locks, design automated CI/runtime guardrails",
        url: "/coach/postmortem",
        category: "actions",
        badge: "SEV-1 RCA",
      },
      {
        id: "act-brand-content",
        title: "Draft Zero-Fluff LinkedIn Engineering Post & X Thread",
        subtitle: "Turn shipped case studies & latency wins into inbound CTO/founder magnets",
        url: "/brand/content",
        category: "actions",
        badge: "Content",
      },
      {
        id: "act-hiring-committee",
        title: "Simulate Adversarial Hiring Committee & Bar-Raiser Review",
        subtitle: "Expose down-leveling variance across your CareerPilot interview telemetry",
        url: "/coach/hiring-committee",
        category: "actions",
        badge: "Bar Raiser",
      },
      {
        id: "act-equity-waterfall",
        title: "Simulate Startup Equity, 409A Strike, Dilution & Exit Waterfall",
        subtitle: "Stress-test ISO/NSO/RSU net cash after liq pref, AMT & 90-day PTEW costs",
        url: "/offers/equity",
        category: "actions",
        badge: "Equity",
      },
      {
        id: "act-brag-doc",
        title: "Compile Raw Work Win into XYZ Resume Bullet & Staff Promo Blurb",
        subtitle: "Calibrate L4-L7 blast radius, audit missing metrics & export Master Brag Doc",
        url: "/profile/brag-doc",
        category: "actions",
        badge: "Brag Doc",
      },
      {
        id: "act-rfc-critic",
        title: "Critique Architecture RFC for Dual-Writes, Backfill & L7 Defense",
        subtitle: "Catch over-engineered stacks early & generate zero-downtime rollback Markdown",
        url: "/architect/rfc-critic",
        category: "actions",
        badge: "RFC Critic",
      },
      {
        id: "act-narrative-shield",
        title: "Frame Layoff, Gap, Short Tenure or EM-to-IC Pivot Confidently",
        subtitle: "Purge defensive phrases & craft 25s spoken answers + ATS disclosures",
        url: "/coach/narrative-shield",
        category: "actions",
        badge: "Shield",
      },
    ];

    const matchedPages = !q
      ? pages
      : pages.filter(
          (p) =>
            p.title.toLowerCase().includes(q) ||
            p.subtitle.toLowerCase().includes(q)
        );

    const matchedActions = !q
      ? quickActions
      : quickActions.filter(
          (a) =>
            a.title.toLowerCase().includes(q) ||
            a.subtitle.toLowerCase().includes(q)
        );

    if (!userId) {
      return { success: true, results: [...matchedActions, ...matchedPages] };
    }

    // 2. Fetch User Profile, Applications, Tailored Resumes, Jobs, Resumes, and Interview Sessions
    const [profile, applications, tailoredResumes, jobs, resumes, interviewSessions, jobOffers, interviewDebriefs, networkContacts, applicationEssays, careerTasks, referenceContacts, warRooms, rejectionPostMortems, onboardingPlans, behavioralStories, interviewLoops, caseStudies, technicalDrills, screenPitches, offerComparisons, targetCompanies, searchSprints, levelingAudits, companyDiligences, contractAudits, resumeEyeScans, outreachAudits, capacityEstimates, transitionKits, operatingManuals, codeReviewSims, githubRepoAudits, jobSignalDecodes, incidentPostMortemSims, technicalPostDrafts, hiringCommitteeSims, equityWaterfallSims, bragDocEntries, architectureRfcReviews, narrativeShields] =
      await Promise.all([
        prisma.profile.findUnique({
          where: { userId },
          select: { username: true },
        }),
        prisma.application.findMany({
          where: {
            userId,
            ...(q
              ? {
                  OR: [
                    { job: { position: { contains: q, mode: "insensitive" } } },
                    { job: { company: { contains: q, mode: "insensitive" } } },
                    { status: { contains: q, mode: "insensitive" } },
                  ] as any,
                }
              : {}),
          },
          include: {
            job: {
              select: { company: true, position: true, location: true },
            },
          },
          take: 8,
          orderBy: { updatedAt: "desc" },
        }),
        prisma.tailoredResume.findMany({
          where: {
            userId,
            ...(q
              ? {
                  OR: [
                    { targetRole: { contains: q, mode: "insensitive" } },
                    { targetCompany: { contains: q, mode: "insensitive" } },
                  ],
                }
              : {}),
          },
          take: 5,
          orderBy: { createdAt: "desc" },
        }),
        prisma.job.findMany({
          where: {
            userId,
            ...(q
              ? {
                  OR: [
                    { position: { contains: q, mode: "insensitive" } },
                    { company: { contains: q, mode: "insensitive" } },
                    { location: { contains: q, mode: "insensitive" } },
                  ],
                }
              : {}),
          },
          take: 6,
          orderBy: { createdAt: "desc" },
        }),
        prisma.resume.findMany({
          where: {
            userId,
            ...(q
              ? {
                  OR: [
                    { name: { contains: q, mode: "insensitive" } },
                    { targetRole: { contains: q, mode: "insensitive" } },
                    { targetCompany: { contains: q, mode: "insensitive" } },
                    { tags: { contains: q, mode: "insensitive" } },
                    { resumeType: { contains: q, mode: "insensitive" } },
                  ],
                }
              : {}),
          },
          include: {
            analysis: {
              select: { overallScore: true },
            },
          },
          take: 5,
          orderBy: { createdAt: "desc" },
        }),
        prisma.interviewSession.findMany({
          where: {
            userId,
            ...(q
              ? {
                  OR: [
                    { role: { contains: q, mode: "insensitive" } },
                    { difficulty: { contains: q, mode: "insensitive" } },
                  ],
                }
              : {}),
          },
          take: 4,
          orderBy: { createdAt: "desc" },
        }),
        prisma.jobOffer.findMany({
          where: {
            userId,
            ...(q
              ? {
                  OR: [
                    { company: { contains: q, mode: "insensitive" } },
                    { role: { contains: q, mode: "insensitive" } },
                    { status: { contains: q, mode: "insensitive" } },
                  ],
                }
              : {}),
          },
          take: 4,
          orderBy: { createdAt: "desc" },
        }),
        prisma.interviewDebrief.findMany({
          where: {
            userId,
            ...(q
              ? {
                  OR: [
                    { company: { contains: q, mode: "insensitive" } },
                    { role: { contains: q, mode: "insensitive" } },
                    { roundName: { contains: q, mode: "insensitive" } },
                  ],
                }
              : {}),
          },
          take: 4,
          orderBy: { createdAt: "desc" },
        }),
        prisma.networkContact.findMany({
          where: {
            userId,
            ...(q
              ? {
                  OR: [
                    { name: { contains: q, mode: "insensitive" } },
                    { company: { contains: q, mode: "insensitive" } },
                    { role: { contains: q, mode: "insensitive" } },
                  ],
                }
              : {}),
          },
          take: 4,
          orderBy: { updatedAt: "desc" },
        }),
        prisma.applicationEssay.findMany({
          where: {
            userId,
            ...(q
              ? {
                  OR: [
                    { company: { contains: q, mode: "insensitive" } },
                    { role: { contains: q, mode: "insensitive" } },
                    { question: { contains: q, mode: "insensitive" } },
                  ],
                }
              : {}),
          },
          take: 4,
          orderBy: { updatedAt: "desc" },
        }),
        prisma.careerTask.findMany({
          where: {
            userId,
            isCompleted: false,
            ...(q
              ? {
                  OR: [
                    { title: { contains: q, mode: "insensitive" } },
                    { description: { contains: q, mode: "insensitive" } },
                  ],
                }
              : {}),
          },
          take: 4,
          orderBy: { createdAt: "desc" },
        }),
        prisma.referenceContact.findMany({
          where: {
            userId,
            ...(q
              ? {
                  OR: [
                    { name: { contains: q, mode: "insensitive" } },
                    { company: { contains: q, mode: "insensitive" } },
                    { role: { contains: q, mode: "insensitive" } },
                  ],
                }
              : {}),
          },
          take: 4,
          orderBy: { updatedAt: "desc" },
        }),
        prisma.interviewWarRoom.findMany({
          where: {
            userId,
            ...(q
              ? {
                  OR: [
                    { company: { contains: q, mode: "insensitive" } },
                    { role: { contains: q, mode: "insensitive" } },
                    { roundType: { contains: q, mode: "insensitive" } },
                  ],
                }
              : {}),
          },
          take: 4,
          orderBy: { createdAt: "desc" },
        }),
        prisma.rejectionPostMortem.findMany({
          where: {
            userId,
            ...(q
              ? {
                  OR: [
                    { company: { contains: q, mode: "insensitive" } },
                    { role: { contains: q, mode: "insensitive" } },
                    { stageReached: { contains: q, mode: "insensitive" } },
                  ],
                }
              : {}),
          },
          take: 4,
          orderBy: { createdAt: "desc" },
        }),
        prisma.onboardingPlan.findMany({
          where: {
            userId,
            ...(q
              ? {
                  OR: [
                    { company: { contains: q, mode: "insensitive" } },
                    { role: { contains: q, mode: "insensitive" } },
                    { focusTrack: { contains: q, mode: "insensitive" } },
                  ],
                }
              : {}),
          },
          take: 4,
          orderBy: { updatedAt: "desc" },
        }),
        prisma.behavioralStory.findMany({
          where: {
            userId,
            ...(q
              ? {
                  OR: [
                    { title: { contains: q, mode: "insensitive" } },
                    { competency: { contains: q, mode: "insensitive" } },
                    { companyContext: { contains: q, mode: "insensitive" } },
                  ],
                }
              : {}),
          },
          take: 4,
          orderBy: { updatedAt: "desc" },
        }),
        prisma.interviewLoop.findMany({
          where: {
            userId,
            ...(q
              ? {
                  OR: [
                    { company: { contains: q, mode: "insensitive" } },
                    { role: { contains: q, mode: "insensitive" } },
                    { loopStage: { contains: q, mode: "insensitive" } },
                  ],
                }
              : {}),
          },
          take: 4,
          orderBy: { updatedAt: "desc" },
        }),
        prisma.technicalCaseStudy.findMany({
          where: {
            userId,
            ...(q
              ? {
                  OR: [
                    { title: { contains: q, mode: "insensitive" } },
                    { domainTag: { contains: q, mode: "insensitive" } },
                    { companyContext: { contains: q, mode: "insensitive" } },
                  ],
                }
              : {}),
          },
          take: 4,
          orderBy: { updatedAt: "desc" },
        }),
        prisma.technicalDrillAttempt.findMany({
          where: {
            userId,
            ...(q
              ? {
                  OR: [
                    { title: { contains: q, mode: "insensitive" } },
                    { category: { contains: q, mode: "insensitive" } },
                    { companyTarget: { contains: q, mode: "insensitive" } },
                  ],
                }
              : {}),
          },
          take: 4,
          orderBy: { updatedAt: "desc" },
        }),
        prisma.screenPitch.findMany({
          where: {
            userId,
            ...(q
              ? {
                  OR: [
                    { title: { contains: q, mode: "insensitive" } },
                    { companyContext: { contains: q, mode: "insensitive" } },
                    { roleTarget: { contains: q, mode: "insensitive" } },
                  ],
                }
              : {}),
          },
          take: 4,
          orderBy: { updatedAt: "desc" },
        }),
        prisma.offerComparison.findMany({
          where: {
            userId,
            ...(q ? { title: { contains: q, mode: "insensitive" } } : {}),
          },
          take: 4,
          orderBy: { updatedAt: "desc" },
        }),
        prisma.targetCompany.findMany({
          where: {
            userId,
            ...(q
              ? {
                  OR: [
                    { company: { contains: q, mode: "insensitive" } },
                    { targetRole: { contains: q, mode: "insensitive" } },
                  ],
                }
              : {}),
          },
          take: 4,
          orderBy: { updatedAt: "desc" },
        }),
        prisma.searchSprint.findMany({
          where: {
            userId,
            ...(q
              ? {
                  OR: [
                    { weekLabel: { contains: q, mode: "insensitive" } },
                    { focusTheme: { contains: q, mode: "insensitive" } },
                  ],
                }
              : {}),
          },
          take: 4,
          orderBy: { updatedAt: "desc" },
        }),
        prisma.levelingAudit.findMany({
          where: {
            userId,
            ...(q
              ? {
                  OR: [
                    { targetLevel: { contains: q, mode: "insensitive" } },
                    { calibratedLevel: { contains: q, mode: "insensitive" } },
                  ],
                }
              : {}),
          },
          take: 4,
          orderBy: { updatedAt: "desc" },
        }),
        prisma.companyDiligence.findMany({
          where: {
            userId,
            ...(q
              ? {
                  OR: [
                    { company: { contains: q, mode: "insensitive" } },
                    { role: { contains: q, mode: "insensitive" } },
                    { verdictLabel: { contains: q, mode: "insensitive" } },
                  ],
                }
              : {}),
          },
          take: 4,
          orderBy: { updatedAt: "desc" },
        }),
        prisma.offerContractAudit.findMany({
          where: {
            userId,
            ...(q
              ? {
                  OR: [
                    { company: { contains: q, mode: "insensitive" } },
                    { role: { contains: q, mode: "insensitive" } },
                    { verdictLabel: { contains: q, mode: "insensitive" } },
                  ],
                }
              : {}),
          },
          take: 4,
          orderBy: { updatedAt: "desc" },
        }),
        prisma.resumeEyeScan.findMany({
          where: {
            userId,
            ...(q
              ? {
                  OR: [
                    { targetRoleTrack: { contains: q, mode: "insensitive" } },
                    { companyTarget: { contains: q, mode: "insensitive" } },
                    { firstImpressionVerdict: { contains: q, mode: "insensitive" } },
                  ],
                }
              : {}),
          },
          take: 4,
          orderBy: { updatedAt: "desc" },
        }),
        prisma.outreachAudit.findMany({
          where: {
            userId,
            ...(q
              ? {
                  OR: [
                    { companyTarget: { contains: q, mode: "insensitive" } },
                    { recipientRole: { contains: q, mode: "insensitive" } },
                    { channel: { contains: q, mode: "insensitive" } },
                  ],
                }
              : {}),
          },
          take: 4,
          orderBy: { updatedAt: "desc" },
        }),
        prisma.systemCapacityEstimate.findMany({
          where: {
            userId,
            ...(q
              ? {
                  OR: [
                    { systemName: { contains: q, mode: "insensitive" } },
                    { archetype: { contains: q, mode: "insensitive" } },
                    { companyTarget: { contains: q, mode: "insensitive" } },
                  ],
                }
              : {}),
          },
          take: 4,
          orderBy: { updatedAt: "desc" },
        }),
        prisma.transitionKit.findMany({
          where: {
            userId,
            ...(q
              ? {
                  OR: [
                    { acceptedCompany: { contains: q, mode: "insensitive" } },
                    { acceptedRole: { contains: q, mode: "insensitive" } },
                    { currentCompany: { contains: q, mode: "insensitive" } },
                  ],
                }
              : {}),
          },
          take: 4,
          orderBy: { updatedAt: "desc" },
        }),
        prisma.operatingManual.findMany({
          where: {
            userId,
            ...(q
              ? {
                  OR: [
                    { title: { contains: q, mode: "insensitive" } },
                    { personaTrack: { contains: q, mode: "insensitive" } },
                  ],
                }
              : {}),
          },
          take: 4,
          orderBy: { updatedAt: "desc" },
        }),
        prisma.codeReviewSim.findMany({
          where: {
            userId,
            ...(q
              ? {
                  OR: [
                    { title: { contains: q, mode: "insensitive" } },
                    { domainTag: { contains: q, mode: "insensitive" } },
                    { difficulty: { contains: q, mode: "insensitive" } },
                  ],
                }
              : {}),
          },
          take: 4,
          orderBy: { updatedAt: "desc" },
        }),
        prisma.gitHubRepoAudit.findMany({
          where: {
            userId,
            ...(q
              ? {
                  OR: [
                    { repoFullName: { contains: q, mode: "insensitive" } },
                    { targetRoleTier: { contains: q, mode: "insensitive" } },
                    { verdictLabel: { contains: q, mode: "insensitive" } },
                  ],
                }
              : {}),
          },
          take: 4,
          orderBy: { updatedAt: "desc" },
        }),
        prisma.jobSignalDecode.findMany({
          where: {
            userId,
            ...(q
              ? {
                  OR: [
                    { company: { contains: q, mode: "insensitive" } },
                    { position: { contains: q, mode: "insensitive" } },
                    { inferredRealLevel: { contains: q, mode: "insensitive" } },
                  ],
                }
              : {}),
          },
          take: 4,
          orderBy: { updatedAt: "desc" },
        }),
        prisma.incidentPostMortemSim.findMany({
          where: {
            userId,
            ...(q
              ? {
                  OR: [
                    { title: { contains: q, mode: "insensitive" } },
                    { severity: { contains: q, mode: "insensitive" } },
                    { domainTag: { contains: q, mode: "insensitive" } },
                  ],
                }
              : {}),
          },
          take: 4,
          orderBy: { updatedAt: "desc" },
        }),
        prisma.technicalPostDraft.findMany({
          where: {
            userId,
            ...(q
              ? {
                  OR: [
                    { title: { contains: q, mode: "insensitive" } },
                    { angle: { contains: q, mode: "insensitive" } },
                    { audienceBar: { contains: q, mode: "insensitive" } },
                  ],
                }
              : {}),
          },
          take: 4,
          orderBy: { updatedAt: "desc" },
        }),
        prisma.hiringCommitteeSim.findMany({
          where: {
            userId,
            ...(q
              ? {
                  OR: [
                    { companyTarget: { contains: q, mode: "insensitive" } },
                    { roleTarget: { contains: q, mode: "insensitive" } },
                    { packetVerdict: { contains: q, mode: "insensitive" } },
                  ],
                }
              : {}),
          },
          take: 4,
          orderBy: { updatedAt: "desc" },
        }),
        prisma.equityWaterfallSim.findMany({
          where: {
            userId,
            ...(q
              ? {
                  OR: [
                    { company: { contains: q, mode: "insensitive" } },
                    { role: { contains: q, mode: "insensitive" } },
                    { grantHeadline: { contains: q, mode: "insensitive" } },
                  ],
                }
              : {}),
          },
          take: 4,
          orderBy: { updatedAt: "desc" },
        }),
        prisma.bragDocEntry.findMany({
          where: {
            userId,
            ...(q
              ? {
                  OR: [
                    { title: { contains: q, mode: "insensitive" } },
                    { companyName: { contains: q, mode: "insensitive" } },
                    { impactCategory: { contains: q, mode: "insensitive" } },
                  ],
                }
              : {}),
          },
          take: 4,
          orderBy: { updatedAt: "desc" },
        }),
        prisma.architectureRfcReview.findMany({
          where: {
            userId,
            ...(q
              ? {
                  OR: [
                    { title: { contains: q, mode: "insensitive" } },
                    { reviewerPersona: { contains: q, mode: "insensitive" } },
                    { approvalVerdict: { contains: q, mode: "insensitive" } },
                  ],
                }
              : {}),
          },
          take: 4,
          orderBy: { updatedAt: "desc" },
        }),
        prisma.narrativeShield.findMany({
          where: {
            userId,
            ...(q
              ? {
                  OR: [
                    { title: { contains: q, mode: "insensitive" } },
                    { targetRole: { contains: q, mode: "insensitive" } },
                    { scenarioType: { contains: q, mode: "insensitive" } },
                  ],
                }
              : {}),
          },
          take: 4,
          orderBy: { updatedAt: "desc" },
        }),
      ]);

    const applicationResults: SearchResultItem[] = applications.map((app) => ({
      id: `app-${app.id}`,
      title: `${app.job.position} • ${app.job.company}`,
      subtitle: `Stage: ${app.status} • Location: ${app.job.location || "Remote"}`,
      badge: app.status,
      url: `/applications/${app.id}`,
      category: "applications",
    }));

    const tailoredResults: SearchResultItem[] = tailoredResumes.map((tr) => ({
      id: `tailored-${tr.id}`,
      title: `Tailored: ${tr.targetRole}`,
      subtitle: `${tr.targetCompany} • ${tr.matchScoreEstimate ? `${tr.matchScoreEstimate}% ATS Fit` : "ATS Optimized"}`,
      badge: "Tailored PDF",
      url: `/resumes/tailor/${tr.id}`,
      category: "resumes",
    }));

    const jobResults: SearchResultItem[] = jobs.map((job) => ({
      id: `job-${job.id}`,
      title: job.position,
      subtitle: `${job.company}${job.location ? ` • ${job.location}` : ""}`,
      badge: "Saved Job",
      url: `/jobs`,
      category: "jobs",
    }));

    const resumeResults: SearchResultItem[] = resumes.map((res) => ({
      id: `resume-${res.id}`,
      title: res.name,
      subtitle: res.targetRole ? `Target: ${res.targetRole}` : "Primary Master Resume",
      badge: res.analysis?.overallScore
        ? `${res.analysis.overallScore}% ATS`
        : res.resumeType || "Resume",
      url: `/resumes`,
      category: "resumes",
    }));

    const interviewResults: SearchResultItem[] = interviewSessions.map((session) => ({
      id: `interview-${session.id}`,
      title: `${session.role} Mock Interview`,
      subtitle: `${session.difficulty} level simulation`,
      badge: session.overallScore ? `${session.overallScore}/10` : "Practice",
      url: `/coach`,
      category: "interviews",
    }));

    const offerResults: SearchResultItem[] = jobOffers.map((o) => ({
      id: `offer-${o.id}`,
      title: `${o.company} Offer — $${(o.annualTC / 1000).toFixed(0)}k Year 1 TC`,
      subtitle: `${o.role} • Status: ${o.status}`,
      badge: "Offer",
      url: `/offers`,
      category: "applications",
    }));

    const debriefResults: SearchResultItem[] = interviewDebriefs.map((d) => ({
      id: `debrief-${d.id}`,
      title: `${d.company} — ${d.roundName} Debrief`,
      subtitle: `${d.role} • Score: ${d.overallScore || "—"}/100 • Status: ${d.status}`,
      badge: "Debrief",
      url: d.applicationId ? `/applications/${d.applicationId}` : `/applications`,
      category: "interviews",
    }));

    const networkResults: SearchResultItem[] = networkContacts.map((c) => ({
      id: `network-${c.id}`,
      title: `${c.name} — ${c.company}`,
      subtitle: `${c.role} • Warmth: ${c.warmthScore}/5 • Stage: ${c.status}`,
      badge: "Referral",
      url: `/network?company=${encodeURIComponent(c.company)}`,
      category: "actions",
    }));

    const essayResults: SearchResultItem[] = applicationEssays.map((e) => ({
      id: `essay-${e.id}`,
      title: `${e.company} — ${e.category.replace("_", " ")} Draft`,
      subtitle: `${e.question.slice(0, 65)}... (${e.wordCount}w)`,
      badge: "Essay",
      url: e.applicationId ? `/applications/${e.applicationId}` : `/applications`,
      category: "applications",
    }));

    const taskResults: SearchResultItem[] = careerTasks.map((t) => ({
      id: `task-${t.id}`,
      title: t.title,
      subtitle: `${t.priority} Priority • ${t.category.replace("_", " ")}`,
      badge: "Task",
      url: t.actionUrl || "/dashboard",
      category: "actions",
    }));

    const referenceResults: SearchResultItem[] = referenceContacts.map((r) => ({
      id: `ref-${r.id}`,
      title: `Referee: ${r.name} (${r.company})`,
      subtitle: `${r.role} • ${r.status.replace("_", " ")}`,
      badge: "Reference",
      url: `/references`,
      category: "actions",
    }));

    const warRoomResults: SearchResultItem[] = warRooms.map((w) => ({
      id: `warroom-${w.id}`,
      title: `War Room: ${w.company} (${w.roundType.replace("_", " ")})`,
      subtitle: `${w.role} • Printable 1-Screen Cheat Sheet`,
      badge: "War Room",
      url: w.applicationId ? `/applications/${w.applicationId}` : `/applications`,
      category: "interviews",
    }));

    const postMortemResults: SearchResultItem[] = rejectionPostMortems.map((pm) => ({
      id: `pm-${pm.id}`,
      title: `Post-Mortem: ${pm.company} (${pm.stageReached.replace(/_/g, " ")})`,
      subtitle: `${pm.role} • Status: ${pm.status}`,
      badge: "Recovery",
      url: pm.applicationId ? `/applications/${pm.applicationId}` : `/applications`,
      category: "applications",
    }));

    const onboardingResults: SearchResultItem[] = onboardingPlans.map((op) => ({
      id: `onboard-${op.id}`,
      title: `30-60-90 Plan: ${op.company}`,
      subtitle: `${op.role} • Track: ${op.focusTrack.replace(/_/g, " ")}`,
      badge: "90-Day Plan",
      url: `/onboarding`,
      category: "actions",
    }));

    const storyResults: SearchResultItem[] = behavioralStories.map((st) => ({
      id: `story-${st.id}`,
      title: `STAR Story: ${st.title}`,
      subtitle: `${st.competency.replace(/_/g, " ")}${st.quantifiedMetric ? ` • ${st.quantifiedMetric}` : ""}`,
      badge: st.staffLevelScore ? `${st.staffLevelScore}/100` : "STAR",
      url: `/coach/stories`,
      category: "interviews",
    }));

    const loopResults: SearchResultItem[] = interviewLoops.map((lp) => ({
      id: `loop-${lp.id}`,
      title: `Interview Loop: ${lp.company}`,
      subtitle: `${lp.role} • ${lp.loopStage.replace(/_/g, " ")}`,
      badge: "Panel Loop",
      url: `/coach/loop`,
      category: "interviews",
    }));

    const caseStudyResults: SearchResultItem[] = caseStudies.map((cs) => ({
      id: `study-${cs.id}`,
      title: `Case Study: ${cs.title}`,
      subtitle: `${cs.domainTag.replace(/_/g, " ")}${cs.headlineMetric ? ` • ${cs.headlineMetric}` : ""}`,
      badge: cs.isPublished ? "Published" : "Draft RFC",
      url: `/studies`,
      category: "actions",
    }));

    const drillResults: SearchResultItem[] = technicalDrills.map((dr) => ({
      id: `drill-${dr.id}`,
      title: `Tech Drill: ${dr.title}`,
      subtitle: `${dr.category.replace(/_/g, " ")} (${dr.difficulty})${typeof dr.score === "number" ? ` • Score: ${dr.score}/100` : ""}`,
      badge: typeof dr.score === "number" ? `${dr.score}/100` : "Drill",
      url: `/coach/drills`,
      category: "interviews",
    }));

    const pitchResults: SearchResultItem[] = screenPitches.map((sp) => ({
      id: `pitch-${sp.id}`,
      title: `Screen Kit: ${sp.companyContext}`,
      subtitle: `${sp.roleTarget} • ${sp.pitchPersona.replace(/_/g, " ")}`,
      badge: "Pitch Kit",
      url: `/coach/pitches`,
      category: "interviews",
    }));

    const offerCompareResults: SearchResultItem[] = offerComparisons.map((oc) => ({
      id: `cmp-${oc.id}`,
      title: `Offer Matrix: ${oc.title}`,
      subtitle: `Weighted Decision Matrix & 4-Yr Equity Risk Scenarios`,
      badge: "Compare",
      url: `/offers/compare`,
      category: "actions",
    }));

    const radarResults: SearchResultItem[] = targetCompanies.map((tc) => ({
      id: `radar-${tc.id}`,
      title: `Radar Target: ${tc.company}`,
      subtitle: `${tc.targetRole} • ${tc.windowStatus.replace(/_/g, " ")}`,
      badge: tc.tier.split("_")[1] || "Radar",
      url: `/radar`,
      category: "jobs",
    }));

    const sprintResults: SearchResultItem[] = searchSprints.map((sp) => ({
      id: `sprint-${sp.id}`,
      title: `Search Sprint: ${sp.weekLabel}`,
      subtitle: `${sp.focusTheme.replace(/_/g, " ")} • Status: ${sp.status}`,
      badge: sp.status,
      url: `/sprints`,
      category: "actions",
    }));

    const levelingResults: SearchResultItem[] = levelingAudits.map((la) => ({
      id: `level-${la.id}`,
      title: `Level Audit: ${la.targetLevel.replace(/_/g, " ")}`,
      subtitle: `${la.calibratedLevel} • Readiness: ${la.readinessScore}/100`,
      badge: `${la.readinessScore}/100`,
      url: `/leveling`,
      category: "actions",
    }));

    const diligenceResults: SearchResultItem[] = companyDiligences.map((cd) => ({
      id: `dil-${cd.id}`,
      title: `Org Diligence: ${cd.company}`,
      subtitle: `${cd.role} • ${cd.verdictLabel}`,
      badge: `${cd.healthScore}/100`,
      url: `/coach/diligence`,
      category: "interviews",
    }));

    const contractResults: SearchResultItem[] = contractAudits.map((ca) => ({
      id: `contract-${ca.id}`,
      title: `Contract Audit: ${ca.company}`,
      subtitle: `${ca.role} (${ca.equityVehicle}) • ${ca.verdictLabel}`,
      badge: `${ca.safetyScore}/100`,
      url: `/offers/contracts`,
      category: "actions",
    }));

    const eyeScanResults: SearchResultItem[] = resumeEyeScans.map((es) => ({
      id: `eyescan-${es.id}`,
      title: `6s Eye-Scan: ${es.targetRoleTrack.replace(/_/g, " ")}`,
      subtitle: `${es.firstImpressionVerdict}${es.companyTarget ? ` • ${es.companyTarget}` : ""}`,
      badge: `${es.scanScore}/100`,
      url: `/resumes/audit`,
      category: "resumes",
    }));

    const outreachAuditResults: SearchResultItem[] = outreachAudits.map((oa) => ({
      id: `outreach-${oa.id}`,
      title: `Outreach Audit: ${oa.companyTarget || oa.recipientRole}`,
      subtitle: `${oa.channel.replace(/_/g, " ")} -> ${oa.recipientRole}`,
      badge: `${oa.replyProbabilityScore}%`,
      url: `/network/auditor`,
      category: "actions",
    }));

    const capacityEstimateResults: SearchResultItem[] = capacityEstimates.map((ce) => ({
      id: `capacity-${ce.id}`,
      title: `Capacity Model: ${ce.systemName}`,
      subtitle: `${ce.archetype.replace(/_/g, " ")}${ce.companyTarget ? ` • ${ce.companyTarget}` : ""}`,
      badge: `${ce.dauCount.toLocaleString()} DAU`,
      url: `/architect/estimator`,
      category: "interviews",
    }));

    const transitionKitResults: SearchResultItem[] = transitionKits.map((tk) => ({
      id: `transition-${tk.id}`,
      title: `Transition Kit: ${tk.acceptedCompany}`,
      subtitle: `${tk.acceptedRole}${tk.currentCompany ? ` • Exit: ${tk.currentCompany}` : ""}`,
      badge: `${tk.noticeDays}d Notice`,
      url: `/offers/transition`,
      category: "actions",
    }));

    const operatingManualResults: SearchResultItem[] = operatingManuals.map((om) => ({
      id: `manual-${om.id}`,
      title: `Operating Manual: ${om.title}`,
      subtitle: `${om.personaTrack.replace(/_/g, " ")}`,
      badge: om.isPublished ? "Published" : "Draft",
      url: `/brand/manual`,
      category: "actions",
    }));

    const codeReviewSimResults: SearchResultItem[] = codeReviewSims.map((cr) => ({
      id: `codereview-${cr.id}`,
      title: `PR Review: ${cr.title}`,
      subtitle: `${cr.domainTag.replace(/_/g, " ")} (${cr.difficulty})`,
      badge: typeof cr.score === "number" ? `${cr.score}/100` : cr.status,
      url: `/coach/reviews`,
      category: "interviews",
    }));

    const githubRepoAuditResults: SearchResultItem[] = githubRepoAudits.map((ga) => ({
      id: `github-${ga.id}`,
      title: `Repo Audit: ${ga.repoFullName}`,
      subtitle: `${ga.targetRoleTier.replace(/_/g, " ")} • ${ga.verdictLabel}`,
      badge: `${ga.signalScore}/100`,
      url: `/profile/github-audit`,
      category: "actions",
    }));

    const jobSignalDecodeResults: SearchResultItem[] = jobSignalDecodes.map((jd) => ({
      id: `jddecode-${jd.id}`,
      title: `JD Decode: ${jd.company}`,
      subtitle: `${jd.position} • ${jd.inferredRealLevel}`,
      badge: `${jd.clarityScore}/100`,
      url: `/jobs/decoder`,
      category: "jobs",
    }));

    const incidentPostMortemResults: SearchResultItem[] = incidentPostMortemSims.map((im) => ({
      id: `incidentpm-${im.id}`,
      title: `SEV RCA: ${im.title}`,
      subtitle: `${im.severity} • ${im.domainTag.replace(/_/g, " ")}`,
      badge: typeof im.score === "number" ? `${im.score}/100` : im.status,
      url: `/coach/postmortem`,
      category: "interviews",
    }));

    const technicalPostDraftResults: SearchResultItem[] = technicalPostDrafts.map((tp) => ({
      id: `techpost-${tp.id}`,
      title: `Post Bundle: ${tp.title}`,
      subtitle: `${tp.angle.replace(/_/g, " ")} • ${tp.audienceBar.replace(/_/g, " ")}`,
      badge: "Content",
      url: `/brand/content`,
      category: "actions",
    }));

    const hiringCommitteeSimResults: SearchResultItem[] = hiringCommitteeSims.map((hc) => ({
      id: `committee-${hc.id}`,
      title: `Committee: ${hc.companyTarget}`,
      subtitle: `${hc.roleTarget} • ${hc.packetVerdict.replace(/_/g, " ")}`,
      badge: `${hc.confidenceScore}%`,
      url: `/coach/hiring-committee`,
      category: "interviews",
    }));

    const equityWaterfallSimResults: SearchResultItem[] = equityWaterfallSims.map((eq) => ({
      id: `equity-${eq.id}`,
      title: `Equity Model: ${eq.company}`,
      subtitle: `${eq.grantHeadline} • ${eq.verdictLabel.replace(/_/g, " ")}`,
      badge: `$${Math.round(eq.expectedNetValue / 1000)}k Net`,
      url: `/offers/equity`,
      category: "applications",
    }));

    const bragDocEntryResults: SearchResultItem[] = bragDocEntries.map((bd) => ({
      id: `brag-${bd.id}`,
      title: `Brag Win: ${bd.title}`,
      subtitle: `${bd.companyName} (${bd.quarterLabel}) • ${bd.scopeTier.replace(/_/g, " ")}`,
      badge: `${bd.impactScore}/100`,
      url: `/profile/brag-doc`,
      category: "actions",
    }));

    const rfcReviewResults: SearchResultItem[] = architectureRfcReviews.map((rfc) => ({
      id: `rfc-${rfc.id}`,
      title: `RFC Review: ${rfc.title}`,
      subtitle: `${rfc.reviewerPersona.replace(/_/g, " ")} • ${rfc.approvalVerdict.replace(/_/g, " ")}`,
      badge: `${rfc.rigorScore}/100`,
      url: `/architect/rfc-critic`,
      category: "interviews",
    }));

    const narrativeShieldResults: SearchResultItem[] = narrativeShields.map((ns) => ({
      id: `shield-${ns.id}`,
      title: `Shield: ${ns.title}`,
      subtitle: `${ns.scenarioType.replace(/_/g, " ")} • ${ns.riskLevel.replace(/_/g, " ")}`,
      badge: `${ns.shieldScore}/100`,
      url: `/coach/narrative-shield`,
      category: "interviews",
    }));

    const publicPortfolioUrl = profile?.username
      ? `https://careerpilot.app/p/${profile.username}`
      : null;

    const matchedQuestions: SearchResultItem[] = q
      ? QUESTION_BANK.filter(
          (item) =>
            item.question.toLowerCase().includes(q) ||
            item.company.toLowerCase().includes(q) ||
            item.role.toLowerCase().includes(q) ||
            item.tags.some((t) => t.toLowerCase().includes(q))
        )
          .slice(0, 3)
          .map((qb) => ({
            id: `qb-${qb.id}`,
            title: `[${qb.company}] ${qb.question.slice(0, 60)}...`,
            subtitle: `${qb.role} • ${qb.category} (${qb.difficulty})`,
            badge: qb.company,
            url: `/coach/questions`,
            category: "interviews",
          }))
      : [];

    return {
      success: true,
      publicPortfolioUrl,
      results: [
        ...matchedActions,
        ...taskResults,
        ...applicationResults,
        ...referenceResults,
        ...onboardingResults,
        ...warRoomResults,
        ...postMortemResults,
        ...essayResults,
        ...networkResults,
        ...debriefResults,
        ...offerResults,
        ...tailoredResults,
        ...jobResults,
        ...resumeResults,
        ...matchedQuestions,
        ...storyResults,
        ...loopResults,
        ...caseStudyResults,
        ...drillResults,
        ...pitchResults,
        ...offerCompareResults,
        ...radarResults,
        ...sprintResults,
        ...levelingResults,
        ...diligenceResults,
        ...contractResults,
        ...eyeScanResults,
        ...outreachAuditResults,
        ...capacityEstimateResults,
        ...transitionKitResults,
        ...operatingManualResults,
        ...codeReviewSimResults,
        ...githubRepoAuditResults,
        ...jobSignalDecodeResults,
        ...incidentPostMortemResults,
        ...technicalPostDraftResults,
        ...hiringCommitteeSimResults,
        ...equityWaterfallSimResults,
        ...bragDocEntryResults,
        ...rfcReviewResults,
        ...narrativeShieldResults,
        ...interviewResults,
        ...matchedPages,
      ],
    };
  } catch (error) {
    console.error("Global search error:", error);
    return { success: false, results: [] };
  }
}
