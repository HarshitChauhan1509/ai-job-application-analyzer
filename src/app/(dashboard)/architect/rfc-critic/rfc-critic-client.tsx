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
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { LowCreditsModal } from "@/components/credits/low-credits-modal";
import {
  FileCheck,
  Sparkles,
  PlusCircle,
  Trash2,
  Copy,
  Check,
  Loader2,
  Zap,
  ArrowLeft,
  AlertTriangle,
  ShieldCheck,
  Layers,
  MessageSquare,
  CheckCircle2,
  Scale,
} from "lucide-react";
import {
  ArchitectureRfcReviewItem,
  RfcImportableSeed,
  runRfcCritiqueAction,
  loadPresetRfcCritiqueAction,
  deleteRfcCritiqueAction,
} from "@/app/actions/rfc-critic";
import {
  RFC_CRITIC_PRESETS,
  RFC_REVIEWER_PERSONAS,
  RFC_SCALE_TIERS,
  RfcReviewerPersona,
  RfcScaleTier,
} from "@/lib/ai/rfc-critic";

interface RfcCriticClientProps {
  initialReviews: ArchitectureRfcReviewItem[];
  importSeeds: RfcImportableSeed[];
  initialCreditBalance: number;
}

function verdictMeta(verdict: string) {
  switch (verdict) {
    case "APPROVED_WITH_MINOR_COMMENTS":
      return {
        label: "Approved (Minor Nits)",
        badge: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30",
      };
    case "BLOCKING_ARCHITECTURE_FLAW":
      return {
        label: "Blocked at Review",
        badge: "bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30",
      };
    default:
      return {
        label: "Revisions Required",
        badge: "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30",
      };
  }
}

