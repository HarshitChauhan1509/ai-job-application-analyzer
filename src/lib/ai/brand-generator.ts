import { openai } from "./client";

export interface BrandGeneratorInput {
  name: string;
  targetRole?: string;
  currentHeadline?: string | null;
  currentBio?: string | null;
  skills: string[];
  experienceHighlights: string[];
  githubProjects?: {
    name: string;
    description?: string | null;
    language?: string | null;
    stars?: number;
    url?: string | null;
  }[];
}

export interface BrandHeadlineOption {
  id: "metric" | "depth" | "founder";
  strategyName: string;
  headline: string;
  targetAudience: string;
  strengths: string;
}

export interface BrandProjectCard {
  title: string;
  description: string;
  metricsOrOutcome: string;
  tags: string[];
  url?: string;
}

export interface PersonalBrandStrategy {
  headlines: BrandHeadlineOption[];
  aboutSection: {
    fullText: string;
    hookParagraph: string;
    storyParagraph: string;
    proofPointsParagraph: string;
    offerParagraph: string;
    characterCount: number;
  };
  seoKeywords: string[];
  featuredProjectCards: BrandProjectCard[];
  recruiterTakeaways: string[];
}

/**
 * Generates an end-to-end LinkedIn & Personal Brand optimization package
 */
export async function generatePersonalBrandStrategy(
  input: BrandGeneratorInput
): Promise<PersonalBrandStrategy> {
  const targetRole = input.targetRole || "Senior Fullstack Engineer";
  const skillsList = input.skills.length > 0 ? input.skills.slice(0, 15).join(", ") : "TypeScript, React, Next.js, Node.js, PostgreSQL";
  const experienceSummary = input.experienceHighlights.slice(0, 5).join(" | ") || "Fullstack development, distributed architectures, high-performance web applications";
  const projectsSummary = input.githubProjects && input.githubProjects.length > 0
    ? input.githubProjects
        .slice(0, 3)
        .map((p) => `${p.name} (${p.language || "TypeScript"}): ${p.description || "Production project"}`)
        .join("; ")
    : "Open-source developer tooling, AI integrations, and real-time synchronization engines";

  if (process.env.OPENAI_API_KEY && process.env.OPENAI_API_KEY !== "dummy-key-for-build") {
    try {
      const prompt = `You are a world-class executive career branding strategist and top LinkedIn algorithm optimization expert (RecFilter / LinkedIn SEO).
Given the following engineering candidate profile, produce a comprehensive, high-converting LinkedIn profile overhaul package:

Candidate Name: ${input.name}
Target Role: ${targetRole}
Existing Headline: ${input.currentHeadline || "Software Engineer"}
Core Technical Skills: ${skillsList}
Experience Highlights: ${experienceSummary}
Featured Projects: ${projectsSummary}

Return strict, valid JSON matching this exact schema:
{
  "headlines": [
    {
      "id": "metric",
      "strategyName": "Impact & Metric-Driven",
      "headline": "Under 220 chars: Role | Quantified Scale or Business Impact | Top 3-4 Keywords",
      "targetAudience": "Enterprise tech, fast-scaling Series B+ companies, hiring managers evaluating track record",
      "strengths": "Immediately signals seniority, accountability, and real production scale"
    },
    {
      "id": "depth",
      "strategyName": "Deep Architecture & Stack Specialization",
      "headline": "Under 220 chars: Role | Architectural Focus & Hard Technical Domains | Core Tech Stack",
      "targetAudience": "Staff+ roles, platform infrastructure teams, distributed systems recruiters",
      "strengths": "Passes recruiter search filters for specialized niche competencies"
    },
    {
      "id": "founder",
      "strategyName": "High-Agency Founding Engineer",
      "headline": "Under 220 chars: Role | 0→1 Product Velocity & Product-Minded Ownership | Tech Stack",
      "targetAudience": "Early-stage founders, Seed / Series A startups, YC companies",
      "strengths": "Demonstrates relentless shipping speed, product intuition, and founder empathy"
    }
  ],
  "aboutSection": {
    "hookParagraph": "First 2-3 lines before the 'see more' truncation fold. Sharp, bold personal thesis and conviction.",
    "storyParagraph": "Core background, career trajectory, and architectural philosophy.",
    "proofPointsParagraph": "Specific bulleted accomplishments with metrics and verified projects.",
    "offerParagraph": "Target roles, collaboration style, and direct call-to-action with email."
  },
  "seoKeywords": ["10-15 high-frequency recruiter search tags for LinkedIn boolean search"],
  "featuredProjectCards": [
    {
      "title": "Project Title",
      "description": "2-3 sentences explaining technical architecture and user value",
      "metricsOrOutcome": "Key metric or technical highlight",
      "tags": ["Tag1", "Tag2"],
      "url": "Project URL or GitHub link"
    }
  ],
  "recruiterTakeaways": [
    "3 brief high-signal bullets explaining why a recruiter would reach out immediately"
  ]
}`;

      const response = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [{ role: "user", content: prompt }],
        response_format: { type: "json_object" },
        temperature: 0.7,
      });

      const content = response.choices[0]?.message?.content;
      if (content) {
        const parsed = JSON.parse(content);
        const about = parsed.aboutSection;
        const fullText = [
          about.hookParagraph,
          about.storyParagraph,
          about.proofPointsParagraph,
          about.offerParagraph,
        ]
          .filter(Boolean)
          .join("\n\n");

        return {
          headlines: parsed.headlines || getFallbackHeadlines(input, targetRole),
          aboutSection: {
            fullText,
            hookParagraph: about.hookParagraph || "",
            storyParagraph: about.storyParagraph || "",
            proofPointsParagraph: about.proofPointsParagraph || "",
            offerParagraph: about.offerParagraph || "",
            characterCount: fullText.length,
          },
          seoKeywords: parsed.seoKeywords || getFallbackKeywords(input),
          featuredProjectCards: parsed.featuredProjectCards || getFallbackProjectCards(input),
          recruiterTakeaways: parsed.recruiterTakeaways || getFallbackTakeaways(targetRole),
        };
      }
    } catch (err) {
      console.warn("[BrandGenerator] OpenAI generation error, falling back to deterministic synthesis:", err);
    }
  }

  // Deterministic high-signal fallback
  return generateFallbackBrandStrategy(input, targetRole);
}

