"use client";

import React, { useState, useMemo, useEffect, useTransition } from "react";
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
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import { LowCreditsModal } from "@/components/credits/low-credits-modal";
import {
  Terminal,
  Sparkles,
  Play,
  Pause,
  RotateCcw,
  Lightbulb,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  Trash2,
  Code2,
  Zap,
  Award,
  PlusCircle,
  Clock,
  ChevronRight,
  Copy,
  Check,
} from "lucide-react";
import {
  TechnicalDrillAttemptItem,
  startCuratedDrillAction,
  createCustomDrillAction,
  submitDrillSolutionAction,
  deleteDrillAttemptAction,
} from "@/app/actions/drills";
import {
  CURATED_DRILL_PACKS,
  DRILL_CATEGORIES,
  DrillCategory,
  DrillDifficulty,
} from "@/lib/ai/drill-generator";

interface DrillsClientProps {
  initialAttempts: TechnicalDrillAttemptItem[];
  initialCreditBalance: number;
}

export function DrillsClient({
  initialAttempts,
  initialCreditBalance,
}: DrillsClientProps) {
  const { toast } = useToast();
  const [isPending, startTransition] = useTransition();

  const [attempts, setAttempts] = useState<TechnicalDrillAttemptItem[]>(initialAttempts);
  const [selectedId, setSelectedId] = useState<string | null>(initialAttempts[0]?.id || null);
  const [isCustomMode, setIsCustomMode] = useState<boolean>(false);
  const [creditBalance, setCreditBalance] = useState<number>(initialCreditBalance);
  const [lowCreditsOpen, setLowCreditsOpen] = useState(false);

  // Drill workspace local state
  const [solutionDraft, setSolutionDraft] = useState<string>(
    initialAttempts[0]?.candidateSolution || ""
  );
  const [revealedHintsCount, setRevealedHintsCount] = useState<number>(0);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Timer state (25-min mock technical screen countdown)
  const [secondsLeft, setSecondsLeft] = useState<number>(25 * 60);
  const [timerRunning, setTimerRunning] = useState<boolean>(false);

  // Custom generator state
  const [categoryInput, setCategoryInput] = useState<DrillCategory>("CONCURRENCY");
  const [difficultyInput, setDifficultyInput] = useState<DrillDifficulty>("STAFF");
  const [companyTargetInput, setCompanyTargetInput] = useState("");
  const [focusTopicInput, setFocusTopicInput] = useState("");

  useEffect(() => {
    if (!timerRunning) return;
    const interval = setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, [timerRunning]);

  const activeAttempt = useMemo(
    () => attempts.find((a) => a.id === selectedId) || attempts[0] || null,
    [attempts, selectedId]
  );

  const stats = useMemo(() => {
    const evaluated = attempts.filter((a) => typeof a.score === "number");
    const avgScore =
      evaluated.length > 0
        ? Math.round(
            evaluated.reduce((sum, a) => sum + (a.score || 0), 0) / evaluated.length
          )
        : null;
    return {
      total: attempts.length,
      evaluatedCount: evaluated.length,
      avgScore,
    };
  }, [attempts]);

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60)
      .toString()
      .padStart(2, "0");
    const s = (sec % 60).toString().padStart(2, "0");
    return `${m}:${s}`;
  };

  const selectAttempt = (item: TechnicalDrillAttemptItem) => {
    setSelectedId(item.id);
    setSolutionDraft(item.candidateSolution || "");
    setRevealedHintsCount(0);
    setIsCustomMode(false);
    setSecondsLeft(25 * 60);
    setTimerRunning(false);
  };

  const handleCopy = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    toast({ title: "Copied code snippet" });
    setTimeout(() => setCopiedKey(null), 1500);
  };

  const handleStartCurated = (packId: string) => {
    startTransition(async () => {
      const res = await startCuratedDrillAction(packId);
      if (res.success && res.attempt) {
        setAttempts((prev) => [res.attempt!, ...prev]);
        selectAttempt(res.attempt);
        toast({
          title: "Drill session started",
          description: "Inspect logs and starter code, then write your root-cause diagnosis.",
        });
      }
    });
  };

  const handleCreateCustom = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await createCustomDrillAction({
        category: categoryInput,
        difficulty: difficultyInput,
        companyTarget: companyTargetInput,
        focusTopic: focusTopicInput,
      });

      if (!res.success) {
        if (typeof res.creditBalance === "number" && res.creditBalance < 1) {
          setCreditBalance(res.creditBalance);
          setLowCreditsOpen(true);
        } else {
          toast({
            title: "Could not create drill",
            description: res.error || "Please try again.",
            variant: "destructive",
          });
        }
        return;
      }

      if (typeof res.creditBalance === "number") {
        setCreditBalance(res.creditBalance);
      }

      if (res.attempt) {
        setAttempts((prev) => [res.attempt!, ...prev]);
        selectAttempt(res.attempt);
        toast({ title: "Generated bespoke technical screen drill" });
      }
    });
  };

  const handleSubmitWalkthrough = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeAttempt) return;
    if (solutionDraft.trim().length < 25) {
      toast({
        title: "Explanation too short",
        description: "Describe both the root cause and your production-safe fix (25+ chars).",
        variant: "destructive",
      });
      return;
    }

    startTransition(async () => {
      const res = await submitDrillSolutionAction(activeAttempt.id, solutionDraft);

      if (!res.success) {
        if (typeof res.creditBalance === "number" && res.creditBalance < 1) {
          setCreditBalance(res.creditBalance);
          setLowCreditsOpen(true);
        } else {
          toast({
            title: "Evaluation failed",
            description: res.error || "Please try again.",
            variant: "destructive",
          });
        }
        return;
      }

      if (typeof res.creditBalance === "number") {
        setCreditBalance(res.creditBalance);
      }

      if (res.attempt) {
        setAttempts((prev) =>
          prev.map((a) => (a.id === res.attempt!.id ? res.attempt! : a))
        );
        setTimerRunning(false);
        toast({
          title: `Drill Graded: ${res.attempt.score}/100`,
          description: res.attempt.evaluation?.verdict,
        });
      }
    });
  };

  const handleDeleteAttempt = (id: string) => {
    startTransition(async () => {
      const res = await deleteDrillAttemptAction(id);
      if (res.success) {
        const remaining = attempts.filter((a) => a.id !== id);
        setAttempts(remaining);
        if (selectedId === id) {
          if (remaining[0]) selectAttempt(remaining[0]);
          else setSelectedId(null);
        }
        toast({ title: "Drill session removed" });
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
              className="bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30 font-semibold gap-1"
            >
              <Terminal size={12} /> Live Technical Screen Arena
            </Badge>
            <Badge variant="secondary" className="text-xs font-medium">
              {stats.evaluatedCount} Graded
            </Badge>
            {stats.avgScore !== null && (
              <Badge className="bg-emerald-600 text-white hover:bg-emerald-600 text-xs font-mono">
                Avg Signal: {stats.avgScore}/100
              </Badge>
            )}
            <Badge variant="outline" className="text-xs font-mono">
              {creditBalance} AI Credits
            </Badge>
          </div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight">
            Technical Screen &amp; Debugging Drill Arena
          </h1>
          <p className="text-sm text-muted-foreground max-w-2xl">
            Diagnose concurrency races, SQL deadlock cliffs, React state races, and LLM waterfalls under timed pressure with Staff-calibrated rubric grading.
          </p>
        </div>

        <Button
          size="sm"
          onClick={() => setIsCustomMode((prev) => !prev)}
          className="gap-1.5 font-semibold shrink-0"
        >
          <PlusCircle size={15} />
          <span>{isCustomMode && activeAttempt ? "Return to Active Drill" : "Generate Custom Drill"}</span>
        </Button>
      </div>

      {/* Main Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Curated Packs + Attempt History */}
        <div className="lg:col-span-4 space-y-4">
          <Card className="border-border/80 bg-muted/20">
            <CardHeader className="pb-2.5">
              <CardTitle className="text-sm flex items-center gap-1.5">
                <Zap size={14} className="text-amber-500" />
                Curated Staff Debugging Scenarios
              </CardTitle>
              <CardDescription className="text-xs">
                Launch an incident trace + buggy code workspace immediately (0 credits to open).
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {Object.values(CURATED_DRILL_PACKS).map((pack) => (
                <button
                  key={pack.id}
                  type="button"
                  disabled={isPending}
                  onClick={() => handleStartCurated(pack.id)}
                  className="w-full text-left p-2.5 rounded-lg border border-border/80 bg-background hover:border-primary/50 hover:bg-primary/5 transition-all space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="outline" className="text-[10px]">
                      {pack.category.replace(/_/g, " ")}
                    </Badge>
                    <Badge variant="secondary" className="text-[10px] font-mono">
                      {pack.difficulty}
                    </Badge>
                  </div>
                  <div className="text-xs font-semibold leading-snug text-foreground">
                    {pack.title}
                  </div>
                </button>
              ))}
            </CardContent>
          </Card>

          <Card className="border-border/80">
            <CardHeader className="pb-2.5">
              <CardTitle className="text-sm flex items-center justify-between">
                <span>Your Drill Sessions</span>
                <Badge variant="secondary" className="font-mono text-xs">
                  {attempts.length}
                </Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 max-h-[340px] overflow-y-auto">
              {attempts.length === 0 ? (
                <p className="text-xs text-muted-foreground text-center py-4">
                  Click any Staff scenario above to launch your first drill!
                </p>
              ) : (
                attempts.map((item) => {
                  const active = !isCustomMode && activeAttempt?.id === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => selectAttempt(item)}
                      className={`w-full text-left p-3 rounded-lg border transition-all ${
                        active
                          ? "border-primary bg-primary/5 shadow-xs"
                          : "border-border/70 hover:bg-muted/50"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-xs font-semibold line-clamp-2">
                          {item.title}
                        </span>
                        {typeof item.score === "number" ? (
                          <Badge
                            className={`text-[10px] font-mono shrink-0 ${
                              item.score >= 80
                                ? "bg-emerald-600 text-white"
                                : "bg-amber-600 text-white"
                            }`}
                          >
                            {item.score}/100
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="text-[10px] shrink-0">
                            Active
                          </Badge>
                        )}
                      </div>
                      <div className="mt-1.5 flex items-center justify-between text-[11px] text-muted-foreground">
                        <span>{item.category.replace(/_/g, " ")}</span>
                        <ChevronRight size={12} className="text-primary" />
                      </div>
                    </button>
                  );
                })
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right Workspace: Custom Drill Builder OR Interactive Incident Workbench */}
        <div className="lg:col-span-8">
          {isCustomMode ? (
            <Card className="border-border/90 shadow-xs">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Sparkles size={18} className="text-primary" />
                  Generate Custom Technical Screen Drill
                </CardTitle>
                <CardDescription className="text-xs">
                  Costs 1 AI credit. Tailors a realistic broken snippet + logs to your target company and focus area.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleCreateCustom} className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium">Drill Category</label>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {DRILL_CATEGORIES.map((cat) => (
                        <button
                          key={cat.value}
                          type="button"
                          onClick={() => setCategoryInput(cat.value)}
                          className={`text-left p-2.5 rounded-lg border text-xs transition-all ${
                            categoryInput === cat.value
                              ? "border-primary bg-primary/10 text-foreground"
                              : "border-border hover:bg-muted/50 text-muted-foreground"
                          }`}
                        >
                          <div className="font-semibold text-foreground">{cat.label}</div>
                          <div className="text-[10px] mt-0.5 line-clamp-2">
                            {cat.description}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium">Difficulty Bar</label>
                      <select
                        value={difficultyInput}
                        onChange={(e) => setDifficultyInput(e.target.value as DrillDifficulty)}
                        className="w-full h-9 rounded-md border border-input bg-background px-3 text-xs"
                      >
                        <option value="SENIOR">Senior IC</option>
                        <option value="STAFF">Staff / Principal</option>
                        <option value="FOUNDING">Founding Engineer</option>
                      </select>
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium">Target Company (Optional)</label>
                      <Input
                        value={companyTargetInput}
                        onChange={(e) => setCompanyTargetInput(e.target.value)}
                        placeholder="e.g. Stripe, Vercel, Databricks"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium">Focus Topic (Optional)</label>
                      <Input
                        value={focusTopicInput}
                        onChange={(e) => setFocusTopicInput(e.target.value)}
                        placeholder="e.g. Connection pool starvation"
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2">
                    {activeAttempt && (
                      <Button
                        type="button"
                        variant="ghost"
                        onClick={() => setIsCustomMode(false)}
                      >
                        Cancel
                      </Button>
                    )}
                    <Button type="submit" disabled={isPending} className="gap-2">
                      {isPending ? (
                        <Loader2 size={15} className="animate-spin" />
                      ) : (
                        <Sparkles size={15} />
                      )}
                      <span>Create Live Drill (1 Credit)</span>
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          ) : !activeAttempt ? (
            <Card className="border-dashed border-2 border-border p-10 text-center space-y-4">
              <div className="mx-auto w-12 h-12 rounded-full bg-amber-500/10 text-amber-500 flex items-center justify-center">
                <Terminal size={24} />
              </div>
              <div className="space-y-1 max-w-md mx-auto">
                <h3 className="font-bold text-lg">Ready to Practice Live Debugging?</h3>
                <p className="text-sm text-muted-foreground">
                  Pick any curated Staff incident scenario on the left (free to start) or generate a custom drill tuned to your next company panel.
                </p>
              </div>
              <div className="flex flex-wrap justify-center gap-2 pt-2">
                <Button
                  onClick={() => handleStartCurated("webhook_idempotency_race")}
                  disabled={isPending}
                  className="gap-2"
                >
                  <Zap size={15} /> Try Stripe Webhook Race Drill
                </Button>
                <Button variant="outline" onClick={() => setIsCustomMode(true)}>
                  Build Custom Drill
                </Button>
              </div>
            </Card>
          ) : (
            <div className="space-y-5">
              {/* Incident Brief + Mock Timer */}
              <Card className="border-border/90 shadow-xs">
                <CardHeader className="pb-3 border-b border-border/60">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="outline" className="text-[11px]">
                          {activeAttempt.category.replace(/_/g, " ")}
                        </Badge>
                        <Badge variant="secondary" className="text-[11px] font-mono">
                          {activeAttempt.difficulty}
                        </Badge>
                        {activeAttempt.companyTarget && (
                          <Badge variant="outline" className="text-[11px]">
                            {activeAttempt.companyTarget}
                          </Badge>
                        )}
                      </div>
                      <CardTitle className="text-lg pt-1">{activeAttempt.title}</CardTitle>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-border bg-muted/40 font-mono text-xs">
                        <Clock size={13} className="text-amber-500" />
                        <span>{formatTimer(secondsLeft)}</span>
                        <button
                          type="button"
                          onClick={() => setTimerRunning((r) => !r)}
                          className="ml-1 text-primary hover:opacity-80"
                          title={timerRunning ? "Pause timer" : "Start 25m screen timer"}
                        >
                          {timerRunning ? <Pause size={12} /> : <Play size={12} />}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setTimerRunning(false);
                            setSecondsLeft(25 * 60);
                          }}
                          className="text-muted-foreground hover:text-foreground"
                          title="Reset timer"
                        >
                          <RotateCcw size={12} />
                        </button>
                      </div>

                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={isPending}
                        onClick={() => handleDeleteAttempt(activeAttempt.id)}
                        className="text-destructive hover:bg-destructive/10"
                      >
                        <Trash2 size={14} />
                      </Button>
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="pt-4 space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                    <div className="p-3.5 rounded-lg border border-border/70 bg-muted/20 space-y-1">
                      <span className="font-semibold uppercase text-[10px] text-muted-foreground">
                        Production Scenario
                      </span>
                      <p className="text-foreground leading-relaxed">
                        {activeAttempt.prompt.scenario}
                      </p>
                    </div>
                    <div className="p-3.5 rounded-lg border border-rose-500/25 bg-rose-500/5 space-y-1">
                      <span className="font-semibold uppercase text-[10px] text-rose-600 dark:text-rose-400">
                        Observed Symptom
                      </span>
                      <p className="text-foreground leading-relaxed">
                        {activeAttempt.prompt.symptom}
                      </p>
                    </div>
                  </div>

                  {/* Runtime Telemetry / Logs */}
                  <div className="rounded-lg border border-border bg-zinc-950 text-zinc-200 p-3.5 space-y-1.5">
                    <div className="text-[10px] font-mono uppercase tracking-wider text-zinc-400">
                      Production Trace &amp; Telemetry
                    </div>
                    <pre className="text-xs font-mono text-amber-300 overflow-x-auto leading-relaxed">
                      {activeAttempt.prompt.logsOrTrace}
                    </pre>
                  </div>

                  {/* Starter Code Under Review */}
                  <div className="rounded-lg border border-border bg-zinc-950 text-zinc-100 p-4 space-y-2">
                    <div className="flex items-center justify-between text-xs text-zinc-400">
                      <span className="flex items-center gap-1.5 font-mono">
                        <Code2 size={13} /> Code Under Investigation
                      </span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => handleCopy(activeAttempt.prompt.starterCode, "starter")}
                        className="h-6 px-2 text-xs text-zinc-300 hover:text-white hover:bg-zinc-800"
                      >
                        {copiedKey === "starter" ? (
                          <Check size={12} className="mr-1 text-emerald-400" />
                        ) : (
                          <Copy size={12} className="mr-1" />
                        )}
                        Copy
                      </Button>
                    </div>
                    <pre className="text-xs font-mono overflow-x-auto leading-relaxed text-sky-200">
                      {activeAttempt.prompt.starterCode}
                    </pre>
                  </div>

                  {/* Progressive Hints */}
                  {activeAttempt.prompt.hints.length > 0 && (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold flex items-center gap-1.5 text-amber-600 dark:text-amber-400">
                          <Lightbulb size={14} /> Progressive Interviewer Hints (
                          {revealedHintsCount}/{activeAttempt.prompt.hints.length})
                        </span>
                        {revealedHintsCount < activeAttempt.prompt.hints.length && (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setRevealedHintsCount((c) => c + 1)}
                            className="h-7 text-xs"
                          >
                            Reveal Next Hint
                          </Button>
                        )}
                      </div>
                      {revealedHintsCount > 0 && (
                        <div className="space-y-1.5">
                          {activeAttempt.prompt.hints
                            .slice(0, revealedHintsCount)
                            .map((hint, idx) => (
                              <div
                                key={idx}
                                className="p-2.5 rounded-md border border-amber-500/25 bg-amber-500/5 text-xs text-foreground"
                              >
                                <strong className="text-amber-600 dark:text-amber-400">
                                  Hint {idx + 1}:
                                </strong>{" "}
                                {hint}
                              </div>
                            ))}
                        </div>
                      )}
                    </div>
                  )}

                  <Separator />

                  {/* Candidate Diagnosis Input */}
                  <form onSubmit={handleSubmitWalkthrough} className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="text-xs font-semibold">
                        Your Root-Cause Diagnosis, Invariants &amp; Fix Walkthrough
                      </label>
                      {activeAttempt.prompt.sampleStrongAnswer && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-6 px-2 text-[11px] text-primary"
                          onClick={() =>
                            setSolutionDraft(activeAttempt.prompt.sampleStrongAnswer || "")
                          }
                        >
                          Fill Sample Staff Response
                        </Button>
                      )}
                    </div>
                    <Textarea
                      value={solutionDraft}
                      onChange={(e) => setSolutionDraft(e.target.value)}
                      rows={5}
                      placeholder="1) Root cause(s): ...&#10;2) Concurrency / perf / state invariant fix: ...&#10;3) Rollout, monitoring & edge-case checks: ..."
                      className="text-xs leading-relaxed font-mono"
                    />
                    <div className="flex justify-end">
                      <Button type="submit" disabled={isPending} className="gap-2">
                        {isPending ? (
                          <Loader2 size={15} className="animate-spin" />
                        ) : (
                          <Sparkles size={15} />
                        )}
                        <span>
                          {activeAttempt.status === "EVALUATED"
                            ? "Re-Grade Walkthrough (1 Credit)"
                            : "Submit & Grade Solution (1 Credit)"}
                        </span>
                      </Button>
                    </div>
                  </form>
                </CardContent>
              </Card>

              {/* Staff Scorecard Panel */}
              {activeAttempt.evaluation && (
                <Card className="border-emerald-500/30 bg-emerald-500/[0.02]">
                  <CardHeader className="pb-3 border-b border-border/60">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <Award size={20} className="text-emerald-500" />
                        <div>
                          <CardTitle className="text-base">
                            Staff Interviewer Scorecard — {activeAttempt.evaluation.verdict}
                          </CardTitle>
                          <CardDescription className="text-xs">
                            {activeAttempt.evaluation.rootCauseCaught
                              ? "Core root cause nailed cleanly."
                              : "Missed or only partially isolated core root cause."}
                          </CardDescription>
                        </div>
                      </div>
                      <Badge className="text-base font-mono px-3 py-1 bg-emerald-600 text-white">
                        {activeAttempt.evaluation.score}/100
                      </Badge>
                    </div>
                  </CardHeader>

                  <CardContent className="pt-4 space-y-4 text-xs">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="p-3.5 rounded-lg border border-emerald-500/25 bg-emerald-500/5 space-y-1.5">
                        <h4 className="font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                          <CheckCircle2 size={13} /> Strengths &amp; Caught Edge Cases
                        </h4>
                        <ul className="space-y-1 text-foreground">
                          {[
                            ...activeAttempt.evaluation.strengths,
                            ...activeAttempt.evaluation.edgeCasesFound,
                          ].map((item, idx) => (
                            <li key={idx}>• {item}</li>
                          ))}
                        </ul>
                      </div>

                      <div className="p-3.5 rounded-lg border border-amber-500/25 bg-amber-500/5 space-y-1.5">
                        <h4 className="font-semibold text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
                          <AlertTriangle size={13} /> Blind Spots &amp; Missed Invariants
                        </h4>
                        {activeAttempt.evaluation.missedRisks.length === 0 ? (
                          <p className="text-muted-foreground">
                            Zero major blind spots flagged on this walkthrough.
                          </p>
                        ) : (
                          <ul className="space-y-1 text-muted-foreground">
                            {activeAttempt.evaluation.missedRisks.map((risk, idx) => (
                              <li key={idx}>• {risk}</li>
                            ))}
                          </ul>
                        )}
                      </div>
                    </div>

                    <div className="p-3.5 rounded-lg border border-border bg-background space-y-1">
                      <h4 className="font-semibold uppercase text-[10px] text-muted-foreground">
                        Ideal Staff Interview Walkthrough
                      </h4>
                      <p className="text-sm text-foreground leading-relaxed">
                        {activeAttempt.evaluation.idealWalkthrough}
                      </p>
                    </div>

                    <div className="rounded-lg border border-border bg-zinc-950 text-zinc-100 p-4 space-y-2">
                      <div className="flex items-center justify-between text-xs text-zinc-400">
                        <span className="font-mono">Production-Safe Reference Fix</span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            handleCopy(
                              activeAttempt.evaluation!.improvedCodeSnippet,
                              "fixed"
                            )
                          }
                          className="h-6 px-2 text-xs text-zinc-300 hover:text-white hover:bg-zinc-800"
                        >
                          {copiedKey === "fixed" ? "Copied" : "Copy Fix"}
                        </Button>
                      </div>
                      <pre className="text-xs font-mono overflow-x-auto leading-relaxed text-emerald-300">
                        {activeAttempt.evaluation.improvedCodeSnippet}
                      </pre>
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
        actionName="Run Technical Screen Drill AI Evaluation"
      />
    </div>
  );
}
