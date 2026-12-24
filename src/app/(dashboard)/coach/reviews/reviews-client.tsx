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
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { LowCreditsModal } from "@/components/credits/low-credits-modal";
import {
  GitPullRequest,
  Sparkles,
  PlusCircle,
  AlertTriangle,
  CheckCircle2,
  Copy,
  Check,
  Loader2,
  Trash2,
  Zap,
  ArrowLeft,
  ChevronRight,
  Send,
  ShieldAlert,
  Award,
  FileCode,
} from "lucide-react";
import {
  CodeReviewSimItem,
  startCuratedCodeReviewAction,
  createCustomCodeReviewAction,
  submitCodeReviewAction,
  deleteCodeReviewSimAction,
} from "@/app/actions/code-reviews";
import {
  CODE_REVIEW_DOMAINS,
  CURATED_PR_REVIEWS,
  CodeReviewDifficulty,
  CodeReviewDomainTag,
} from "@/lib/ai/code-review-sim";

interface CodeReviewsClientProps {
  initialSims: CodeReviewSimItem[];
  initialCreditBalance: number;
}

export function CodeReviewsClient({
  initialSims,
  initialCreditBalance,
}: CodeReviewsClientProps) {
  const { toast } = useToast();
  const [isPending, startTransition] = useTransition();

  const [sims, setSims] = useState<CodeReviewSimItem[]>(initialSims);
  const [selectedId, setSelectedId] = useState<string | null>(
    initialSims[0]?.id || null
  );
  const [isComposeCustom, setIsComposeCustom] = useState<boolean>(
    initialSims.length === 0
  );
  const [creditBalance, setCreditBalance] = useState<number>(initialCreditBalance);
  const [lowCreditsOpen, setLowCreditsOpen] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Custom PR generator form
  const [domainTag, setDomainTag] = useState<CodeReviewDomainTag>("WEBHOOK_SECURITY");
  const [difficulty, setDifficulty] = useState<CodeReviewDifficulty>("STAFF");
  const [customTopic, setCustomTopic] = useState("");

  // Review editor
  const [reviewDraft, setReviewDraft] = useState<string>(
    initialSims[0]?.candidateReviewText || ""
  );

  const activeSim = useMemo(
    () => sims.find((s) => s.id === selectedId) || sims[0] || null,
    [sims, selectedId]
  );

  const handleSelectSim = (item: CodeReviewSimItem) => {
    setSelectedId(item.id);
    setReviewDraft(item.candidateReviewText || "");
    setIsComposeCustom(false);
  };

  const handleCopy = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    toast({ title: "Copied Staff model review" });
    setTimeout(() => setCopiedKey(null), 1500);
  };

  const handleAppendSnippet = (prefix: string) => {
    setReviewDraft((prev) => (prev.trim() ? `${prev.trimEnd()}\n\n${prefix} ` : `${prefix} `));
  };

  const handleStartCurated = (presetId: string) => {
    startTransition(async () => {
      const res = await startCuratedCodeReviewAction(presetId);
      if (res.success && res.sim) {
        setSims((prev) => [res.sim!, ...prev]);
        handleSelectSim(res.sim);
        toast({
          title: "PR Diff Loaded (0 Credits)",
          description: "Inspect the diff carefully for blocking invariants and minor nits.",
        });
      } else {
        toast({
          title: "Failed to Load Scenario",
          description: res.error || "Could not start curated PR review.",
          variant: "destructive",
        });
      }
    });
  };

  const handleGenerateCustomPR = () => {
    startTransition(async () => {
      const res = await createCustomCodeReviewAction({
        domainTag,
        difficulty,
        topic: customTopic,
      });

      if (!res.success) {
        if (res.creditBalance !== undefined && res.creditBalance < 1) {
          setLowCreditsOpen(true);
        }
        toast({
          title: "Generation Failed",
          description: res.error || "Could not generate PR diff challenge.",
          variant: "destructive",
        });
        return;
      }

      if (res.sim) {
        setSims((prev) => [res.sim!, ...prev]);
        handleSelectSim(res.sim);
        if (res.creditBalance !== undefined) setCreditBalance(res.creditBalance);
        toast({
          title: "Custom PR Challenge Created",
          description: `${res.sim.hiddenBugsCount} planted bugs/nits ready for your review.`,
        });
      }
    });
  };

  const handleSubmitReview = () => {
    if (!activeSim) return;
    if (reviewDraft.trim().length < 25) {
      toast({
        title: "Review too brief",
        description: "Write detailed PR comments explaining bugs, risks, and nits (25+ chars).",
        variant: "destructive",
      });
      return;
    }

    startTransition(async () => {
      const res = await submitCodeReviewAction({
        simId: activeSim.id,
        reviewText: reviewDraft,
      });

      if (!res.success) {
        if (res.creditBalance !== undefined && res.creditBalance < 1) {
          setLowCreditsOpen(true);
        }
        toast({
          title: "Grading Failed",
          description: res.error || "Could not evaluate your PR review.",
          variant: "destructive",
        });
        return;
      }

      if (res.sim) {
        setSims((prev) => prev.map((s) => (s.id === res.sim!.id ? res.sim! : s)));
        if (res.creditBalance !== undefined) setCreditBalance(res.creditBalance);
        toast({
          title: `PR Review Graded: ${res.sim.score ?? 0}/100`,
          description: `Bug catch rate: ${res.sim.evaluation?.bugDetectionRate ?? 0}%`,
        });
      }
    });
  };

  const handleDelete = (id: string) => {
    startTransition(async () => {
      const res = await deleteCodeReviewSimAction(id);
      if (res.success) {
        const remaining = sims.filter((s) => s.id !== id);
        setSims(remaining);
        if (selectedId === id) {
          setSelectedId(remaining[0]?.id || null);
          setReviewDraft(remaining[0]?.candidateReviewText || "");
          if (remaining.length === 0) setIsComposeCustom(true);
        }
        toast({ title: "Simulation deleted" });
      }
    });
  };

  const renderDiffLines = (diffText: string) => {
    const lines = diffText.split("\n");
    return lines.map((line, idx) => {
      const isAdd = line.startsWith("+") && !line.startsWith("+++");
      const isDel = line.startsWith("-") && !line.startsWith("---");
      const isHunk = line.startsWith("@@") || line.startsWith("diff ") || line.startsWith("index ");

      return (
        <div
          key={idx}
          className={`flex font-mono text-xs leading-5 px-2 ${
            isAdd
              ? "bg-emerald-500/15 text-emerald-300"
              : isDel
              ? "bg-rose-500/15 text-rose-300"
              : isHunk
              ? "bg-sky-500/10 text-sky-400 font-semibold"
              : "text-foreground/85"
          }`}
        >
          <span className="w-8 shrink-0 select-none text-muted-foreground/60 text-right pr-3">
            {idx + 1}
          </span>
          <span className="whitespace-pre-wrap break-all">{line || " "}</span>
        </div>
      );
    });
  };

  const severityBadge = (sev: "BLOCKER" | "HIGH" | "NIT") =>
    sev === "BLOCKER"
      ? "bg-rose-500/15 text-rose-400 border-rose-500/30"
      : sev === "HIGH"
      ? "bg-amber-500/15 text-amber-400 border-amber-500/30"
      : "bg-sky-500/15 text-sky-400 border-sky-500/30";

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16">
      <LowCreditsModal
        open={lowCreditsOpen}
        onOpenChange={setLowCreditsOpen}
        actionName="PR Code Review Simulation"
        requiredCredits={1}
        currentBalance={creditBalance}
      />

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border/60 pb-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center text-purple-400">
              <GitPullRequest size={19} />
            </div>
            <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
              Live PR &amp; Code Review Simulation Arena
              <Badge
                variant="outline"
                className="text-xs bg-purple-500/10 text-purple-400 border-purple-500/25"
              >
                Phase 50
              </Badge>
            </h1>
          </div>
          <p className="text-sm text-muted-foreground">
            Spot subtle webhook, concurrency, SQL pool &amp; React race blockers inside realistic PR diffs — graded on invariant catch rate and Staff mentorship tone.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link href="/coach">
            <Button variant="outline" size="sm" className="gap-1.5 text-xs h-9">
              <ArrowLeft size={14} />
              AI Coach
            </Button>
          </Link>

          <Badge
            variant="secondary"
            className="px-3 py-1.5 font-mono text-xs flex items-center gap-1.5"
          >
            <Zap size={13} className="text-amber-500" />
            <span>{creditBalance} Credits</span>
          </Badge>

          <Button
            size="sm"
            onClick={() => setIsComposeCustom(true)}
            className="gap-1.5 bg-purple-600 hover:bg-purple-700 text-white text-xs h-9"
          >
            <PlusCircle size={14} />
            Generate Custom PR
          </Button>
        </div>
      </div>

      {/* Main Split Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: History & Curated PR Scenarios */}
        <div className="lg:col-span-4 space-y-4">
          <Card className="border-border/80 bg-card/60">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold flex items-center justify-between">
                <span>Your PR Sessions ({sims.length})</span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setIsComposeCustom(true)}
                  className="h-7 px-2 text-xs text-purple-400"
                >
                  + Custom PR
                </Button>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
              {sims.length === 0 ? (
                <p className="text-xs text-muted-foreground py-4 text-center">
                  No PR review sessions started yet. Launch one of the 0-credit diffs below!
                </p>
              ) : (
                sims.map((item) => {
                  const isSelected = !isComposeCustom && activeSim?.id === item.id;
                  return (
                    <div
                      key={item.id}
                      onClick={() => handleSelectSim(item)}
                      className={`group p-3 rounded-lg border cursor-pointer transition-all ${
                        isSelected
                          ? "border-purple-500/50 bg-purple-500/10"
                          : "border-border/60 bg-background/40 hover:border-border"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs font-semibold truncate">{item.title}</p>
                          <p className="text-[11px] text-muted-foreground truncate mt-0.5">
                            {item.domainTag.replace(/_/g, " ")} • {item.difficulty}
                          </p>
                        </div>
                        <Badge
                          variant="outline"
                          className={`text-[10px] font-mono shrink-0 ${
                            typeof item.score === "number"
                              ? item.score >= 80
                                ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/30"
                                : "bg-amber-500/15 text-amber-400 border-amber-500/30"
                              : "bg-muted text-muted-foreground"
                          }`}
                        >
                          {typeof item.score === "number" ? `${item.score}/100` : "OPEN"}
                        </Badge>
                      </div>
                      <div className="mt-2 flex items-center justify-between text-[11px] text-muted-foreground">
                        <span>{item.hiddenBugsCount} invariants</span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDelete(item.id);
                          }}
                          className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-destructive transition-opacity"
                          title="Delete simulation"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>

          {/* 0-Credit Curated PR Packs */}
          <Card className="border-border/80 bg-card/60">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold flex items-center gap-1.5">
                <Sparkles size={14} className="text-amber-400" />
                Curated Interview PRs (0 Credits to Open)
              </CardTitle>
              <CardDescription className="text-xs">
                Modeled on live Stripe, Postgres, and React PR review loops.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {Object.values(CURATED_PR_REVIEWS).map((preset) => (
                <Button
                  key={preset.id}
                  variant="outline"
                  size="sm"
                  disabled={isPending}
                  onClick={() => handleStartCurated(preset.id)}
                  className="w-full justify-between text-xs h-auto py-2 px-3 text-left"
                >
                  <div className="min-w-0 pr-2">
                    <div className="font-medium truncate">{preset.title}</div>
                    <div className="text-[10px] text-muted-foreground">
                      {preset.difficulty} • {preset.hiddenBugs.length} hidden issues
                    </div>
                  </div>
                  <ChevronRight size={14} className="shrink-0 text-muted-foreground" />
                </Button>
              ))}
            </CardContent>
          </Card>
        </div>

        {/* Right Main Arena */}
        <div className="lg:col-span-8 space-y-6">
          {isComposeCustom || !activeSim ? (
            <Card className="border-border/80 bg-card/70">
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <CardTitle className="text-lg">
                      Generate a Custom PR Code Review Round
                    </CardTitle>
                    <CardDescription className="text-xs mt-1">
                      Synthesizes a buggy git diff with hidden concurrency, SQL, or security flaws (1 Credit).
                    </CardDescription>
                  </div>
                  {activeSim && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setIsComposeCustom(false)}
                      className="text-xs"
                    >
                      Back to PR Diff
                    </Button>
                  )}
                </div>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="space-y-2">
                  <label className="text-xs font-medium text-muted-foreground">
                    Failure Domain
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {CODE_REVIEW_DOMAINS.map((d) => (
                      <button
                        key={d.value}
                        type="button"
                        onClick={() => setDomainTag(d.value)}
                        className={`p-3 rounded-lg border text-left transition-all ${
                          domainTag === d.value
                            ? "border-purple-500/60 bg-purple-500/10"
                            : "border-border/60 bg-background/40 hover:border-border"
                        }`}
                      >
                        <div className="text-xs font-semibold">{d.label}</div>
                        <div className="text-[11px] text-muted-foreground mt-0.5">
                          {d.focus}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-muted-foreground">
                      Difficulty Calibration
                    </label>
                    <select
                      value={difficulty}
                      onChange={(e) =>
                        setDifficulty(e.target.value as CodeReviewDifficulty)
                      }
                      className="w-full h-9 rounded-md border border-input bg-background px-3 text-xs"
                    >
                      <option value="SENIOR">Senior Engineer (L5)</option>
                      <option value="STAFF">Staff Engineer (L6)</option>
                      <option value="FOUNDING">Founding Engineer</option>
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-muted-foreground">
                      Optional Scenario Focus
                    </label>
                    <Input
                      value={customTopic}
                      onChange={(e) => setCustomTopic(e.target.value)}
                      placeholder="e.g. Multi-tenant Redis rate limiter"
                    />
                  </div>
                </div>

                <div className="flex justify-end pt-2">
                  <Button
                    onClick={handleGenerateCustomPR}
                    disabled={isPending}
                    className="gap-2 bg-purple-600 hover:bg-purple-700 text-white"
                  >
                    {isPending ? (
                      <Loader2 size={15} className="animate-spin" />
                    ) : (
                      <GitPullRequest size={15} />
                    )}
                    Create Custom PR Diff (1 Credit)
                  </Button>
                </div>
              </CardContent>
            </Card>
          ) : (
            <>
              {/* PR Header Banner */}
              <Card className="border-border/80 bg-card/70">
                <CardContent className="p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="outline" className="text-xs">
                          {activeSim.domainTag.replace(/_/g, " ")}
                        </Badge>
                        <Badge variant="secondary" className="text-xs">
                          {activeSim.difficulty}
                        </Badge>
                        <Badge
                          variant="outline"
                          className={`text-xs ${
                            activeSim.status === "REVIEWED"
                              ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/30"
                              : "bg-amber-500/15 text-amber-400 border-amber-500/30"
                          }`}
                        >
                          {activeSim.status === "REVIEWED" ? "Graded" : "Awaiting Review"}
                        </Badge>
                      </div>
                      <h2 className="text-lg font-bold font-mono">{activeSim.title}</h2>
                    </div>

                    {typeof activeSim.score === "number" && (
                      <div className="px-4 py-2 rounded-xl border border-purple-500/30 bg-purple-500/10 text-purple-300 text-center">
                        <div className="text-xl font-bold font-mono">{activeSim.score}/100</div>
                        <div className="text-[10px] uppercase tracking-wider font-semibold">
                          Staff Bar
                        </div>
                      </div>
                    )}
                  </div>

                  <p className="text-xs text-muted-foreground leading-relaxed">
                    <strong>Author PR Note:</strong> {activeSim.prSummary}
                  </p>
                </CardContent>
              </Card>

              {/* Unified Git Diff Box */}
              <Card className="border-border/80 bg-zinc-950/80 overflow-hidden">
                <CardHeader className="py-2.5 px-4 border-b border-border/60 bg-muted/30 flex flex-row items-center justify-between">
                  <span className="text-xs font-mono font-semibold flex items-center gap-1.5">
                    <FileCode size={14} className="text-purple-400" />
                    Unified PR Diff ({activeSim.hiddenBugsCount} planted bugs/nits to detect)
                  </span>
                </CardHeader>
                <CardContent className="p-0 overflow-x-auto max-h-[380px] overflow-y-auto py-2">
                  {renderDiffLines(activeSim.diffText)}
                </CardContent>
              </Card>

              {/* Candidate Review Submission Box */}
              <Card className="border-border/80 bg-card/70">
                <CardHeader className="pb-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <CardTitle className="text-sm font-semibold">
                        Your Annotated PR Review Comments
                      </CardTitle>
                      <CardDescription className="text-xs mt-0.5">
                        Call out blocking production flaws cleanly and tag minor polish as [Nit].
                      </CardDescription>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => handleAppendSnippet("[Blocker]")}
                        className="h-7 px-2 text-[11px] font-mono text-rose-400"
                      >
                        + [Blocker]
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => handleAppendSnippet("[Nit]")}
                        className="h-7 px-2 text-[11px] font-mono text-sky-400"
                      >
                        + [Nit]
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => handleAppendSnippet("[Question]")}
                        className="h-7 px-2 text-[11px] font-mono text-amber-400"
                      >
                        + [Question]
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <Textarea
                    rows={6}
                    value={reviewDraft}
                    onChange={(e) => setReviewDraft(e.target.value)}
                    placeholder="Example:
[Blocker] Line 5: Calling req.json() directly bypasses Stripe HMAC signature verification...
[Blocker] Lines 14-21: No idempotency deduplication on event.id so Stripe retries will double-credit users...
[Nit] Line 23: Avoid logging customer_email PII to stdout."
                    className="text-xs font-mono leading-relaxed"
                  />

                  <div className="flex items-center justify-between">
                    <span className="text-xs text-muted-foreground">
                      Graded on bug detection %, [Blocker] vs [Nit] calibration &amp; collaborative tone.
                    </span>
                    <Button
                      onClick={handleSubmitReview}
                      disabled={isPending}
                      className="gap-2 bg-purple-600 hover:bg-purple-700 text-white"
                    >
                      {isPending ? (
                        <Loader2 size={14} className="animate-spin" />
                      ) : (
                        <Send size={14} />
                      )}
                      Submit PR Review (1 Credit)
                    </Button>
                  </div>
                </CardContent>
              </Card>

              {/* Evaluation Scorecard (when graded) */}
              {activeSim.evaluation && (
                <Tabs defaultValue="scorecard" className="space-y-4">
                  <TabsList>
                    <TabsTrigger value="scorecard">
                      Evaluation Scorecard ({activeSim.evaluation.overallScore}/100)
                    </TabsTrigger>
                    <TabsTrigger value="model-review">Model Staff Review</TabsTrigger>
                  </TabsList>

                  <TabsContent value="scorecard" className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <Card className="bg-card/60 border-border/80">
                        <CardContent className="p-4">
                          <p className="text-[11px] text-muted-foreground uppercase">Overall Score</p>
                          <p className="text-xl font-bold font-mono text-purple-400 mt-0.5 flex items-center gap-1.5">
                            <Award size={16} />
                            {activeSim.evaluation.overallScore}/100
                          </p>
                        </CardContent>
                      </Card>
                      <Card className="bg-card/60 border-border/80">
                        <CardContent className="p-4">
                          <p className="text-[11px] text-muted-foreground uppercase">Bug Catch Rate</p>
                          <p className="text-xl font-bold font-mono text-emerald-400 mt-0.5">
                            {activeSim.evaluation.bugDetectionRate}%
                          </p>
                        </CardContent>
                      </Card>
                      <Card className="bg-card/60 border-border/80">
                        <CardContent className="p-4">
                          <p className="text-[11px] text-muted-foreground uppercase">Mentorship Tone</p>
                          <p className="text-xl font-bold font-mono text-sky-400 mt-0.5">
                            {activeSim.evaluation.toneScore}/100
                          </p>
                        </CardContent>
                      </Card>
                    </div>

                    {/* Tone & Calibration */}
                    <Card className="border-border/80 bg-card/60">
                      <CardContent className="p-4 space-y-2 text-xs">
                        <p>
                          <strong>Severity Calibration:</strong>{" "}
                          <span className="text-muted-foreground">
                            {activeSim.evaluation.nitVsBlockerCalibration}
                          </span>
                        </p>
                        <p>
                          <strong>Tone Assessment:</strong>{" "}
                          <span className="text-muted-foreground">
                            {activeSim.evaluation.toneCritique}
                          </span>
                        </p>
                      </CardContent>
                    </Card>

                    {/* Caught */}
                    <Card className="border-border/80 bg-card/60">
                      <CardHeader className="pb-2">
                        <CardTitle className="text-sm font-semibold flex items-center gap-1.5 text-emerald-400">
                          <CheckCircle2 size={15} />
                          Caught Findings ({activeSim.evaluation.caughtFindings.length})
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-1.5">
                        {activeSim.evaluation.caughtFindings.map((f, idx) => (
                          <div key={idx} className="text-xs flex items-start gap-2">
                            <Check size={13} className="text-emerald-400 shrink-0 mt-0.5" />
                            <span>{f}</span>
                          </div>
                        ))}
                      </CardContent>
                    </Card>

                    {/* Missed */}
                    {activeSim.evaluation.missedBlockers.length > 0 && (
                      <Card className="border-border/80 bg-card/60">
                        <CardHeader className="pb-2">
                          <CardTitle className="text-sm font-semibold flex items-center gap-1.5 text-rose-400">
                            <ShieldAlert size={15} />
                            Missed Invariants &amp; Bugs ({activeSim.evaluation.missedBlockers.length})
                          </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-3">
                          {activeSim.evaluation.missedBlockers.map((mb, idx) => (
                            <div
                              key={idx}
                              className="p-3 rounded-lg bg-background/50 border border-border/60 space-y-1"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-semibold flex items-center gap-1.5">
                                  <AlertTriangle size={13} className="text-amber-400" />
                                  {mb.title} ({mb.lineHint})
                                </span>
                                <Badge
                                  variant="outline"
                                  className={`text-[10px] ${severityBadge(mb.severity)}`}
                                >
                                  {mb.severity}
                                </Badge>
                              </div>
                              <p className="text-xs text-muted-foreground leading-relaxed">
                                {mb.explanation}
                              </p>
                            </div>
                          ))}
                        </CardContent>
                      </Card>
                    )}
                  </TabsContent>

                  <TabsContent value="model-review">
                    <Card className="border-border/80 bg-card/60">
                      <CardHeader className="pb-2">
                        <div className="flex items-center justify-between gap-2">
                          <CardTitle className="text-sm font-semibold">
                            Reference Staff-Level PR Review Comment
                          </CardTitle>
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() =>
                              handleCopy(activeSim.evaluation!.modelStaffReview, "model-pr")
                            }
                            className="h-8 gap-1.5 text-xs"
                          >
                            {copiedKey === "model-pr" ? (
                              <Check size={13} className="text-emerald-400" />
                            ) : (
                              <Copy size={13} />
                            )}
                            Copy
                          </Button>
                        </div>
                      </CardHeader>
                      <CardContent>
                        <div className="p-4 rounded-lg bg-background/70 border border-border/60 text-xs whitespace-pre-wrap leading-relaxed">
                          {activeSim.evaluation.modelStaffReview}
                        </div>
                      </CardContent>
                    </Card>
                  </TabsContent>
                </Tabs>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
