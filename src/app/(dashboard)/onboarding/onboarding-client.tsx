"use client";

import React, { useState, useMemo, useTransition } from "react";
import Link from "next/link";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import { LowCreditsModal } from "@/components/credits/low-credits-modal";
import {
  Rocket,
  Sparkles,
  CheckCircle2,
  Circle,
  Copy,
  Check,
  Loader2,
  Zap,
  Users,
  Mic,
  AlertTriangle,
  Printer,
  Trash2,
  Briefcase,
  Bookmark,
  Target,
  Calendar,
} from "lucide-react";
import {
  OnboardingPlanItem,
  OnboardingAppOption,
  generateOnboardingPlanAction,
  toggleOnboardingMilestoneAction,
  deleteOnboardingPlanAction,
} from "@/app/actions/onboarding";
import { FocusTrackType, ONBOARDING_PRESETS } from "@/lib/ai/onboarding-generator";

interface OnboardingClientProps {
  initialPlans: OnboardingPlanItem[];
  applications: OnboardingAppOption[];
  initialCreditBalance: number;
  initialCompany?: string;
  initialRole?: string;
  initialApplicationId?: string;
}

const TRACK_OPTIONS: { value: FocusTrackType; label: string }[] = [
  { value: "STAFF_ARCHITECT", label: "Staff Systems Architect" },
  { value: "SENIOR_IC", label: "Senior Product / IC Engineer" },
  { value: "FOUNDING_ENGINEER", label: "Founding Engineer (0-to-1)" },
  { value: "TECH_LEAD_EM", label: "Tech Lead / Engineering Manager" },
];

