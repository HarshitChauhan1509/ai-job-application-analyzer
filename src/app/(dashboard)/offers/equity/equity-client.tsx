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
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { LowCreditsModal } from "@/components/credits/low-credits-modal";
import {
  PieChart,
  TrendingUp,
  AlertTriangle,
  ShieldCheck,
  Sparkles,
  PlusCircle,
  Trash2,
  Copy,
  Check,
  Loader2,
  Zap,
  DollarSign,
  ArrowLeft,
  Mail,
  FileCheck2,
  Calculator,
} from "lucide-react";
import {
  EquityWaterfallSimItem,
  EquityOfferOption,
  runEquityWaterfallSimulationAction,
  loadPresetEquitySimAction,
  deleteEquityWaterfallSimAction,
} from "@/app/actions/equity-waterfall";
import {
  EQUITY_STAGES,
  EQUITY_VEHICLES_META,
  EQUITY_WATERFALL_PRESETS,
  EquityVehicleKind,
  CompanyEquityStage,
  EquityWaterfallInput,
  computeEquityMath,
} from "@/lib/ai/equity-waterfall";

interface EquityClientProps {
  initialSims: EquityWaterfallSimItem[];
  loggedOffers: EquityOfferOption[];
  initialCreditBalance: number;
}

function formatMoney(n: number): string {
  if (Math.abs(n) >= 1_000_000) return `$${(n / 1_000_000).toFixed(2)}M`;
  if (Math.abs(n) >= 1_000) return `$${Math.round(n / 1_000).toLocaleString("en-US")}k`;
  return `$${Math.round(n).toLocaleString("en-US")}`;
}

function verdictStyle(verdict: string) {
  switch (verdict) {
    case "ASYMMETRIC_UPSIDE":
      return {
        label: "Asymmetric Upside",
        badge: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30",
      };
    case "LIQUIDITY_TRAP_RISK":
      return {
        label: "Golden-Handcuffs Trap",
        badge: "bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30",
      };
    case "LIQ_PREF_UNDERWATER":
      return {
        label: "Liq-Pref Overhang Risk",
        badge: "bg-red-500/15 text-red-600 dark:text-red-400 border-red-500/30",
      };
    default:
      return {
        label: "Balanced Startup Bet",
        badge: "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30",
      };
  }
}

