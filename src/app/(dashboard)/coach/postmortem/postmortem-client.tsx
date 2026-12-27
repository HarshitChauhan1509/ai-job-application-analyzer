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
  Flame,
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
  Clock,
  ShieldAlert,
  Award,
  Siren,
} from "lucide-react";
import {
  IncidentPostMortemItem,
  startCuratedIncidentAction,
  createCustomIncidentAction,
  submitIncidentPostMortemAction,
  deleteIncidentPostMortemAction,
} from "@/app/actions/incident-postmortem";
import {
  CURATED_INCIDENTS,
  INCIDENT_DOMAINS,
  IncidentDomainTag,
} from "@/lib/ai/incident-postmortem";

interface PostMortemClientProps {
  initialSims: IncidentPostMortemItem[];
  initialCreditBalance: number;
}

export function PostMortemClient({
  initialSims,
  initialCreditBalance,
}: PostMortemClientProps) {
  const { toast } = useToast();
  const [isPending, startTransition] = useTransition();

  const [sims, setSims] = useState<IncidentPostMortemItem[]>(initialSims);
  const [selectedId, setSelectedId] = useState<string | null>(
    initialSims[0]?.id || null
  );
  const [isComposeCustom, setIsComposeCustom] = useState<boolean>(
    initialSims.length === 0
  );
  const [creditBalance, setCreditBalance] = useState<number>(initialCreditBalance);
  const [lowCreditsOpen, setLowCreditsOpen] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Custom Outage Composer
  const [domainTag, setDomainTag] = useState<IncidentDomainTag>("DISTRIBUTED_RETRY_STORM");
  const [severity, setSeverity] = useState<"SEV-1" | "SEV-2">("SEV-1");
  const [customTopic, setCustomTopic] = useState("");

  // Candidate Write-Up
  const [writeupDraft, setWriteupDraft] = useState<string>(
    initialSims[0]?.candidateWriteupText || ""
  );

  const activeSim = useMemo(
    () => sims.find((s) => s.id === selectedId) || sims[0] || null,
    [sims, selectedId]
  );

  const handleSelectSim = (item: IncidentPostMortemItem) => {
    setSelectedId(item.id);
    setWriteupDraft(item.candidateWriteupText || "");
    setIsComposeCustom(false);
  };

  const handleCopy = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    toast({ title: "Copied model post-mortem Markdown" });
    setTimeout(() => setCopiedKey(null), 1500);
  };

  const handleStartCurated = (presetId: string) => {
    startTransition(async () => {
      const res = await startCuratedIncidentAction(presetId);
      if (res.success && res.sim) {
        setSims((prev) => [res.sim!, ...prev]);
        handleSelectSim(res.sim);
        toast({
          title: `${res.sim.severity} Timeline Loaded (0 Credits)`,
          description: "Analyze the outage events and draft your blameless RCA.",
        });
      } else {
        toast({
          title: "Launch Failed",
          description: res.error || "Could not start outage scenario.",
          variant: "destructive",
        });
      }
    });
  };

  const handleCreateCustom = () => {
    startTransition(async () => {
      const res = await createCustomIncidentAction({
        domainTag,
        severity,
        topic: customTopic,
      });

      if (!res.success) {
        if (res.creditBalance !== undefined && res.creditBalance < 1) {
          setLowCreditsOpen(true);
        }
        toast({
          title: "Generation Failed",
          description: res.error || "Could not generate outage scenario.",
          variant: "destructive",
        });
        return;
      }

      if (res.sim) {
        setSims((prev) => [res.sim!, ...prev]);
        handleSelectSim(res.sim);
        if (res.creditBalance !== undefined) setCreditBalance(res.creditBalance);
        toast({
          title: "Custom Outage Scenario Ready",
          description: res.sim.title,
        });
      }
    });
  };

  const handleSubmitWriteup = () => {
    if (!activeSim) return;
    if (writeupDraft.trim().length < 30) {
      toast({
        title: "Write-up too brief",
        description: "Include root cause (5-Whys), immediate mitigation, and automated guardrails (30+ chars).",
        variant: "destructive",
      });
      return;
    }

    startTransition(async () => {
      const res = await submitIncidentPostMortemAction({
        simId: activeSim.id,
        writeupText: writeupDraft,
      });

      if (!res.success) {
        if (res.creditBalance !== undefined && res.creditBalance < 1) {
          setLowCreditsOpen(true);
        }
        toast({
          title: "Grading Failed",
          description: res.error || "Could not grade post-mortem write-up.",
          variant: "destructive",
        });
        return;
      }

      if (res.sim) {
        setSims((prev) => prev.map((s) => (s.id === res.sim!.id ? res.sim! : s)));
        if (res.creditBalance !== undefined) setCreditBalance(res.creditBalance);
        toast({
          title: `Post-Mortem Graded: ${res.sim.score ?? 0}/100`,
          description: res.sim.evaluation?.verdictLabel.replace(/_/g, " "),
        });
      }
    });
  };

  const handleDelete = (id: string) => {
    startTransition(async () => {
      const res = await deleteIncidentPostMortemAction(id);
      if (res.success) {
        const remaining = sims.filter((s) => s.id !== id);
        setSims(remaining);
        if (selectedId === id) {
          setSelectedId(remaining[0]?.id || null);
          setWriteupDraft(remaining[0]?.candidateWriteupText || "");
          if (remaining.length === 0) setIsComposeCustom(true);
        }
        toast({ title: "Incident simulation deleted" });
      }
    });
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16">
      <LowCreditsModal
        open={lowCreditsOpen}
        onOpenChange={setLowCreditsOpen}
        actionName="SEV-1 Incident Post-Mortem"
        requiredCredits={1}
        currentBalance={creditBalance}
      />

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border/60 pb-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-400">
              <Siren size={19} />
            </div>
            <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
              SEV-1 Incident Post-Mortem &amp; RCA Simulator
              <Badge
                variant="outline"
                className="text-xs bg-rose-500/10 text-rose-400 border-rose-500/25"
              >
                Phase 53
              </Badge>
            </h1>
          </div>
          <p className="text-sm text-muted-foreground">
            Drill Staff-level Incident Command interviews: trace cascading failures, isolate 5-Whys root causes &amp; engineer automated CI/runtime guardrails.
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
            className="gap-1.5 bg-rose-600 hover:bg-rose-700 text-white text-xs h-9"
          >
            <PlusCircle size={14} />
            Custom Outage
          </Button>
        </div>
      </div>

      {/* Main Split Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Sidebar */}
        <div className="lg:col-span-4 space-y-4">
          <Card className="border-border/80 bg-card/60">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold flex items-center justify-between">
                <span>Post-Mortem Runs ({sims.length})</span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setIsComposeCustom(true)}
                  className="h-7 px-2 text-xs text-rose-400"
                >
                  + New Outage
                </Button>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
              {sims.length === 0 ? (
                <p className="text-xs text-muted-foreground py-4 text-center">
                  No incident simulations yet. Open a 0-credit SEV-1 outage below!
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
                          ? "border-rose-500/50 bg-rose-500/10"
                          : "border-border/60 bg-background/40 hover:border-border"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs font-semibold truncate">{item.title}</p>
                          <p className="text-[11px] text-muted-foreground truncate mt-0.5">
                            {item.severity} • {item.domainTag.replace(/_/g, " ")}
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
                        <span>{item.scenario.durationMinutes}m outage</span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDelete(item.id);
                          }}
                          className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-destructive transition-opacity"
                          title="Delete scenario"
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

          {/* 0-Credit Curated Incidents */}
          <Card className="border-border/80 bg-card/60">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold flex items-center gap-1.5">
                <Sparkles size={14} className="text-amber-400" />
                Curated SEV-1 Scenarios (0 Credits)
              </CardTitle>
              <CardDescription className="text-xs">
                Real failure cascades asked in Stripe, Datadog &amp; Cloudflare loops.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {Object.values(CURATED_INCIDENTS).map((preset) => (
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
                      {preset.severity} • {preset.durationMinutes}m customer impact
                    </div>
                  </div>
                  <ChevronRight size={14} className="shrink-0 text-muted-foreground" />
                </Button>
              ))}
            </CardContent>
          </Card>
        </div>

        {/* Right Workspace */}
        <div className="lg:col-span-8 space-y-6">
          {isComposeCustom || !activeSim ? (
            <Card className="border-border/80 bg-card/70">
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <CardTitle className="text-lg">
                      Generate a Custom Outage Post-Mortem Round
                    </CardTitle>
                    <CardDescription className="text-xs mt-1">
                      Synthesizes a timestamped failure cascade + telemetry logs to diagnose (1 Credit).
                    </CardDescription>
                  </div>
                  {activeSim && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setIsComposeCustom(false)}
                      className="text-xs"
                    >
                      Back to Incident
                    </Button>
                  )}
                </div>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="space-y-2">
                  <label className="text-xs font-medium text-muted-foreground">
                    Failure Archetype
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {INCIDENT_DOMAINS.map((d) => (
                      <button
                        key={d.value}
                        type="button"
                        onClick={() => setDomainTag(d.value)}
                        className={`p-3 rounded-lg border text-left transition-all ${
                          domainTag === d.value
                            ? "border-rose-500/60 bg-rose-500/10"
                            : "border-border/60 bg-background/40 hover:border-border"
                        }`}
                      >
                        <div className="text-xs font-semibold">{d.label}</div>
                        <div className="text-[11px] text-muted-foreground mt-0.5">
                          {d.cue}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-muted-foreground">
                      Severity Level
                    </label>
                    <select
                      value={severity}
                      onChange={(e) => setSeverity(e.target.value as "SEV-1" | "SEV-2")}
                      className="w-full h-9 rounded-md border border-input bg-background px-3 text-xs"
                    >
                      <option value="SEV-1">SEV-1 (Global / Revenue Impact)</option>
                      <option value="SEV-2">SEV-2 (Partial Latency / Degradation)</option>
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-muted-foreground">
                      Optional Service Focus
                    </label>
                    <Input
                      value={customTopic}
                      onChange={(e) => setCustomTopic(e.target.value)}
                      placeholder="e.g. Multi-region Kafka consumer lag"
                    />
                  </div>
                </div>

                <div className="flex justify-end pt-2">
                  <Button
                    onClick={handleCreateCustom}
                    disabled={isPending}
                    className="gap-2 bg-rose-600 hover:bg-rose-700 text-white"
                  >
                    {isPending ? (
                      <Loader2 size={15} className="animate-spin" />
                    ) : (
                      <Flame size={15} />
                    )}
                    Launch Custom Outage (1 Credit)
                  </Button>
                </div>
              </CardContent>
            </Card>
          ) : (
            <>
              {/* Outage Brief & Telemetry Timeline */}
              <Card className="border-border/80 bg-card/70">
                <CardContent className="p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge
                          variant="outline"
                          className="text-xs bg-rose-500/15 text-rose-400 border-rose-500/30 font-mono"
                        >
                          {activeSim.severity}
                        </Badge>
                        <Badge variant="secondary" className="text-xs">
                          {activeSim.domainTag.replace(/_/g, " ")}
                        </Badge>
                        <span className="text-xs text-muted-foreground flex items-center gap-1">
                          <Clock size={12} /> {activeSim.scenario.durationMinutes} min outage
                        </span>
                      </div>
                      <h2 className="text-lg font-bold">{activeSim.title}</h2>
                    </div>

                    {typeof activeSim.score === "number" && (
                      <div className="px-4 py-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-400 text-center">
                        <div className="text-xl font-bold font-mono">{activeSim.score}/100</div>
                        <div className="text-[10px] uppercase tracking-wider font-semibold">
                          Commander Bar
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/20 text-xs">
                    <strong className="text-rose-400">Customer Impact: </strong>
                    <span>{activeSim.scenario.customerImpact}</span>
                  </div>

                  <div className="space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Observed Telemetry Timeline
                    </p>
                    <div className="space-y-2 border-l-2 border-rose-500/30 pl-3.5">
                      {activeSim.scenario.timeline.map((ev, i) => (
                        <div key={i} className="text-xs space-y-0.5">
                          <span className="font-mono font-semibold text-rose-400">
                            {ev.timeUtc}
                          </span>
                          <p className="text-foreground/90">{ev.signal}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Candidate RCA Draft Box */}
              <Card className="border-border/80 bg-card/70">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-semibold">
                    Your Blameless Post-Mortem &amp; RCA Proposal
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Cover: (1) Immediate Stop-the-Bleeding Mitigation, (2) 5-Whys Root Cause, (3) Automated CI/Runtime Guardrails.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <Textarea
                    rows={7}
                    value={writeupDraft}
                    onChange={(e) => setWriteupDraft(e.target.value)}
                    placeholder="Immediate Mitigation: ...
Root Cause (5-Whys): ...
Automated Systemic Guardrails (CI / timeouts / circuit breakers): ..."
                    className="text-xs leading-relaxed"
                  />
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-muted-foreground">
                      Penalizes &ldquo;be more careful&rdquo; human checklists; rewards automated systemic invariants.
                    </span>
                    <Button
                      onClick={handleSubmitWriteup}
                      disabled={isPending}
                      className="gap-2 bg-rose-600 hover:bg-rose-700 text-white"
                    >
                      {isPending ? (
                        <Loader2 size={14} className="animate-spin" />
                      ) : (
                        <Send size={14} />
                      )}
                      Grade Post-Mortem (1 Credit)
                    </Button>
                  </div>
                </CardContent>
              </Card>

              {/* Evaluation Result */}
              {activeSim.evaluation && (
                <Tabs defaultValue="scorecard" className="space-y-4">
                  <TabsList>
                    <TabsTrigger value="scorecard">
                      RCA Scorecard ({activeSim.evaluation.overallScore}/100)
                    </TabsTrigger>
                    <TabsTrigger value="model-rca">Model Blameless RCA</TabsTrigger>
                  </TabsList>

                  <TabsContent value="scorecard" className="space-y-4">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <Card className="bg-card/60 border-border/80">
                        <CardContent className="p-3.5">
                          <p className="text-[11px] text-muted-foreground">Overall Score</p>
                          <p className="text-lg font-bold font-mono text-emerald-400 mt-0.5 flex items-center gap-1">
                            <Award size={15} />
                            {activeSim.evaluation.overallScore}/100
                          </p>
                        </CardContent>
                      </Card>
                      <Card className="bg-card/60 border-border/80">
                        <CardContent className="p-3.5">
                          <p className="text-[11px] text-muted-foreground">5-Whys Depth</p>
                          <p className="text-lg font-bold font-mono text-sky-400 mt-0.5">
                            {activeSim.evaluation.rcaDepthScore}/100
                          </p>
                        </CardContent>
                      </Card>
                      <Card className="bg-card/60 border-border/80">
                        <CardContent className="p-3.5">
                          <p className="text-[11px] text-muted-foreground">Guardrail Quality</p>
                          <p className="text-lg font-bold font-mono text-amber-400 mt-0.5">
                            {activeSim.evaluation.guardrailQualityScore}/100
                          </p>
                        </CardContent>
                      </Card>
                      <Card className="bg-card/60 border-border/80">
                        <CardContent className="p-3.5">
                          <p className="text-[11px] text-muted-foreground">Blameless Tone</p>
                          <p className="text-lg font-bold font-mono mt-0.5">
                            {activeSim.evaluation.blamelessToneScore}/100
                          </p>
                        </CardContent>
                      </Card>
                    </div>

                    <Card className="border-border/80 bg-card/60">
                      <CardHeader className="pb-2">
                        <CardTitle className="text-sm font-semibold flex items-center gap-1.5 text-emerald-400">
                          <CheckCircle2 size={15} />
                          Incident Command Strengths
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-1.5">
                        {activeSim.evaluation.strengths.map((s, idx) => (
                          <div key={idx} className="text-xs flex items-start gap-2">
                            <Check size={13} className="text-emerald-400 shrink-0 mt-0.5" />
                            <span>{s}</span>
                          </div>
                        ))}
                      </CardContent>
                    </Card>

                    <Card className="border-border/80 bg-card/60">
                      <CardHeader className="pb-2">
                        <CardTitle className="text-sm font-semibold flex items-center gap-1.5 text-amber-400">
                          <ShieldAlert size={15} />
                          Blind Spots &amp; Missing Systemic Fixes
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-2">
                        {activeSim.evaluation.blindSpots.map((b, idx) => (
                          <div key={idx} className="text-xs flex items-start gap-2 text-muted-foreground">
                            <AlertTriangle size={13} className="text-amber-400 shrink-0 mt-0.5" />
                            <span>{b}</span>
                          </div>
                        ))}
                      </CardContent>
                    </Card>
                  </TabsContent>

                  <TabsContent value="model-rca">
                    <Card className="border-border/80 bg-card/60">
                      <CardHeader className="pb-2">
                        <div className="flex items-center justify-between gap-2">
                          <CardTitle className="text-sm font-semibold">
                            Reference Staff Blameless Post-Mortem Document
                          </CardTitle>
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() =>
                              handleCopy(activeSim.evaluation!.modelRcaDocument, "model-rca")
                            }
                            className="h-8 gap-1.5 text-xs"
                          >
                            {copiedKey === "model-rca" ? (
                              <Check size={13} className="text-emerald-400" />
                            ) : (
                              <Copy size={13} />
                            )}
                            Copy Markdown
                          </Button>
                        </div>
                      </CardHeader>
                      <CardContent>
                        <pre className="p-4 rounded-lg bg-background/80 border border-border/60 text-xs font-mono whitespace-pre-wrap leading-relaxed">
                          {activeSim.evaluation.modelRcaDocument}
                        </pre>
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
