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
  Scale,
  Sparkles,
  PlusCircle,
  Trash2,
  Trophy,
  Copy,
  Check,
  Loader2,
  Zap,
  AlertTriangle,
  ShieldCheck,
  ArrowLeft,
  ChevronRight,
  Download,
  TrendingUp,
  Swords,
} from "lucide-react";
import {
  OfferComparisonItem,
  createOfferComparisonAction,
  loadPresetOfferComparisonAction,
  deleteOfferComparisonAction,
} from "@/app/actions/offer-compare";
import {
  ComparisonOfferEntry,
  DEFAULT_PRIORITY_WEIGHTS,
  OFFER_COMPARISON_PRESETS,
  OFFER_STAGES,
  OfferStage,
  PriorityWeights,
} from "@/lib/ai/offer-comparator";

interface CompareClientProps {
  initialComparisons: OfferComparisonItem[];
  loggedOfferEntries: ComparisonOfferEntry[];
  initialCreditBalance: number;
}

const formatK = (val: number) => {
  if (val >= 1_000_000) return `$${(val / 1_000_000).toFixed(2)}M`;
  return `$${Math.round(val / 1000)}k`;
};

const makeEmptyOffer = (idx: number): ComparisonOfferEntry => ({
  id: `offer-${Date.now()}-${idx}`,
  company: "",
  role: "",
  stage: idx === 1 ? "PUBLIC" : "SERIES_AB",
  baseSalary: 200000,
  targetBonus: 20000,
  signOnBonus: 20000,
  annualEquityValue: 90000,
  liquidityDiscountPct: idx === 1 ? 0 : 40,
  scopeScore: 8,
  teamBarScore: 8,
  upsideScore: 7,
  flexibilityScore: 7,
});

