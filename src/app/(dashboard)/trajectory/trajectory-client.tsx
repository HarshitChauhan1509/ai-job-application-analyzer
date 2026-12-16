"use client";

import React, { useState, useTransition } from "react";
import Link from "next/link";
import {
  TrendingUp,
  Milestone,
  Cpu,
  Rocket,
  Sparkles,
  Users,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  ExternalLink,
  BookOpen,
  Layers,
  Loader2,
  Compass,
  Calendar,
  DollarSign,
  Check,
  ShieldCheck,
  Code2,
  Briefcase,
  Zap,
  Award,
} from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { LowCreditsModal } from "@/components/credits/low-credits-modal";
import {
  CareerArchetype,
  TrajectoryAnalysisResult,
  ARCHETYPE_CONFIG,
  TRAJECTORY_PRESETS,
} from "@/lib/ai/trajectory-generator";
import { generateCareerTrajectoryAction } from "@/app/actions/trajectory";

interface TrajectoryClientProps {
  initialTrajectory: TrajectoryAnalysisResult | null;
  savedRecord: {
    id: string;
    targetRole: string;
    targetArchetype: string;
    currentLevel: string;
    updatedAt: Date;
  } | null;
  initialCreditBalance: number;
  profileSummary?: {
    headline?: string | null;
    bio?: string | null;
    skills?: string[];
  };
}