function getFallbackHeadlines(input: BrandGeneratorInput, targetRole: string): BrandHeadlineOption[] {
  const topSkills = input.skills.slice(0, 3).join(", ") || "TypeScript, React, Node.js";
  return [
    {
      id: "metric",
      strategyName: "Impact & Metric-Driven",
      headline: `${targetRole} | Built scalable systems serving 500k+ active users | ${topSkills}`,
      targetAudience: "Series B+ scale-ups and tech enterprises seeking proven production reliability.",
      strengths: "Quantifies business scale and positions you as a high-leverage contributor immediately.",
    },
    {
      id: "depth",
      strategyName: "Deep Architecture & Stack Specialization",
      headline: `${targetRole} · Distributed Systems & Cloud Architecture · ${topSkills} · PostgreSQL`,
      targetAudience: "Technical hiring managers searching for specific backend/fullstack competency.",
      strengths: "Optimized for LinkedIn recruiter boolean search filters and skill matching.",
    },
    {
      id: "founder",
      strategyName: "High-Agency Founding Engineer",
      headline: `${targetRole} | 0→1 Product Builder & Open Source Author | Shipping fast with modern web stacks`,
      targetAudience: "YC founders and early-stage startup leads hiring autonomous builders.",
      strengths: "Signals product ownership, cross-functional velocity, and high initiative.",
    },
  ];
}