export function CompareClient({
  initialComparisons,
  loggedOfferEntries,
  initialCreditBalance,
}: CompareClientProps) {
  const { toast } = useToast();
  const [isPending, startTransition] = useTransition();

  const [comparisons, setComparisons] = useState<OfferComparisonItem[]>(initialComparisons);
  const [selectedId, setSelectedId] = useState<string | null>(
    initialComparisons[0]?.id || null
  );
  const [isComposeMode, setIsComposeMode] = useState<boolean>(
    initialComparisons.length === 0
  );
  const [creditBalance, setCreditBalance] = useState<number>(initialCreditBalance);
  const [lowCreditsOpen, setLowCreditsOpen] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Builder state
  const [titleInput, setTitleInput] = useState("Final Competing Offer Shootout");
  const [weights, setWeights] = useState<PriorityWeights>(DEFAULT_PRIORITY_WEIGHTS);
  const [offerDrafts, setOfferDrafts] = useState<ComparisonOfferEntry[]>(() =>
    loggedOfferEntries.length >= 2
      ? loggedOfferEntries.slice(0, 4)
      : OFFER_COMPARISON_PRESETS.staff_public_vs_unicorn.offers
  );

  const activeComparison = useMemo(
    () => comparisons.find((c) => c.id === selectedId) || comparisons[0] || null,
    [comparisons, selectedId]
  );

  const handleCopy = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    toast({ title: "Copied counter script" });
    setTimeout(() => setCopiedKey(null), 1500);
  };

  const updateOfferField = <K extends keyof ComparisonOfferEntry>(
    id: string,
    field: K,
    value: ComparisonOfferEntry[K]
  ) => {
    setOfferDrafts((prev) =>
      prev.map((o) => {
        if (o.id !== id) return o;
        if (field === "stage") {
          const stInfo = OFFER_STAGES.find((s) => s.value === value);
          return {
            ...o,
            stage: value as OfferStage,
            liquidityDiscountPct: stInfo?.defaultDiscountPct ?? o.liquidityDiscountPct,
          };
        }
        return { ...o, [field]: value };
      })
    );
  };

  const handleImportLoggedOffers = () => {
    if (loggedOfferEntries.length < 2) {
      toast({
        title: "Need 2+ logged offers in /offers",
        description: "Log at least 2 offers first or edit the presets directly below.",
        variant: "destructive",
      });
      return;
    }
    setOfferDrafts(loggedOfferEntries.slice(0, 4));
    setTitleInput(
      loggedOfferEntries
        .slice(0, 3)
        .map((o) => o.company)
        .join(" vs ")
    );
    toast({ title: `Imported ${Math.min(4, loggedOfferEntries.length)} offers from /offers` });
  };

  const handleRunComparison = (e: React.FormEvent) => {
    e.preventDefault();
    const validOffers = offerDrafts.filter(
      (o) => o.company.trim().length > 0 && o.role.trim().length > 0
    );
    if (validOffers.length < 2) {
      toast({
        title: "Need at least 2 complete offers",
        description: "Provide company and role for at least two competing offers.",
        variant: "destructive",
      });
      return;
    }

    startTransition(async () => {
      const res = await createOfferComparisonAction({
        title: titleInput,
        offers: validOffers,
        weights,
      });

      if (!res.success) {
        if (typeof res.creditBalance === "number" && res.creditBalance < 1) {
          setCreditBalance(res.creditBalance);
          setLowCreditsOpen(true);
        } else {
          toast({
            title: "Comparison failed",
            description: res.error || "Please try again.",
            variant: "destructive",
          });
        }
        return;
      }

      if (typeof res.creditBalance === "number") {
        setCreditBalance(res.creditBalance);
      }

      if (res.comparison) {
        setComparisons((prev) => [res.comparison!, ...prev]);
        setSelectedId(res.comparison.id);
        setIsComposeMode(false);
        toast({
          title: `Winner: ${res.comparison.verdict.recommendedWinnerCompany}`,
          description: "4-year risk scenarios and counter-leverage scripts ready.",
        });
      }
    });
  };

  const handleLoadPreset = (presetId: string) => {
    startTransition(async () => {
      const res = await loadPresetOfferComparisonAction(presetId);
      if (res.success && res.comparison) {
        setComparisons((prev) => [res.comparison!, ...prev]);
        setSelectedId(res.comparison.id);
        setIsComposeMode(false);
        toast({ title: "Loaded benchmark offer comparison" });
      }
    });
  };

  const handleDelete = (id: string) => {
    startTransition(async () => {
      const res = await deleteOfferComparisonAction(id);
      if (res.success) {
        const remaining = comparisons.filter((c) => c.id !== id);
        setComparisons(remaining);
        if (selectedId === id) {
          setSelectedId(remaining[0]?.id || null);
          if (remaining.length === 0) setIsComposeMode(true);
        }
        toast({ title: "Comparison deleted" });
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
              className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30 font-semibold gap-1"
            >
              <Scale size={12} /> Weighted Decision &amp; Equity Risk Engine
            </Badge>
            <Badge variant="outline" className="text-xs font-mono">
              {creditBalance} AI Credits
            </Badge>
          </div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight">
            Multi-Offer Decision Matrix &amp; Equity Comparator
          </h1>
          <p className="text-sm text-muted-foreground max-w-2xl">
            Model 0.25x downside vs. 1x base vs. 3x breakout wealth across competing offers, weight non-financial scope, and generate cross-offer negotiation leverage.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Link href="/offers">
            <Button variant="outline" size="sm" className="gap-1.5">
              <ArrowLeft size={14} /> Single Offer Vault
            </Button>
          </Link>
          <Button
            size="sm"
            onClick={() => setIsComposeMode((prev) => !prev)}
            className="gap-1.5 font-semibold"
          >
            <PlusCircle size={15} />
            <span>
              {isComposeMode && activeComparison
                ? "View Active Matrix"
                : "New Offer Comparison"}
            </span>
          </Button>
        </div>
      </div>

      {/* Main Split Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Sidebar */}
        <div className="lg:col-span-4 space-y-4">
          <Card className="border-border/80">
            <CardHeader className="pb-2.5">
              <CardTitle className="text-base flex items-center justify-between">
                <span>Saved Comparisons</span>
                <Badge variant="secondary" className="font-mono text-xs">
                  {comparisons.length}
                </Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 max-h-[340px] overflow-y-auto">
              {comparisons.length === 0 ? (
                <p className="text-xs text-muted-foreground text-center py-5">
                  No comparisons saved yet. Run the matrix on the right or try a preset below.
                </p>
              ) : (
                comparisons.map((cmp) => {
                  const active = !isComposeMode && activeComparison?.id === cmp.id;
                  return (
                    <button
                      key={cmp.id}
                      type="button"
                      onClick={() => {
                        setSelectedId(cmp.id);
                        setIsComposeMode(false);
                      }}
                      className={`w-full text-left p-3 rounded-lg border transition-all ${
                        active
                          ? "border-primary bg-primary/5 shadow-xs"
                          : "border-border/70 hover:bg-muted/50"
                      }`}
                    >
                      <div className="font-semibold text-xs line-clamp-1">{cmp.title}</div>
                      <div className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium mt-1 truncate">
                        Winner: {cmp.verdict.recommendedWinnerCompany}
                      </div>
                      <div className="mt-1.5 flex items-center justify-between text-[10px] text-muted-foreground">
                        <span>{cmp.offers.length} competing offers</span>
                        <ChevronRight size={12} className="text-primary" />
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
                Instant Shootout Benchmarks
              </CardTitle>
              <CardDescription className="text-xs">
                Load side-by-side equity vs. cash tradeoffs (0 credits).
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {Object.values(OFFER_COMPARISON_PRESETS).map((preset) => (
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
          {isComposeMode || !activeComparison ? (
            <form onSubmit={handleRunComparison} className="space-y-4">
              <Card className="border-border/90">
                <CardHeader className="pb-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <CardTitle className="flex items-center gap-2 text-lg">
                        <Sparkles size={18} className="text-primary" />
                        Configure Competing Offers &amp; Priorities
                      </CardTitle>
                      <CardDescription className="text-xs mt-0.5">
                        Costs 1 AI credit. Computes exact 4-year risk scenarios + leverage talk tracks.
                      </CardDescription>
                    </div>
                    {loggedOfferEntries.length >= 2 && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={handleImportLoggedOffers}
                        className="gap-1.5 text-xs"
                      >
                        <Download size={13} /> Import Logged Offers ({loggedOfferEntries.length})
                      </Button>
                    )}
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium">Comparison Title</label>
                    <Input
                      value={titleInput}
                      onChange={(e) => setTitleInput(e.target.value)}
                      placeholder="e.g. Stripe vs Linear vs Big Tech Staff Offer"
                      required
                    />
                  </div>

                  {/* Priority Weights */}
                  <div className="p-3.5 rounded-xl border border-border/70 bg-muted/20 space-y-2.5">
                    <span className="text-xs font-semibold block">
                      Career Priority Weights (1–10 Importance)
                    </span>
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-xs">
                      {[
                        { key: "cashWeight", label: "Liquid Cash" },
                        { key: "scopeWeight", label: "Staff Scope" },
                        { key: "teamWeight", label: "Team Bar" },
                        { key: "upsideWeight", label: "Equity 3x+" },
                        { key: "flexWeight", label: "Flexibility" },
                      ].map((w) => (
                        <div key={w.key} className="space-y-1">
                          <label className="text-[11px] text-muted-foreground block">
                            {w.label}
                          </label>
                          <Input
                            type="number"
                            min={1}
                            max={10}
                            value={weights[w.key as keyof PriorityWeights]}
                            onChange={(e) =>
                              setWeights((prev) => ({
                                ...prev,
                                [w.key]: Math.max(1, Math.min(10, Number(e.target.value) || 5)),
                              }))
                            }
                            className="h-8 text-xs font-mono"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Editable Offer Cards */}
              {offerDrafts.map((offer, idx) => (
                <Card key={offer.id} className="border-border/80">
                  <CardHeader className="pb-2.5 pt-4 flex flex-row items-center justify-between">
                    <CardTitle className="text-sm font-semibold">
                      Option {idx + 1}: {offer.company || "New Competing Offer"}
                    </CardTitle>
                    {offerDrafts.length > 2 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          setOfferDrafts((prev) => prev.filter((o) => o.id !== offer.id))
                        }
                        className="h-7 px-2 text-destructive"
                      >
                        <Trash2 size={13} />
                      </Button>
                    )}
                  </CardHeader>
                  <CardContent className="space-y-3 text-xs">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <div>
                        <label className="text-[11px] text-muted-foreground">Company *</label>
                        <Input
                          value={offer.company}
                          onChange={(e) => updateOfferField(offer.id, "company", e.target.value)}
                          placeholder="Company name"
                          className="h-8 text-xs mt-1"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] text-muted-foreground">Role *</label>
                        <Input
                          value={offer.role}
                          onChange={(e) => updateOfferField(offer.id, "role", e.target.value)}
                          placeholder="Staff Engineer"
                          className="h-8 text-xs mt-1"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] text-muted-foreground">Equity Stage</label>
                        <select
                          value={offer.stage}
                          onChange={(e) =>
                            updateOfferField(offer.id, "stage", e.target.value as OfferStage)
                          }
                          className="w-full h-8 rounded-md border border-input bg-background px-2 text-xs mt-1"
                        >
                          {OFFER_STAGES.map((st) => (
                            <option key={st.value} value={st.value}>
                              {st.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                      <div>
                        <label className="text-[11px] text-muted-foreground">Base ($/yr)</label>
                        <Input
                          type="number"
                          value={offer.baseSalary}
                          onChange={(e) =>
                            updateOfferField(offer.id, "baseSalary", Number(e.target.value) || 0)
                          }
                          className="h-8 text-xs font-mono mt-1"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] text-muted-foreground">Bonus ($/yr)</label>
                        <Input
                          type="number"
                          value={offer.targetBonus}
                          onChange={(e) =>
                            updateOfferField(offer.id, "targetBonus", Number(e.target.value) || 0)
                          }
                          className="h-8 text-xs font-mono mt-1"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] text-muted-foreground">Sign-On ($)</label>
                        <Input
                          type="number"
                          value={offer.signOnBonus}
                          onChange={(e) =>
                            updateOfferField(offer.id, "signOnBonus", Number(e.target.value) || 0)
                          }
                          className="h-8 text-xs font-mono mt-1"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] text-muted-foreground">Equity ($/yr)</label>
                        <Input
                          type="number"
                          value={offer.annualEquityValue}
                          onChange={(e) =>
                            updateOfferField(
                              offer.id,
                              "annualEquityValue",
                              Number(e.target.value) || 0
                            )
                          }
                          className="h-8 text-xs font-mono mt-1"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] text-muted-foreground">
                          Illiquidity Haircut %
                        </label>
                        <Input
                          type="number"
                          min={0}
                          max={95}
                          value={offer.liquidityDiscountPct}
                          onChange={(e) =>
                            updateOfferField(
                              offer.id,
                              "liquidityDiscountPct",
                              Number(e.target.value) || 0
                            )
                          }
                          className="h-8 text-xs font-mono mt-1"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
                      {[
                        { key: "scopeScore", label: "Scope (1-10)" },
                        { key: "teamBarScore", label: "Team Bar (1-10)" },
                        { key: "upsideScore", label: "Upside (1-10)" },
                        { key: "flexibilityScore", label: "Flexibility (1-10)" },
                      ].map((q) => (
                        <div key={q.key}>
                          <label className="text-[11px] text-muted-foreground">{q.label}</label>
                          <Input
                            type="number"
                            min={1}
                            max={10}
                            value={offer[q.key as keyof ComparisonOfferEntry] as number}
                            onChange={(e) =>
                              updateOfferField(
                                offer.id,
                                q.key as keyof ComparisonOfferEntry,
                                Math.max(1, Math.min(10, Number(e.target.value) || 5)) as never
                              )
                            }
                            className="h-8 text-xs font-mono mt-1"
                          />
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              ))}

              <div className="flex flex-wrap items-center justify-between gap-2">
                {offerDrafts.length < 4 ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      setOfferDrafts((prev) => [...prev, makeEmptyOffer(prev.length + 1)])
                    }
                    className="gap-1.5 text-xs"
                  >
                    <PlusCircle size={14} /> Add Another Offer ({offerDrafts.length}/4)
                  </Button>
                ) : (
                  <div />
                )}

                <Button type="submit" disabled={isPending} className="gap-2">
                  {isPending ? (
                    <Loader2 size={15} className="animate-spin" />
                  ) : (
                    <Sparkles size={15} />
                  )}
                  <span>Compute Matrix &amp; Verdict (1 Credit)</span>
                </Button>
              </div>
            </form>
          ) : (
            <div className="space-y-5">
              {/* Executive Winner Banner */}
              <Card className="border-emerald-500/35 bg-gradient-to-br from-emerald-500/10 via-background to-indigo-500/5">
                <CardHeader className="pb-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <Badge className="bg-emerald-600 text-white hover:bg-emerald-600 gap-1">
                          <Trophy size={12} /> Recommended Winner:{" "}
                          {activeComparison.verdict.recommendedWinnerCompany}
                        </Badge>
                      </div>
                      <CardTitle className="text-xl pt-1">{activeComparison.title}</CardTitle>
                    </div>

                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={isPending}
                      onClick={() => handleDelete(activeComparison.id)}
                      className="text-destructive hover:bg-destructive/10"
                    >
                      <Trash2 size={14} />
                    </Button>
                  </div>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    {activeComparison.verdict.executiveSummary}
                  </p>
                </CardContent>
              </Card>

              {/* Analysis Tabs */}
              <Card className="border-border/90">
                <CardContent className="pt-5">
                  <Tabs defaultValue="matrix">
                    <TabsList className="grid w-full grid-cols-3">
                      <TabsTrigger value="matrix" className="text-xs gap-1.5">
                        <TrendingUp size={13} /> 4-Yr Equity Risk Table
                      </TabsTrigger>
                      <TabsTrigger value="leverage" className="text-xs gap-1.5">
                        <Swords size={13} /> Cross-Offer Leverage
                      </TabsTrigger>
                      <TabsTrigger value="diligence" className="text-xs gap-1.5">
                        <ShieldCheck size={13} /> Diligence &amp; Risks
                      </TabsTrigger>
                    </TabsList>

                    <TabsContent value="matrix" className="mt-4 overflow-x-auto">
                      <table className="w-full text-xs border-collapse">
                        <thead>
                          <tr className="border-b border-border text-muted-foreground text-left">
                            <th className="py-2 pr-3 font-semibold">Rank / Offer</th>
                            <th className="py-2 px-2 font-semibold">Y1 Cash</th>
                            <th className="py-2 px-2 font-semibold">Y1 Risk-Adj TC</th>
                            <th className="py-2 px-2 font-semibold">4Yr (0.25x Eq)</th>
                            <th className="py-2 px-2 font-semibold">4Yr (1x Base)</th>
                            <th className="py-2 px-2 font-semibold">4Yr (3x Upside)</th>
                            <th className="py-2 pl-2 font-semibold text-right">Score</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border/60">
                          {activeComparison.verdict.scenarioAnalysis.map((row) => (
                            <tr
                              key={row.id}
                              className={
                                row.rank === 1 ? "bg-emerald-500/[0.04]" : undefined
                              }
                            >
                              <td className="py-3 pr-3">
                                <div className="font-semibold text-foreground flex items-center gap-1.5">
                                  <Badge
                                    variant={row.rank === 1 ? "default" : "outline"}
                                    className="font-mono text-[10px]"
                                  >
                                    #{row.rank}
                                  </Badge>
                                  <span>{row.company}</span>
                                </div>
                                <div className="text-[11px] text-muted-foreground mt-0.5">
                                  {row.role} • {row.stage.replace("_", " ")}
                                </div>
                              </td>
                              <td className="py-3 px-2 font-mono">{formatK(row.year1Cash)}</td>
                              <td className="py-3 px-2 font-mono font-semibold text-foreground">
                                {formatK(row.year1RiskAdjustedTC)}
                              </td>
                              <td className="py-3 px-2 font-mono text-amber-600 dark:text-amber-400">
                                {formatK(row.cumulative4YrDownside)}
                              </td>
                              <td className="py-3 px-2 font-mono">
                                {formatK(row.cumulative4YrBase)}
                              </td>
                              <td className="py-3 px-2 font-mono text-emerald-600 dark:text-emerald-400 font-semibold">
                                {formatK(row.cumulative4YrUpside)}
                              </td>
                              <td className="py-3 pl-2 text-right font-mono font-bold text-sm">
                                {row.weightedScore}/100
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </TabsContent>

                    <TabsContent value="leverage" className="mt-4 space-y-3">
                      {activeComparison.verdict.leveragePlaybook.length === 0 ? (
                        <p className="text-xs text-muted-foreground">
                          Add 2+ competing offers to synthesize targeted counter-leverage scripts.
                        </p>
                      ) : (
                        activeComparison.verdict.leveragePlaybook.map((item, idx) => (
                          <Card key={idx} className="border-border/70">
                            <CardHeader className="pb-2 pt-3.5">
                              <div className="flex items-start justify-between gap-2">
                                <div>
                                  <CardTitle className="text-sm">
                                    Push {item.targetCompany} using {item.anchorCompany}
                                  </CardTitle>
                                  <CardDescription className="text-xs text-primary font-medium mt-0.5">
                                    Target Ask: {item.counterAsk}
                                  </CardDescription>
                                </div>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => handleCopy(item.spokenScript, `lev-${idx}`)}
                                  className="h-7 px-2 text-xs gap-1"
                                >
                                  {copiedKey === `lev-${idx}` ? (
                                    <Check size={12} className="text-emerald-500" />
                                  ) : (
                                    <Copy size={12} />
                                  )}
                                  Copy Script
                                </Button>
                              </div>
                            </CardHeader>
                            <CardContent className="pt-0 text-xs text-muted-foreground leading-relaxed">
                              {item.spokenScript}
                            </CardContent>
                          </Card>
                        ))
                      )}
                    </TabsContent>

                    <TabsContent value="diligence" className="mt-4 space-y-4 text-xs">
                      {activeComparison.verdict.riskWarnings.length > 0 && (
                        <div className="p-3.5 rounded-xl border border-amber-500/30 bg-amber-500/5 space-y-1.5">
                          <h4 className="font-semibold text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
                            <AlertTriangle size={14} /> Liquidity &amp; Equity Risk Flags
                          </h4>
                          <ul className="space-y-1 text-foreground">
                            {activeComparison.verdict.riskWarnings.map((w, i) => (
                              <li key={i}>• {w}</li>
                            ))}
                          </ul>
                        </div>
                      )}

                      <div className="p-3.5 rounded-xl border border-border bg-muted/20 space-y-1.5">
                        <h4 className="font-semibold text-foreground">
                          Mandatory Pre-Sign Diligence Questions
                        </h4>
                        <ul className="space-y-1.5 text-muted-foreground">
                          {activeComparison.verdict.diligenceQuestions.map((q, i) => (
                            <li key={i}>
                              {i + 1}. {q}
                            </li>
                          ))}
                        </ul>
                      </div>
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
        actionName="Run Multi-Offer Decision Matrix"
      />
    </div>
  );
}
