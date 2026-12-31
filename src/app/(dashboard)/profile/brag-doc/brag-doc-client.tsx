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
  Trophy,
  Sparkles,
  PlusCircle,
  Trash2,
  Copy,
  Check,
  Loader2,
  Zap,
  ArrowLeft,
  Gauge,
  MessageSquareQuote,
  FileText,
  HelpCircle,
  Award,
  Download,
} from "lucide-react";
import {
  BragDocEntryItem,
  ProfileExperienceSeed,
  createBragDocEntryAction,
  loadPresetBragDocAction,
  deleteBragDocEntryAction,
} from "@/app/actions/brag-doc";
import {
  BRAG_DOC_PRESETS,
  BRAG_IMPACT_CATEGORIES,
  BRAG_SCOPE_LABELS,
  BragImpactCategory,
  BragScopeTier,
  compileMasterBragMarkdown,
} from "@/lib/ai/brag-doc";

interface BragDocClientProps {
  initialEntries: BragDocEntryItem[];
  experienceSeeds: ProfileExperienceSeed[];
  initialCreditBalance: number;
}

function scopeBadgeClass(tier: string): string {
  switch (tier) {
    case "L7_PRINCIPAL":
      return "bg-purple-500/15 text-purple-600 dark:text-purple-400 border-purple-500/30";
    case "L6_STAFF":
      return "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30";
    case "L5_SENIOR":
      return "bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/30";
    default:
      return "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30";
  }
}

