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
  ShieldAlert,
  Sparkles,
  PlusCircle,
  Trash2,
  Copy,
  Check,
  Loader2,
  Zap,
  ArrowLeft,
  Ban,
  MessageSquareQuote,
  AlertTriangle,
  HelpCircle,
} from "lucide-react";
import {
  NarrativeShieldItem,
  createNarrativeShieldAction,
  loadPresetNarrativeShieldAction,
  deleteNarrativeShieldAction,
} from "@/app/actions/narrative-shield";
import {
  NARRATIVE_SCENARIO_TYPES,
  NARRATIVE_SHIELD_PRESETS,
  NarrativeScenarioType,
} from "@/lib/ai/narrative-shield";

interface NarrativeShieldClientProps {
  initialShields: NarrativeShieldItem[];
  initialCreditBalance: number;
}

function riskBadgeMeta(risk: string) {
  switch (risk) {
    case "HIGH_SCRUTINY":
      return {
        label: "High Scrutiny",
        badge: "bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30",
      };
    case "LOW_FRICTION_CLEAN":
      return {
        label: "Low Friction",
        badge: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30",
      };
    default:
      return {
        label: "Moderate Friction",
        badge: "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30",
      };
  }
}

export function NarrativeShieldClient({
  initialShields,
  initialCreditBalance,
}: NarrativeShieldClientProps) {
  const { toast } = useToast();
  const [isPending, startTransition] = useTransition();

  const [shields, setShields] = useState<NarrativeShieldItem[]>(initialShields);
  const [selectedId, setSelectedId] = useState<string | null>(
    initialShields[0]?.id || null
  );
  const [isComposeMode, setIsComposeMode] = useState<boolean>(
    initialShields.length === 0
  );
  const [creditBalance, setCreditBalance] = useState<number>(initialCreditBalance);
  const [lowCreditsOpen, setLowCreditsOpen] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Compose state
  const [scenarioType, setScenarioType] =
    useState<NarrativeScenarioType>("TRACK_PIVOT");
  const [targetRole, setTargetRole] = useState<string>("Staff Software Engineer");
  const [rawSituation, setRawSituation] = useState<string>("");

  const activeShield = useMemo(
    () => shields.find((s) => s.id === selectedId) || shields[0] || null,
    [shields, selectedId]
  );

  const handleCopy = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    toast({ title: "Copied narrative script" });
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const handleGenerate = () => {
    if (rawSituation.trim().length < 25) {
      toast({
        title: "Need a bit more context",
        description: "Describe your situation honestly in at least 25 characters.",
        variant: "destructive",
      });
      return;
    }

    startTransition(async () => {
      const res = await createNarrativeShieldAction({
        scenarioType,
        targetRole,
        rawSituation,
      });

      if (!res.success) {
        if (typeof res.creditBalance === "number" && res.creditBalance < 1) {
          setLowCreditsOpen(true);
        }
        toast({
          title: "Generation failed",
          description: res.error || "Unable to generate Narrative Shield",
          variant: "destructive",
        });
        return;
      }

      if (res.shield) {
        setShields((prev) => [res.shield!, ...prev]);
        setSelectedId(res.shield.id);
        setIsComposeMode(false);
      }
      if (typeof res.creditBalance === "number") {
        setCreditBalance(res.creditBalance);
      }
      toast({
        title: "Narrative Shield built",
        description: "Ready with 25s spoken script, ATS blurb & adversarial follow-ups.",
      });
    });
  };

  const handleLoadPreset = (presetId: string) => {
    startTransition(async () => {
      const res = await loadPresetNarrativeShieldAction(presetId);
      if (res.success && res.shield) {
        setShields((prev) => [res.shield!, ...prev]);
        setSelectedId(res.shield.id);
        setIsComposeMode(false);
        toast({ title: "Loaded benchmark Narrative Shield (0 credits)" });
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
      const res = await deleteNarrativeShieldAction(id);
      if (res.success) {
        const remaining = shields.filter((s) => s.id !== id);
        setShields(remaining);
        if (selectedId === id) {
          setSelectedId(remaining[0]?.id || null);
          if (remaining.length === 0) setIsComposeMode(true);
        }
        toast({ title: "Deleted Narrative Shield" });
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
            <Link href="/coach" className="hover:text-foreground">
              AI Coach
            </Link>
            <span>/</span>
            <span className="text-foreground font-medium">Narrative Shield</span>
          </div>
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-sky-500/10 border border-sky-500/20 text-sky-500">
              <ShieldAlert size={22} />
            </div>
            <div>
              <h1 className="text-2xl md:text-3xl font-bold tracking-tight">
                Career Pivot, Layoff & Tenure Narrative Shield
              </h1>
              <p className="text-muted-foreground text-sm mt-0.5">
                Neutralize recruiter skepticism around layoffs, gaps, short tenures, or EM-to-IC boomerangs with calm 25s scripts & probe prep.
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link href="/coach">
            <Button variant="outline" size="sm" className="gap-1.5">
              <ArrowLeft size={14} />
              <span>AI Coach</span>
            </Button>
          </Link>
          <Badge variant="outline" className="px-3 py-1.5 font-mono text-xs gap-1.5">
            <Zap size={13} className="text-amber-500" />
            {creditBalance} Credits
          </Badge>
          <Button
            onClick={() => setIsComposeMode(true)}
            className="gap-2 bg-sky-600 hover:bg-sky-700 text-white font-semibold"
          >
            <PlusCircle size={15} />
            <span>New Narrative Shield</span>
          </Button>
        </div>
      </div>

      {/* Split Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Sidebar */}
        <div className="lg:col-span-4 space-y-4">
          <Card className="border-border/80">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold">
                Saved Shields ({shields.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {shields.length === 0 ? (
                <p className="text-xs text-muted-foreground py-3">
                  No narrative shields yet. Frame your story on the right or load a 0-credit benchmark below.
                </p>
              ) : (
                shields.map((sh) => {
                  const meta = riskBadgeMeta(sh.riskLevel);
                  const active = !isComposeMode && activeShield?.id === sh.id;
                  return (
                    <div
                      key={sh.id}
                      onClick={() => {
                        setSelectedId(sh.id);
                        setIsComposeMode(false);
                      }}
                      className={`p-3 rounded-lg border cursor-pointer transition-all ${
                        active
                          ? "border-sky-500/60 bg-sky-500/5 shadow-xs"
                          : "border-border/70 hover:bg-muted/50"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-semibold text-sm line-clamp-1">
                            {sh.title}
                          </div>
                          <div className="text-[11px] text-muted-foreground truncate">
                            {sh.scenarioType.replace(/_/g, " ")}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDelete(sh.id);
                          }}
                          className="text-muted-foreground hover:text-destructive p-1"
                          title="Delete shield"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                      <div className="flex items-center justify-between mt-2">
                        <Badge variant="outline" className={`text-[10px] ${meta.badge}`}>
                          {meta.label}
                        </Badge>
                        <span className="text-xs font-mono font-semibold">
                          Strength: {sh.shieldScore}/100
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
                <Sparkles size={15} className="text-sky-500" />
                <span>0-Credit Benchmark Playbooks</span>
              </CardTitle>
              <CardDescription className="text-xs">
                See how high-conviction engineers handle tricky timeline questions.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {Object.values(NARRATIVE_SHIELD_PRESETS).map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  disabled={isPending}
                  onClick={() => handleLoadPreset(preset.id)}
                  className="w-full text-left p-3 rounded-lg border border-border/70 bg-card hover:border-sky-500/40 transition-colors space-y-1 cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold">{preset.label}</span>
                    <Badge variant="secondary" className="text-[10px]">
                      {preset.badge}
                    </Badge>
                  </div>
                  <p className="text-[11px] text-muted-foreground line-clamp-2">
                    {preset.rawSituation}
                  </p>
                </button>
              ))}
            </CardContent>
          </Card>
        </div>

        {/* Right Workspace */}
        <div className="lg:col-span-8">
          {isComposeMode || !activeShield ? (
            <Card className="border-border/80">
              <CardHeader>
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <CardTitle className="text-lg">
                      Configure Your Career Timeline / Pivot Context
                    </CardTitle>
                    <CardDescription className="text-xs mt-1">
                      Be candid here—AI identifies unspoken recruiter doubts and translates facts into calm, forward-looking answers.
                    </CardDescription>
                  </div>
                  {shields.length > 0 && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setIsComposeMode(false)}
                    >
                      View Selected Shield
                    </Button>
                  )}
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-1.5">
                  <Label className="text-xs">Screening Objection Scenario</Label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {NARRATIVE_SCENARIO_TYPES.map((item) => (
                      <button
                        key={item.value}
                        type="button"
                        onClick={() => setScenarioType(item.value)}
                        className={`p-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                          scenarioType === item.value
                            ? "border-sky-500 bg-sky-500/10"
                            : "border-border hover:bg-muted/50"
                        }`}
                      >
                        <div className="text-xs font-semibold">{item.label}</div>
                        <div className="text-[11px] text-muted-foreground line-clamp-2 mt-0.5">
                          {item.recruiterFear}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs">Target Role Title</Label>
                  <Input
                    value={targetRole}
                    onChange={(e) => setTargetRole(e.target.value)}
                    placeholder="e.g. Staff Backend Engineer, Senior Fullstack Engineer"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs">
                    Unfiltered Situation Context (dates, layoff reason, short stints, or recent side projects)
                  </Label>
                  <Textarea
                    rows={6}
                    value={rawSituation}
                    onChange={(e) => setRawSituation(e.target.value)}
                    placeholder="e.g. Left startup A after 10 months because Series A stalled; joined startup B for 11 months before a 25% RIF. Spent the last 3 months building a distributed cache benchmark in Go..."
                  />
                </div>

                <div className="flex justify-end">
                  <Button
                    disabled={isPending}
                    onClick={handleGenerate}
                    className="gap-2 bg-sky-600 hover:bg-sky-700 text-white font-semibold"
                  >
                    {isPending ? (
                      <Loader2 size={16} className="animate-spin" />
                    ) : (
                      <Sparkles size={16} />
                    )}
                    <span>Build Narrative Shield (1 Credit)</span>
                  </Button>
                </div>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-5">
              {/* Top Diagnostic Card */}
              <Card className="border-sky-500/30">
                <CardContent className="p-5 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h2 className="text-xl font-bold">{activeShield.title}</h2>
                        <Badge
                          variant="outline"
                          className={riskBadgeMeta(activeShield.riskLevel).badge}
                        >
                          {riskBadgeMeta(activeShield.riskLevel).label}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Narrative Strength:{" "}
                        <span className="font-mono font-bold text-foreground">
                          {activeShield.shieldScore}/100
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
                      <span>Frame Another</span>
                    </Button>
                  </div>

                  <div className="p-3.5 rounded-lg border border-amber-500/30 bg-amber-500/5 text-xs leading-relaxed flex items-start gap-2.5">
                    <AlertTriangle size={16} className="text-amber-500 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-semibold">What the Recruiter / HM Silently Fears:</span>{" "}
                      {activeShield.report.bluntRecruiterFear}
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Tabs defaultValue="scripts" className="w-full">
                <TabsList className="grid grid-cols-3 w-full">
                  <TabsTrigger value="scripts" className="gap-1.5 text-xs">
                    <MessageSquareQuote size={14} />
                    <span>Scripts & Bridge</span>
                  </TabsTrigger>
                  <TabsTrigger value="banlist" className="gap-1.5 text-xs">
                    <Ban size={14} />
                    <span>Banned Phrasings</span>
                  </TabsTrigger>
                  <TabsTrigger value="probes" className="gap-1.5 text-xs">
                    <HelpCircle size={14} />
                    <span>Adversarial Probes</span>
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="scripts" className="space-y-4 mt-4">
                  <Card className="border-border/80">
                    <CardHeader className="pb-2 flex flex-row items-center justify-between gap-2">
                      <div>
                        <CardTitle className="text-sm font-semibold">
                          25-Second Calm Spoken Answer
                        </CardTitle>
                        <CardDescription className="text-xs">
                          Non-defensive verbal framing for phone screens and HM intros.
                        </CardDescription>
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          handleCopy(activeShield.report.verbalScript25s, "spoken")
                        }
                        className="gap-1.5"
                      >
                        {copiedKey === "spoken" ? (
                          <Check size={13} className="text-emerald-500" />
                        ) : (
                          <Copy size={13} />
                        )}
                        <span>Copy Script</span>
                      </Button>
                    </CardHeader>
                    <CardContent>
                      <p className="text-sm bg-sky-500/5 border border-sky-500/20 p-3.5 rounded-lg leading-relaxed">
                        &ldquo;{activeShield.report.verbalScript25s}&rdquo;
                      </p>
                    </CardContent>
                  </Card>

                  <Card className="border-border/80">
                    <CardHeader className="pb-2 flex flex-row items-center justify-between gap-2">
                      <div>
                        <CardTitle className="text-sm font-semibold">
                          Written ATS / Cold DM Disclosure
                        </CardTitle>
                        <CardDescription className="text-xs">
                          Drop into Ashby/Greenhouse optional notes or recruiter outreach.
                        </CardDescription>
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          handleCopy(
                            activeShield.report.writtenApplicationBlurb,
                            "written"
                          )
                        }
                        className="gap-1.5"
                      >
                        {copiedKey === "written" ? (
                          <Check size={13} className="text-emerald-500" />
                        ) : (
                          <Copy size={13} />
                        )}
                        <span>Copy Note</span>
                      </Button>
                    </CardHeader>
                    <CardContent>
                      <p className="text-xs bg-muted/40 p-3.5 rounded-lg border border-border/60 leading-relaxed">
                        {activeShield.report.writtenApplicationBlurb}
                      </p>
                    </CardContent>
                  </Card>

                  <Card className="border-emerald-500/30 bg-emerald-500/5">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm font-semibold">
                        Pivot-to-Value Bridge (Next Sentence)
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="text-xs leading-relaxed">
                      {activeShield.report.pivotToValueBridge}
                    </CardContent>
                  </Card>
                </TabsContent>

                <TabsContent value="banlist" className="space-y-3 mt-4">
                  {activeShield.report.redFlagPhrasesToBan.map((item, idx) => (
                    <Card key={idx} className="border-border/80">
                      <CardContent className="p-4 space-y-2">
                        <div className="text-xs font-semibold text-rose-500">
                          Avoid Saying: {item.toxicOrWeakPhrase}
                        </div>
                        <p className="text-xs text-muted-foreground">
                          <span className="font-semibold text-foreground">Why it backfires:</span>{" "}
                          {item.whyItBackfires}
                        </p>
                        <div className="text-xs bg-emerald-500/10 border border-emerald-500/20 rounded-md p-2.5 text-emerald-700 dark:text-emerald-300">
                          <span className="font-semibold">Use Instead:</span>{" "}
                          {item.executiveReplacement}
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </TabsContent>

                <TabsContent value="probes" className="space-y-3 mt-4">
                  {activeShield.report.adversarialFollowUpDrills.map((drill, idx) => (
                    <Card key={idx} className="border-border/80">
                      <CardContent className="p-4 space-y-2">
                        <div className="text-sm font-bold">
                          Probe {idx + 1}: &ldquo;{drill.bluntProbe}&rdquo;
                        </div>
                        <div className="text-[11px] text-muted-foreground">
                          <span className="font-semibold">Hidden Test:</span>{" "}
                          {drill.hiddenTest}
                        </div>
                        <div className="text-xs bg-sky-500/5 border border-sky-500/20 rounded-md p-2.5 leading-relaxed">
                          <span className="font-semibold text-sky-600 dark:text-sky-400">
                            Calm Staff Response:
                          </span>{" "}
                          {drill.calmStaffResponse}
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
        actionName="Career Narrative Shield Synthesis"
        requiredCredits={1}
        currentBalance={creditBalance}
      />
    </div>
  );
}