export function OnboardingClient({
  initialPlans,
  applications,
  initialCreditBalance,
  initialCompany,
  initialRole,
  initialApplicationId,
}: OnboardingClientProps) {
  const { toast } = useToast();
  const [isPending, startTransition] = useTransition();

  const [plans, setPlans] = useState<OnboardingPlanItem[]>(initialPlans);
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(initialPlans[0]?.id || null);
  const [creditBalance, setCreditBalance] = useState<number>(initialCreditBalance);
  const [lowCreditsOpen, setLowCreditsOpen] = useState(false);

  // Generator Inputs
  const [linkedAppId, setLinkedAppId] = useState<string>(initialApplicationId || "");
  const [company, setCompany] = useState<string>(initialCompany || "");
  const [role, setRole] = useState<string>(initialRole || "");
  const [focusTrack, setFocusTrack] = useState<FocusTrackType>("SENIOR_IC");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const activePlan = useMemo(
    () => plans.find((p) => p.id === selectedPlanId) || plans[0] || null,
    [plans, selectedPlanId]
  );

  // Fallback preview from Stripe preset when no plan saved yet
  const previewPlaybook = ONBOARDING_PRESETS.stripe.playbook;
  const displayedPlaybook = activePlan ? activePlan.plan : previewPlaybook;
  const completedIds = activePlan ? activePlan.completedMilestones : [];

  const totalDeliverables = useMemo(() => {
    return displayedPlaybook.phases.reduce((sum, ph) => sum + ph.deliverables.length, 0);
  }, [displayedPlaybook]);

  const progressPercent = useMemo(() => {
    if (!activePlan || totalDeliverables === 0) return 0;
    return Math.round((completedIds.length / totalDeliverables) * 100);
  }, [activePlan, completedIds.length, totalDeliverables]);

  const handleApplicationSelect = (appId: string) => {
    setLinkedAppId(appId);
    const match = applications.find((a) => a.id === appId);
    if (match) {
      setCompany(match.company);
      setRole(match.position);
    }
  };

  const handleLoadPreset = (presetKey: "stripe" | "linear") => {
    const p = ONBOARDING_PRESETS[presetKey];
    setLinkedAppId("");
    setCompany(p.company);
    setRole(p.role);
    setFocusTrack(p.focusTrack);
    toast({
      title: `Filled ${p.company} Preset`,
      description: `Click "Build 30-60-90 Plan" to save and track your interactive checklist.`,
    });
  };

  const handleGenerate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!company.trim() || !role.trim()) {
      toast({
        title: "Fields Required",
        description: "Enter a target company and role first.",
        variant: "destructive",
      });
      return;
    }

    if (creditBalance < 1) {
      setLowCreditsOpen(true);
      return;
    }

    startTransition(async () => {
      const res = await generateOnboardingPlanAction({
        applicationId: linkedAppId || undefined,
        company,
        role,
        focusTrack,
      });

      if (!res.success || !res.plan) {
        if (res.error?.toLowerCase().includes("insufficient")) {
          setLowCreditsOpen(true);
        } else {
          toast({
            title: "Generation Failed",
            description: res.error || "Unable to synthesize onboarding plan.",
            variant: "destructive",
          });
        }
        return;
      }

      setPlans((prev) => [res.plan!, ...prev]);
      setSelectedPlanId(res.plan.id);
      if (res.creditBalance !== undefined) setCreditBalance(res.creditBalance);

      toast({
        title: "30-60-90 Day Plan Built!",
        description: `Created interactive roadmap & interview script for ${res.plan.company}.`,
      });
    });
  };

  const handleToggleMilestone = (milestoneId: string) => {
    if (!activePlan) {
      toast({
        title: "Preview Mode",
        description: "Generate & save a plan above to persist milestone checkmarks.",
      });
      return;
    }

    const prevCompleted = activePlan.completedMilestones;
    const optimistic = prevCompleted.includes(milestoneId)
      ? prevCompleted.filter((id) => id !== milestoneId)
      : [...prevCompleted, milestoneId];

    setPlans((prev) =>
      prev.map((p) =>
        p.id === activePlan.id ? { ...p, completedMilestones: optimistic } : p
      )
    );

    startTransition(async () => {
      const res = await toggleOnboardingMilestoneAction(activePlan.id, milestoneId);
      if (!res.success) {
        setPlans((prev) =>
          prev.map((p) =>
            p.id === activePlan.id ? { ...p, completedMilestones: prevCompleted } : p
          )
        );
      }
    });
  };

  const handleDeletePlan = (planId: string) => {
    startTransition(async () => {
      const res = await deleteOnboardingPlanAction(planId);
      if (res.success) {
        const remaining = plans.filter((p) => p.id !== planId);
        setPlans(remaining);
        if (selectedPlanId === planId) {
          setSelectedPlanId(remaining[0]?.id || null);
        }
        toast({ title: "Plan Deleted" });
      }
    });
  };

  const handleCopy = (key: string, text: string, label: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
    toast({ title: "Copied", description: `${label} copied to clipboard.` });
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border/60 pb-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-sky-500/10 border border-sky-500/20 flex items-center justify-center text-sky-400">
              <Rocket size={20} />
            </div>
            <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
              30-60-90 Day Onboarding &amp; Ramp-Up Studio
              <Badge variant="outline" className="text-xs bg-sky-500/10 text-sky-400 border-sky-500/25">
                Phase 33
              </Badge>
            </h1>
          </div>
          <p className="text-sm text-muted-foreground">
            Close executive loops (&ldquo;Walk me through your first 90 days&rdquo;) and execute a high-trust Week 1 to Day 90 ramp-up playbook.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Badge variant="secondary" className="px-3 py-1.5 font-mono text-xs flex items-center gap-1.5">
            <Zap size={13} className="text-amber-500" />
            <span>{creditBalance} Credits</span>
          </Badge>
          <Button variant="outline" size="sm" onClick={() => window.print()} className="h-9 text-xs gap-1.5">
            <Printer size={14} /> Print Playbook
          </Button>
        </div>
      </div>

      {/* Studio Generator Card */}
      <Card className="border-sky-500/25 bg-gradient-to-r from-sky-950/15 via-card to-background">
        <CardHeader className="pb-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base font-bold flex items-center gap-2">
                <Sparkles size={16} className="text-sky-400" /> Synthesize Customized 90-Day Playbook
              </CardTitle>
              <CardDescription className="text-xs">
                Optionally link any active offer or interview application to fuse its job spec and cached Company Dossier.
              </CardDescription>
            </div>
            <div className="flex items-center gap-1.5 text-xs">
              <span className="text-muted-foreground flex items-center gap-1">
                <Bookmark size={12} /> Presets:
              </span>
              <Button variant="outline" size="sm" className="h-7 text-xs" onClick={() => handleLoadPreset("stripe")}>
                Stripe Staff
              </Button>
              <Button variant="outline" size="sm" className="h-7 text-xs" onClick={() => handleLoadPreset("linear")}>
                Linear Senior IC
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleGenerate} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end">
            <div className="lg:col-span-3 space-y-1">
              <label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Link Application (Optional)
              </label>
              <select
                value={linkedAppId}
                onChange={(e) => handleApplicationSelect(e.target.value)}
                className="w-full h-9 rounded-md border border-input bg-background px-2.5 text-xs"
              >
                <option value="">-- Custom Role --</option>
                {applications.map((app) => (
                  <option key={app.id} value={app.id}>
                    {app.company} — {app.position} ({app.status})
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-2 space-y-1">
              <label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Company *
              </label>
              <Input
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                placeholder="e.g. Stripe"
                required
                className="h-9 text-xs"
              />
            </div>

            <div className="lg:col-span-3 space-y-1">
              <label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Target Role *
              </label>
              <Input
                value={role}
                onChange={(e) => setRole(e.target.value)}
                placeholder="e.g. Staff Backend Engineer"
                required
                className="h-9 text-xs"
              />
            </div>

            <div className="lg:col-span-2 space-y-1">
              <label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Track Focus
              </label>
              <select
                value={focusTrack}
                onChange={(e) => setFocusTrack(e.target.value as FocusTrackType)}
                className="w-full h-9 rounded-md border border-input bg-background px-2.5 text-xs"
              >
                {TRACK_OPTIONS.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-2">
              <Button
                type="submit"
                disabled={isPending}
                className="w-full h-9 bg-sky-600 hover:bg-sky-700 text-white text-xs gap-1.5"
              >
                {isPending ? <Loader2 size={14} className="animate-spin" /> : <Rocket size={14} />}
                <span>Build Plan (1 Cr)</span>
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Saved Plans Switcher */}
      {plans.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground whitespace-nowrap">
            Saved Playbooks:
          </span>
          {plans.map((p) => (
            <button
              key={p.id}
              onClick={() => setSelectedPlanId(p.id)}
              className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors whitespace-nowrap flex items-center gap-1.5 ${
                p.id === activePlan?.id
                  ? "bg-sky-500/15 text-sky-400 border-sky-500/30"
                  : "bg-muted/40 text-muted-foreground border-transparent hover:bg-muted"
              }`}
            >
              <span>{p.company}</span>
              <span className="opacity-70">• {p.role}</span>
            </button>
          ))}
        </div>
      )}

      {/* Executive Thesis & Progress Banner */}
      <Card className="border-border/80 bg-card/70">
        <CardContent className="p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 flex-wrap">
                {!activePlan ? (
                  <Badge variant="outline" className="text-[10px] border-amber-500/30 text-amber-400">
                    Sample Preview: Stripe Staff Architect
                  </Badge>
                ) : (
                  <Badge variant="outline" className="text-[10px] border-sky-500/30 text-sky-400">
                    {activePlan.company} • {activePlan.focusTrack.replace(/_/g, " ")}
                  </Badge>
                )}
                {activePlan?.applicationId && (
                  <Link
                    href={`/applications/${activePlan.applicationId}`}
                    className="text-xs text-indigo-400 hover:underline flex items-center gap-1"
                  >
                    <Briefcase size={12} /> View Linked Application
                  </Link>
                )}
              </div>
              <h2 className="text-lg font-bold">
                {activePlan ? `${activePlan.role} @ ${activePlan.company}` : "Stripe — Staff Backend Engineer (Preview)"}
              </h2>
              <p className="text-xs text-muted-foreground leading-relaxed max-w-3xl">
                {displayedPlaybook.executiveMission}
              </p>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              {activePlan && (
                <div className="px-3.5 py-2 rounded-xl border border-border bg-background text-center">
                  <span className="text-[10px] uppercase font-semibold text-muted-foreground block">
                    Execution Progress
                  </span>
                  <span className="text-base font-bold font-mono text-sky-400">
                    {completedIds.length} / {totalDeliverables} ({progressPercent}%)
                  </span>
                </div>
              )}

              {activePlan && (
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => handleDeletePlan(activePlan.id)}
                  className="h-9 w-9 text-muted-foreground hover:text-destructive"
                  title="Delete Onboarding Plan"
                >
                  <Trash2 size={15} />
                </Button>
              )}
            </div>
          </div>

          <Tabs defaultValue="roadmap" className="w-full pt-2">
            <TabsList className="grid grid-cols-3 w-full bg-muted/60 p-1 rounded-xl">
              <TabsTrigger value="roadmap" className="text-xs gap-1.5">
                <Calendar size={14} />
                <span>30 / 60 / 90 Roadmap</span>
              </TabsTrigger>
              <TabsTrigger value="stakeholders" className="text-xs gap-1.5">
                <Users size={14} />
                <span>Listening Tour ({displayedPlaybook.stakeholderTour.length})</span>
              </TabsTrigger>
              <TabsTrigger value="script" className="text-xs gap-1.5">
                <Mic size={14} />
                <span>Interview Script &amp; Pitfalls</span>
              </TabsTrigger>
            </TabsList>

            {/* TAB 1: 30 / 60 / 90 PHASES */}
            <TabsContent value="roadmap" className="mt-4 space-y-5">
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                {displayedPlaybook.phases.map((phase, pIdx) => (
                  <Card key={pIdx} className="border-border/80 bg-card/50 flex flex-col">
                    <CardHeader className="pb-3 border-b border-border/50 bg-muted/20">
                      <div className="flex items-center justify-between">
                        <Badge
                          variant="outline"
                          className={
                            pIdx === 0
                              ? "border-sky-500/30 text-sky-400 bg-sky-500/10"
                              : pIdx === 1
                              ? "border-indigo-500/30 text-indigo-400 bg-indigo-500/10"
                              : "border-emerald-500/30 text-emerald-400 bg-emerald-500/10"
                          }
                        >
                          {phase.windowLabel}
                        </Badge>
                      </div>
                      <CardTitle className="text-sm font-bold pt-1">{phase.theme}</CardTitle>
                      <CardDescription className="text-[11px] leading-relaxed">
                        <strong className="text-foreground">Exit Criteria:</strong> {phase.successCriteria}
                      </CardDescription>
                    </CardHeader>

                    <CardContent className="pt-3 space-y-2.5 flex-1">
                      {phase.deliverables.map((del) => {
                        const isDone = completedIds.includes(del.id);
                        return (
                          <button
                            key={del.id}
                            type="button"
                            onClick={() => handleToggleMilestone(del.id)}
                            className={`w-full text-left p-3 rounded-xl border transition-all space-y-1.5 ${
                              isDone
                                ? "bg-emerald-500/10 border-emerald-500/30 opacity-75"
                                : "bg-background border-border/70 hover:border-sky-500/40"
                            }`}
                          >
                            <div className="flex items-start gap-2.5">
                              {isDone ? (
                                <CheckCircle2 size={16} className="text-emerald-500 shrink-0 mt-0.5" />
                              ) : (
                                <Circle size={16} className="text-muted-foreground shrink-0 mt-0.5" />
                              )}
                              <span
                                className={`text-xs font-semibold leading-snug ${
                                  isDone ? "line-through text-muted-foreground" : "text-foreground"
                                }`}
                              >
                                {del.title}
                              </span>
                            </div>
                            <div className="pl-6 space-y-1">
                              <p className="text-[11px] text-sky-400 flex items-center gap-1">
                                <Target size={11} className="shrink-0" /> {del.impactMetric}
                              </p>
                              <p className="text-[10px] text-muted-foreground">
                                Partner: {del.stakeholder}
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </CardContent>
                  </Card>
                ))}
              </div>
            </TabsContent>

            {/* TAB 2: STAKEHOLDER LISTENING TOUR */}
            <TabsContent value="stakeholders" className="mt-4 space-y-3">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {displayedPlaybook.stakeholderTour.map((st, idx) => (
                  <Card key={idx} className="border-border/70 bg-card/60">
                    <CardHeader className="pb-2 pt-4">
                      <div className="flex items-center justify-between gap-2">
                        <CardTitle className="text-sm font-bold">{st.persona}</CardTitle>
                        <Badge variant="secondary" className="text-[10px]">
                          {st.timing}
                        </Badge>
                      </div>
                      <CardDescription className="text-xs leading-relaxed">
                        {st.listeningGoal}
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-2 pt-1">
                      <Separator />
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-sky-400 block pt-1">
                        Questions to Ask in 1:1
                      </span>
                      {st.keyQuestions.map((q, qi) => (
                        <div key={qi} className="text-xs text-muted-foreground flex items-start gap-2">
                          <span className="text-sky-400 font-bold">•</span>
                          <span className="leading-relaxed">&ldquo;{q}&rdquo;</span>
                        </div>
                      ))}
                    </CardContent>
                  </Card>
                ))}
              </div>
            </TabsContent>

            {/* TAB 3: EXECUTIVE INTERVIEW SCRIPT & PITFALLS */}
            <TabsContent value="script" className="mt-4 space-y-4">
              <Card className="border-sky-500/25 bg-sky-500/5">
                <CardHeader className="pb-2 pt-4 flex flex-row items-center justify-between">
                  <CardTitle className="text-xs font-semibold uppercase tracking-wider text-sky-400 flex items-center gap-1.5">
                    <Mic size={14} /> 60-Second Executive Interview Answer (&ldquo;Walk Me Through Your First 90 Days&rdquo;)
                  </CardTitle>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 text-xs gap-1"
                    onClick={() =>
                      handleCopy("script", displayedPlaybook.first90DaysInterviewScript, "First 90 Days pitch")
                    }
                  >
                    {copiedKey === "script" ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
                    <span>{copiedKey === "script" ? "Copied" : "Copy Script"}</span>
                  </Button>
                </CardHeader>
                <CardContent className="text-sm leading-relaxed text-foreground/95 pt-1">
                  {displayedPlaybook.first90DaysInterviewScript}
                </CardContent>
              </Card>

              <Card className="border-amber-500/25 bg-amber-500/5">
                <CardHeader className="pb-2 pt-4">
                  <CardTitle className="text-xs font-semibold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                    <AlertTriangle size={14} /> Early Ramp-Up Pitfalls to Avoid
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 text-xs pt-1">
                  {displayedPlaybook.earlyPitfallsToAvoid.map((pit, i) => (
                    <div key={i} className="flex items-start gap-2">
                      <span className="text-amber-400 font-bold">!</span>
                      <span className="text-muted-foreground leading-relaxed">{pit}</span>
                    </div>
                  ))}
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      <LowCreditsModal
        open={lowCreditsOpen}
        onOpenChange={setLowCreditsOpen}
        requiredCredits={1}
        currentBalance={creditBalance}
        actionName="Synthesize 30-60-90 Day Onboarding Plan"
      />
    </div>
  );
}