export function BragDocClient({
  initialEntries,
  experienceSeeds,
  initialCreditBalance,
}: BragDocClientProps) {
  const { toast } = useToast();
  const [isPending, startTransition] = useTransition();

  const [entries, setEntries] = useState<BragDocEntryItem[]>(initialEntries);
  const [selectedId, setSelectedId] = useState<string | null>(
    initialEntries[0]?.id || null
  );
  const [isComposeMode, setIsComposeMode] = useState<boolean>(
    initialEntries.length === 0
  );
  const [filterCategory, setFilterCategory] = useState<string>("ALL");
  const [creditBalance, setCreditBalance] = useState<number>(initialCreditBalance);
  const [lowCreditsOpen, setLowCreditsOpen] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Compose state
  const [companyName, setCompanyName] = useState<string>("");
  const [quarterLabel, setQuarterLabel] = useState<string>("Q4 2025");
  const [impactCategory, setImpactCategory] =
    useState<BragImpactCategory>("LATENCY_PERF");
  const [projectTitleHint, setProjectTitleHint] = useState<string>("");
  const [rawNotes, setRawNotes] = useState<string>("");

  const filteredEntries = useMemo(() => {
    if (filterCategory === "ALL") return entries;
    return entries.filter((e) => e.impactCategory === filterCategory);
  }, [entries, filterCategory]);

  const activeEntry = useMemo(
    () =>
      filteredEntries.find((e) => e.id === selectedId) ||
      filteredEntries[0] ||
      entries[0] ||
      null,
    [filteredEntries, entries, selectedId]
  );

  const handleCopy = (text: string, key: string, label = "Copied to clipboard") => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    toast({ title: label });
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const handleImportExperience = (idxStr: string) => {
    if (!idxStr) return;
    const idx = Number(idxStr);
    const seed = experienceSeeds[idx];
    if (!seed) return;
    setCompanyName(seed.company);
    setQuarterLabel(seed.duration);
    setProjectTitleHint(seed.title);
    setRawNotes(seed.snippet);
    toast({ title: `Loaded notes from ${seed.company}` });
  };

  const handleCreateEntry = () => {
    if (rawNotes.trim().length < 20) {
      toast({
        title: "More detail needed",
        description: "Write at least 20 characters about what you built or shipped.",
        variant: "destructive",
      });
      return;
    }

    startTransition(async () => {
      const res = await createBragDocEntryAction({
        companyName,
        quarterLabel,
        impactCategory,
        projectTitleHint,
        rawNotes,
      });

      if (!res.success) {
        if (typeof res.creditBalance === "number" && res.creditBalance < 1) {
          setLowCreditsOpen(true);
        }
        toast({
          title: "Compilation failed",
          description: res.error || "Unable to compile win entry",
          variant: "destructive",
        });
        return;
      }

      if (res.entry) {
        setEntries((prev) => [res.entry!, ...prev]);
        setSelectedId(res.entry.id);
        setIsComposeMode(false);
        setRawNotes("");
        setProjectTitleHint("");
      }
      if (typeof res.creditBalance === "number") {
        setCreditBalance(res.creditBalance);
      }
      toast({
        title: "Win compiled & calibrated",
        description: "Generated XYZ bullet, promo blurb & 30s spoken hook.",
      });
    });
  };

  const handleLoadPreset = (presetId: string) => {
    startTransition(async () => {
      const res = await loadPresetBragDocAction(presetId);
      if (res.success && res.entry) {
        setEntries((prev) => [res.entry!, ...prev]);
        setSelectedId(res.entry.id);
        setIsComposeMode(false);
        toast({ title: "Loaded benchmark Brag Doc win (0 credits)" });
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
      const res = await deleteBragDocEntryAction(id);
      if (res.success) {
        const remaining = entries.filter((e) => e.id !== id);
        setEntries(remaining);
        if (selectedId === id) {
          setSelectedId(remaining[0]?.id || null);
          if (remaining.length === 0) setIsComposeMode(true);
        }
        toast({ title: "Deleted Brag Doc win" });
      }
    });
  };

  const handleExportMasterMarkdown = () => {
    if (entries.length === 0) return;
    const md = compileMasterBragMarkdown(entries);
    handleCopy(md, "export-md", "Copied Master Brag Doc (.md) to clipboard");
  };

  const staffCount = entries.filter(
    (e) => e.scopeTier === "L6_STAFF" || e.scopeTier === "L7_PRINCIPAL"
  ).length;
  const avgImpact =
    entries.length > 0
      ? Math.round(
          entries.reduce((sum, e) => sum + e.impactScore, 0) / entries.length
        )
      : 0;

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
            <Link href="/profile" className="hover:text-foreground">
              Profile
            </Link>
            <span>/</span>
            <span className="text-foreground font-medium">Brag Doc & Impact Vault</span>
          </div>
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-500">
              <Trophy size={22} />
            </div>
            <div>
              <h1 className="text-2xl md:text-3xl font-bold tracking-tight">
                Engineering Brag Doc & Quantified Impact Vault
              </h1>
              <p className="text-muted-foreground text-sm mt-0.5">
                Turn raw shipped work notes into Google XYZ resume bullets, L5/L6 promo blurbs, 30s screen hooks & metric gap audits.
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link href="/profile">
            <Button variant="outline" size="sm" className="gap-1.5">
              <ArrowLeft size={14} />
              <span>Profile</span>
            </Button>
          </Link>
          {entries.length > 0 && (
            <Button
              variant="outline"
              size="sm"
              onClick={handleExportMasterMarkdown}
              className="gap-1.5"
            >
              {copiedKey === "export-md" ? (
                <Check size={14} className="text-emerald-500" />
              ) : (
                <Download size={14} />
              )}
              <span>Copy Master .md</span>
            </Button>
          )}
          <Badge variant="outline" className="px-3 py-1.5 font-mono text-xs gap-1.5">
            <Zap size={13} className="text-amber-500" />
            {creditBalance} Credits
          </Badge>
          <Button
            onClick={() => setIsComposeMode(true)}
            className="gap-2 bg-amber-600 hover:bg-amber-700 text-white font-semibold"
          >
            <PlusCircle size={15} />
            <span>Log New Win</span>
          </Button>
        </div>
      </div>

      {/* Vault KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="border-border/80">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <div className="text-xs text-muted-foreground">Quantified Wins Logged</div>
              <div className="text-2xl font-bold font-mono">{entries.length}</div>
            </div>
            <Trophy size={20} className="text-amber-500" />
          </CardContent>
        </Card>
        <Card className="border-border/80">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <div className="text-xs text-muted-foreground">Staff+ Calibrated (L6/L7)</div>
              <div className="text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400">
                {staffCount}
              </div>
            </div>
            <Award size={20} className="text-emerald-500" />
          </CardContent>
        </Card>
        <Card className="border-border/80">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <div className="text-xs text-muted-foreground">Avg Impact Signal Score</div>
              <div className="text-2xl font-bold font-mono">
                {entries.length > 0 ? `${avgImpact}/100` : "—"}
              </div>
            </div>
            <Gauge size={20} className="text-blue-500" />
          </CardContent>
        </Card>
      </div>

      {/* Split Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Sidebar */}
        <div className="lg:col-span-4 space-y-4">
          <Card className="border-border/80">
            <CardHeader className="pb-3 space-y-2.5">
              <CardTitle className="text-sm font-semibold">
                Impact Vault ({filteredEntries.length})
              </CardTitle>
              <div className="flex flex-wrap gap-1">
                <button
                  type="button"
                  onClick={() => setFilterCategory("ALL")}
                  className={`text-[11px] px-2 py-0.5 rounded-md border cursor-pointer ${
                    filterCategory === "ALL"
                      ? "bg-primary/10 border-primary/40 text-primary font-semibold"
                      : "border-border text-muted-foreground hover:bg-muted"
                  }`}
                >
                  All
                </button>
                {BRAG_IMPACT_CATEGORIES.map((cat) => (
                  <button
                    key={cat.value}
                    type="button"
                    onClick={() => setFilterCategory(cat.value)}
                    className={`text-[11px] px-2 py-0.5 rounded-md border cursor-pointer ${
                      filterCategory === cat.value
                        ? "bg-primary/10 border-primary/40 text-primary font-semibold"
                        : "border-border text-muted-foreground hover:bg-muted"
                    }`}
                  >
                    {cat.label.split(" ")[0]}
                  </button>
                ))}
              </div>
            </CardHeader>
            <CardContent className="space-y-2">
              {filteredEntries.length === 0 ? (
                <p className="text-xs text-muted-foreground py-3">
                  No wins logged yet. Drop messy project notes on the right or load a 0-credit benchmark below.
                </p>
              ) : (
                filteredEntries.map((entry) => {
                  const active = !isComposeMode && activeEntry?.id === entry.id;
                  return (
                    <div
                      key={entry.id}
                      onClick={() => {
                        setSelectedId(entry.id);
                        setIsComposeMode(false);
                      }}
                      className={`p-3 rounded-lg border cursor-pointer transition-all ${
                        active
                          ? "border-amber-500/60 bg-amber-500/5 shadow-xs"
                          : "border-border/70 hover:bg-muted/50"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-semibold text-sm line-clamp-1">
                            {entry.title}
                          </div>
                          <div className="text-xs text-muted-foreground truncate">
                            {entry.companyName} • {entry.quarterLabel}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDelete(entry.id);
                          }}
                          className="text-muted-foreground hover:text-destructive p-1"
                          title="Delete win"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                      <div className="flex items-center justify-between mt-2">
                        <Badge
                          variant="outline"
                          className={`text-[10px] ${scopeBadgeClass(entry.scopeTier)}`}
                        >
                          {BRAG_SCOPE_LABELS[entry.scopeTier as BragScopeTier] ||
                            entry.scopeTier}
                        </Badge>
                        <span className="text-xs font-mono font-semibold">
                          {entry.impactScore}/100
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
                <Sparkles size={15} className="text-amber-500" />
                <span>0-Credit Benchmark Wins</span>
              </CardTitle>
              <CardDescription className="text-xs">
                Inspect how raw engineer notes translate into Staff-grade artifacts.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {Object.values(BRAG_DOC_PRESETS).map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  disabled={isPending}
                  onClick={() => handleLoadPreset(preset.id)}
                  className="w-full text-left p-3 rounded-lg border border-border/70 bg-card hover:border-amber-500/40 transition-colors space-y-1 cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold">{preset.label}</span>
                    <Badge variant="secondary" className="text-[10px]">
                      {preset.badge}
                    </Badge>
                  </div>
                  <p className="text-[11px] text-muted-foreground line-clamp-2">
                    {preset.rawNotes}
                  </p>
                </button>
              ))}
            </CardContent>
          </Card>
        </div>

        {/* Right Panel */}
        <div className="lg:col-span-8">
          {isComposeMode || !activeEntry ? (
            <Card className="border-border/80">
              <CardHeader>
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <CardTitle className="text-lg">
                      Log Shipped Engineering Work & Quantify Impact
                    </CardTitle>
                    <CardDescription className="text-xs mt-1">
                      Paste rough sprint notes, PR outcomes, or outage fixes—AI distills XYZ resume bullets, promo blurbs & 30s spoken hooks.
                    </CardDescription>
                  </div>
                  {entries.length > 0 && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setIsComposeMode(false)}
                    >
                      View Selected Win
                    </Button>
                  )}
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {experienceSeeds.length > 0 && (
                  <div className="p-3 rounded-lg border border-border/70 bg-muted/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <span className="text-xs font-medium">
                      Import from Profile Experience:
                    </span>
                    <select
                      onChange={(e) => handleImportExperience(e.target.value)}
                      defaultValue=""
                      className="text-xs rounded-md border border-border bg-background px-2.5 py-1.5"
                    >
                      <option value="">Choose past role...</option>
                      {experienceSeeds.map((seed, idx) => (
                        <option key={idx} value={idx}>
                          {seed.company} — {seed.title}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div className="space-y-1.5">
                    <Label className="text-xs">Company / Org</Label>
                    <Input
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      placeholder="e.g. Stripe, FinStack, Open Source"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">Quarter / Timeframe</Label>
                    <Input
                      value={quarterLabel}
                      onChange={(e) => setQuarterLabel(e.target.value)}
                      placeholder="e.g. Q4 2025 or H1 2026"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">Title Hint (Optional)</Label>
                    <Input
                      value={projectTitleHint}
                      onChange={(e) => setProjectTitleHint(e.target.value)}
                      placeholder="Auto-derived if blank"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs">Primary Impact Pillar</Label>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {BRAG_IMPACT_CATEGORIES.map((cat) => (
                      <button
                        key={cat.value}
                        type="button"
                        onClick={() => setImpactCategory(cat.value)}
                        className={`p-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                          impactCategory === cat.value
                            ? "border-amber-500 bg-amber-500/10"
                            : "border-border hover:bg-muted/50"
                        }`}
                      >
                        <div className="text-xs font-semibold">{cat.label}</div>
                        <div className="text-[11px] text-muted-foreground line-clamp-2 mt-0.5">
                          {cat.description}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs">
                    Raw Shipped Work Notes (what broke, what you changed, numbers if known)
                  </Label>
                  <Textarea
                    rows={6}
                    value={rawNotes}
                    onChange={(e) => setRawNotes(e.target.value)}
                    placeholder="e.g. Replaced synchronous webhook fan-out with Kafka consumer group + batch idempotency table. Cut p99 delivery latency from 2.4s to 110ms across 1,800 RPS and unblocked 3 product teams..."
                  />
                </div>

                <div className="flex justify-end">
                  <Button
                    disabled={isPending}
                    onClick={handleCreateEntry}
                    className="gap-2 bg-amber-600 hover:bg-amber-700 text-white font-semibold"
                  >
                    {isPending ? (
                      <Loader2 size={16} className="animate-spin" />
                    ) : (
                      <Sparkles size={16} />
                    )}
                    <span>Compile XYZ Bullet & Scope Audit (1 Credit)</span>
                  </Button>
                </div>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-5">
              {/* Top Win Summary */}
              <Card className="border-amber-500/30">
                <CardContent className="p-5 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h2 className="text-xl font-bold">{activeEntry.title}</h2>
                        <Badge
                          variant="outline"
                          className={scopeBadgeClass(activeEntry.scopeTier)}
                        >
                          {BRAG_SCOPE_LABELS[activeEntry.scopeTier as BragScopeTier] ||
                            activeEntry.scopeTier}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {activeEntry.companyName} • {activeEntry.quarterLabel} • Impact Score:{" "}
                        <span className="font-mono font-semibold text-foreground">
                          {activeEntry.impactScore}/100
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
                      <span>Log Another</span>
                    </Button>
                  </div>

                  {activeEntry.bundle.metricsExtracted.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {activeEntry.bundle.metricsExtracted.map((m, i) => (
                        <Badge
                          key={i}
                          variant="secondary"
                          className="font-mono text-[11px]"
                        >
                          {m}
                        </Badge>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

              <Tabs defaultValue="outputs" className="w-full">
                <TabsList className="grid grid-cols-2 w-full">
                  <TabsTrigger value="outputs" className="gap-1.5 text-xs">
                    <FileText size={14} />
                    <span>Resume, Promo & 30s Pitch Formats</span>
                  </TabsTrigger>
                  <TabsTrigger value="audit" className="gap-1.5 text-xs">
                    <HelpCircle size={14} />
                    <span>Scope Audit & Metric Gaps</span>
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="outputs" className="space-y-4 mt-4">
                  {/* Google XYZ Resume Bullet */}
                  <Card className="border-border/80">
                    <CardHeader className="pb-2 flex flex-row items-center justify-between gap-2">
                      <div>
                        <CardTitle className="text-sm font-semibold">
                          Google XYZ Single-Line Resume Bullet
                        </CardTitle>
                        <CardDescription className="text-xs">
                          Formatted for 6-second recruiter skim and ATS impact scoring.
                        </CardDescription>
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          handleCopy(activeEntry.bundle.xyzResumeBullet, "xyz")
                        }
                        className="gap-1.5"
                      >
                        {copiedKey === "xyz" ? (
                          <Check size={13} className="text-emerald-500" />
                        ) : (
                          <Copy size={13} />
                        )}
                        <span>Copy Bullet</span>
                      </Button>
                    </CardHeader>
                    <CardContent>
                      <p className="text-sm bg-muted/40 p-3.5 rounded-lg border border-border/60 font-medium leading-relaxed">
                        • {activeEntry.bundle.xyzResumeBullet}
                      </p>
                    </CardContent>
                  </Card>

                  {/* Staff Promo / HM Blurb */}
                  <Card className="border-border/80">
                    <CardHeader className="pb-2 flex flex-row items-center justify-between gap-2">
                      <div>
                        <CardTitle className="text-sm font-semibold">
                          Staff Promo Packet / Hiring Manager Blurb
                        </CardTitle>
                        <CardDescription className="text-xs">
                          Paste into self-reviews, Work-With-Me intros, or recruiter outreach.
                        </CardDescription>
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          handleCopy(activeEntry.bundle.promoBlurb, "promo")
                        }
                        className="gap-1.5"
                      >
                        {copiedKey === "promo" ? (
                          <Check size={13} className="text-emerald-500" />
                        ) : (
                          <Copy size={13} />
                        )}
                        <span>Copy Blurb</span>
                      </Button>
                    </CardHeader>
                    <CardContent>
                      <p className="text-xs bg-muted/40 p-3.5 rounded-lg border border-border/60 leading-relaxed">
                        {activeEntry.bundle.promoBlurb}
                      </p>
                    </CardContent>
                  </Card>

                  {/* 30s Spoken Screen Hook & Probes */}
                  <Card className="border-border/80">
                    <CardHeader className="pb-2 flex flex-row items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <MessageSquareQuote size={15} className="text-amber-500" />
                        <CardTitle className="text-sm font-semibold">
                          30-Second Screen Spoken Hook
                        </CardTitle>
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          handleCopy(activeEntry.bundle.screenHook30s, "hook")
                        }
                        className="gap-1.5"
                      >
                        {copiedKey === "hook" ? (
                          <Check size={13} className="text-emerald-500" />
                        ) : (
                          <Copy size={13} />
                        )}
                        <span>Copy Script</span>
                      </Button>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <p className="text-xs italic bg-amber-500/5 p-3.5 rounded-lg border border-amber-500/20 leading-relaxed">
                        &ldquo;{activeEntry.bundle.screenHook30s}&rdquo;
                      </p>
                      <div>
                        <div className="text-xs font-semibold mb-1.5">
                          Likely Deep-Dive Follow-Up Probes:
                        </div>
                        <ul className="space-y-1.5">
                          {activeEntry.bundle.followUpProbes.map((probe, idx) => (
                            <li
                              key={idx}
                              className="text-xs text-muted-foreground flex items-start gap-2"
                            >
                              <span className="font-mono text-amber-500 font-bold">
                                0{idx + 1}.
                              </span>
                              <span>{probe}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </CardContent>
                  </Card>
                </TabsContent>

                <TabsContent value="audit" className="space-y-4 mt-4">
                  <Card className="border-border/80">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm font-semibold">
                        Leveling & Scope Justification
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="text-xs leading-relaxed">
                      {activeEntry.bundle.scopeJustification}
                    </CardContent>
                  </Card>

                  <Card className="border-amber-500/30 bg-amber-500/5">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm font-semibold">
                        Sharpen These Metrics to Level Up
                      </CardTitle>
                      <CardDescription className="text-xs">
                        Dig up these concrete figures from dashboards, git history, or Slack to eliminate soft claims.
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-2">
                      {activeEntry.bundle.missingMetrics.map((m, idx) => (
                        <div
                          key={idx}
                          className="text-xs p-2.5 rounded-md border border-border/60 bg-background/80"
                        >
                          {m}
                        </div>
                      ))}
                    </CardContent>
                  </Card>

                  <Card className="border-border/80">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                        Original Raw Notes
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="text-xs text-muted-foreground whitespace-pre-wrap leading-relaxed">
                      {activeEntry.rawNotes}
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
        actionName="Engineering Brag Doc Win Compilation"
        requiredCredits={1}
        currentBalance={creditBalance}
      />
    </div>
  );
}
