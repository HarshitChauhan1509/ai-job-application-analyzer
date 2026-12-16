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
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { LowCreditsModal } from "@/components/credits/low-credits-modal";
import {
  Award,
  Sparkles,
  PlusCircle,
  AlertTriangle,
  Loader2,
  Trash2,
  Zap,
  ArrowRight,
  ChevronRight,
  BarChart3,
  ShieldAlert,
  Rocket,
  BookMarked,
  FileCode2,
  Terminal,
  Briefcase,
} from "lucide-react";
import {
  LevelingAuditItem,
  runLevelingCalibrationAction,
  loadPresetLevelingAuditAction,
  deleteLevelingAuditAction,
} from "@/app/actions/leveling";
import {
  LEVELING_PRESETS,
  LEVELING_TRACKS,
  LevelingDossierSignals,
  TargetEngineeringLevel,
} from "@/lib/ai/leveling-generator";

interface LevelingClientProps {
  initialAudits: LevelingAuditItem[];
  initialSignals: LevelingDossierSignals;
  initialCreditBalance: number;
}

export function LevelingClient({
  initialAudits,
  initialSignals,
  initialCreditBalance,
}: LevelingClientProps) {
  const { toast } = useToast();
  const [isPending, startTransition] = useTransition();

  const [audits, setAudits] = useState<LevelingAuditItem[]>(initialAudits);
  const [selectedId, setSelectedId] = useState<string | null>(
    initialAudits[0]?.id || null
  );
  const [isComposeMode, setIsComposeMode] = useState<boolean>(
    initialAudits.length === 0
  );
  const [creditBalance, setCreditBalance] = useState<number>(initialCreditBalance);
  const [lowCreditsOpen, setLowCreditsOpen] = useState(false);

  // Builder state
  const [targetLevelInput, setTargetLevelInput] =
    useState<TargetEngineeringLevel>("L6_STAFF");
  const [extraContextInput, setExtraContextInput] = useState("");

  const activeAudit = useMemo(
    () => audits.find((a) => a.id === selectedId) || audits[0] || null,
    [audits, selectedId]
  );

  const handleRunAudit = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await runLevelingCalibrationAction({
        targetLevel: targetLevelInput,
        extraContext: extraContextInput,
      });

      if (!res.success) {
        if (typeof res.creditBalance === "number" && res.creditBalance < 1) {
          setCreditBalance(res.creditBalance);
          setLowCreditsOpen(true);
        } else {
          toast({
            title: "Calibration audit failed",
            description: res.error || "Please try again.",
            variant: "destructive",
          });
        }
        return;
      }

      if (typeof res.creditBalance === "number") {
        setCreditBalance(res.creditBalance);
      }

      if (res.audit) {
        setAudits((prev) => [res.audit!, ...prev]);
        setSelectedId(res.audit.id);
        setIsComposeMode(false);
        toast({
          title: `Calibrated: ${res.audit.calibratedLevel}`,
          description: `Readiness Score: ${res.audit.readinessScore}/100`,
        });
      }
    });
  };

  const handleLoadPreset = (presetId: string) => {
    startTransition(async () => {
      const res = await loadPresetLevelingAuditAction(presetId);
      if (res.success && res.audit) {
        setAudits((prev) => [res.audit!, ...prev]);
        setSelectedId(res.audit.id);
        setIsComposeMode(false);
        toast({ title: "Loaded benchmark calibration audit" });
      }
    });
  };

  const handleDelete = (id: string) => {
    startTransition(async () => {
      const res = await deleteLevelingAuditAction(id);
      if (res.success) {
        const remaining = audits.filter((a) => a.id !== id);
        setAudits(remaining);
        if (selectedId === id) {
          setSelectedId(remaining[0]?.id || null);
          if (remaining.length === 0) setIsComposeMode(true);
        }
        toast({ title: "Audit deleted" });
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
              <Award size={12} /> Hiring Committee Calibration
            </Badge>
            <Badge variant="outline" className="text-xs font-mono">
              {creditBalance} AI Credits
            </Badge>
          </div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight">
            Engineering Leveling &amp; Down-Level Risk Auditor
          </h1>
          <p className="text-sm text-muted-foreground max-w-2xl">
            Audit your live STAR stories, RFC case studies, experience history, and debugging drill scores against L5 Senior, L6 Staff, L7 Principal, and EM leveling bars.
          </p>
        </div>

        <Button
          size="sm"
          onClick={() => setIsComposeMode((prev) => !prev)}
          className="gap-1.5 font-semibold shrink-0"
        >
          <PlusCircle size={15} />
          <span>{isComposeMode && activeAudit ? "View Active Audit" : "Run New Audit"}</span>
        </Button>
      </div>

      {/* Live Cross-Module Signal Evidence Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          {
            label: "Experience Roles",
            val: initialSignals.experienceCount,
            href: "/profile",
            icon: Briefcase,
            color: "text-blue-500",
          },
          {
            label: "STAR Story Vault",
            val: `${initialSignals.storiesCount} (${initialSignals.storyCompetenciesCovered.length}/7 pillars)`,
            href: "/coach/stories",
            icon: BookMarked,
            color: "text-purple-500",
          },
          {
            label: "RFC Case Studies",
            val: `${initialSignals.caseStudiesCount} (${initialSignals.publishedStudiesCount} live)`,
            href: "/studies",
            icon: FileCode2,
            color: "text-emerald-500",
          },
          {
            label: "Graded Tech Drills",
            val:
              initialSignals.avgDrillScore !== null
                ? `${initialSignals.drillsCount} (avg ${initialSignals.avgDrillScore})`
                : `${initialSignals.drillsCount}`,
            href: "/coach/drills",
            icon: Terminal,
            color: "text-amber-500",
          },
        ].map((kpi) => (
          <Link key={kpi.label} href={kpi.href}>
            <Card className="border-border/70 hover:border-primary/40 transition-colors h-full">
              <CardContent className="p-4 flex items-center justify-between gap-2">
                <div>
                  <span className="text-xs text-muted-foreground block">{kpi.label}</span>
                  <span className="text-sm sm:text-base font-bold font-mono">{kpi.val}</span>
                </div>
                <kpi.icon size={18} className={kpi.color} />
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>

      {/* Split Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Sidebar */}
        <div className="lg:col-span-4 space-y-4">
          <Card className="border-border/80">
            <CardHeader className="pb-2.5">
              <CardTitle className="text-base flex items-center justify-between">
                <span>Saved Calibration Audits</span>
                <Badge variant="secondary" className="font-mono text-xs">
                  {audits.length}
                </Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 max-h-[340px] overflow-y-auto">
              {audits.length === 0 ? (
                <p className="text-xs text-muted-foreground text-center py-5">
                  Run a calibration audit on your dossier or load an L6/L7 benchmark below.
                </p>
              ) : (
                audits.map((aud) => {
                  const active = !isComposeMode && activeAudit?.id === aud.id;
                  return (
                    <button
                      key={aud.id}
                      type="button"
                      onClick={() => {
                        setSelectedId(aud.id);
                        setIsComposeMode(false);
                      }}
                      className={`w-full text-left p-3 rounded-lg border transition-all ${
                        active
                          ? "border-primary bg-primary/5 shadow-xs"
                          : "border-border/70 hover:bg-muted/50"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-semibold text-xs truncate">
                          Target: {aud.targetLevel.replace(/_/g, " ")}
                        </span>
                        <Badge className="font-mono text-[10px] shrink-0">
                          {aud.readinessScore}/100
                        </Badge>
                      </div>
                      <div className="text-[11px] text-muted-foreground truncate mt-1">
                        {aud.calibratedLevel}
                      </div>
                      <div className="mt-1.5 flex items-center justify-end text-[10px] text-primary font-medium">
                        Inspect <ChevronRight size={11} />
                      </div>
                    </button>
                  );
                })
              )}
            </CardContent>
          </Card>

          <Card className="border-border/80 bg-muted/20">
            <CardHeader className="pb-2.5">
              <CardTitle className="text-sm flex items-center gap-1.5">
                <Zap size={14} className="text-amber-500" />
                Benchmark Leveling Samples
              </CardTitle>
              <CardDescription className="text-xs">
                Inspect calibrated L6 Staff &amp; L7 Principal rubrics (0 credits).
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {Object.values(LEVELING_PRESETS).map((preset) => (
                <Button
                  key={preset.id}
                  variant="outline"
                  size="sm"
                  disabled={isPending}
                  onClick={() => handleLoadPreset(preset.id)}
                  className="w-full justify-between text-xs h-auto py-2 px-3"
                >
                  <span className="truncate font-medium">{preset.label}</span>
                  <PlusCircle size={13} className="shrink-0 text-muted-foreground" />
                </Button>
              ))}
            </CardContent>
          </Card>
        </div>

        {/* Right Workspace */}
        <div className="lg:col-span-8">
          {isComposeMode || !activeAudit ? (
            <Card className="border-border/90 shadow-xs">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Sparkles size={18} className="text-primary" />
                  Run Dossier Leveling &amp; Risk Calibration
                </CardTitle>
                <CardDescription className="text-xs">
                  Costs 1 AI credit. Audits your actual Profile experience, STAR stories, Case Studies, and Tech Drill metrics.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleRunAudit} className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium">Target Calibration Bar</label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {LEVELING_TRACKS.map((track) => (
                        <button
                          key={track.value}
                          type="button"
                          onClick={() => setTargetLevelInput(track.value)}
                          className={`text-left p-3 rounded-lg border text-xs transition-all ${
                            targetLevelInput === track.value
                              ? "border-primary bg-primary/10 text-foreground"
                              : "border-border hover:bg-muted/50 text-muted-foreground"
                          }`}
                        >
                          <div className="font-semibold text-foreground">{track.label}</div>
                          <div className="text-[11px] mt-0.5">{track.barSummary}</div>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-medium">
                      Additional Scope / Promotion Context (Optional)
                    </label>
                    <Textarea
                      value={extraContextInput}
                      onChange={(e) => setExtraContextInput(e.target.value)}
                      rows={4}
                      placeholder="e.g. Targeting L6 Staff at Stripe / Anthropic; led a 4-squad ledger migration, authored 5 cross-team RFCs, mentored 6 engineers..."
                      className="text-xs"
                    />
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2">
                    {activeAudit && (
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
                        <Sparkles size={15} />
                      )}
                      <span>Run Calibration Audit (1 Credit)</span>
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-5">
              {/* Executive Verdict Card */}
              <Card className="border-amber-500/35 bg-gradient-to-br from-amber-500/10 via-background to-indigo-500/5">
                <CardHeader className="pb-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge className="bg-amber-600 text-white hover:bg-amber-600">
                          Target: {activeAudit.targetLevel.replace(/_/g, " ")}
                        </Badge>
                        <Badge variant="outline" className="font-semibold">
                          Calibrated: {activeAudit.calibratedLevel}
                        </Badge>
                      </div>
                      <CardTitle className="text-xl pt-1">
                        {activeAudit.report.verdictHeadline}
                      </CardTitle>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <Badge className="text-base font-mono px-3 py-1 bg-emerald-600 text-white">
                        {activeAudit.readinessScore}/100
                      </Badge>
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={isPending}
                        onClick={() => handleDelete(activeAudit.id)}
                        className="text-destructive hover:bg-destructive/10"
                      >
                        <Trash2 size={14} />
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    {activeAudit.report.executiveAssessment}
                  </p>
                </CardContent>
              </Card>

              {/* 3-Tab Breakdown */}
              <Card className="border-border/90">
                <CardContent className="pt-5">
                  <Tabs defaultValue="rubric">
                    <TabsList className="grid w-full grid-cols-3">
                      <TabsTrigger value="rubric" className="text-xs gap-1.5">
                        <BarChart3 size={13} /> 6-Axis Rubric
                      </TabsTrigger>
                      <TabsTrigger value="risks" className="text-xs gap-1.5">
                        <ShieldAlert size={13} /> Down-Level Risks
                      </TabsTrigger>
                      <TabsTrigger value="plan" className="text-xs gap-1.5">
                        <Rocket size={13} /> Level-Up Actions
                      </TabsTrigger>
                    </TabsList>

                    <TabsContent value="rubric" className="mt-4 space-y-3">
                      {activeAudit.report.axisBreakdown.map((ax, idx) => (
                        <div
                          key={idx}
                          className="p-3.5 rounded-xl border border-border/70 bg-muted/20 space-y-2 text-xs"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-sm text-foreground">
                              {ax.axis}
                            </span>
                            <Badge variant="outline" className="font-mono">
                              {ax.score}/100
                            </Badge>
                          </div>
                          <div className="h-2 rounded-full bg-muted overflow-hidden">
                            <div
                              className={`h-full rounded-full ${
                                ax.score >= 82
                                  ? "bg-emerald-500"
                                  : ax.score >= 70
                                    ? "bg-amber-500"
                                    : "bg-rose-500"
                              }`}
                              style={{ width: `${ax.score}%` }}
                            />
                          </div>
                          <p className="text-muted-foreground">
                            <strong className="text-foreground">Evidence:</strong>{" "}
                            {ax.evidenceObserved}
                          </p>
                          <p className="text-muted-foreground">
                            <strong className="text-amber-600 dark:text-amber-400">
                              Gap to Target:
                            </strong>{" "}
                            {ax.gapToTarget}
                          </p>
                        </div>
                      ))}
                    </TabsContent>

                    <TabsContent value="risks" className="mt-4 space-y-3">
                      {activeAudit.report.downLevelRisks.map((risk, idx) => (
                        <div
                          key={idx}
                          className="p-3.5 rounded-xl border border-rose-500/30 bg-rose-500/5 flex items-start gap-2.5 text-xs"
                        >
                          <AlertTriangle
                            size={15}
                            className="text-rose-500 shrink-0 mt-0.5"
                          />
                          <span className="text-foreground leading-relaxed">{risk}</span>
                        </div>
                      ))}
                    </TabsContent>

                    <TabsContent value="plan" className="mt-4 space-y-3">
                      {activeAudit.report.remediationPlan.map((step, idx) => (
                        <div
                          key={idx}
                          className="p-3.5 rounded-xl border border-border bg-background flex items-center justify-between gap-3 text-xs"
                        >
                          <div>
                            <div className="font-semibold text-sm text-foreground">
                              {step.title}
                            </div>
                            <div className="text-muted-foreground mt-0.5">
                              {step.whyItRaisesLevel}
                            </div>
                          </div>
                          <Link href={step.actionUrl} className="shrink-0">
                            <Button size="sm" variant="outline" className="gap-1 text-xs">
                              Fix Now <ArrowRight size={12} />
                            </Button>
                          </Link>
                        </div>
                      ))}
                    </TabsContent>
                  </Tabs>
                </CardContent>
              </Card>
            </div>
          )}
        </div>
      </div>

      <LowCreditsModal
        open={lowCreditsOpen}
        onOpenChange={setLowCreditsOpen}
        requiredCredits={1}
        currentBalance={creditBalance}
        actionName="Run Engineering Leveling Calibration Audit"
      />
    </div>
  );
}