export function EquityClient({
  initialSims,
  loggedOffers,
  initialCreditBalance,
}: EquityClientProps) {
  const { toast } = useToast();
  const [isPending, startTransition] = useTransition();

  const [sims, setSims] = useState<EquityWaterfallSimItem[]>(initialSims);
  const [selectedId, setSelectedId] = useState<string | null>(
    initialSims[0]?.id || null
  );
  const [isComposeMode, setIsComposeMode] = useState<boolean>(
    initialSims.length === 0
  );
  const [creditBalance, setCreditBalance] = useState<number>(initialCreditBalance);
  const [lowCreditsOpen, setLowCreditsOpen] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [checkedQuestions, setCheckedQuestions] = useState<Record<string, boolean>>({});

  // Form state
  const [selectedOfferId, setSelectedOfferId] = useState<string>("");
  const [company, setCompany] = useState<string>("Acme AI Cloud");
  const [role, setRole] = useState<string>("Staff Software Engineer");
  const [equityType, setEquityType] = useState<EquityVehicleKind>("ISO");
  const [companyStage, setCompanyStage] = useState<CompanyEquityStage>("SERIES_B");
  const [shareCount, setShareCount] = useState<number>(60000);
  const [strikePrice, setStrikePrice] = useState<number>(1.85);
  const [current409AFmv, setCurrent409AFmv] = useState<number>(2.4);
  const [preferredSharePrice, setPreferredSharePrice] = useState<number>(5.9);
  const [currentValuationMillions, setCurrentValuationMillions] = useState<number>(320);
  const [liqPrefStackMillions, setLiqPrefStackMillions] = useState<number>(95);
  const [expectedDilutionPct, setExpectedDilutionPct] = useState<number>(22);
  const [ptewDays, setPtewDays] = useState<number>(90);
  const [earlyExercise83b, setEarlyExercise83b] = useState<boolean>(false);
  const [qsbsEligible, setQsbsEligible] = useState<boolean>(false);
  const [effectiveTaxRatePct, setEffectiveTaxRatePct] = useState<number>(31);
  const [stateLabel, setStateLabel] = useState<string>("California (CA)");

  const activeSim = useMemo(
    () => sims.find((s) => s.id === selectedId) || sims[0] || null,
    [sims, selectedId]
  );

  const liveInput: EquityWaterfallInput = useMemo(
    () => ({
      company,
      role,
      equityType,
      companyStage,
      shareCount,
      strikePrice,
      current409AFmv,
      preferredSharePrice,
      currentValuationMillions,
      liqPrefStackMillions,
      expectedDilutionPct,
      ptewDays,
      earlyExercise83b,
      qsbsEligible,
      effectiveTaxRatePct,
      stateLabel,
    }),
    [
      company,
      role,
      equityType,
      companyStage,
      shareCount,
      strikePrice,
      current409AFmv,
      preferredSharePrice,
      currentValuationMillions,
      liqPrefStackMillions,
      expectedDilutionPct,
      ptewDays,
      earlyExercise83b,
      qsbsEligible,
      effectiveTaxRatePct,
      stateLabel,
    ]
  );

  const livePreviewMath = useMemo(() => computeEquityMath(liveInput), [liveInput]);

  const handleCopy = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    toast({ title: "Copied negotiation script" });
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const handleImportOffer = (offerId: string) => {
    setSelectedOfferId(offerId);
    const found = loggedOffers.find((o) => o.id === offerId);
    if (!found) return;
    setCompany(found.company);
    setRole(found.role);
    setEquityType(found.equityType === "RSU" ? "RSU" : "ISO");
    if (found.equityShares > 0) setShareCount(Math.round(found.equityShares));
    if (found.strikePrice > 0) setStrikePrice(found.strikePrice);
    if (found.currentValuation > 0 && found.currentValuation < 250) {
      setCurrent409AFmv(found.currentValuation);
      setPreferredSharePrice(Math.round(found.currentValuation * 1.65 * 100) / 100);
    }
    toast({ title: `Imported terms from ${found.company}` });
  };

  const handleStageSelect = (stage: CompanyEquityStage) => {
    setCompanyStage(stage);
    const meta = EQUITY_STAGES.find((s) => s.value === stage);
    if (meta) setExpectedDilutionPct(meta.defaultDilutionPct);
    if (stage === "SEED") {
      setQsbsEligible(true);
      setCurrentValuationMillions(25);
      setLiqPrefStackMillions(5);
    } else if (stage === "SERIES_A") {
      setQsbsEligible(true);
      setCurrentValuationMillions(90);
      setLiqPrefStackMillions(24);
    } else if (stage === "SERIES_B") {
      setQsbsEligible(false);
      setCurrentValuationMillions(320);
      setLiqPrefStackMillions(95);
    } else if (stage === "LATE_GROWTH") {
      setQsbsEligible(false);
      setCurrentValuationMillions(1200);
      setLiqPrefStackMillions(340);
    } else {
      setQsbsEligible(false);
      setEquityType("RSU");
      setStrikePrice(0);
      setLiqPrefStackMillions(0);
    }
  };

  const handleRunSimulation = () => {
    startTransition(async () => {
      const res = await runEquityWaterfallSimulationAction({
        jobOfferId: selectedOfferId || undefined,
        input: liveInput,
      });

      if (!res.success) {
        if (typeof res.creditBalance === "number" && res.creditBalance < 1) {
          setLowCreditsOpen(true);
        }
        toast({
          title: "Simulation failed",
          description: res.error || "Unable to run equity waterfall",
          variant: "destructive",
        });
        return;
      }

      if (res.sim) {
        setSims((prev) => [res.sim!, ...prev]);
        setSelectedId(res.sim.id);
        setIsComposeMode(false);
      }
      if (typeof res.creditBalance === "number") {
        setCreditBalance(res.creditBalance);
      }
      toast({
        title: "Equity waterfall analyzed",
        description: `Calculated 4 exit multiples & drafted equity counsel for ${company}.`,
      });
    });
  };

  const handleLoadPreset = (presetId: string) => {
    startTransition(async () => {
      const res = await loadPresetEquitySimAction(presetId);
      if (res.success && res.sim) {
        setSims((prev) => [res.sim!, ...prev]);
        setSelectedId(res.sim.id);
        setIsComposeMode(false);
        toast({ title: "Loaded equity benchmark demo (0 credits)" });
      } else {
        toast({
          title: "Preset load failed",
          description: res.error,
          variant: "destructive",
        });
      }
    });
  };

  const handleDelete = (id: string) => {
    startTransition(async () => {
      const res = await deleteEquityWaterfallSimAction(id);
      if (res.success) {
        const remaining = sims.filter((s) => s.id !== id);
        setSims(remaining);
        if (selectedId === id) {
          setSelectedId(remaining[0]?.id || null);
          if (remaining.length === 0) setIsComposeMode(true);
        }
        toast({ title: "Deleted equity simulation" });
      }
    });
  };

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
            <Link href="/offers" className="hover:text-foreground">
              Offers
            </Link>
            <span>/</span>
            <span className="text-foreground font-medium">Equity & 409A Waterfall</span>
          </div>
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-500">
              <PieChart size={22} />
            </div>
            <div>
              <h1 className="text-2xl md:text-3xl font-bold tracking-tight">
                Startup Equity, 409A & Exit Waterfall Simulator
              </h1>
              <p className="text-muted-foreground text-sm mt-0.5">
                Stress-test ISO/NSO/RSU grants against liquidation preference overhangs, dilution, AMT, PTEW cash traps & Section 1202 QSBS.
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link href="/offers">
            <Button variant="outline" size="sm" className="gap-1.5">
              <ArrowLeft size={14} />
              <span>Offers Hub</span>
            </Button>
          </Link>
          <Badge variant="outline" className="px-3 py-1.5 font-mono text-xs gap-1.5">
            <Zap size={13} className="text-amber-500" />
            {creditBalance} Credits
          </Badge>
          <Button
            onClick={() => setIsComposeMode(true)}
            className="gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
          >
            <PlusCircle size={15} />
            <span>New Simulation</span>
          </Button>
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Rail: Saved Sims & Benchmark Presets */}
        <div className="lg:col-span-4 space-y-4">
          <Card className="border-border/80">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold flex items-center justify-between">
                <span>Saved Equity Models ({sims.length})</span>
                <Calculator size={15} className="text-muted-foreground" />
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {sims.length === 0 ? (
                <p className="text-xs text-muted-foreground py-3">
                  No saved simulations yet. Model an offer on the right or load a 0-credit benchmark below.
                </p>
              ) : (
                sims.map((sim) => {
                  const style = verdictStyle(sim.verdictLabel);
                  const active = !isComposeMode && activeSim?.id === sim.id;
                  return (
                    <div
                      key={sim.id}
                      onClick={() => {
                        setSelectedId(sim.id);
                        setIsComposeMode(false);
                      }}
                      className={`p-3 rounded-lg border cursor-pointer transition-all ${
                        active
                          ? "border-emerald-500/60 bg-emerald-500/5 shadow-xs"
                          : "border-border/70 hover:bg-muted/50"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-semibold text-sm truncate">
                            {sim.company}
                          </div>
                          <div className="text-xs text-muted-foreground truncate">
                            {sim.grantHeadline}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDelete(sim.id);
                          }}
                          className="text-muted-foreground hover:text-destructive p-1"
                          title="Delete simulation"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                      <div className="flex items-center justify-between mt-2.5">
                        <Badge variant="outline" className={`text-[10px] ${style.badge}`}>
                          {style.label}
                        </Badge>
                        <span className="text-xs font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                          1.5x Net: {formatMoney(sim.expectedNetValue)}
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
                <Sparkles size={15} className="text-emerald-500" />
                <span>Instant 0-Credit Benchmarks</span>
              </CardTitle>
              <CardDescription className="text-xs">
                Inspect real Silicon Valley grant structures before modeling yours.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {Object.values(EQUITY_WATERFALL_PRESETS).map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  disabled={isPending}
                  onClick={() => handleLoadPreset(preset.id)}
                  className="w-full text-left p-3 rounded-lg border border-border/70 bg-card hover:border-emerald-500/40 transition-colors space-y-1 cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold">{preset.label}</span>
                    <Badge variant="secondary" className="text-[10px]">
                      {preset.badge}
                    </Badge>
                  </div>
                  <p className="text-[11px] text-muted-foreground leading-relaxed">
                    {preset.description}
                  </p>
                </button>
              ))}
            </CardContent>
          </Card>
        </div>

        {/* Right Panel: Compose Form OR Active Simulation Report */}
        <div className="lg:col-span-8 space-y-5">
          {isComposeMode || !activeSim ? (
            <Card className="border-border/80">
              <CardHeader>
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <CardTitle className="text-lg">
                      Configure Equity Grant & Cap Table Parameters
                    </CardTitle>
                    <CardDescription className="text-xs mt-1">
                      Preview exact dilution, liq-pref break-even & AMT math live, then run AI Counsel (1 credit).
                    </CardDescription>
                  </div>
                  {sims.length > 0 && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setIsComposeMode(false)}
                    >
                      View Saved Report
                    </Button>
                  )}
                </div>
              </CardHeader>
              <CardContent className="space-y-5">
                {loggedOffers.length > 0 && (
                  <div className="p-3 rounded-lg border border-border/70 bg-muted/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="text-xs">
                      <span className="font-semibold">Import from Logged Offer:</span>{" "}
                      <span className="text-muted-foreground">
                        Auto-fill share count, strike, and company details.
                      </span>
                    </div>
                    <select
                      value={selectedOfferId}
                      onChange={(e) => handleImportOffer(e.target.value)}
                      className="text-xs rounded-md border border-border bg-background px-2.5 py-1.5"
                    >
                      <option value="">Select offer...</option>
                      {loggedOffers.map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.company} — {o.role}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label className="text-xs">Company</Label>
                    <Input
                      value={company}
                      onChange={(e) => setCompany(e.target.value)}
                      placeholder="e.g. Temporal, Modal, Series B Startup"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">Target Role</Label>
                    <Input
                      value={role}
                      onChange={(e) => setRole(e.target.value)}
                      placeholder="e.g. Staff Software Engineer"
                    />
                  </div>
                </div>

                {/* Vehicle & Stage */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label className="text-xs">Equity Vehicle</Label>
                    <div className="grid grid-cols-3 gap-1.5">
                      {EQUITY_VEHICLES_META.map((v) => (
                        <button
                          key={v.value}
                          type="button"
                          onClick={() => {
                            setEquityType(v.value);
                            if (v.value === "RSU") setStrikePrice(0);
                          }}
                          className={`py-2 px-2.5 rounded-md border text-xs font-semibold cursor-pointer transition-colors ${
                            equityType === v.value
                              ? "border-emerald-500 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                              : "border-border hover:bg-muted"
                          }`}
                        >
                          {v.value}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">Funding Stage</Label>
                    <select
                      value={companyStage}
                      onChange={(e) =>
                        handleStageSelect(e.target.value as CompanyEquityStage)
                      }
                      className="w-full h-9 rounded-md border border-border bg-background px-3 text-xs"
                    >
                      {EQUITY_STAGES.map((s) => (
                        <option key={s.value} value={s.value}>
                          {s.label} (~{s.defaultDilutionPct}% dilution)
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Share & Price Numbers */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <div className="space-y-1.5">
                    <Label className="text-xs">Shares / Units (4yr)</Label>
                    <Input
                      type="number"
                      min={1}
                      value={shareCount}
                      onChange={(e) => setShareCount(Number(e.target.value) || 0)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">Strike Price ($)</Label>
                    <Input
                      type="number"
                      step="0.01"
                      min={0}
                      disabled={equityType === "RSU"}
                      value={equityType === "RSU" ? 0 : strikePrice}
                      onChange={(e) => setStrikePrice(Number(e.target.value) || 0)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">409A FMV ($)</Label>
                    <Input
                      type="number"
                      step="0.01"
                      min={0.01}
                      value={current409AFmv}
                      onChange={(e) => setCurrent409AFmv(Number(e.target.value) || 0.01)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">Preferred Price ($)</Label>
                    <Input
                      type="number"
                      step="0.01"
                      min={0.01}
                      value={preferredSharePrice}
                      onChange={(e) =>
                        setPreferredSharePrice(Number(e.target.value) || 0.01)
                      }
                    />
                  </div>
                </div>

                {/* Valuation, Liq Pref, Dilution, Tax */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <div className="space-y-1.5">
                    <Label className="text-xs">Valuation ($M)</Label>
                    <Input
                      type="number"
                      min={1}
                      value={currentValuationMillions}
                      onChange={(e) =>
                        setCurrentValuationMillions(Number(e.target.value) || 1)
                      }
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">Liq Pref Stack ($M)</Label>
                    <Input
                      type="number"
                      min={0}
                      value={liqPrefStackMillions}
                      onChange={(e) =>
                        setLiqPrefStackMillions(Number(e.target.value) || 0)
                      }
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">Future Dilution (%)</Label>
                    <Input
                      type="number"
                      min={0}
                      max={80}
                      value={expectedDilutionPct}
                      onChange={(e) =>
                        setExpectedDilutionPct(Number(e.target.value) || 0)
                      }
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">Eff. Cap Gains Tax (%)</Label>
                    <Input
                      type="number"
                      min={5}
                      max={55}
                      value={effectiveTaxRatePct}
                      onChange={(e) =>
                        setEffectiveTaxRatePct(Number(e.target.value) || 28)
                      }
                    />
                  </div>
                </div>

                {/* Exercise Window & Tax Shields */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
                  <div className="p-3 rounded-lg border border-border/70 space-y-2">
                    <Label className="text-xs">Post-Termination Exercise (Days)</Label>
                    <div className="flex items-center gap-1.5">
                      <Input
                        type="number"
                        min={1}
                        value={ptewDays}
                        onChange={(e) => setPtewDays(Number(e.target.value) || 90)}
                        className="h-8 text-xs"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-8 text-[11px]"
                        onClick={() => setPtewDays(2555)}
                      >
                        7 Yrs
                      </Button>
                    </div>
                  </div>
                  <div className="p-3 rounded-lg border border-border/70 flex items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-semibold">83(b) Early Exercise</div>
                      <div className="text-[11px] text-muted-foreground">
                        Exercise unvested ISOs early
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={earlyExercise83b}
                      onChange={(e) => setEarlyExercise83b(e.target.checked)}
                      className="h-4 w-4 accent-emerald-600 cursor-pointer"
                    />
                  </div>
                  <div className="p-3 rounded-lg border border-border/70 flex items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-semibold">QSBS Sec. 1202</div>
                      <div className="text-[11px] text-muted-foreground">
                        &lt;$50M assets (5yr hold)
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={qsbsEligible}
                      onChange={(e) => setQsbsEligible(e.target.checked)}
                      className="h-4 w-4 accent-emerald-600 cursor-pointer"
                    />
                  </div>
                </div>

                {/* Live Instant Math Preview Strip */}
                <div className="p-4 rounded-xl border border-emerald-500/30 bg-emerald-500/5 grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <div className="text-[11px] text-muted-foreground">Exercise Cost</div>
                    <div className="text-base font-bold font-mono">
                      {formatMoney(livePreviewMath.exerciseCashRequired)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-muted-foreground">Est. ISO AMT Risk</div>
                    <div className="text-base font-bold font-mono text-amber-600 dark:text-amber-400">
                      {formatMoney(livePreviewMath.isoAmtRiskEstimate)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-muted-foreground">Break-Even Exit</div>
                    <div className="text-base font-bold font-mono">
                      ${livePreviewMath.breakEvenExitMillions}M
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-muted-foreground">1.5x After-Tax Net</div>
                    <div className="text-base font-bold font-mono text-emerald-600 dark:text-emerald-400">
                      {formatMoney(livePreviewMath.baseCaseNetValue)}
                    </div>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
                  <div className="text-xs text-muted-foreground">
                    Tax Region:{" "}
                    <button
                      type="button"
                      onClick={() => {
                        setStateLabel("California (CA)");
                        setEffectiveTaxRatePct(33);
                      }}
                      className="underline hover:text-foreground mr-2"
                    >
                      CA (~33%)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setStateLabel("WA / TX / FL (0% State)");
                        setEffectiveTaxRatePct(20);
                      }}
                      className="underline hover:text-foreground"
                    >
                      WA/TX (~20%)
                    </button>
                  </div>
                  <Button
                    disabled={isPending}
                    onClick={handleRunSimulation}
                    className="gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
                  >
                    {isPending ? (
                      <Loader2 size={16} className="animate-spin" />
                    ) : (
                      <Sparkles size={16} />
                    )}
                    <span>Save Waterfall & Generate AI Counsel (1 Credit)</span>
                  </Button>
                </div>
              </CardContent>
            </Card>
          ) : (
            /* Active Simulation Output */
            <div className="space-y-5">
              {/* Verdict Summary Banner */}
              <Card className="border-emerald-500/30 bg-card">
                <CardContent className="p-5 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h2 className="text-xl font-bold">{activeSim.company}</h2>
                        <Badge
                          variant="outline"
                          className={verdictStyle(activeSim.verdictLabel).badge}
                        >
                          {verdictStyle(activeSim.verdictLabel).label}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {activeSim.role} • {activeSim.grantHeadline}
                      </p>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setIsComposeMode(true)}
                      className="gap-1.5"
                    >
                      <Calculator size={14} />
                      <span>Model Another Grant</span>
                    </Button>
                  </div>

                  <p className="text-sm leading-relaxed bg-muted/40 p-3.5 rounded-lg border border-border/60">
                    {activeSim.report.executiveVerdictSummary}
                  </p>

                  {/* 4 Financial KPIs */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="p-3 rounded-lg border border-border/70">
                      <div className="text-[11px] text-muted-foreground">
                        1.5x After-Tax Net
                      </div>
                      <div className="text-lg font-bold font-mono text-emerald-600 dark:text-emerald-400">
                        {formatMoney(activeSim.report.math.baseCaseNetValue)}
                      </div>
                      <div className="text-[10px] text-muted-foreground">
                        {formatMoney(Math.round(activeSim.report.math.baseCaseNetValue / 4))}/yr realized
                      </div>
                    </div>
                    <div className="p-3 rounded-lg border border-border/70">
                      <div className="text-[11px] text-muted-foreground">
                        Exercise Cash Needed
                      </div>
                      <div className="text-lg font-bold font-mono">
                        {formatMoney(activeSim.report.math.exerciseCashRequired)}
                      </div>
                      <div className="text-[10px] text-muted-foreground">
                        PTEW: {activeSim.report.input.ptewDays} days
                      </div>
                    </div>
                    <div className="p-3 rounded-lg border border-border/70">
                      <div className="text-[11px] text-muted-foreground">
                        Est. ISO AMT / Tax Hit
                      </div>
                      <div className="text-lg font-bold font-mono text-amber-600 dark:text-amber-400">
                        {formatMoney(activeSim.report.math.isoAmtRiskEstimate)}
                      </div>
                      <div className="text-[10px] text-muted-foreground">
                        409A: ${activeSim.report.input.current409AFmv} vs ${activeSim.report.input.strikePrice}
                      </div>
                    </div>
                    <div className="p-3 rounded-lg border border-border/70">
                      <div className="text-[11px] text-muted-foreground">
                        Break-Even M&A Exit
                      </div>
                      <div className="text-lg font-bold font-mono">
                        ${activeSim.report.math.breakEvenExitMillions}M
                      </div>
                      <div className="text-[10px] text-muted-foreground">
                        Liq Pref: ${activeSim.report.input.liqPrefStackMillions}M
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Tabs defaultValue="waterfall" className="w-full">
                <TabsList className="grid grid-cols-3 w-full">
                  <TabsTrigger value="waterfall" className="gap-1.5 text-xs">
                    <TrendingUp size={14} />
                    <span>Exit Waterfall</span>
                  </TabsTrigger>
                  <TabsTrigger value="traps" className="gap-1.5 text-xs">
                    <AlertTriangle size={14} />
                    <span>Traps & Redlines</span>
                  </TabsTrigger>
                  <TabsTrigger value="diligence" className="gap-1.5 text-xs">
                    <FileCheck2 size={14} />
                    <span>Tax & CFO Diligence</span>
                  </TabsTrigger>
                </TabsList>

                {/* Tab 1: 4 Exit Multiples */}
                <TabsContent value="waterfall" className="space-y-4 mt-4">
                  {activeSim.report.math.qsbsPotentialTaxSavings > 0 && (
                    <div className="p-3.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 flex items-center gap-3 text-xs">
                      <ShieldCheck size={18} className="text-emerald-500 shrink-0" />
                      <div>
                        <span className="font-semibold">Section 1202 QSBS Shield Active:</span>{" "}
                        Est. federal tax savings of{" "}
                        <span className="font-mono font-bold">
                          {formatMoney(activeSim.report.math.qsbsPotentialTaxSavings)}
                        </span>{" "}
                        at a 4x exit if held 5+ years.
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {activeSim.report.math.scenarios.map((sc) => (
                      <Card
                        key={sc.label}
                        className={`border ${
                          sc.liqPrefBlocked
                            ? "border-rose-500/40 bg-rose-500/5"
                            : "border-border/80"
                        }`}
                      >
                        <CardHeader className="pb-2">
                          <div className="flex items-center justify-between gap-2">
                            <CardTitle className="text-sm font-bold">
                              {sc.label}
                            </CardTitle>
                            <Badge variant="outline" className="font-mono text-[11px]">
                              ${sc.exitValuationMillions}M Exit
                            </Badge>
                          </div>
                          <CardDescription className="text-[11px]">
                            Exit Share: ${sc.grossExitSharePrice} • Retained after dilution:{" "}
                            {sc.dilutionRetainedPct}%
                          </CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-2 text-xs">
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">Gross Proceeds</span>
                            <span className="font-mono">{formatMoney(sc.grossProceeds)}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">Strike Exercise Cost</span>
                            <span className="font-mono text-rose-500">
                              -{formatMoney(sc.exerciseCost)}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">
                              Estimated Taxes ({sc.effectiveTaxPct}%)
                            </span>
                            <span className="font-mono text-amber-500">
                              -{formatMoney(sc.estimatedTaxes)}
                            </span>
                          </div>
                          <div className="border-t border-border/60 pt-2 flex justify-between items-baseline">
                            <span className="font-semibold">Net After-Tax Cash</span>
                            <span className="text-base font-bold font-mono text-emerald-600 dark:text-emerald-400">
                              {formatMoney(sc.netAfterTaxCash)}
                            </span>
                          </div>
                          <div className="flex justify-between text-[11px] text-muted-foreground">
                            <span>Annualized (4-Yr)</span>
                            <span className="font-mono font-semibold">
                              {formatMoney(sc.annualizedEquityValue)}/yr
                            </span>
                          </div>
                          <p className="text-[11px] text-muted-foreground pt-1 border-t border-border/40">
                            {sc.note}
                          </p>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </TabsContent>

                {/* Tab 2: Traps & Negotiation Scripts */}
                <TabsContent value="traps" className="space-y-4 mt-4">
                  <div className="space-y-3">
                    {activeSim.report.trapsAndRisks.map((trap, idx) => (
                      <Card key={idx} className="border-border/80">
                        <CardContent className="p-4 space-y-2">
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-2">
                              <Badge
                                variant="outline"
                                className={
                                  trap.severity === "CRITICAL"
                                    ? "bg-rose-500/15 text-rose-500 border-rose-500/30"
                                    : trap.severity === "HIGH"
                                    ? "bg-amber-500/15 text-amber-500 border-amber-500/30"
                                    : "bg-blue-500/15 text-blue-500 border-blue-500/30"
                                }
                              >
                                {trap.severity}
                              </Badge>
                              <h3 className="text-sm font-bold">{trap.title}</h3>
                            </div>
                            <span className="text-xs font-mono font-semibold text-muted-foreground shrink-0">
                              {trap.dollarImpact}
                            </span>
                          </div>
                          <p className="text-xs text-muted-foreground leading-relaxed">
                            {trap.explanation}
                          </p>
                          <div className="text-xs bg-emerald-500/10 border border-emerald-500/20 rounded-md p-2.5 text-emerald-700 dark:text-emerald-300">
                            <span className="font-semibold">Recommended Counter:</span>{" "}
                            {trap.mitigationMove}
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>

                  <div className="space-y-3 pt-2">
                    <h3 className="text-sm font-semibold flex items-center gap-2">
                      <Mail size={15} className="text-emerald-500" />
                      <span>Copy-Ready Equity Addendum Emails</span>
                    </h3>
                    {activeSim.report.negotiationAsks.map((ask) => (
                      <Card key={ask.id} className="border-border/80">
                        <CardHeader className="pb-2 flex flex-row items-center justify-between gap-2">
                          <div>
                            <CardTitle className="text-sm font-semibold">
                              {ask.label}
                            </CardTitle>
                            <CardDescription className="text-xs">
                              Target: {ask.targetClause} • Subject: {ask.subject}
                            </CardDescription>
                          </div>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() =>
                              handleCopy(`Subject: ${ask.subject}\n\n${ask.emailBody}`, ask.id)
                            }
                            className="gap-1.5"
                          >
                            {copiedKey === ask.id ? (
                              <Check size={13} className="text-emerald-500" />
                            ) : (
                              <Copy size={13} />
                            )}
                            <span>Copy Email</span>
                          </Button>
                        </CardHeader>
                        <CardContent>
                          <pre className="text-xs whitespace-pre-wrap font-sans bg-muted/40 p-3 rounded-md border border-border/60 leading-relaxed">
                            {ask.emailBody}
                          </pre>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </TabsContent>

                {/* Tab 3: Tax Playbook & CFO Diligence Checklist */}
                <TabsContent value="diligence" className="space-y-4 mt-4">
                  <Card className="border-emerald-500/30 bg-emerald-500/5">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm font-semibold flex items-center gap-2">
                        <DollarSign size={15} className="text-emerald-500" />
                        <span>AMT, 83(b) & QSBS Tax Playbook</span>
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="text-xs leading-relaxed">
                      {activeSim.report.taxAndQsbsPlaybook}
                    </CardContent>
                  </Card>

                  <Card className="border-border/80">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm font-semibold">
                        Pre-Sign CFO / People-Ops Equity Diligence Checklist
                      </CardTitle>
                      <CardDescription className="text-xs">
                        Ask these 5 questions before signing an option grant or private equity letter.
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-2.5">
                      {activeSim.report.cfoDiligenceQuestions.map((q, idx) => {
                        const key = `${activeSim.id}-${idx}`;
                        const checked = !!checkedQuestions[key];
                        return (
                          <label
                            key={key}
                            className="flex items-start gap-3 p-3 rounded-lg border border-border/70 hover:bg-muted/40 cursor-pointer transition-colors"
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                setCheckedQuestions((prev) => ({
                                  ...prev,
                                  [key]: !prev[key],
                                }))
                              }
                              className="mt-0.5 h-4 w-4 accent-emerald-600"
                            />
                            <span
                              className={`text-xs leading-relaxed ${
                                checked ? "line-through text-muted-foreground" : ""
                              }`}
                            >
                              {q}
                            </span>
                          </label>
                        );
                      })}
                    </CardContent>
                  </Card>
                </TabsContent>
              </Tabs>
            </div>
          )}
        </div>
      </div>

      <LowCreditsModal
        open={lowCreditsOpen}
        onOpenChange={setLowCreditsOpen}
        actionName="Startup Equity & 409A Waterfall Simulation"
        requiredCredits={1}
        currentBalance={creditBalance}
      />
    </div>
  );
}
