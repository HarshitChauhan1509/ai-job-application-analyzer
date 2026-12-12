"use client";

import React, { useState, useMemo, useTransition } from "react";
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
  MessageSquareQuote,
  Sparkles,
  PlusCircle,
  Copy,
  Check,
  Loader2,
  Trash2,
  Search,
  Zap,
  Clock,
  DollarSign,
  ShieldQuestion,
  Mic,
  ChevronRight,
  Target,
} from "lucide-react";
import {
  ScreenPitchItem,
  PitchAppOption,
  createScreenPitchKitAction,
  loadPresetScreenPitchAction,
  deleteScreenPitchAction,
} from "@/app/actions/pitches";
import {
  PITCH_PERSONAS,
  PitchPersona,
  SCREEN_PITCH_PRESETS,
  estimateSpeakingSeconds,
} from "@/lib/ai/pitch-generator";

interface PitchesClientProps {
  initialPitches: ScreenPitchItem[];
  initialApplications: PitchAppOption[];
  initialCreditBalance: number;
  prefillCompany?: string;
  prefillRole?: string;
  prefillApplicationId?: string;
}

export function PitchesClient({
  initialPitches,
  initialApplications,
  initialCreditBalance,
  prefillCompany,
  prefillRole,
  prefillApplicationId,
}: PitchesClientProps) {
  const { toast } = useToast();
  const [isPending, startTransition] = useTransition();

  const [pitches, setPitches] = useState<ScreenPitchItem[]>(initialPitches);
  const [selectedId, setSelectedId] = useState<string | null>(initialPitches[0]?.id || null);
  const [isComposeMode, setIsComposeMode] = useState<boolean>(
    Boolean(prefillCompany || prefillRole || initialPitches.length === 0)
  );
  const [creditBalance, setCreditBalance] = useState<number>(initialCreditBalance);
  const [lowCreditsOpen, setLowCreditsOpen] = useState(false);

  // Filters & Copy
  const [searchQuery, setSearchQuery] = useState("");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Compose Inputs
  const [applicationId, setApplicationId] = useState<string>(prefillApplicationId || "");
  const [companyInput, setCompanyInput] = useState<string>(prefillCompany || "");
  const [roleInput, setRoleInput] = useState<string>(prefillRole || "");
  const [personaInput, setPersonaInput] = useState<PitchPersona>("RECRUITER_90S");
  const [transitionInput, setTransitionInput] = useState<string>("");
  const [compBandInput, setCompBandInput] = useState<string>("");

  const filteredPitches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return pitches;
    return pitches.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.companyContext.toLowerCase().includes(q) ||
        p.roleTarget.toLowerCase().includes(q)
    );
  }, [pitches, searchQuery]);

  const activePitch = useMemo(
    () => pitches.find((p) => p.id === selectedId) || pitches[0] || null,
    [pitches, selectedId]
  );

  const handleCopy = (text: string, key: string, msg = "Script copied to clipboard") => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    toast({ title: msg });
    setTimeout(() => setCopiedKey(null), 1600);
  };

  const handleAppSelect = (appId: string) => {
    setApplicationId(appId);
    const app = initialApplications.find((a) => a.id === appId);
    if (app) {
      setCompanyInput(app.company);
      setRoleInput(app.position);
    }
  };

  const handleGenerate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyInput.trim() || !roleInput.trim()) {
      toast({
        title: "Missing details",
        description: "Company and target role are required.",
        variant: "destructive",
      });
      return;
    }

    startTransition(async () => {
      const res = await createScreenPitchKitAction({
        applicationId: applicationId || undefined,
        companyContext: companyInput,
        roleTarget: roleInput,
        pitchPersona: personaInput,
        transitionReason: transitionInput,
        targetCompBand: compBandInput,
      });

      if (!res.success) {
        if (typeof res.creditBalance === "number" && res.creditBalance < 1) {
          setCreditBalance(res.creditBalance);
          setLowCreditsOpen(true);
        } else {
          toast({
            title: "Pitch generation failed",
            description: res.error || "Please try again.",
            variant: "destructive",
          });
        }
        return;
      }

      if (typeof res.creditBalance === "number") {
        setCreditBalance(res.creditBalance);
      }

      if (res.pitch) {
        setPitches((prev) => [res.pitch!, ...prev]);
        setSelectedId(res.pitch.id);
        setIsComposeMode(false);
        toast({
          title: "Screen Pitch Kit ready",
          description: "Includes 45s/90s/3m scripts, comp deflection, and screen trap replies.",
        });
      }
    });
  };

  const handleLoadPreset = (presetId: string) => {
    startTransition(async () => {
      const res = await loadPresetScreenPitchAction(presetId);
      if (res.success && res.pitch) {
        setPitches((prev) => [res.pitch!, ...prev]);
        setSelectedId(res.pitch.id);
        setIsComposeMode(false);
        toast({ title: `Loaded ${res.pitch.companyContext} screen kit` });
      }
    });
  };

  const handleDelete = (id: string) => {
    startTransition(async () => {
      const res = await deleteScreenPitchAction(id);
      if (res.success) {
        const remaining = pitches.filter((p) => p.id !== id);
        setPitches(remaining);
        if (selectedId === id) {
          setSelectedId(remaining[0]?.id || null);
          if (remaining.length === 0) setIsComposeMode(true);
        }
        toast({ title: "Pitch kit deleted" });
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
              className="bg-sky-500/10 text-sky-600 dark:text-sky-400 border-sky-500/30 font-semibold gap-1"
            >
              <MessageSquareQuote size={12} /> Narrative &amp; Screen Studio
            </Badge>
            <Badge variant="secondary" className="text-xs font-medium">
              {pitches.length} Saved Kits
            </Badge>
            <Badge variant="outline" className="text-xs font-mono">
              {creditBalance} AI Credits
            </Badge>
          </div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight">
            Recruiter Screen &amp; Elevator Pitch Vault
          </h1>
          <p className="text-sm text-muted-foreground max-w-2xl">
            Calibrate spoken 45s, 90s, and 3-minute introductions, smooth compensation band answers, and sticky screen trap scripts pulled from your STAR Story Bank.
          </p>
        </div>

        <Button
          size="sm"
          onClick={() => setIsComposeMode((prev) => !prev)}
          className="gap-1.5 font-semibold shrink-0"
        >
          <PlusCircle size={15} />
          <span>{isComposeMode && activePitch ? "View Active Kit" : "New Screen Kit"}</span>
        </Button>
      </div>

      {/* Main Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Sidebar */}
        <div className="lg:col-span-4 space-y-4">
          <Card className="border-border/80">
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center justify-between">
                <span>Saved Pitch Kits</span>
                <Badge variant="secondary" className="font-mono text-xs">
                  {pitches.length}
                </Badge>
              </CardTitle>
              <div className="relative mt-2">
                <Search
                  size={14}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter company or role..."
                  className="pl-8 h-9 text-xs"
                />
              </div>
            </CardHeader>
            <CardContent className="space-y-2 max-h-[360px] overflow-y-auto">
              {filteredPitches.length === 0 ? (
                <p className="text-xs text-muted-foreground text-center py-5">
                  No saved screen kits yet. Draft one or load a Staff preset below.
                </p>
              ) : (
                filteredPitches.map((p) => {
                  const active = !isComposeMode && activePitch?.id === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        setSelectedId(p.id);
                        setIsComposeMode(false);
                      }}
                      className={`w-full text-left p-3 rounded-lg border transition-all ${
                        active
                          ? "border-primary bg-primary/5 shadow-xs"
                          : "border-border/70 hover:bg-muted/50"
                      }`}
                    >
                      <div className="font-semibold text-sm truncate">{p.companyContext}</div>
                      <div className="text-xs text-muted-foreground truncate">
                        {p.roleTarget}
                      </div>
                      <div className="mt-2 flex items-center justify-between text-[11px] text-muted-foreground">
                        <span>{p.pitchPersona.replace(/_/g, " ")}</span>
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
                Instant Narrative Presets
              </CardTitle>
              <CardDescription className="text-xs">
                Load benchmark 45s/90s/3m kits immediately (0 credits).
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {Object.values(SCREEN_PITCH_PRESETS).map((preset) => (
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
          {isComposeMode || !activePitch ? (
            <Card className="border-border/90 shadow-xs">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Sparkles size={18} className="text-primary" />
                  Craft Screen Pitch &amp; Compensation Kit
                </CardTitle>
                <CardDescription className="text-xs">
                  Costs 1 AI credit. Injects your Profile headline, top STAR Story metrics, and linked Job Description.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleGenerate} className="space-y-4">
                  {initialApplications.length > 0 && (
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-muted-foreground">
                        Link Pipeline Application (Optional)
                      </label>
                      <select
                        value={applicationId}
                        onChange={(e) => handleAppSelect(e.target.value)}
                        className="w-full h-9 rounded-md border border-input bg-background px-3 text-xs"
                      >
                        <option value="">-- General Screen Kit --</option>
                        {initialApplications.map((app) => (
                          <option key={app.id} value={app.id}>
                            {app.company} — {app.position} ({app.status})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium">Company *</label>
                      <Input
                        value={companyInput}
                        onChange={(e) => setCompanyInput(e.target.value)}
                        placeholder="e.g. Stripe, Vercel, Anthropic"
                        required
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium">Target Role *</label>
                      <Input
                        value={roleInput}
                        onChange={(e) => setRoleInput(e.target.value)}
                        placeholder="e.g. Staff Backend Engineer"
                        required
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-medium">Primary Screen Emphasis</label>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {PITCH_PERSONAS.map((per) => (
                        <button
                          key={per.value}
                          type="button"
                          onClick={() => setPersonaInput(per.value)}
                          className={`text-left p-2.5 rounded-lg border text-xs transition-all ${
                            personaInput === per.value
                              ? "border-primary bg-primary/10 text-foreground"
                              : "border-border hover:bg-muted/50 text-muted-foreground"
                          }`}
                        >
                          <div className="font-semibold text-foreground">{per.label}</div>
                          <div className="text-[10px] mt-0.5 line-clamp-2">
                            {per.description}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium">
                        Reason for Transition (Optional)
                      </label>
                      <Input
                        value={transitionInput}
                        onChange={(e) => setTransitionInput(e.target.value)}
                        placeholder="e.g. Seeking 0-to-1 AI product velocity & Staff ownership"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium">
                        Target Comp Band (Optional)
                      </label>
                      <Input
                        value={compBandInput}
                        onChange={(e) => setCompBandInput(e.target.value)}
                        placeholder="e.g. $280k - $340k Total Comp"
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2">
                    {activePitch && (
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
                      <span>Synthesize Screen Kit (1 Credit)</span>
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          ) : (
            <Card className="border-border/90 shadow-xs">
              <CardHeader className="pb-4 border-b border-border/60">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge className="bg-sky-600 text-white hover:bg-sky-600 text-[11px]">
                        {activePitch.pitchPersona.replace(/_/g, " ")}
                      </Badge>
                      {activePitch.targetCompBand && (
                        <Badge variant="outline" className="text-[11px] font-mono">
                          {activePitch.targetCompBand}
                        </Badge>
                      )}
                    </div>
                    <CardTitle className="text-xl pt-1">{activePitch.kit.title}</CardTitle>
                    <CardDescription className="text-xs">
                      {activePitch.companyContext} • {activePitch.roleTarget}
                    </CardDescription>
                  </div>

                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={isPending}
                    onClick={() => handleDelete(activePitch.id)}
                    className="text-destructive hover:bg-destructive/10"
                  >
                    <Trash2 size={14} />
                  </Button>
                </div>
              </CardHeader>

              <CardContent className="pt-5">
                <Tabs defaultValue="intros">
                  <TabsList className="grid w-full grid-cols-3">
                    <TabsTrigger value="intros" className="text-xs gap-1.5">
                      <Mic size={13} /> 45s / 90s / 3m Intros
                    </TabsTrigger>
                    <TabsTrigger value="comp" className="text-xs gap-1.5">
                      <DollarSign size={13} /> Comp Anchors
                    </TabsTrigger>
                    <TabsTrigger value="traps" className="text-xs gap-1.5">
                      <ShieldQuestion size={13} /> Sticky Traps &amp; Tips
                    </TabsTrigger>
                  </TabsList>

                  {/* TAB 1: TIMED ELEVATOR PITCHES */}
                  <TabsContent value="intros" className="mt-4 space-y-4">
                    {[
                      {
                        key: "p45",
                        label: "45-Second Founder / Coffee-Chat Hook",
                        text: activePitch.kit.pitch45sFounder,
                      },
                      {
                        key: "p90",
                        label: "90-Second Recruiter Screen Narrative",
                        text: activePitch.kit.pitch90sRecruiter,
                      },
                      {
                        key: "p3m",
                        label: "3-Minute Hiring Manager Scope Deep-Dive",
                        text: activePitch.kit.pitch3mHiringManager,
                      },
                    ].map((block) => {
                      const sec = estimateSpeakingSeconds(block.text);
                      return (
                        <div
                          key={block.key}
                          className="p-4 rounded-xl border border-border/80 bg-muted/20 space-y-2"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-foreground">
                              {block.label}
                            </span>
                            <div className="flex items-center gap-2">
                              <Badge variant="outline" className="text-[10px] font-mono gap-1">
                                <Clock size={10} /> ~{sec}s @ 135 WPM
                              </Badge>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => handleCopy(block.text, block.key)}
                                className="h-6 px-2 text-xs gap-1"
                              >
                                {copiedKey === block.key ? (
                                  <Check size={12} className="text-emerald-500" />
                                ) : (
                                  <Copy size={12} />
                                )}
                                Copy
                              </Button>
                            </div>
                          </div>
                          <p className="text-sm leading-relaxed text-foreground/90">
                            {block.text}
                          </p>
                        </div>
                      );
                    })}

                    <div className="p-4 rounded-xl border border-sky-500/25 bg-sky-500/5 space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-sky-600 dark:text-sky-400 flex items-center gap-1.5">
                          <Target size={13} /> &ldquo;Why {activePitch.companyContext}?&rdquo; Hook
                        </span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            handleCopy(activePitch.kit.whyThisCompanyHook, "why")
                          }
                          className="h-6 px-2 text-xs"
                        >
                          {copiedKey === "why" ? "Copied" : "Copy"}
                        </Button>
                      </div>
                      <p className="text-sm text-foreground leading-relaxed">
                        {activePitch.kit.whyThisCompanyHook}
                      </p>
                    </div>
                  </TabsContent>

                  {/* TAB 2: COMP DEFLECTION & BAND ANCHOR */}
                  <TabsContent value="comp" className="mt-4 space-y-4">
                    <div className="p-4 rounded-xl border border-amber-500/30 bg-amber-500/5 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                          Early Screen Deflection (Before Level Calibration)
                        </span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            handleCopy(activePitch.kit.compDeflectionEarly, "deflect")
                          }
                          className="h-6 px-2 text-xs"
                        >
                          {copiedKey === "deflect" ? "Copied" : "Copy"}
                        </Button>
                      </div>
                      <p className="text-sm leading-relaxed text-foreground">
                        {activePitch.kit.compDeflectionEarly}
                      </p>
                    </div>

                    <div className="p-4 rounded-xl border border-emerald-500/30 bg-emerald-500/5 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                          Confident Target Band Anchor (When Pressed)
                        </span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            handleCopy(activePitch.kit.compBandAnchor, "anchor")
                          }
                          className="h-6 px-2 text-xs"
                        >
                          {copiedKey === "anchor" ? "Copied" : "Copy"}
                        </Button>
                      </div>
                      <p className="text-sm leading-relaxed text-foreground">
                        {activePitch.kit.compBandAnchor}
                      </p>
                    </div>
                  </TabsContent>

                  {/* TAB 3: STICKY TRAPS & DELIVERY TIPS */}
                  <TabsContent value="traps" className="mt-4 space-y-4">
                    {activePitch.kit.stickyScreenAnswers.map((item, idx) => (
                      <Card key={idx} className="border-border/70">
                        <CardHeader className="pb-2 pt-3.5">
                          <div className="flex items-start justify-between gap-2">
                            <CardTitle className="text-sm font-semibold">
                              &ldquo;{item.question}&rdquo;
                            </CardTitle>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => handleCopy(item.script, `trap-${idx}`)}
                              className="h-6 px-2 text-xs shrink-0"
                            >
                              {copiedKey === `trap-${idx}` ? "Copied" : "Copy"}
                            </Button>
                          </div>
                          <CardDescription className="text-[11px] text-primary">
                            Tactic: {item.strategy}
                          </CardDescription>
                        </CardHeader>
                        <CardContent className="pt-0">
                          <p className="text-sm leading-relaxed text-muted-foreground">
                            {item.script}
                          </p>
                        </CardContent>
                      </Card>
                    ))}

                    {activePitch.kit.deliveryCoachingTips.length > 0 && (
                      <div className="p-4 rounded-xl border border-border bg-muted/30 space-y-1.5">
                        <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                          Spoken Delivery Coaching
                        </h4>
                        <ul className="space-y-1 text-xs text-foreground">
                          {activePitch.kit.deliveryCoachingTips.map((tip, i) => (
                            <li key={i}>• {tip}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </TabsContent>
                </Tabs>
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      <LowCreditsModal
        open={lowCreditsOpen}
        onOpenChange={setLowCreditsOpen}
        requiredCredits={1}
        currentBalance={creditBalance}
        actionName="Synthesize Recruiter Screen Pitch Kit"
      />
    </div>
  );
}