export function TrajectoryClient({
  initialTrajectory,
  savedRecord,
  initialCreditBalance,
  profileSummary,
}: TrajectoryClientProps) {
  const { toast } = useToast();
  const [isGenerating, startGenerateTransition] = useTransition();

  const [activeArchetype, setActiveArchetype] = useState<CareerArchetype>(
    (savedRecord?.targetArchetype as CareerArchetype) || "STAFF_SYSTEMS_ARCHITECT"
  );
  const [trajectory, setTrajectory] = useState<TrajectoryAnalysisResult>(
    initialTrajectory || TRAJECTORY_PRESETS.STAFF_SYSTEMS_ARCHITECT
  );
  const [creditBalance, setCreditBalance] = useState<number>(initialCreditBalance);
  const [lowCreditsOpen, setLowCreditsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<string>("roadmap");

  // Handle switching archetype preview instantly
  const handleSelectArchetype = (archetype: CareerArchetype) => {
    setActiveArchetype(archetype);
    if (TRAJECTORY_PRESETS[archetype]) {
      setTrajectory(TRAJECTORY_PRESETS[archetype]);
    }
  };

  // Handle AI synthesis with credit deduction
  const handleSynthesizePersonalized = () => {
    startGenerateTransition(async () => {
      const res = await generateCareerTrajectoryAction(activeArchetype);
      if (!res.success) {
        if (res.lowCredits) {
          setLowCreditsOpen(true);
        } else {
          toast({
            title: "Generation failed",
            description: res.error || "Could not synthesize career roadmap",
            variant: "destructive",
          });
        }
        return;
      }

      if (res.trajectory) {
        setTrajectory(res.trajectory);
        if (res.creditBalance !== undefined) setCreditBalance(res.creditBalance);
        toast({
          title: "Career Roadmap Synthesized!",
          description: `Personalized 4-quarter roadmap generated for ${res.trajectory.candidateSummary.targetRole}.`,
        });
      }
    });
  };

  const getArchetypeIcon = (archetype: CareerArchetype) => {
    switch (archetype) {
      case "STAFF_SYSTEMS_ARCHITECT":
        return <Cpu className="h-5 w-5 text-indigo-500" />;
      case "FOUNDING_FULLSTACK_ENGINEER":
        return <Rocket className="h-5 w-5 text-amber-500" />;
      case "AI_PLATFORM_ENGINEER":
        return <Sparkles className="h-5 w-5 text-purple-500" />;
      case "ENGINEERING_MANAGER_LEAD":
        return <Users className="h-5 w-5 text-emerald-500" />;
    }
  };

  const getUrgencyBadge = (urgency: string) => {
    switch (urgency) {
      case "HIGH":
        return <Badge variant="destructive" className="text-[10px] py-0 px-1.5 font-bold">HIGH GAP</Badge>;
      case "MEDIUM":
        return <Badge variant="outline" className="text-[10px] py-0 px-1.5 border-amber-500/40 text-amber-600 dark:text-amber-400 font-bold">MEDIUM</Badge>;
      default:
        return <Badge variant="secondary" className="text-[10px] py-0 px-1.5 font-medium">LOW</Badge>;
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Top Hero Banner */}
      <div className="rounded-2xl border border-primary/20 bg-gradient-to-r from-primary/10 via-background to-indigo-500/10 p-6 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <Badge className="bg-primary/20 text-primary border-primary/30 text-xs font-semibold gap-1.5">
              <Milestone size={13} />
              Career Strategy Studio
            </Badge>
            <span className="text-xs text-muted-foreground font-medium">
              • 4-Quarter Engineering Milestone Roadmapper
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-foreground tracking-tight">
            Level Up from Senior to Staff+
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground max-w-2xl leading-relaxed">
            Deconstruct your exact technical blind spots, model your market compensation trajectory ($350k–$550k), and execute a 4-quarter proof-of-work project roadmap.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 shrink-0">
          <div className="text-left sm:text-right">
            <span className="text-[11px] text-muted-foreground">Available Credits</span>
            <p className="text-sm font-bold text-foreground flex items-center sm:justify-end gap-1">
              <Zap size={13} className="text-amber-500 fill-amber-500" /> {creditBalance} credits
            </p>
          </div>
          <Button
            onClick={handleSynthesizePersonalized}
            disabled={isGenerating}
            className="gap-2 bg-primary text-primary-foreground font-semibold text-xs h-10 shadow-sm"
          >
            {isGenerating ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Synthesizing Custom Plan...</span>
              </>
            ) : (
              <>
                <Sparkles size={14} />
                <span>Synthesize Personalized Roadmap (2 Credits)</span>
              </>
            )}
          </Button>
          <Link href="/leveling">
            <Button variant="outline" className="gap-2 text-xs h-10 border-amber-500/30 text-amber-600 dark:text-amber-400 hover:bg-amber-500/10 font-semibold">
              <Award size={14} />
              <span>Leveling Audit</span>
            </Button>
          </Link>
        </div>
      </div>

      {/* Target Archetype Selector Bar */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Select Target Career Archetype
          </h3>
          <span className="text-[11px] text-muted-foreground">Instant Interactive Preview</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {(Object.keys(ARCHETYPE_CONFIG) as CareerArchetype[]).map((key) => {
            const config = ARCHETYPE_CONFIG[key];
            const isSelected = activeArchetype === key;
            return (
              <div
                key={key}
                onClick={() => handleSelectArchetype(key)}
                className={`p-4 rounded-xl border transition-all cursor-pointer space-y-2 text-left relative overflow-hidden ${
                  isSelected
                    ? "border-primary bg-primary/5 shadow-xs ring-1 ring-primary/40"
                    : "border-border/60 bg-card hover:border-primary/40 hover:bg-muted/20"
                }`}
              >
                {isSelected && (
                  <div className="absolute top-2.5 right-2.5">
                    <CheckCircle2 size={16} className="text-primary fill-primary/20" />
                  </div>
                )}
                <div className="flex items-center gap-2">
                  <div className="h-8 w-8 rounded-lg bg-muted flex items-center justify-center shrink-0">
                    {getArchetypeIcon(key)}
                  </div>
                  <h4 className="text-xs font-bold text-foreground leading-tight">{config.title}</h4>
                </div>
                <p className="text-[11px] text-muted-foreground line-clamp-2 leading-relaxed">
                  {config.subtitle}
                </p>
                <div className="pt-1 flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                    {config.targetComp.split("+")[0]}
                  </span>
                  <Badge variant="outline" className="text-[9px] py-0 px-1">
                    {isSelected ? "Active" : "Preview"}
                  </Badge>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Trajectory Valuation & Readiness Overview Card */}
      <Card className="border-border/60 shadow-xs overflow-hidden">
        <div className="p-5 bg-muted/20 border-b border-border/40 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <span className="text-[11px] text-muted-foreground uppercase font-semibold">
              Current Evaluation ➔ Target Trajectory
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-semibold text-foreground">
                {trajectory.candidateSummary.detectedCurrentLevel}
              </span>
              <ArrowRight size={14} className="text-muted-foreground" />
              <span className="text-base font-extrabold text-primary">
                {trajectory.candidateSummary.targetRole}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="p-2.5 rounded-lg bg-background border border-border/60 text-center min-w-[120px]">
              <span className="text-[10px] text-muted-foreground uppercase font-semibold">Current Comp</span>
              <p className="text-xs font-bold text-foreground mt-0.5">{trajectory.candidateSummary.currentCompEstimate}</p>
            </div>
            <div className="p-2.5 rounded-lg bg-primary/10 border border-primary/20 text-center min-w-[150px]">
              <span className="text-[10px] text-primary uppercase font-bold">Target Comp (P50)</span>
              <p className="text-xs font-extrabold text-primary mt-0.5">{trajectory.candidateSummary.targetCompEstimate}</p>
            </div>
            <div className="p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-center min-w-[100px]">
              <span className="text-[10px] text-emerald-700 dark:text-emerald-300 uppercase font-bold">Upside</span>
              <p className="text-xs font-extrabold text-emerald-600 dark:text-emerald-400 mt-0.5">
                +{trajectory.candidateSummary.growthDeltaPercent}% TC
              </p>
            </div>
            <div className="p-2.5 rounded-lg bg-indigo-500/10 border border-indigo-500/20 text-center min-w-[110px]">
              <span className="text-[10px] text-indigo-700 dark:text-indigo-300 uppercase font-bold">Staff Readiness</span>
              <p className="text-xs font-extrabold text-indigo-600 dark:text-indigo-400 mt-0.5">
                {trajectory.readinessScore}% Match
              </p>
            </div>
          </div>
        </div>

        {/* Core Strengths Bar */}
        <CardContent className="p-4 bg-card space-y-2">
          <div className="flex items-center gap-2">
            <CheckCircle2 size={14} className="text-emerald-500 shrink-0" />
            <span className="text-xs font-bold text-foreground">Core Foundation Strengths:</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2 text-xs text-muted-foreground">
            {trajectory.coreStrengthsIdentified.map((strength, i) => (
              <div key={i} className="p-2.5 rounded-lg bg-muted/30 border border-border/50 text-[11px] leading-relaxed">
                • {strength}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Main Tabs: Roadmap, Skill Gaps, Resources */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList className="grid grid-cols-3 h-10 p-1 bg-muted/60 max-w-xl">
          <TabsTrigger value="roadmap" className="text-xs font-semibold gap-1.5">
            <Calendar size={13} />
            4-Quarter Roadmap
          </TabsTrigger>
          <TabsTrigger value="gaps" className="text-xs font-semibold gap-1.5">
            <AlertCircle size={13} />
            Skill Gap Radar ({trajectory.criticalSkillGaps.length})
          </TabsTrigger>
          <TabsTrigger value="resources" className="text-xs font-semibold gap-1.5">
            <BookOpen size={13} />
            Executive Plan &amp; Specs
          </TabsTrigger>
        </TabsList>

        {/* TAB 1: 4-QUARTER MILESTONE ROADMAP */}
        <TabsContent value="roadmap" className="space-y-4 pt-2">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {trajectory.quarterlyRoadmap.map((q, idx) => (
              <Card key={idx} className="border-border/60 shadow-xs hover:border-primary/40 transition-all flex flex-col justify-between">
                <div>
                  <CardHeader className="pb-3 border-b border-border/40 bg-muted/15">
                    <div className="flex items-center justify-between">
                      <Badge className="bg-primary/10 text-primary border-primary/20 text-xs font-bold">
                        {q.quarter}
                      </Badge>
                      <span className="text-[11px] font-semibold text-muted-foreground">
                        Phase {idx + 1} of 4
                      </span>
                    </div>
                    <CardTitle className="text-sm font-bold text-foreground mt-2">
                      {q.focusTheme}
                    </CardTitle>
                  </CardHeader>

                  <CardContent className="pt-4 space-y-4">
                    {/* Milestones Checklist */}
                    <div className="space-y-2">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        Quarterly Milestones:
                      </span>
                      <ul className="space-y-1.5 text-xs text-muted-foreground">
                        {q.milestones.map((m, mIdx) => (
                          <li key={mIdx} className="flex items-start gap-2 leading-relaxed">
                            <Check size={13} className="text-emerald-500 shrink-0 mt-0.5" />
                            <span>{m}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    {/* Proof-of-Work Project Highlight */}
                    <div className="p-3.5 rounded-xl border border-primary/20 bg-primary/5 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-extrabold uppercase tracking-wider text-primary flex items-center gap-1">
                          <Code2 size={12} /> Proof-of-Work Project
                        </span>
                        <Link
                          href={`/architect?prompt=${encodeURIComponent(
                            q.recommendedProject.title + ": " + q.recommendedProject.description
                          )}&role=${encodeURIComponent(trajectory.candidateSummary.targetRole)}`}
                        >
                          <Button variant="ghost" size="sm" className="h-6 px-1.5 text-[10px] text-primary gap-1">
                            Launch in Architect <ExternalLink size={10} />
                          </Button>
                        </Link>
                      </div>
                      <h5 className="text-xs font-bold text-foreground">
                        {q.recommendedProject.title}
                      </h5>
                      <p className="text-[11px] text-muted-foreground leading-relaxed">
                        {q.recommendedProject.description}
                      </p>
                      <div className="pt-1 flex flex-wrap gap-1">
                        {q.recommendedProject.techStack.map((tech, tIdx) => (
                          <Badge key={tIdx} variant="secondary" className="text-[9px] py-0 px-1.5">
                            {tech}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  </CardContent>
                </div>

                <div className="p-3 bg-muted/20 border-t border-border/40 text-[11px] text-muted-foreground flex flex-wrap gap-2 items-center justify-between">
                  <span className="font-semibold text-foreground">Target Metrics:</span>
                  <div className="flex flex-wrap gap-1.5">
                    {q.keyMetrics.map((metric, kIdx) => (
                      <span key={kIdx} className="inline-flex items-center text-[10px] bg-background px-2 py-0.5 rounded border border-border/60">
                        {metric}
                      </span>
                    ))}
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </TabsContent>

        {/* TAB 2: SKILL GAP RADAR */}
        <TabsContent value="gaps" className="space-y-4 pt-2">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {trajectory.criticalSkillGaps.map((gap, idx) => (
              <Card key={idx} className="border-border/60 shadow-xs hover:border-primary/30 transition-all">
                <CardHeader className="pb-3 border-b border-border/40 bg-muted/10">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="outline" className="text-[10px]">
                      {gap.category}
                    </Badge>
                    {getUrgencyBadge(gap.urgency)}
                  </div>
                  <CardTitle className="text-sm font-bold text-foreground mt-1.5">
                    {gap.skill}
                  </CardTitle>
                </CardHeader>
                <CardContent className="pt-4 space-y-3 text-xs">
                  {/* Current vs Target Mastery */}
                  <div className="flex items-center justify-between p-2 rounded-lg bg-muted/30 border border-border/50 text-[11px]">
                    <div>
                      <span className="text-muted-foreground">Current: </span>
                      <span className="font-semibold text-foreground">{gap.currentMastery}</span>
                    </div>
                    <ArrowRight size={13} className="text-muted-foreground" />
                    <div>
                      <span className="text-muted-foreground">Required Target: </span>
                      <span className="font-bold text-primary">{gap.targetMastery}</span>
                    </div>
                  </div>

                  {/* Impact & Mitigation */}
                  <div className="space-y-1">
                    <span className="font-semibold text-foreground text-[11px]">Evaluation Impact:</span>
                    <p className="text-[11px] text-muted-foreground leading-relaxed">
                      {gap.impactDescription}
                    </p>
                  </div>

                  <div className="p-2.5 rounded-lg bg-emerald-500/5 border border-emerald-500/20 space-y-1">
                    <span className="font-semibold text-emerald-700 dark:text-emerald-300 text-[11px] flex items-center gap-1">
                      <CheckCircle2 size={12} /> Strategic Mitigation:
                    </span>
                    <p className="text-[11px] text-muted-foreground leading-relaxed">
                      {gap.mitigationStrategy}
                    </p>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        {/* TAB 3: EXECUTIVE PLAN & PAPERS */}
        <TabsContent value="resources" className="space-y-4 pt-2">
          {/* Executive Strategy Memo */}
          <Card className="border-border/60 shadow-xs">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-bold flex items-center gap-2">
                <ShieldCheck size={16} className="text-primary" />
                Staff+ Career Transition Strategy Memo
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-0">
              <p className="text-xs text-foreground leading-relaxed p-3.5 rounded-xl bg-muted/30 border border-border/50 font-medium">
                &ldquo;{trajectory.executiveActionPlan}&rdquo;
              </p>
            </CardContent>
          </Card>

          {/* Recommended Papers & Books */}
          <div className="space-y-2">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground px-1">
              Foundational Reading &amp; Architectural Specifications
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {trajectory.recommendedReadingAndResources.map((res, idx) => (
                <Card key={idx} className="border-border/60 shadow-xs flex flex-col justify-between">
                  <CardHeader className="pb-2">
                    <div className="flex items-center justify-between">
                      <Badge variant="outline" className="text-[9px]">
                        {res.type}
                      </Badge>
                      <BookOpen size={13} className="text-primary" />
                    </div>
                    <CardTitle className="text-xs font-bold text-foreground mt-1 line-clamp-2">
                      {res.title}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="pt-0 text-[11px] text-muted-foreground leading-relaxed">
                    {res.reason}
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </TabsContent>
      </Tabs>

      <LowCreditsModal
        open={lowCreditsOpen}
        onOpenChange={setLowCreditsOpen}
        requiredCredits={2}
        currentBalance={creditBalance}
        actionName="Synthesize Career Trajectory Roadmap"
      />
    </div>
  );
}
