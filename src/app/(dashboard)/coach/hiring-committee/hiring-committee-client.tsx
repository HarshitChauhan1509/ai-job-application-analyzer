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
  Gavel,
  Sparkles,
  PlusCircle,
  AlertTriangle,
  Loader2,
  Trash2,
  Zap,
  ArrowLeft,
  ChevronRight,
  Wand2,
  Users2,
  ShieldAlert,
  ArrowRight,
  CheckCircle2,
} from "lucide-react";
import {
  HiringCommitteeSimItem,
  runHiringCommitteeSimulationAction,
  loadPresetCommitteePacketAction,
  deleteHiringCommitteeSimAction,
} from "@/app/actions/hiring-committee";
import {
  COMMITTEE_TARGET_BARS,
  CommitteeTargetBar,
  CommitteeTelemetrySnapshot,
  HIRING_COMMITTEE_PRESETS,
} from "@/lib/ai/hiring-committee";

interface HiringCommitteeClientProps {
  initialSims: HiringCommitteeSimItem[];
  liveTelemetry: CommitteeTelemetrySnapshot;
  initialCreditBalance: number;
}

export function HiringCommitteeClient({
  initialSims,
  liveTelemetry,
  initialCreditBalance,
}: HiringCommitteeClientProps) {
  const { toast } = useToast();
  const [isPending, startTransition] = useTransition();

  const [sims, setSims] = useState<HiringCommitteeSimItem[]>(initialSims);
  const [selectedId, setSelectedId] = useState<string | null>(
    initialSims[0]?.id || null
  );
  const [isComposeMode, setIsComposeMode] = useState<boolean>(
    initialSims.length === 0
  );
  const [creditBalance, setCreditBalance] = useState<number>(initialCreditBalance);
  const [lowCreditsOpen, setLowCreditsOpen] = useState(false);

  // Composer inputs
  const [companyTarget, setCompanyTarget] = useState("Stripe");
  const [roleTarget, setRoleTarget] = useState("Staff Backend Engineer");
  const [targetBar, setTargetBar] = useState<CommitteeTargetBar>("L6_STAFF");
  const [candidateNotes, setCandidateNotes] = useState("");

  const activeSim = useMemo(
    () => sims.find((s) => s.id === selectedId) || sims[0] || null,
    [sims, selectedId]
  );

  const handleRunSimulation = () => {
    startTransition(async () => {
      const res = await runHiringCommitteeSimulationAction({
        companyTarget,
        roleTarget,
        targetBar,
        candidateNotes,
      });

      if (!res.success) {
        if (res.creditBalance !== undefined && res.creditBalance < 1) {
          setLowCreditsOpen(true);
        }
        toast({
          title: "Simulation Failed",
          description: res.error || "Could not simulate hiring committee review.",
          variant: "destructive",
        });
        return;
      }

      if (res.sim) {
        setSims((prev) => [res.sim!, ...prev]);
        setSelectedId(res.sim.id);
        setIsComposeMode(false);
        if (res.creditBalance !== undefined) setCreditBalance(res.creditBalance);
        toast({
          title: `Committee Verdict: ${res.sim.packetVerdict.replace(/_/g, " ")}`,
          description: `Confidence: ${res.sim.confidenceScore}/100`,
        });
      }
    });
  };

  const handleLoadPreset = (presetId: string) => {
    startTransition(async () => {
      const res = await loadPresetCommitteePacketAction(presetId);
      if (res.success && res.sim) {
        setSims((prev) => [res.sim!, ...prev]);
        setSelectedId(res.sim.id);
        setIsComposeMode(false);
        toast({
          title: "Bar-Raiser Benchmark Loaded",
          description: `${res.sim.companyTarget} — ${res.sim.packetVerdict.replace(/_/g, " ")}`,
        });
      } else {
        toast({
          title: "Preset Failed",
          description: res.error || "Could not load benchmark packet.",
          variant: "destructive",
        });
      }
    });
  };

  const handleDelete = (id: string) => {
    startTransition(async () => {
      const res = await deleteHiringCommitteeSimAction(id);
      if (res.success) {
        const remaining = sims.filter((s) => s.id !== id);
        setSims(remaining);
        if (selectedId === id) {
          setSelectedId(remaining[0]?.id || null);
          if (remaining.length === 0) setIsComposeMode(true);
        }
        toast({ title: "Committee packet deleted" });
      }
    });
  };

  const voteBadge = (vote: "STRONG_HIRE" | "HIRE" | "LEAN_HIRE" | "NO_HIRE") =>
    vote === "STRONG_HIRE"
      ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/30"
      : vote === "HIRE"
      ? "bg-sky-500/15 text-sky-400 border-sky-500/30"
      : vote === "LEAN_HIRE"
      ? "bg-amber-500/15 text-amber-400 border-amber-500/30"
      : "bg-rose-500/15 text-rose-400 border-rose-500/30";

  const scoreColor = (score: number) =>
    score >= 80
      ? "text-emerald-400 border-emerald-500/30 bg-emerald-500/10"
      : score >= 62
      ? "text-amber-400 border-amber-500/30 bg-amber-500/10"
      : "text-rose-400 border-rose-500/30 bg-rose-500/10";

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16">
      <LowCreditsModal
        open={lowCreditsOpen}
        onOpenChange={setLowCreditsOpen}
        actionName="Hiring Committee Bar-Raiser Review"
        requiredCredits={1}
        currentBalance={creditBalance}
      />

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border/60 pb-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
              <Gavel size={19} />
            </div>
            <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
              Hiring Committee &amp; Bar-Raiser Simulator
              <Badge
                variant="outline"
                className="text-xs bg-amber-500/10 text-amber-400 border-amber-500/25"
              >
                Phase 55
              </Badge>
            </h1>
          </div>
          <p className="text-sm text-muted-foreground">
            Run an adversarial 4-reviewer Bar-Raiser debrief over your real CareerPilot drills, PR reviews, SEV-1 RCAs &amp; STAR stories to catch down-level variance early.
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
            onClick={() => setIsComposeMode(true)}
            className="gap-1.5 bg-amber-600 hover:bg-amber-700 text-white text-xs h-9"
          >
            <PlusCircle size={14} />
            Run Bar-Raiser Review
          </Button>
        </div>
      </div>

      {/* Live Cross-Module Signal Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <Card className="bg-card/60 border-border/80">
          <CardContent className="p-3">
            <p className="text-[10px] text-muted-foreground uppercase">STAR Stories</p>
            <p className="text-sm font-bold font-mono mt-0.5">
              {liveTelemetry.storiesCount}{" "}
              <span className="text-xs text-muted-foreground font-normal">
                ({liveTelemetry.avgStoryScore ?? "—"}%)
              </span>
            </p>
          </CardContent>
        </Card>
        <Card className="bg-card/60 border-border/80">
          <CardContent className="p-3">
            <p className="text-[10px] text-muted-foreground uppercase">Tech Drills</p>
            <p className="text-sm font-bold font-mono mt-0.5">
              {liveTelemetry.drillsCount}{" "}
              <span className="text-xs text-muted-foreground font-normal">
                ({liveTelemetry.avgDrillScore ?? "—"}%)
              </span>
            </p>
          </CardContent>
        </Card>
        <Card className="bg-card/60 border-border/80">
          <CardContent className="p-3">
            <p className="text-[10px] text-muted-foreground uppercase">PR Reviews</p>
            <p className="text-sm font-bold font-mono mt-0.5">
              {liveTelemetry.codeReviewsCount}{" "}
              <span className="text-xs text-muted-foreground font-normal">
                ({liveTelemetry.avgCodeReviewScore ?? "—"}%)
              </span>
            </p>
          </CardContent>
        </Card>
        <Card className="bg-card/60 border-border/80">
          <CardContent className="p-3">
            <p className="text-[10px] text-muted-foreground uppercase">SEV-1 RCAs</p>
            <p className="text-sm font-bold font-mono mt-0.5">
              {liveTelemetry.postMortemsCount}{" "}
              <span className="text-xs text-muted-foreground font-normal">
                ({liveTelemetry.avgPostMortemScore ?? "—"}%)
              </span>
            </p>
          </CardContent>
        </Card>
        <Card className="bg-card/60 border-border/80">
          <CardContent className="p-3">
            <p className="text-[10px] text-muted-foreground uppercase">Live Debriefs</p>
            <p className="text-sm font-bold font-mono mt-0.5">
              {liveTelemetry.debriefsCount}{" "}
              <span className="text-xs text-muted-foreground font-normal">
                ({liveTelemetry.avgDebriefScore ?? "—"}%)
              </span>
            </p>
          </CardContent>
        </Card>
        <Card className="bg-card/60 border-border/80">
          <CardContent className="p-3">
            <p className="text-[10px] text-muted-foreground uppercase">Published RFCs</p>
            <p className="text-sm font-bold font-mono mt-0.5">
              {liveTelemetry.publishedStudiesCount}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Main Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Sidebar */}
        <div className="lg:col-span-4 space-y-4">
          <Card className="border-border/80 bg-card/60">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold flex items-center justify-between">
                <span>Committee Packets ({sims.length})</span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setIsComposeMode(true)}
                  className="h-7 px-2 text-xs text-amber-400"
                >
                  + Simulate
                </Button>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 max-h-[360px] overflow-y-auto pr-1">
              {sims.length === 0 ? (
                <p className="text-xs text-muted-foreground py-4 text-center">
                  No committee simulations yet. Run one over your live telemetry or load a benchmark below.
                </p>
              ) : (
                sims.map((item) => {
                  const isSelected = !isComposeMode && activeSim?.id === item.id;
                  return (
                    <div
                      key={item.id}
                      onClick={() => {
                        setSelectedId(item.id);
                        setIsComposeMode(false);
                      }}
                      className={`group p-3 rounded-lg border cursor-pointer transition-all ${
                        isSelected
                          ? "border-amber-500/50 bg-amber-500/10"
                          : "border-border/60 bg-background/40 hover:border-border"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-medium truncate">
                            {item.companyTarget}
                          </p>
                          <p className="text-[11px] text-muted-foreground truncate">
                            {item.roleTarget} ({item.targetBar.replace(/_/g, " ")})
                          </p>
                        </div>
                        <Badge
                          variant="outline"
                          className={`text-[11px] font-mono shrink-0 ${scoreColor(
                            item.confidenceScore
                          )}`}
                        >
                          {item.confidenceScore}%
                        </Badge>
                      </div>
                      <div className="mt-2 flex items-center justify-between text-[11px] text-muted-foreground">
                        <span>{item.packetVerdict.replace(/_/g, " ")}</span>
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

          {/* 0-Credit Benchmarks */}
          <Card className="border-border/80 bg-card/60">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold flex items-center gap-1.5">
                <Sparkles size={14} className="text-amber-400" />
                Bar-Raiser Benchmarks (0 Credits)
              </CardTitle>
              <CardDescription className="text-xs">
                Compare a down-level risk packet against a Strong-Hire Staff packet.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {Object.values(HIRING_COMMITTEE_PRESETS).map((preset) => (
                <Button
                  key={preset.id}
                  variant="outline"
                  size="sm"
                  disabled={isPending}
                  onClick={() => handleLoadPreset(preset.id)}
                  className="w-full justify-between text-xs h-auto py-2 px-3 text-left"
                >
                  <span className="truncate pr-2">{preset.label}</span>
                  <ChevronRight size={14} className="shrink-0 text-muted-foreground" />
                </Button>
              ))}
            </CardContent>
          </Card>
        </div>

        {/* Right Main Pane */}
        <div className="lg:col-span-8 space-y-6">
          {isComposeMode || !activeSim ? (
            <Card className="border-border/80 bg-card/70">
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <CardTitle className="text-lg">
                      Assemble Adversarial Hiring Committee Packet
                    </CardTitle>
                    <CardDescription className="text-xs mt-1">
                      Calibrates your live CareerPilot scores across all 4 reviewer personas (1 Credit).
                    </CardDescription>
                  </div>
                  {activeSim && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setIsComposeMode(false)}
                      className="text-xs"
                    >
                      View Last Packet
                    </Button>
                  )}
                </div>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-muted-foreground">
                      Target Company Bar
                    </label>
                    <Input
                      value={companyTarget}
                      onChange={(e) => setCompanyTarget(e.target.value)}
                      placeholder="e.g. Stripe, Linear, Anthropic"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-muted-foreground">
                      Target Role Title
                    </label>
                    <Input
                      value={roleTarget}
                      onChange={(e) => setRoleTarget(e.target.value)}
                      placeholder="e.g. Staff Backend Engineer"
                    />
                  </div>
                </div>

                {/* Target Bar Selection */}
                <div className="space-y-2">
                  <label className="text-xs font-medium text-muted-foreground">
                    Committee Leveling Bar
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {COMMITTEE_TARGET_BARS.map((bar) => (
                      <button
                        key={bar.value}
                        type="button"
                        onClick={() => setTargetBar(bar.value)}
                        className={`p-3 rounded-lg border text-left transition-all ${
                          targetBar === bar.value
                            ? "border-amber-500/60 bg-amber-500/10"
                            : "border-border/60 bg-background/40 hover:border-border"
                        }`}
                      >
                        <div className="text-xs font-semibold">{bar.label}</div>
                        <div className="text-[11px] text-muted-foreground mt-0.5">
                          {bar.calibrationNote}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-muted-foreground">
                    Recent Round Impressions or Concerns (Optional)
                  </label>
                  <Textarea
                    rows={4}
                    value={candidateNotes}
                    onChange={(e) => setCandidateNotes(e.target.value)}
                    placeholder="e.g. Felt strong in coding & system design, slightly rushed the incident post-mortem follow-up..."
                    className="text-xs leading-relaxed"
                  />
                </div>

                <div className="flex justify-end pt-2">
                  <Button
                    onClick={handleRunSimulation}
                    disabled={isPending}
                    className="gap-2 bg-amber-600 hover:bg-amber-700 text-white"
                  >
                    {isPending ? (
                      <Loader2 size={15} className="animate-spin" />
                    ) : (
                      <Wand2 size={15} />
                    )}
                    Simulate Committee Verdict (1 Credit)
                  </Button>
                </div>
              </CardContent>
            </Card>
          ) : (
            <>
              {/* Verdict Banner */}
              <Card className="border-border/80 bg-card/70">
                <CardContent className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="outline" className="text-xs">
                        {activeSim.companyTarget}
                      </Badge>
                      <Badge variant="secondary" className="text-xs">
                        {activeSim.targetBar.replace(/_/g, " ")}
                      </Badge>
                      <Badge
                        variant="outline"
                        className={`text-xs ${scoreColor(activeSim.confidenceScore)}`}
                      >
                        {activeSim.packetVerdict.replace(/_/g, " ")}
                      </Badge>
                    </div>
                    <h2 className="text-lg font-bold">{activeSim.roleTarget}</h2>
                    <p className="text-xs text-muted-foreground">
                      {activeSim.report.executiveSummary}
                    </p>
                  </div>

                  <div
                    className={`px-4 py-2.5 rounded-xl border text-center shrink-0 ${scoreColor(
                      activeSim.confidenceScore
                    )}`}
                  >
                    <div className="text-2xl font-bold font-mono">
                      {activeSim.confidenceScore}/100
                    </div>
                    <div className="text-[10px] uppercase tracking-wider font-semibold">
                      Hire Odds
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Tabs defaultValue="panelists" className="space-y-4">
                <TabsList>
                  <TabsTrigger value="panelists">
                    4 Panelist Debriefs ({activeSim.report.panelists.length})
                  </TabsTrigger>
                  <TabsTrigger value="gaps">
                    Close Packet Gaps ({activeSim.report.gapActions.length})
                  </TabsTrigger>
                </TabsList>

                {/* Tab 1: 4 Panelists */}
                <TabsContent value="panelists" className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {activeSim.report.panelists.map((panelist, idx) => (
                      <Card key={idx} className="border-border/80 bg-card/60">
                        <CardHeader className="pb-2">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <CardTitle className="text-sm font-semibold flex items-center gap-1.5">
                                <Users2 size={14} className="text-amber-400" />
                                {panelist.panelistRole}
                              </CardTitle>
                              <CardDescription className="text-[11px] mt-0.5">
                                {panelist.focusAxis}
                              </CardDescription>
                            </div>
                            <Badge
                              variant="outline"
                              className={`text-[10px] font-mono shrink-0 ${voteBadge(
                                panelist.vote
                              )}`}
                            >
                              {panelist.vote.replace(/_/g, " ")}
                            </Badge>
                          </div>
                        </CardHeader>
                        <CardContent className="space-y-2.5 text-xs">
                          <p className="text-foreground/90 leading-relaxed">
                            {panelist.writtenRationale}
                          </p>
                          <div className="p-2.5 rounded-md bg-muted/40 border border-border/60 text-muted-foreground">
                            <strong className="text-amber-400">Bar Note: </strong>
                            {panelist.concernFlag}
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </TabsContent>

                {/* Tab 2: Variance & Action Prescriptions */}
                <TabsContent value="gaps" className="space-y-4">
                  <Card className="border-border/80 bg-card/60">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm font-semibold flex items-center gap-1.5 text-amber-400">
                        <ShieldAlert size={15} />
                        Variance Signals Detected
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-1.5">
                      {activeSim.report.varianceRisks.map((vr, idx) => (
                        <div key={idx} className="text-xs flex items-start gap-2">
                          {activeSim.report.packetVerdict === "STRONG_HIRE_AT_LEVEL" ? (
                            <CheckCircle2 size={13} className="text-emerald-400 shrink-0 mt-0.5" />
                          ) : (
                            <AlertTriangle size={13} className="text-amber-400 shrink-0 mt-0.5" />
                          )}
                          <span>{vr}</span>
                        </div>
                      ))}
                    </CardContent>
                  </Card>

                  <div className="space-y-3">
                    {activeSim.report.gapActions.map((act, idx) => (
                      <Card key={idx} className="border-border/80 bg-card/60">
                        <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <Badge
                                variant="outline"
                                className={`text-[10px] ${
                                  act.priority === "BLOCKING"
                                    ? "bg-rose-500/15 text-rose-400 border-rose-500/30"
                                    : act.priority === "HIGH"
                                    ? "bg-amber-500/15 text-amber-400 border-amber-500/30"
                                    : "bg-sky-500/15 text-sky-400 border-sky-500/30"
                                }`}
                              >
                                {act.priority}
                              </Badge>
                              <span className="text-xs font-semibold">{act.gapTitle}</span>
                            </div>
                            <p className="text-xs text-muted-foreground">{act.barRaiserNote}</p>
                          </div>

                          <Link href={act.targetUrl} className="shrink-0">
                            <Button size="sm" variant="outline" className="gap-1.5 text-xs h-8">
                              {act.actionLabel}
                              <ArrowRight size={13} />
                            </Button>
                          </Link>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </TabsContent>
              </Tabs>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