export function RfcCriticClient({
  initialReviews,
  importSeeds,
  initialCreditBalance,
}: RfcCriticClientProps) {
  const { toast } = useToast();
  const [isPending, startTransition] = useTransition();

  const [reviews, setReviews] = useState<ArchitectureRfcReviewItem[]>(initialReviews);
  const [selectedId, setSelectedId] = useState<string | null>(
    initialReviews[0]?.id || null
  );
  const [isComposeMode, setIsComposeMode] = useState<boolean>(
    initialReviews.length === 0
  );
  const [creditBalance, setCreditBalance] = useState<number>(initialCreditBalance);
  const [lowCreditsOpen, setLowCreditsOpen] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Form state
  const [title, setTitle] = useState<string>("");
  const [reviewerPersona, setReviewerPersona] =
    useState<RfcReviewerPersona>("PRAGMATIC_PRINCIPAL");
  const [targetScaleTier, setTargetScaleTier] =
    useState<RfcScaleTier>("SERIES_B_HIGH_QPS");
  const [rfcDraftText, setRfcDraftText] = useState<string>("");

  const activeReview = useMemo(
    () => reviews.find((r) => r.id === selectedId) || reviews[0] || null,
    [reviews, selectedId]
  );

  const handleCopy = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    toast({ title: "Copied Markdown addendum" });
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const handleImportSeed = (seedId: string) => {
    const found = importSeeds.find((s) => s.id === seedId);
    if (!found) return;
    setTitle(found.title);
    setRfcDraftText(found.draftText);
    toast({ title: `Imported draft from ${found.sourceLabel}` });
  };

  const handleRunCritique = () => {
    if (rfcDraftText.trim().length < 40) {
      toast({
        title: "RFC draft too short",
        description: "Paste at least 40 characters of architecture notes or RFC text.",
        variant: "destructive",
      });
      return;
    }

    startTransition(async () => {
      const res = await runRfcCritiqueAction({
        title,
        reviewerPersona,
        targetScaleTier,
        rfcDraftText,
      });

      if (!res.success) {
        if (typeof res.creditBalance === "number" && res.creditBalance < 1) {
          setLowCreditsOpen(true);
        }
        toast({
          title: "RFC Critique failed",
          description: res.error || "Unable to review RFC",
          variant: "destructive",
        });
        return;
      }

      if (res.review) {
        setReviews((prev) => [res.review!, ...prev]);
        setSelectedId(res.review.id);
        setIsComposeMode(false);
      }
      if (typeof res.creditBalance === "number") {
        setCreditBalance(res.creditBalance);
      }
      toast({
        title: "RFC Design Review Completed",
        description: "Scored 5 axes & flagged blocking flaws + L7 defense Q&A.",
      });
    });
  };

  const handleLoadPreset = (presetId: string) => {
    startTransition(async () => {
      const res = await loadPresetRfcCritiqueAction(presetId);
      if (res.success && res.review) {
        setReviews((prev) => [res.review!, ...prev]);
        setSelectedId(res.review.id);
        setIsComposeMode(false);
        toast({ title: "Loaded benchmark RFC critique (0 credits)" });
      } else {
        toast({
          title: "Load failed",
          description: res.error,
          variant: "destructive",
        });
      }
    });
  };

  const handleDelete = (id: string) => {
    startTransition(async () => {
      const res = await deleteRfcCritiqueAction(id);
      if (res.success) {
        const remaining = reviews.filter((r) => r.id !== id);
        setReviews(remaining);
        if (selectedId === id) {
          setSelectedId(remaining[0]?.id || null);
          if (remaining.length === 0) setIsComposeMode(true);
        }
        toast({ title: "Deleted RFC critique" });
      }
    });
  };

  const axisList = activeReview
    ? [
        { label: "Problem & Non-Goals", score: activeReview.report.axisScores.problemAndNonGoals },
        { label: "Safety & Idempotency", score: activeReview.report.axisScores.failureModesAndDataSafety },
        { label: "Backfill & Rollback", score: activeReview.report.axisScores.rolloutAndMigrationSafety },
        { label: "Simplicity & FinOps", score: activeReview.report.axisScores.operationalSimplicityCost },
        { label: "Observability & SLOs", score: activeReview.report.axisScores.observabilityAndSlos },
      ]
    : [];

  return (
    <div className="flex-1 space-y-6 p-6 md:p-8 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border/60 pb-5">
        <div>
          <div className="flex items-center gap-2 text-sm text-muted-foreground mb-1.5">
            <Link href="/dashboard" className="hover:text-foreground">
              Dashboard
            </Link>
            <span>/</span>
            <Link href="/architect" className="hover:text-foreground">
              System Architect
            </Link>
            <span>/</span>
            <span className="text-foreground font-medium">Staff RFC Critic</span>
          </div>
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-500">
              <FileCheck size={22} />
            </div>
            <div>
              <h1 className="text-2xl md:text-3xl font-bold tracking-tight">
                AI Staff RFC & Architecture Design-Doc Critic
              </h1>
              <p className="text-muted-foreground text-sm mt-0.5">
                Stress-test design docs against adversarial Principal Engineers for dual-write races, missing rollbacks & over-engineering.
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link href="/architect">
            <Button variant="outline" size="sm" className="gap-1.5">
              <ArrowLeft size={14} />
              <span>Architect Studio</span>
            </Button>
          </Link>
          <Badge variant="outline" className="px-3 py-1.5 font-mono text-xs gap-1.5">
            <Zap size={13} className="text-amber-500" />
            {creditBalance} Credits
          </Badge>
          <Button
            onClick={() => setIsComposeMode(true)}
            className="gap-2 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold"
          >
            <PlusCircle size={15} />
            <span>Submit RFC Draft</span>
          </Button>
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Sidebar */}
        <div className="lg:col-span-4 space-y-4">
          <Card className="border-border/80">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold">
                Reviewed RFCs ({reviews.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {reviews.length === 0 ? (
                <p className="text-xs text-muted-foreground py-3">
                  No RFC critiques yet. Paste an architecture proposal on the right or try a 0-credit benchmark below.
                </p>
              ) : (
                reviews.map((rev) => {
                  const meta = verdictMeta(rev.approvalVerdict);
                  const active = !isComposeMode && activeReview?.id === rev.id;
                  return (
                    <div
                      key={rev.id}
                      onClick={() => {
                        setSelectedId(rev.id);
                        setIsComposeMode(false);
                      }}
                      className={`p-3 rounded-lg border cursor-pointer transition-all ${
                        active
                          ? "border-indigo-500/60 bg-indigo-500/5 shadow-xs"
                          : "border-border/70 hover:bg-muted/50"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-semibold text-sm line-clamp-1">
                            {rev.title}
                          </div>
                          <div className="text-[11px] text-muted-foreground truncate">
                            {rev.reviewerPersona.replace(/_/g, " ")}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDelete(rev.id);
                          }}
                          className="text-muted-foreground hover:text-destructive p-1"
                          title="Delete critique"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                      <div className="flex items-center justify-between mt-2">
                        <Badge variant="outline" className={`text-[10px] ${meta.badge}`}>
                          {meta.label}
                        </Badge>
                        <span className="text-xs font-mono font-semibold">
                          Rigor: {rev.rigorScore}/100
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>

          <Card className="border-border/80 bg-muted/20">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <Sparkles size={15} className="text-indigo-500" />
                <span>0-Credit Benchmark RFCs</span>
              </CardTitle>
              <CardDescription className="text-xs">
                Compare an over-engineered microservice mesh vs. a Principal-approved outbox RFC.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {Object.values(RFC_CRITIC_PRESETS).map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  disabled={isPending}
                  onClick={() => handleLoadPreset(preset.id)}
                  className="w-full text-left p-3 rounded-lg border border-border/70 bg-card hover:border-indigo-500/40 transition-colors space-y-1 cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold">{preset.label}</span>
                    <Badge variant="secondary" className="text-[10px]">
                      {preset.badge}
                    </Badge>
                  </div>
                  <p className="text-[11px] text-muted-foreground line-clamp-2">
                    {preset.title}
                  </p>
                </button>
              ))}
            </CardContent>
          </Card>
        </div>

        {/* Right Panel */}
        <div className="lg:col-span-8">
          {isComposeMode || !activeReview ? (
            <Card className="border-border/80">
              <CardHeader>
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <CardTitle className="text-lg">
                      Submit Architecture Proposal / RFC Draft for Principal Review
                    </CardTitle>
                    <CardDescription className="text-xs mt-1">
                      Audits non-goals, dual-write safety, backfill/rollback rigor, stack complexity & L7 defense questions.
                    </CardDescription>
                  </div>
                  {reviews.length > 0 && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setIsComposeMode(false)}
                    >
                      View Selected Critique
                    </Button>
                  )}
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {importSeeds.length > 0 && (
                  <div className="p-3 rounded-lg border border-border/70 bg-muted/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <span className="text-xs font-medium">
                      Import from Architect / Case Studies:
                    </span>
                    <select
                      onChange={(e) => handleImportSeed(e.target.value)}
                      defaultValue=""
                      className="text-xs rounded-md border border-border bg-background px-2.5 py-1.5"
                    >
                      <option value="">Choose existing design...</option>
                      {importSeeds.map((seed) => (
                        <option key={seed.id} value={seed.id}>
                          [{seed.sourceLabel}] {seed.title}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label className="text-xs">RFC Title</Label>
                    <Input
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="e.g. RFC-029: Multi-Region Tenant Sharding & Webhook Outbox"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">Target Production Scale</Label>
                    <select
                      value={targetScaleTier}
                      onChange={(e) =>
                        setTargetScaleTier(e.target.value as RfcScaleTier)
                      }
                      className="w-full h-9 rounded-md border border-border bg-background px-3 text-xs"
                    >
                      {RFC_SCALE_TIERS.map((tier) => (
                        <option key={tier.value} value={tier.value}>
                          {tier.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs">Adversarial Reviewer Persona</Label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {RFC_REVIEWER_PERSONAS.map((persona) => (
                      <button
                        key={persona.value}
                        type="button"
                        onClick={() => setReviewerPersona(persona.value)}
                        className={`p-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                          reviewerPersona === persona.value
                            ? "border-indigo-500 bg-indigo-500/10"
                            : "border-border hover:bg-muted/50"
                        }`}
                      >
                        <div className="text-xs font-semibold">{persona.label}</div>
                        <div className="text-[11px] text-muted-foreground line-clamp-2 mt-0.5">
                          {persona.focus}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs">
                    RFC / Technical Design Doc Draft (Goals, Architecture, Schema/Queue Flow, Migration, SLOs)
                  </Label>
                  <Textarea
                    rows={8}
                    value={rfcDraftText}
                    onChange={(e) => setRfcDraftText(e.target.value)}
                    placeholder="Paste your RFC markdown, system design notes, or take-home architecture summary here..."
                  />
                </div>

                <div className="flex justify-end">
                  <Button
                    disabled={isPending}
                    onClick={handleRunCritique}
                    className="gap-2 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold"
                  >
                    {isPending ? (
                      <Loader2 size={16} className="animate-spin" />
                    ) : (
                      <Sparkles size={16} />
                    )}
                    <span>Run Principal RFC Review (1 Credit)</span>
                  </Button>
                </div>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-5">
              {/* Top Verdict Banner */}
              <Card className="border-indigo-500/30">
                <CardContent className="p-5 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h2 className="text-xl font-bold">{activeReview.title}</h2>
                        <Badge
                          variant="outline"
                          className={verdictMeta(activeReview.approvalVerdict).badge}
                        >
                          {verdictMeta(activeReview.approvalVerdict).label}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Reviewer: {activeReview.reviewerPersona.replace(/_/g, " ")} • Scale:{" "}
                        {activeReview.targetScaleTier.replace(/_/g, " ")} • Rigor Score:{" "}
                        <span className="font-mono font-bold text-foreground">
                          {activeReview.rigorScore}/100
                        </span>
                      </p>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setIsComposeMode(true)}
                      className="gap-1.5"
                    >
                      <PlusCircle size={14} />
                      <span>Review Another RFC</span>
                    </Button>
                  </div>

                  <p className="text-sm bg-muted/40 p-3.5 rounded-lg border border-border/60 leading-relaxed">
                    {activeReview.report.executiveCritiqueSummary}
                  </p>

                  {/* 5 Axis Scores */}
                  <div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5">
                    {axisList.map((ax) => (
                      <div
                        key={ax.label}
                        className="p-2.5 rounded-lg border border-border/70 space-y-1.5"
                      >
                        <div className="text-[11px] text-muted-foreground line-clamp-1">
                          {ax.label}
                        </div>
                        <div className="text-base font-bold font-mono">{ax.score}/100</div>
                        <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              ax.score >= 80
                                ? "bg-emerald-500"
                                : ax.score >= 60
                                ? "bg-amber-500"
                                : "bg-rose-500"
                            }`}
                            style={{ width: `${ax.score}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>

              <Tabs defaultValue="comments" className="w-full">
                <TabsList className="grid grid-cols-3 w-full">
                  <TabsTrigger value="comments" className="gap-1.5 text-xs">
                    <AlertTriangle size={14} />
                    <span>Blocking Comments</span>
                  </TabsTrigger>
                  <TabsTrigger value="backfill" className="gap-1.5 text-xs">
                    <Layers size={14} />
                    <span>Simplicity & Backfill</span>
                  </TabsTrigger>
                  <TabsTrigger value="defense" className="gap-1.5 text-xs">
                    <MessageSquare size={14} />
                    <span>L7 Defense Q&A</span>
                  </TabsTrigger>
                </TabsList>

                {/* Tab 1: Blocking Comments */}
                <TabsContent value="comments" className="space-y-3 mt-4">
                  {activeReview.report.blockingComments.map((c, idx) => (
                    <Card key={idx} className="border-border/80">
                      <CardContent className="p-4 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <Badge
                              variant="outline"
                              className={
                                c.severity === "BLOCKER"
                                  ? "bg-rose-500/15 text-rose-500 border-rose-500/30"
                                  : c.severity === "MAJOR"
                                  ? "bg-amber-500/15 text-amber-500 border-amber-500/30"
                                  : "bg-blue-500/15 text-blue-500 border-blue-500/30"
                              }
                            >
                              {c.severity}
                            </Badge>
                            <h3 className="text-sm font-bold">{c.critiqueTitle}</h3>
                          </div>
                          <span className="text-[11px] font-mono text-muted-foreground">
                            {c.sectionTarget}
                          </span>
                        </div>
                        <p className="text-xs text-muted-foreground leading-relaxed">
                          <span className="font-semibold text-foreground">Prod Failure Risk:</span>{" "}
                          {c.failureScenario}
                        </p>
                        <div className="text-xs bg-emerald-500/10 border border-emerald-500/20 rounded-md p-2.5 text-emerald-700 dark:text-emerald-300">
                          <span className="font-semibold">Required Fix:</span>{" "}
                          {c.requiredFix}
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </TabsContent>

                {/* Tab 2: Simplicity Check + Copyable Rollback/Backfill Section */}
                <TabsContent value="backfill" className="space-y-4 mt-4">
                  <Card
                    className={`border ${
                      activeReview.report.simplerAlternativeCheck.overEngineeringDetected
                        ? "border-amber-500/40 bg-amber-500/5"
                        : "border-emerald-500/30 bg-emerald-500/5"
                    }`}
                  >
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm font-semibold flex items-center gap-2">
                        {activeReview.report.simplerAlternativeCheck.overEngineeringDetected ? (
                          <Scale size={15} className="text-amber-500" />
                        ) : (
                          <CheckCircle2 size={15} className="text-emerald-500" />
                        )}
                        <span>
                          {activeReview.report.simplerAlternativeCheck.overEngineeringDetected
                            ? "Over-Engineering Warning — Boring-Tech Check"
                            : "Stack Complexity Matches Target Scale"}
                        </span>
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-2 text-xs leading-relaxed">
                      <p>{activeReview.report.simplerAlternativeCheck.diagnosis}</p>
                      <div className="p-2.5 rounded-md bg-background/80 border border-border/60">
                        <span className="font-semibold">Boring-Tech Baseline:</span>{" "}
                        {activeReview.report.simplerAlternativeCheck.boringTechAlternative}
                      </div>
                    </CardContent>
                  </Card>

                  <Card className="border-border/80">
                    <CardHeader className="pb-2 flex flex-row items-center justify-between gap-2">
                      <div>
                        <CardTitle className="text-sm font-semibold flex items-center gap-2">
                          <ShieldCheck size={15} className="text-indigo-500" />
                          <span>Ready-to-Paste Backfill & Rollback Section</span>
                        </CardTitle>
                        <CardDescription className="text-xs">
                          Drop directly into your RFC before engineering sign-off.
                        </CardDescription>
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          handleCopy(
                            activeReview.report.missingBackfillAndRollbackMarkdown,
                            "backfill-md"
                          )
                        }
                        className="gap-1.5"
                      >
                        {copiedKey === "backfill-md" ? (
                          <Check size={13} className="text-emerald-500" />
                        ) : (
                          <Copy size={13} />
                        )}
                        <span>Copy Markdown</span>
                      </Button>
                    </CardHeader>
                    <CardContent>
                      <pre className="text-xs whitespace-pre-wrap font-mono bg-muted/40 p-3.5 rounded-lg border border-border/60 leading-relaxed">
                        {activeReview.report.missingBackfillAndRollbackMarkdown}
                      </pre>
                    </CardContent>
                  </Card>
                </TabsContent>

                {/* Tab 3: L7 Design-Review Defense Q&A */}
                <TabsContent value="defense" className="space-y-3 mt-4">
                  {activeReview.report.defenseQAndA.map((qa, idx) => (
                    <Card key={idx} className="border-border/80">
                      <CardContent className="p-4 space-y-2">
                        <div className="text-sm font-bold">
                          Q{idx + 1}: {qa.question}
                        </div>
                        <div className="text-[11px] text-muted-foreground">
                          <span className="font-semibold">Why the panel asks:</span>{" "}
                          {qa.whyReviewerAsks}
                        </div>
                        <div className="text-xs bg-indigo-500/5 border border-indigo-500/20 rounded-md p-2.5 leading-relaxed">
                          <span className="font-semibold text-indigo-600 dark:text-indigo-400">
                            Staff Defense Talking Point:
                          </span>{" "}
                          {qa.staffDefenseTalkingPoint}
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </TabsContent>
              </Tabs>
            </div>
          )}
        </div>
      </div>

      <LowCreditsModal
        open={lowCreditsOpen}
        onOpenChange={setLowCreditsOpen}
        actionName="Staff RFC Architecture Review"
        requiredCredits={1}
        currentBalance={creditBalance}
      />
    </div>
  );
}