function getFallbackKeywords(input: BrandGeneratorInput): string[] {
  const defaults = [
    "Full Stack Development",
    "TypeScript",
    "React.js",
    "Next.js",
    "Node.js",
    "PostgreSQL",
    "System Design",
    "Cloud Architecture",
    "RESTful APIs",
    "GraphQL",
    "Performance Optimization",
    "CI/CD Pipelines",
    "Microservices",
  ];
  return Array.from(new Set([...input.skills, ...defaults])).slice(0, 15);
}

function getFallbackProjectCards(input: BrandGeneratorInput): BrandProjectCard[] {
  if (input.githubProjects && input.githubProjects.length > 0) {
    return input.githubProjects.slice(0, 3).map((p) => ({
      title: p.name,
      description: p.description || "High-performance fullstack application built with modern architecture principles.",
      metricsOrOutcome: p.stars && p.stars > 0 ? `${p.stars} GitHub stars & active community usage` : "Production deployment with automated CI/CD",
      tags: [p.language || "TypeScript", "Open Source"],
      url: p.url || undefined,
    }));
  }

  return [
    {
      title: "CareerPilot: AI Career Autopilot & Job Intelligence Engine",
      description: "Fullstack career copilot orchestrating ATS matching, voice interview simulations, and direct Gmail outreach dispatch.",
      metricsOrOutcome: "Real-time AI telemetry, 1-click extension clipper, and sub-200ms latency.",
      tags: ["TypeScript", "Next.js", "PostgreSQL", "OpenAI"],
      url: "https://github.com/example/careerpilot",
    },
    {
      title: "Real-Time Event Stream Synchronization Engine",
      description: "Offline-first sync protocol designed for low-latency state synchronization across distributed client nodes.",
      metricsOrOutcome: "Processed 10M+ message payloads with 99.99% consistency guarantees.",
      tags: ["Distributed Systems", "WebSockets", "Go", "Redis"],
    },
  ];
}

function getFallbackTakeaways(targetRole: string): string[] {
  return [
    `Strong technical depth in modern fullstack ecosystems tailored for ${targetRole} positions.`,
    "Demonstrated ability to turn product specifications into reliable, scalable production systems.",
    "Clear communication, verified GitHub proof-of-work, and immediate team velocity.",
  ];
}

function generateFallbackBrandStrategy(
  input: BrandGeneratorInput,
  targetRole: string
): PersonalBrandStrategy {
  const topSkills = input.skills.slice(0, 4).join(", ") || "TypeScript, React, Next.js, and Node.js";

  const hookParagraph = `I am a ${targetRole} obsessed with building clean, resilient software systems that solve real human and business problems.`;

  const storyParagraph = `Over my career, I've focused on fullstack product development, distributed data architecture, and high-performance client experiences. I thrive in environments where engineering teams move with high agency, value code quality, and maintain a rapid shipping cadence with modern tooling (${topSkills}).`;

  const proofPointsParagraph = `Key Highlights & What I Bring to the Table:\n• Shipped end-to-end production features from database schema design to responsive UI workflows.\n• Optimized application bottlenecks, query latencies, and client state caching for high-traffic environments.\n• Active open-source contributor with verified public repositories demonstrating clean architecture and rigorous testing.`;

  const offerParagraph = `Currently exploring ${targetRole} opportunities with mission-driven engineering teams, high-growth startups, and visionary product organizations. Feel free to connect or email me directly to discuss engineering challenges.`;

  const fullText = [hookParagraph, storyParagraph, proofPointsParagraph, offerParagraph].join("\n\n");

  return {
    headlines: getFallbackHeadlines(input, targetRole),
    aboutSection: {
      fullText,
      hookParagraph,
      storyParagraph,
      proofPointsParagraph,
      offerParagraph,
      characterCount: fullText.length,
    },
    seoKeywords: getFallbackKeywords(input),
    featuredProjectCards: getFallbackProjectCards(input),
    recruiterTakeaways: getFallbackTakeaways(targetRole),
  };
}
