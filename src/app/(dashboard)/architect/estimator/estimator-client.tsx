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
import { useToast } from "@/hooks/use-toast";
import { LowCreditsModal } from "@/components/credits/low-credits-modal";
import {
  Calculator,
  Cpu,
  Sparkles,
  PlusCircle,
  AlertTriangle,
  Copy,
  Check,
  Loader2,
  Trash2,
  Zap,
  ArrowLeft,
  ChevronRight,
  Database,
  HardDrive,
  Activity,
  Server,
  DollarSign,
  Mic,
} from "lucide-react";
import {
  CapacityEstimateItem,
  runCapacityEstimateAction,
  loadPresetCapacityEstimateAction,
  deleteCapacityEstimateAction,
} from "@/app/actions/capacity";
import {
  CAPACITY_ESTIMATE_PRESETS,
  SYSTEM_ARCHETYPES,
  SystemArchetype,
  computeEnvelopeMetrics,
  formatCompactNumber,
} from "@/lib/ai/capacity-estimator";

interface CapacityEstimatorClientProps {
  initialEstimates: CapacityEstimateItem[];
  initialCreditBalance: number;
}

export function CapacityEstimatorClient({
  initialEstimates,
  initialCreditBalance,
}: CapacityEstimatorClientProps) {
  const { toast } = useToast();
  const [isPending, startTransition] = useTransition();

  const [estimates, setEstimates] = useState<CapacityEstimateItem[]>(initialEstimates);
  const [selectedId, setSelectedId] = useState<string | null>(
    initialEstimates[0]?.id || null
  );
  const [isComposeMode, setIsComposeMode] = useState<boolean>(
    initialEstimates.length === 0
  );
  const [creditBalance, setCreditBalance] = useState<number>(initialCreditBalance);
  const [lowCreditsOpen, setLowCreditsOpen] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Composer inputs with live client-side preview
  const [systemName, setSystemName] = useState("Multi-Tenant Webhook Relay");
  const [archetype, setArchetype] = useState<SystemArchetype>("EVENT_INGESTION");
  const [companyTarget, setCompanyTarget] = useState("Stripe");
  const [dauCount, setDauCount] = useState<number>(2_000_000);
  const [readsPerUserDay, setReadsPerUserDay] = useState<number>(10);
  const [writesPerUserDay, setWritesPerUserDay] = useState<number>(40);
  const [avgPayloadKb, setAvgPayloadKb] = useState<number>(4);
  const [retentionYears, setRetentionYears] = useState<number>(5);
  const [peakMultiplier, setPeakMultiplier] = useState<number>(4);
  const [replicationFactor, setReplicationFactor] = useState<number>(3);

  const livePreviewMetrics = useMemo(
    () =>
      computeEnvelopeMetrics({
        systemName,
        archetype,
        dauCount: Number(dauCount) || 1,
        readsPerUserDay: Number(readsPerUserDay) || 0,
        writesPerUserDay: Number(writesPerUserDay) || 0,
        avgPayloadKb: Number(avgPayloadKb) || 1,
        retentionYears: Number(retentionYears) || 1,
        peakMultiplier: Number(peakMultiplier) || 1,
        replicationFactor: Number(replicationFactor) || 1,
        companyTarget,
      }),
    [
      systemName,
      archetype,
      dauCount,
      readsPerUserDay,
      writesPerUserDay,
      avgPayloadKb,
      retentionYears,
      peakMultiplier,
      replicationFactor,
      companyTarget,
    ]
  );

  const activeEstimate = useMemo(
    () => estimates.find((e) => e.id === selectedId) || estimates[0] || null,
    [estimates, selectedId]
  );

  const handleCopy = (text: string, key: string, label: string = "Copied to clipboard") => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    toast({ title: label });
    setTimeout(() => setCopiedKey(null), 1500);
  };

  const handleRunEstimate = () => {
    if (systemName.trim().length < 3) {
      toast({
        title: "Missing system name",
        description: "Provide a concise name like 'Distributed Notification Service'.",
        variant: "destructive",
      });
      return;
    }

    startTransition(async () => {
      const res = await runCapacityEstimateAction({
        systemName,
        archetype,
        companyTarget,
        dauCount: Number(dauCount) || 1,
        readsPerUserDay: Number(readsPerUserDay) || 0,
        writesPerUserDay: Number(writesPerUserDay) || 0,
        avgPayloadKb: Number(avgPayloadKb) || 1,
        retentionYears: Number(retentionYears) || 1,
        peakMultiplier: Number(peakMultiplier) || 1,
        replicationFactor: Number(replicationFactor) || 1,
      });

      if (!res.success) {
        if (res.creditBalance !== undefined && res.creditBalance < 1) {
          setLowCreditsOpen(true);
        }
        toast({
          title: "Estimation Failed",
          description: res.error || "Could not run capacity model.",
          variant: "destructive",
        });
        return;
      }

      if (res.estimate) {
        setEstimates((prev) => [res.estimate!, ...prev]);
        setSelectedId(res.estimate.id);
        setIsComposeMode(false);
        if (res.creditBalance !== undefined) setCreditBalance(res.creditBalance);
        toast({
          title: "Capacity Blueprint Ready",
          description: `${res.estimate.systemName} sized (${formatCompactNumber(
            res.estimate.report.metrics.peakWriteQps +
              res.estimate.report.metrics.peakReadQps
          )} peak QPS).`,
        });
      }
    });
  };

  const handleLoadPreset = (presetId: string) => {
    startTransition(async () => {
      const res = await loadPresetCapacityEstimateAction(presetId);
      if (res.success && res.estimate) {
        setEstimates((prev) => [res.estimate!, ...prev]);
        setSelectedId(res.estimate.id);
        setIsComposeMode(false);
        toast({
          title: "Architecture Benchmark Loaded",
          description: `${res.estimate.systemName} ready to inspect.`,
        });
      } else {
        toast({
          title: "Preset Failed",
          description: res.error || "Could not load sample estimate.",
          variant: "destructive",
        });
      }
    });
  };

  const handleDelete = (id: string) => {
    startTransition(async () => {
      const res = await deleteCapacityEstimateAction(id);
      if (res.success) {
        const remaining = estimates.filter((e) => e.id !== id);
        setEstimates(remaining);
        if (selectedId === id) {
          setSelectedId(remaining[0]?.id || null);
          if (remaining.length === 0) setIsComposeMode(true);
        }
        toast({ title: "Estimate deleted" });
      }
    });
  };

  const severityBadge = (sev: "CRITICAL" | "HIGH" | "MEDIUM") =>
    sev === "CRITICAL"
      ? "bg-rose-500/15 text-rose-400 border-rose-500/30"
      : sev === "HIGH"
      ? "bg-amber-500/15 text-amber-400 border-amber-500/30"
      : "bg-sky-500/15 text-sky-400 border-sky-500/30";

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16">
      <LowCreditsModal
        open={lowCreditsOpen}
        onOpenChange={setLowCreditsOpen}
        actionName="System Capacity Estimate"
        requiredCredits={1}
        currentBalance={creditBalance}
      />

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border/60 pb-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400">
              <Calculator size={19} />
            </div>
            <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
              System Design Capacity &amp; Scale Estimator
              <Badge
                variant="outline"
                className="text-xs bg-indigo-500/10 text-indigo-400 border-indigo-500/25"
              >
                Phase 47
              </Badge>
            </h1>
          </div>
          <p className="text-sm text-muted-foreground">
            Nail whiteboard back-of-the-envelope QPS, 5-year storage, Redis cache sizing, shard math &amp; bottleneck mitigations.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link href="/architect">
            <Button variant="outline" size="sm" className="gap-1.5 text-xs h-9">
              <ArrowLeft size={14} />
              System Architect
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
            className="gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs h-9"
          >
            <PlusCircle size={14} />
            New Capacity Model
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
                <span>Saved Models ({estimates.length})</span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setIsComposeMode(true)}
                  className="h-7 px-2 text-xs text-indigo-400"
                >
                  + New
                </Button>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
              {estimates.length === 0 ? (
                <p className="text-xs text-muted-foreground py-4 text-center">
                  No capacity models saved yet. Configure DAU parameters or load a Staff benchmark below.
                </p>
              ) : (
                estimates.map((item) => {
                  const isSelected = !isComposeMode && activeEstimate?.id === item.id;
                  const combinedPeak =
                    item.report.metrics.peakReadQps + item.report.metrics.peakWriteQps;
                  return (
                    <div
                      key={item.id}
                      onClick={() => {
                        setSelectedId(item.id);
                        setIsComposeMode(false);
                      }}
                      className={`group p-3 rounded-lg border cursor-pointer transition-all ${
                        isSelected
                          ? "border-indigo-500/50 bg-indigo-500/10"
                          : "border-border/60 bg-background/40 hover:border-border"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-medium truncate">{item.systemName}</p>
                          <p className="text-[11px] text-muted-foreground truncate">
                            {formatCompactNumber(item.dauCount)} DAU •{" "}
                            {item.report.metrics.totalReplicatedStorageTb.toFixed(1)} TB
                          </p>
                        </div>
                        <Badge
                          variant="outline"
                          className="text-[10px] font-mono shrink-0 bg-indigo-500/10 text-indigo-400 border-indigo-500/25"
                        >
                          {formatCompactNumber(combinedPeak)} QPS
                        </Badge>
                      </div>
                      <div className="mt-2 flex items-center justify-between text-[11px] text-muted-foreground">
                        <span>{item.companyTarget || item.archetype.replace(/_/g, " ")}</span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDelete(item.id);
                          }}
                          className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-destructive transition-opacity"
                          title="Delete estimate"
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
                Staff System Benchmarks (0 Credits)
              </CardTitle>
              <CardDescription className="text-xs">
                Inspect Stripe/Cloudflare/Linear capacity models immediately.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {Object.values(CAPACITY_ESTIMATE_PRESETS).map((preset) => (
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
          {isComposeMode || !activeEstimate ? (
            <Card className="border-border/80 bg-card/70">
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <CardTitle className="text-lg">
                      Configure Workload &amp; Retention Parameters
                    </CardTitle>
                    <CardDescription className="text-xs mt-1">
                      Live deterministic preview updates below as you type — run AI Critique (1 Credit) to generate shard plans, bottleneck traps &amp; whiteboard script.
                    </CardDescription>
                  </div>
                  {activeEstimate && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setIsComposeMode(false)}
                      className="text-xs"
                    >
                      View Last Model
                    </Button>
                  )}
                </div>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-muted-foreground">
                      System Name
                    </label>
                    <Input
                      value={systemName}
                      onChange={(e) => setSystemName(e.target.value)}
                      placeholder="e.g. Distributed Rate Limiter & Ledger"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-muted-foreground">
                      Company Target (Optional)
                    </label>
                    <Input
                      value={companyTarget}
                      onChange={(e) => setCompanyTarget(e.target.value)}
                      placeholder="e.g. Stripe, Discord, Vercel"
                    />
                  </div>
                </div>

                {/* Archetype Pills */}
                <div className="space-y-2">
                  <label className="text-xs font-medium text-muted-foreground">
                    Workload Archetype
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {SYSTEM_ARCHETYPES.map((arch) => (
                      <button
                        key={arch.value}
                        type="button"
                        onClick={() => setArchetype(arch.value)}
                        className={`p-2.5 rounded-lg border text-left transition-all ${
                          archetype === arch.value
                            ? "border-indigo-500/60 bg-indigo-500/10"
                            : "border-border/60 bg-background/40 hover:border-border"
                        }`}
                      >
                        <div className="text-xs font-semibold">{arch.label}</div>
                        <div className="text-[11px] text-muted-foreground mt-0.5">
                          {arch.hint}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Numeric Parameters Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-muted-foreground">
                      Daily Active Users (DAU)
                    </label>
                    <Input
                      type="number"
                      value={dauCount}
                      onChange={(e) => setDauCount(Number(e.target.value))}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-muted-foreground">
                      Reads / User / Day
                    </label>
                    <Input
                      type="number"
                      step="0.5"
                      value={readsPerUserDay}
                      onChange={(e) => setReadsPerUserDay(Number(e.target.value))}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-muted-foreground">
                      Writes / User / Day
                    </label>
                    <Input
                      type="number"
                      step="0.5"
                      value={writesPerUserDay}
                      onChange={(e) => setWritesPerUserDay(Number(e.target.value))}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-muted-foreground">
                      Avg Payload (KB)
                    </label>
                    <Input
                      type="number"
                      step="0.5"
                      value={avgPayloadKb}
                      onChange={(e) => setAvgPayloadKb(Number(e.target.value))}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-muted-foreground">
                      Retention (Years)
                    </label>
                    <Input
                      type="number"
                      step="0.5"
                      value={retentionYears}
                      onChange={(e) => setRetentionYears(Number(e.target.value))}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-muted-foreground">
                      Peak Surge Multiplier (x)
                    </label>
                    <Input
                      type="number"
                      step="0.5"
                      value={peakMultiplier}
                      onChange={(e) => setPeakMultiplier(Number(e.target.value))}
                    />
                  </div>
                </div>

                {/* Live Deterministic Calculator Strip */}
                <div className="p-4 rounded-xl bg-muted/40 border border-border/70 space-y-2">
                  <div className="flex items-center justify-between text-xs font-semibold text-indigo-400">
                    <span>Live Back-of-the-Envelope Preview</span>
                    <span className="font-mono">{livePreviewMetrics.readWriteRatioLabel}</span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                    <div>
                      <p className="text-[11px] text-muted-foreground">Peak Read QPS</p>
                      <p className="text-sm font-bold font-mono">
                        {formatCompactNumber(livePreviewMetrics.peakReadQps)}/s
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-muted-foreground">Peak Write QPS</p>
                      <p className="text-sm font-bold font-mono">
                        {formatCompactNumber(livePreviewMetrics.peakWriteQps)}/s
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-muted-foreground">Replicated Disk</p>
                      <p className="text-sm font-bold font-mono">
                        {livePreviewMetrics.totalReplicatedStorageTb.toFixed(2)} TB
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-muted-foreground">Hot Redis RAM</p>
                      <p className="text-sm font-bold font-mono">
                        {livePreviewMetrics.hotCacheRamGb.toFixed(1)} GB
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2">
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <span>Replication:</span>
                    <select
                      value={replicationFactor}
                      onChange={(e) => setReplicationFactor(Number(e.target.value))}
                      className="h-8 rounded-md border border-input bg-background px-2 text-xs"
                    >
                      <option value={1}>1x (No Replication)</option>
                      <option value={2}>2x (Primary + Standby)</option>
                      <option value={3}>3x (Multi-AZ Quorum)</option>
                    </select>
                  </div>

                  <Button
                    onClick={handleRunEstimate}
                    disabled={isPending}
                    className="gap-2 bg-indigo-600 hover:bg-indigo-700 text-white"
                  >
                    {isPending ? (
                      <Loader2 size={15} className="animate-spin" />
                    ) : (
                      <Cpu size={15} />
                    )}
                    Analyze Bottlenecks &amp; Save (1 Credit)
                  </Button>
                </div>
              </CardContent>
            </Card>
          ) : (
            <>
              {/* Top Verdict Banner */}
              <Card className="border-border/80 bg-card/70">
                <CardContent className="p-5">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="outline" className="text-xs">
                          {activeEstimate.archetype.replace(/_/g, " ")}
                        </Badge>
                        {activeEstimate.companyTarget && (
                          <Badge variant="secondary" className="text-xs">
                            {activeEstimate.companyTarget}
                          </Badge>
                        )}
                        <Badge
                          variant="outline"
                          className="text-xs bg-indigo-500/10 text-indigo-400 border-indigo-500/25"
                        >
                          {activeEstimate.report.metrics.readWriteRatioLabel}
                        </Badge>
                      </div>
                      <h2 className="text-lg font-bold">{activeEstimate.systemName}</h2>
                      <p className="text-xs text-muted-foreground">
                        {activeEstimate.report.headlineVerdict} —{" "}
                        {activeEstimate.report.architecturePattern}
                      </p>
                    </div>

                    <div className="px-4 py-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-400 text-center shrink-0">
                      <div className="text-xl font-bold font-mono flex items-center justify-center gap-0.5">
                        <DollarSign size={16} />
                        {activeEstimate.report.metrics.estimatedMonthlyCostUsd.toLocaleString()}
                        /mo
                      </div>
                      <div className="text-[10px] uppercase tracking-wider font-semibold">
                        Est. Cloud Cost
                      </div>
                    </div>
                  </div>

                  {/* 6-Tile Deterministic Telemetry Strip */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 mt-5 pt-4 border-t border-border/60">
                    <div className="p-2.5 rounded-lg bg-muted/30">
                      <p className="text-[10px] text-muted-foreground uppercase">Peak Read QPS</p>
                      <p className="text-sm font-bold font-mono mt-0.5 flex items-center gap-1">
                        <Activity size={12} className="text-sky-400" />
                        {formatCompactNumber(activeEstimate.report.metrics.peakReadQps)}/s
                      </p>
                    </div>
                    <div className="p-2.5 rounded-lg bg-muted/30">
                      <p className="text-[10px] text-muted-foreground uppercase">Peak Write QPS</p>
                      <p className="text-sm font-bold font-mono mt-0.5">
                        {formatCompactNumber(activeEstimate.report.metrics.peakWriteQps)}/s
                      </p>
                    </div>
                    <div className="p-2.5 rounded-lg bg-muted/30">
                      <p className="text-[10px] text-muted-foreground uppercase">Peak Bandwidth</p>
                      <p className="text-sm font-bold font-mono mt-0.5">
                        {activeEstimate.report.metrics.peakTotalBandwidthMbps.toFixed(0)} Mbps
                      </p>
                    </div>
                    <div className="p-2.5 rounded-lg bg-muted/30">
                      <p className="text-[10px] text-muted-foreground uppercase">
                        {activeEstimate.retentionYears}y Replicated
                      </p>
                      <p className="text-sm font-bold font-mono mt-0.5 flex items-center gap-1">
                        <HardDrive size={12} className="text-amber-400" />
                        {activeEstimate.report.metrics.totalReplicatedStorageTb.toFixed(2)} TB
                      </p>
                    </div>
                    <div className="p-2.5 rounded-lg bg-muted/30">
                      <p className="text-[10px] text-muted-foreground uppercase">Redis Hot RAM</p>
                      <p className="text-sm font-bold font-mono mt-0.5">
                        {activeEstimate.report.metrics.hotCacheRamGb.toFixed(1)} GB
                      </p>
                    </div>
                    <div className="p-2.5 rounded-lg bg-muted/30">
                      <p className="text-[10px] text-muted-foreground uppercase">Shards / Queues</p>
                      <p className="text-sm font-bold font-mono mt-0.5 flex items-center gap-1">
                        <Database size={12} className="text-indigo-400" />
                        {activeEstimate.report.metrics.recommendedDbShards}DB /{" "}
                        {activeEstimate.report.metrics.recommendedKafkaPartitions}K
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Tabs defaultValue="bottlenecks" className="space-y-4">
                <TabsList>
                  <TabsTrigger value="bottlenecks">
                    Bottlenecks &amp; Sharding ({activeEstimate.report.bottlenecks.length})
                  </TabsTrigger>
                  <TabsTrigger value="math">Step-by-Step Math</TabsTrigger>
                  <TabsTrigger value="script">Whiteboard Script</TabsTrigger>
                </TabsList>

                {/* Tab 1: Bottlenecks + Strategy */}
                <TabsContent value="bottlenecks" className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <Card className="border-border/80 bg-card/60">
                      <CardHeader className="pb-2">
                        <CardTitle className="text-sm font-semibold flex items-center gap-1.5">
                          <Database size={14} className="text-indigo-400" />
                          Partitioning &amp; Sharding Plan
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="text-xs text-muted-foreground leading-relaxed">
                        {activeEstimate.report.partitioningStrategy}
                      </CardContent>
                    </Card>

                    <Card className="border-border/80 bg-card/60">
                      <CardHeader className="pb-2">
                        <CardTitle className="text-sm font-semibold flex items-center gap-1.5">
                          <Server size={14} className="text-sky-400" />
                          Caching &amp; Hot-Key Defense
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="text-xs text-muted-foreground leading-relaxed">
                        {activeEstimate.report.cachingStrategy}
                      </CardContent>
                    </Card>
                  </div>

                  <Card className="border-border/80 bg-card/60">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm font-semibold flex items-center gap-1.5">
                        <AlertTriangle size={15} className="text-amber-400" />
                        Scale Bottlenecks &amp; Mitigations
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      {activeEstimate.report.bottlenecks.map((b, i) => (
                        <div
                          key={i}
                          className="p-3.5 rounded-lg bg-background/50 border border-border/60 space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold">{b.component}</span>
                            <Badge
                              variant="outline"
                              className={`text-[10px] ${severityBadge(b.severity)}`}
                            >
                              {b.severity}
                            </Badge>
                          </div>
                          <p className="text-xs text-muted-foreground">
                            <strong>Trigger:</strong> {b.triggerThreshold}
                          </p>
                          <p className="text-xs text-emerald-400">
                            <strong>Mitigation:</strong> {b.mitigation}
                          </p>
                        </div>
                      ))}
                    </CardContent>
                  </Card>
                </TabsContent>

                {/* Tab 2: Whiteboard Math */}
                <TabsContent value="math" className="space-y-3">
                  <Card className="border-border/80 bg-card/60">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm font-semibold">
                        Verifiable Back-of-the-Envelope Equations
                      </CardTitle>
                      <CardDescription className="text-xs">
                        Use 86,400 sec/day (or ~100K/day mental shortcut) when explaining live on a whiteboard.
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      {activeEstimate.report.mathSteps.map((step, i) => (
                        <div
                          key={i}
                          className="p-3 rounded-lg bg-background/60 border border-border/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                        >
                          <div>
                            <p className="text-xs font-semibold">{step.step}</p>
                            <p className="text-[11px] font-mono text-muted-foreground mt-0.5">
                              {step.formula}
                            </p>
                          </div>
                          <Badge
                            variant="secondary"
                            className="font-mono text-xs w-fit shrink-0"
                          >
                            {step.result}
                          </Badge>
                        </div>
                      ))}
                    </CardContent>
                  </Card>
                </TabsContent>

                {/* Tab 3: Spoken Whiteboard Script */}
                <TabsContent value="script">
                  <Card className="border-border/80 bg-card/60">
                    <CardHeader className="pb-2">
                      <div className="flex items-center justify-between gap-2">
                        <CardTitle className="text-sm font-semibold flex items-center gap-1.5">
                          <Mic size={15} className="text-indigo-400" />
                          45-Second Whiteboard Narration Script
                        </CardTitle>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() =>
                            handleCopy(
                              activeEstimate.report.whiteboardScript,
                              "wb-script",
                              "Whiteboard script copied!"
                            )
                          }
                          className="h-8 gap-1.5 text-xs"
                        >
                          {copiedKey === "wb-script" ? (
                            <Check size={13} className="text-emerald-400" />
                          ) : (
                            <Copy size={13} />
                          )}
                          Copy Script
                        </Button>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="p-4 rounded-lg bg-background/70 border border-border/60 text-sm leading-relaxed">
                        {activeEstimate.report.whiteboardScript}
                      </div>
                    </CardContent>
                  </Card>
                </TabsContent>
              </Tabs>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
