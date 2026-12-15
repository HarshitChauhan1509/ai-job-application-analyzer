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
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { LowCreditsModal } from "@/components/credits/low-credits-modal";
import {
  Gauge,
  Sparkles,
  PlusCircle,
  CheckCircle2,
  Circle,
  AlertTriangle,
  Loader2,
  Trash2,
  ArrowRight,
  ChevronRight,
  CheckCheck,
  Target,
  Send,
  Terminal,
  FileCode2,
  Briefcase,
} from "lucide-react";
import {
  SearchSprintItem,
  createSearchSprintAction,
  toggleSprintCommitmentAction,
  generateSprintRetroAction,
  toggleSprintArchiveAction,
  deleteSearchSprintAction,
} from "@/app/actions/sprints";
import {
  SPRINT_THEMES,
  SprintActualMetrics,
  SprintFocusTheme,
} from "@/lib/ai/sprint-generator";

interface SprintsClientProps {
  initialSprints: SearchSprintItem[];
  initialActuals: SprintActualMetrics;
  initialCreditBalance: number;
}

export function SprintsClient({
  initialSprints,
  initialActuals,
  initialCreditBalance,
}: SprintsClientProps) {
  const { toast } = useToast();
  const [isPending, startTransition] = useTransition();

  const [sprints, setSprints] = useState<SearchSprintItem[]>(initialSprints);
  const [actuals, setActuals] = useState<SprintActualMetrics>(initialActuals);
  const [selectedId, setSelectedId] = useState<string | null>(
    initialSprints[0]?.id || null
  );
  const [isComposeMode, setIsComposeMode] = useState<boolean>(
    initialSprints.length === 0
  );
  const [creditBalance, setCreditBalance] = useState<number>(initialCreditBalance);
  const [lowCreditsOpen, setLowCreditsOpen] = useState(false);

  // Compose Inputs
  const [weekLabelInput, setWeekLabelInput] = useState("Current 7-Day Sprint");
  const [themeInput, setThemeInput] = useState<SprintFocusTheme>("BALANCED_STAFF");
  const [targetApps, setTargetApps] = useState<number>(4);
  const [targetOutreach, setTargetOutreach] = useState<number>(5);
  const [targetPractice, setTargetPractice] = useState<number>(3);
  const [targetArtifacts, setTargetArtifacts] = useState<number>(2);

  const activeSprint = useMemo(
    () => sprints.find((s) => s.id === selectedId) || sprints[0] || null,
    [sprints, selectedId]
  );

  const handleThemePick = (themeValue: SprintFocusTheme) => {
    setThemeInput(themeValue);
    const meta = SPRINT_THEMES.find((t) => t.value === themeValue);
    if (meta) {
      setTargetApps(meta.recommendedTargets.targetApps);
      setTargetOutreach(meta.recommendedTargets.targetOutreach);
      setTargetPractice(meta.recommendedTargets.targetPractice);
      setTargetArtifacts(meta.recommendedTargets.targetArtifacts);
    }
  };

  const handleCreateSprint = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await createSearchSprintAction({
        weekLabel: weekLabelInput,
        focusTheme: themeInput,
        targetApps,
        targetOutreach,
        targetPractice,
        targetArtifacts,
      });

      if (res.success && res.sprint) {
        setSprints((prev) => [res.sprint!, ...prev]);
        setSelectedId(res.sprint.id);
        setIsComposeMode(false);
        toast({
          title: `Started ${res.sprint.weekLabel}`,
          description: "Live 7-day execution metrics are synced.",
        });
      } else {
        toast({
          title: "Could not start sprint",
          description: res.error || "Please try again.",
          variant: "destructive",
        });
      }
    });
  };

  const handleToggleCommitment = (sprintId: string, commitmentId: string) => {
    startTransition(async () => {
      const res = await toggleSprintCommitmentAction(sprintId, commitmentId);
      if (res.success && res.commitments) {
        setSprints((prev) =>
          prev.map((s) =>
            s.id === sprintId ? { ...s, commitments: res.commitments! } : s
          )
        );
      }
    });
  };

  const handleRunRetroCoach = (sprintId: string) => {
    startTransition(async () => {
      const res = await generateSprintRetroAction(sprintId);
      if (!res.success) {
        if (typeof res.creditBalance === "number" && res.creditBalance < 1) {
          setCreditBalance(res.creditBalance);
          setLowCreditsOpen(true);
        } else {
          toast({
            title: "Sprint diagnostic failed",
            description: res.error || "Please try again.",
            variant: "destructive",
          });
        }
        return;
      }

      if (typeof res.creditBalance === "number") {
        setCreditBalance(res.creditBalance);
      }
      if (res.actuals) {
        setActuals(res.actuals);
      }
      if (res.retro) {
        setSprints((prev) =>
          prev.map((s) => (s.id === sprintId ? { ...s, retro: res.retro! } : s))
        );
        toast({
          title: `Velocity Score: ${res.retro.velocityScore}/100`,
          description: res.retro.pacingStatus,
        });
      }
    });
  };

  const handleToggleArchive = (sprintId: string) => {
    startTransition(async () => {
      const res = await toggleSprintArchiveAction(sprintId);
      if (res.success && res.status) {
        setSprints((prev) =>
          prev.map((s) => (s.id === sprintId ? { ...s, status: res.status! } : s))
        );
        toast({
          title:
            res.status === "COMPLETED"
              ? "Sprint marked Completed"
              : "Sprint reopened as Active",
        });
      }
    });
  };

  const handleDelete = (sprintId: string) => {
    startTransition(async () => {
      const res = await deleteSearchSprintAction(sprintId);
      if (res.success) {
        const remaining = sprints.filter((s) => s.id !== sprintId);
        setSprints(remaining);
        if (selectedId === sprintId) {
          setSelectedId(remaining[0]?.id || null);
          if (remaining.length === 0) setIsComposeMode(true);
        }
        toast({ title: "Sprint removed" });
      }
    });
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border pb-5">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge
              variant="outline"
              className="bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border-cyan-500/30 font-semibold gap-1"
            >
              <Gauge size={12} /> Leading-Indicator Accountability
            </Badge>
            <Badge variant="secondary" className="text-xs font-medium">
              {actuals.activeInterviewsCount} Active Interviews
            </Badge>
            <Badge variant="outline" className="text-xs font-mono">
              {creditBalance} AI Credits
            </Badge>
          </div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight">
            Weekly Search Sprints &amp; Velocity Coach
          </h1>
          <p className="text-sm text-muted-foreground max-w-2xl">
            Track real 7-day execution quotas across warm referrals, targeted applications, technical drills, and proof artifacts—with AI pacing diagnostics.
          </p>
        </div>

        <Button
          size="sm"
          onClick={() => setIsComposeMode((prev) => !prev)}
          className="gap-1.5 font-semibold shrink-0"
        >
          <PlusCircle size={15} />
          <span>{isComposeMode && activeSprint ? "View Active Sprint" : "Start Weekly Sprint"}</span>
        </Button>
      </div>

      {/* Live 7-Day Platform Telemetry */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          {
            label: "7-Day Apps Logged",
            val: actuals.actualApps,
            icon: Briefcase,
            color: "text-blue-500",
          },
          {
            label: "Warm Contacts / Intros",
            val: actuals.actualOutreach,
            icon: Send,
            color: "text-emerald-500",
          },
          {
            label: "Drills & Mock Loops",
            val: actuals.actualPractice,
            icon: Terminal,
            color: "text-amber-500",
          },
          {
            label: "Stories, RFCs & Tailors",
            val: actuals.actualArtifacts,
            icon: FileCode2,
            color: "text-purple-500",
          },
        ].map((kpi) => (
          <Card key={kpi.label} className="border-border/70">
            <CardContent className="p-4 flex items-center justify-between">
              <div className="space-y-0.5">
                <span className="text-xs text-muted-foreground">{kpi.label}</span>
                <div className="text-2xl font-bold font-mono">{kpi.val}</div>
              </div>
              <kpi.icon size={20} className={kpi.color} />
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Main Split Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Sidebar */}
        <div className="lg:col-span-4 space-y-4">
          <Card className="border-border/80">
            <CardHeader className="pb-2.5">
              <CardTitle className="text-base flex items-center justify-between">
                <span>Search Sprints</span>
                <Badge variant="secondary" className="font-mono text-xs">
                  {sprints.length}
                </Badge>
              </CardTitle>
              <CardDescription className="text-xs">
                Compare weekly themes and pacing retros.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2 max-h-[420px] overflow-y-auto">
              {sprints.length === 0 ? (
                <p className="text-xs text-muted-foreground text-center py-6">
                  No sprints started yet. Configure your 7-day targets on the right (0 credits!).
                </p>
              ) : (
                sprints.map((sp) => {
                  const doneCount = sp.commitments.filter((c) => c.done).length;
                  const active = !isComposeMode && activeSprint?.id === sp.id;
                  return (
                    <button
                      key={sp.id}
                      type="button"
                      onClick={() => {
                        setSelectedId(sp.id);
                        setIsComposeMode(false);
                      }}
                      className={`w-full text-left p-3 rounded-lg border transition-all ${
                        active
                          ? "border-primary bg-primary/5 shadow-xs"
                          : "border-border/70 hover:bg-muted/50"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-semibold text-sm truncate">
                          {sp.weekLabel}
                        </span>
                        <Badge
                          variant={sp.status === "ACTIVE" ? "default" : "secondary"}
                          className="text-[10px]"
                        >
                          {sp.status}
                        </Badge>
                      </div>
                      <div className="mt-1.5 flex items-center justify-between text-[11px] text-muted-foreground">
                        <span>
                          {doneCount}/{sp.commitments.length} checks •{" "}
                          {sp.retro ? `${sp.retro.velocityScore}/100` : "No retro yet"}
                        </span>
                        <ChevronRight size={12} className="text-primary" />
                      </div>
                    </button>
                  );
                })
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right Workspace */}
        <div className="lg:col-span-8">
          {isComposeMode || !activeSprint ? (
            <Card className="border-border/90 shadow-xs">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Target size={18} className="text-primary" />
                  Launch New 7-Day Search Sprint (Free Setup)
                </CardTitle>
                <CardDescription className="text-xs">
                  Pick a strategic focus theme and calibrate your weekly execution targets.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleCreateSprint} className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium">Sprint Name / Week Label *</label>
                    <Input
                      value={weekLabelInput}
                      onChange={(e) => setWeekLabelInput(e.target.value)}
                      placeholder="e.g. Week of Dec 15 — Warm Outreach Push"
                      required
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-medium">Focus Theme</label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {SPRINT_THEMES.map((theme) => (
                        <button
                          key={theme.value}
                          type="button"
                          onClick={() => handleThemePick(theme.value)}
                          className={`text-left p-3 rounded-lg border text-xs transition-all ${
                            themeInput === theme.value
                              ? "border-primary bg-primary/10 text-foreground"
                              : "border-border hover:bg-muted/50 text-muted-foreground"
                          }`}
                        >
                          <div className="font-semibold text-foreground">{theme.label}</div>
                          <div className="text-[11px] mt-0.5">{theme.description}</div>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div>
                      <label className="text-[11px] text-muted-foreground">
                        Apps Quota
                      </label>
                      <Input
                        type="number"
                        min={0}
                        max={40}
                        value={targetApps}
                        onChange={(e) => setTargetApps(Number(e.target.value) || 0)}
                        className="h-9 font-mono mt-1"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] text-muted-foreground">
                        Warm Outreach Quota
                      </label>
                      <Input
                        type="number"
                        min={0}
                        max={40}
                        value={targetOutreach}
                        onChange={(e) => setTargetOutreach(Number(e.target.value) || 0)}
                        className="h-9 font-mono mt-1"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] text-muted-foreground">
                        Drills &amp; Loops Quota
                      </label>
                      <Input
                        type="number"
                        min={0}
                        max={30}
                        value={targetPractice}
                        onChange={(e) => setTargetPractice(Number(e.target.value) || 0)}
                        className="h-9 font-mono mt-1"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] text-muted-foreground">
                        Proof Artifacts Quota
                      </label>
                      <Input
                        type="number"
                        min={0}
                        max={20}
                        value={targetArtifacts}
                        onChange={(e) => setTargetArtifacts(Number(e.target.value) || 0)}
                        className="h-9 font-mono mt-1"
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2">
                    {activeSprint && (
                      <Button
                        type="button"
                        variant="ghost"
                        onClick={() => setIsComposeMode(false)}
                      >
                        Cancel
                      </Button>
                    )}
                    <Button type="submit" disabled={isPending} className="gap-2">
                      {isPending ? (
                        <Loader2 size={15} className="animate-spin" />
                      ) : (
                        <PlusCircle size={15} />
                      )}
                      <span>Create Weekly Sprint</span>
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-5">
              {/* Active Sprint Scoreboard */}
              <Card className="border-border/90 shadow-xs">
                <CardHeader className="pb-3 border-b border-border/60">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge className="bg-cyan-600 text-white hover:bg-cyan-600 text-[11px]">
                          {activeSprint.focusTheme.replace(/_/g, " ")}
                        </Badge>
                        <Badge variant="outline" className="text-[11px]">
                          {activeSprint.status}
                        </Badge>
                      </div>
                      <CardTitle className="text-xl pt-1">{activeSprint.weekLabel}</CardTitle>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={isPending}
                        onClick={() => handleToggleArchive(activeSprint.id)}
                        className="gap-1.5 text-xs"
                      >
                        <CheckCheck size={13} />
                        {activeSprint.status === "ACTIVE" ? "Complete Sprint" : "Reopen"}
                      </Button>
                      <Button
                        size="sm"
                        disabled={isPending}
                        onClick={() => handleRunRetroCoach(activeSprint.id)}
                        className="gap-1.5 text-xs"
                      >
                        {isPending ? (
                          <Loader2 size={13} className="animate-spin" />
                        ) : (
                          <Sparkles size={13} />
                        )}
                        <span>AI Velocity Coach (1 Credit)</span>
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={isPending}
                        onClick={() => handleDelete(activeSprint.id)}
                        className="text-destructive hover:bg-destructive/10"
                      >
                        <Trash2 size={14} />
                      </Button>
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="pt-4 space-y-5">
                  {/* Quota Bars */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {[
                      {
                        label: "Applications Logged",
                        actual: actuals.actualApps,
                        target: activeSprint.targetApps,
                      },
                      {
                        label: "Warm Networking Intros",
                        actual: actuals.actualOutreach,
                        target: activeSprint.targetOutreach,
                      },
                      {
                        label: "Drills & Practice Loops",
                        actual: actuals.actualPractice,
                        target: activeSprint.targetPractice,
                      },
                      {
                        label: "STAR Stories / RFCs / Tailors",
                        actual: actuals.actualArtifacts,
                        target: activeSprint.targetArtifacts,
                      },
                    ].map((bar) => {
                      const pct =
                        bar.target > 0
                          ? Math.min(100, Math.round((bar.actual / bar.target) * 100))
                          : 100;
                      return (
                        <div
                          key={bar.label}
                          className="p-3 rounded-lg border border-border/70 bg-muted/20 space-y-1.5"
                        >
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-medium text-foreground">{bar.label}</span>
                            <span className="font-mono font-semibold">
                              {bar.actual} / {bar.target}
                            </span>
                          </div>
                          <div className="h-2 rounded-full bg-muted overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all ${
                                pct >= 100 ? "bg-emerald-500" : "bg-cyan-500"
                              }`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Action Commitments Checklist */}
                  <div className="space-y-2">
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Sprint Commitments Checklist
                    </h4>
                    <div className="space-y-2">
                      {activeSprint.commitments.map((c) => (
                        <div
                          key={c.id}
                          className={`p-3 rounded-lg border flex items-center justify-between gap-3 ${
                            c.done
                              ? "border-emerald-500/30 bg-emerald-500/[0.03]"
                              : "border-border/70 bg-background"
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => handleToggleCommitment(activeSprint.id, c.id)}
                            className="flex items-center gap-2.5 text-left text-xs flex-1"
                          >
                            {c.done ? (
                              <CheckCircle2 size={17} className="text-emerald-500 shrink-0" />
                            ) : (
                              <Circle size={17} className="text-muted-foreground shrink-0" />
                            )}
                            <span
                              className={
                                c.done
                                  ? "line-through text-muted-foreground"
                                  : "font-medium text-foreground"
                              }
                            >
                              {c.title}
                            </span>
                          </button>

                          {c.actionUrl && (
                            <Link href={c.actionUrl}>
                              <Button variant="ghost" size="sm" className="h-7 px-2 text-xs gap-1">
                                Open <ArrowRight size={11} />
                              </Button>
                            </Link>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* AI Velocity Coaching & Retro Verdict */}
              {activeSprint.retro && (
                <Card className="border-cyan-500/30 bg-cyan-500/[0.02]">
                  <CardHeader className="pb-3 border-b border-border/60">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <CardTitle className="text-base">
                          AI Velocity Verdict — {activeSprint.retro.pacingStatus}
                        </CardTitle>
                        <CardDescription className="text-xs mt-1">
                          {activeSprint.retro.diagnosisSummary}
                        </CardDescription>
                      </div>
                      <Badge className="text-base font-mono px-3 py-1 bg-cyan-600 text-white">
                        {activeSprint.retro.velocityScore}/100
                      </Badge>
                    </div>
                  </CardHeader>

                  <CardContent className="pt-4 space-y-4 text-xs">
                    <div className="p-3 rounded-lg border border-amber-500/30 bg-amber-500/5 flex items-start gap-2">
                      <AlertTriangle size={14} className="text-amber-500 shrink-0 mt-0.5" />
                      <div>
                        <strong className="text-foreground">Bottleneck Signal: </strong>
                        <span className="text-muted-foreground">
                          {activeSprint.retro.bottleneckAlert}
                        </span>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <h4 className="font-semibold uppercase text-[10px] tracking-wider text-muted-foreground">
                        Top High-ROI Moves Now
                      </h4>
                      {activeSprint.retro.highRoiNextActions.map((act, idx) => (
                        <div
                          key={idx}
                          className="p-3 rounded-lg border border-border bg-background flex items-center justify-between gap-3"
                        >
                          <div>
                            <div className="font-semibold text-foreground">{act.title}</div>
                            <div className="text-muted-foreground mt-0.5">{act.reason}</div>
                          </div>
                          <Link href={act.actionUrl} className="shrink-0">
                            <Button size="sm" variant="outline" className="h-7 text-xs gap-1">
                              Go <ArrowRight size={11} />
                            </Button>
                          </Link>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>
          )}
        </div>
      </div>

      <LowCreditsModal
        open={lowCreditsOpen}
        onOpenChange={setLowCreditsOpen}
        requiredCredits={1}
        currentBalance={creditBalance}
        actionName="Run AI Weekly Sprint Velocity Coach"
      />
    </div>
  );
}
