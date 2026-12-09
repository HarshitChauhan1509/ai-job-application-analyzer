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
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import { LowCreditsModal } from "@/components/credits/low-credits-modal";
import {
  Users2,
  Sparkles,
  PlusCircle,
  CheckCircle2,
  Circle,
  AlertTriangle,
  Copy,
  Check,
  Loader2,
  Trash2,
  Search,
  BookMarked,
  Clock,
  ShieldAlert,
  HelpCircle,
  Target,
  Printer,
  ChevronRight,
  Zap,
  MessageSquare,
} from "lucide-react";
import {
  InterviewLoopItem,
  LoopAppOption,
  LoopStoryVaultSummary,
  createInterviewLoopStrategyAction,
  loadPresetInterviewLoopAction,
  toggleLoopRoundCompleteAction,
  reassignLoopRoundStoryAction,
  deleteInterviewLoopAction,
} from "@/app/actions/loop";
import { LOOP_STAGES, LOOP_PRESETS, LoopStage } from "@/lib/ai/loop-generator";

interface LoopClientProps {
  initialLoops: InterviewLoopItem[];
  initialApplications: LoopAppOption[];
  initialStories: LoopStoryVaultSummary[];
  initialCreditBalance: number;
  prefillCompany?: string;
  prefillRole?: string;
  prefillApplicationId?: string;
}

export function LoopClient({
  initialLoops,
  initialApplications,
  initialStories,
  initialCreditBalance,
  prefillCompany,
  prefillRole,
  prefillApplicationId,
}: LoopClientProps) {
  const { toast } = useToast();
  const [isPending, startTransition] = useTransition();

  const [loops, setLoops] = useState<InterviewLoopItem[]>(initialLoops);
  const [selectedId, setSelectedId] = useState<string | null>(initialLoops[0]?.id || null);
  const [isComposeMode, setIsComposeMode] = useState<boolean>(
    Boolean(prefillCompany || prefillRole || initialLoops.length === 0)
  );
  const [creditBalance, setCreditBalance] = useState<number>(initialCreditBalance);
  const [lowCreditsOpen, setLowCreditsOpen] = useState(false);

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Compose state
  const [applicationId, setApplicationId] = useState<string>(prefillApplicationId || "");
  const [companyInput, setCompanyInput] = useState<string>(prefillCompany || "");
  const [roleInput, setRoleInput] = useState<string>(prefillRole || "");
  const [stageInput, setStageInput] = useState<LoopStage>("ONSITE_FINAL");
  const [scheduleInput, setScheduleInput] = useState<string>("");

  const filteredLoops = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return loops;
    return loops.filter(
      (l) =>
        l.company.toLowerCase().includes(q) ||
        l.role.toLowerCase().includes(q) ||
        l.loopStage.toLowerCase().includes(q)
    );
  }, [loops, searchQuery]);

  const selectedLoop = useMemo(
    () => loops.find((l) => l.id === selectedId) || loops[0] || null,
    [loops, selectedId]
  );

  // Detect any duplicate assignedStoryId across rounds in the selected loop
  const collisionStoryIds = useMemo(() => {
    if (!selectedLoop) return new Set<string>();
    const counts: Record<string, number> = {};
    for (const r of selectedLoop.strategy.rounds) {
      if (r.assignedStoryId) {
        counts[r.assignedStoryId] = (counts[r.assignedStoryId] || 0) + 1;
      }
    }
    return new Set(Object.keys(counts).filter((id) => counts[id] > 1));
  }, [selectedLoop]);

  const handleCopy = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    toast({ title: "Copied to clipboard" });
    setTimeout(() => setCopiedKey(null), 1600);
  };

  const handleAppSelect = (appId: string) => {
    setApplicationId(appId);
    const found = initialApplications.find((a) => a.id === appId);
    if (found) {
      setCompanyInput(found.company);
      setRoleInput(found.position);
    }
  };

  const handleFillPresetDraft = (presetId: string) => {
    const preset = LOOP_PRESETS[presetId];
    if (!preset) return;
    setCompanyInput(preset.company);
    setRoleInput(preset.role);
    setStageInput(preset.loopStage);
    setScheduleInput(preset.rawScheduleText);
    toast({
      title: `Loaded ${preset.company} schedule template`,
      description: "Edit the panel rounds or click Generate Battle Matrix.",
    });
  };

  const handleGenerateLoop = (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyInput.trim() || !roleInput.trim()) {
      toast({
        title: "Missing company or role",
        description: "Please enter both company and target role.",
        variant: "destructive",
      });
      return;
    }

    startTransition(async () => {
      const res = await createInterviewLoopStrategyAction({
        applicationId: applicationId || undefined,
        company: companyInput,
        role: roleInput,
        loopStage: stageInput,
        rawScheduleText: scheduleInput,
      });

      if (!res.success) {
        if (typeof res.creditBalance === "number" && res.creditBalance < 1) {
          setCreditBalance(res.creditBalance);
          setLowCreditsOpen(true);
        } else {
          toast({
            title: "Strategy generation failed",
            description: res.error || "Please try again.",
            variant: "destructive",
          });
        }
        return;
      }

      if (typeof res.creditBalance === "number") {
        setCreditBalance(res.creditBalance);
      }

      if (res.loop) {
        setLoops((prev) => [res.loop!, ...prev]);
        setSelectedId(res.loop.id);
        setIsComposeMode(false);
        toast({
          title: `Built ${res.loop.strategy.rounds.length}-round panel strategy`,
          description: "Zero-collision STAR story assignments ready.",
        });
      }
    });
  };

  const handleLoadInstantPreset = (presetId: string) => {
    startTransition(async () => {
      const res = await loadPresetInterviewLoopAction(presetId);
      if (res.success && res.loop) {
        setLoops((prev) => [res.loop!, ...prev]);
        setSelectedId(res.loop.id);
        setIsComposeMode(false);
        toast({
          title: `Loaded ${res.loop.company} onsite panel`,
          description: "Explore round rubrics, probes, and reverse questions.",
        });
      } else {
        toast({
          title: "Could not load preset",
          description: res.error || "Please try again.",
          variant: "destructive",
        });
      }
    });
  };

  const handleToggleRound = (loopId: string, roundId: string) => {
    startTransition(async () => {
      const res = await toggleLoopRoundCompleteAction(loopId, roundId);
      if (res.success && res.completedRounds) {
        setLoops((prev) =>
          prev.map((l) =>
            l.id === loopId ? { ...l, completedRounds: res.completedRounds! } : l
          )
        );
      }
    });
  };

  const handleReassignStory = (loopId: string, roundId: string, storyId: string) => {
    const cleanId = storyId === "__NONE__" ? null : storyId;
    startTransition(async () => {
      const res = await reassignLoopRoundStoryAction(loopId, roundId, cleanId);
      if (res.success && res.strategy) {
        setLoops((prev) =>
          prev.map((l) => (l.id === loopId ? { ...l, strategy: res.strategy! } : l))
        );
        toast({ title: "Updated STAR story assignment for round" });
      }
    });
  };

  const handleDeleteLoop = (loopId: string) => {
    startTransition(async () => {
      const res = await deleteInterviewLoopAction(loopId);
      if (res.success) {
        const remaining = loops.filter((l) => l.id !== loopId);
        setLoops(remaining);
        if (selectedId === loopId) {
          setSelectedId(remaining[0]?.id || null);
          if (remaining.length === 0) setIsComposeMode(true);
        }
        toast({ title: "Deleted interview loop" });
      }
    });
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border pb-5 print:hidden">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Badge
              variant="outline"
              className="bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border-indigo-500/30 font-semibold gap-1"
            >
              <Users2 size={12} /> Panel Command Matrix
            </Badge>
            <Badge variant="secondary" className="text-xs font-medium">
              {initialStories.length} STAR Stories Synced
            </Badge>
            <Badge variant="outline" className="text-xs font-mono">
              {creditBalance} AI Credits
            </Badge>
          </div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight">
            Interview Loop &amp; Panel Strategist
          </h1>
          <p className="text-sm text-muted-foreground max-w-2xl">
            Paste a multi-round onsite schedule to map each interviewer&apos;s rubric, prevent STAR story collisions across debriefs, and prep targeted reverse questions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Link href="/coach/stories">
            <Button variant="outline" size="sm" className="gap-1.5">
              <BookMarked size={15} />
              <span>STAR Story Bank ({initialStories.length})</span>
            </Button>
          </Link>
          <Button
            size="sm"
            onClick={() => setIsComposeMode((prev) => !prev)}
            className="gap-1.5 font-semibold"
          >
            <PlusCircle size={15} />
            <span>{isComposeMode && selectedLoop ? "View Active Loop" : "Map New Panel Loop"}</span>
          </Button>
        </div>
      </div>

      {/* Main Split Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Sidebar: Saved Loops + Quick Presets */}
        <div className="lg:col-span-4 space-y-4 print:hidden">
          <Card className="border-border/80">
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center justify-between">
                <span>Saved Interview Loops</span>
                <Badge variant="secondary" className="font-mono text-xs">
                  {loops.length}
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
            <CardContent className="space-y-2 max-h-[380px] overflow-y-auto">
              {filteredLoops.length === 0 ? (
                <div className="text-center py-6 space-y-2">
                  <p className="text-xs text-muted-foreground">
                    No panel loops mapped yet. Paste your onsite schedule or load a Staff preset below.
                  </p>
                </div>
              ) : (
                filteredLoops.map((loop) => {
                  const total = loop.strategy.rounds.length || 1;
                  const done = loop.completedRounds.length;
                  const active = !isComposeMode && selectedLoop?.id === loop.id;
                  return (
                    <button
                      key={loop.id}
                      type="button"
                      onClick={() => {
                        setSelectedId(loop.id);
                        setIsComposeMode(false);
                      }}
                      className={`w-full text-left p-3 rounded-lg border transition-all ${
                        active
                          ? "border-primary bg-primary/5 shadow-xs"
                          : "border-border/70 hover:bg-muted/50"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-semibold text-sm truncate">{loop.company}</div>
                          <div className="text-xs text-muted-foreground truncate">
                            {loop.role}
                          </div>
                        </div>
                        <Badge variant="outline" className="text-[10px] shrink-0 font-mono">
                          {done}/{total}
                        </Badge>
                      </div>
                      <div className="mt-2 flex items-center justify-between text-[11px] text-muted-foreground">
                        <span>{loop.loopStage.replace(/_/g, " ")}</span>
                        <span className="flex items-center gap-0.5 text-primary font-medium">
                          Open <ChevronRight size={12} />
                        </span>
                      </div>
                    </button>
                  );
                })
              )}
            </CardContent>
          </Card>

          {/* Instant 1-Click Staff Panel Presets */}
          <Card className="border-border/80 bg-muted/20">
            <CardHeader className="pb-2.5">
              <CardTitle className="text-sm flex items-center gap-1.5">
                <Zap size={14} className="text-amber-500" />
                Instant Staff Panel Presets
              </CardTitle>
              <CardDescription className="text-xs">
                Load realistic 3–4 round onsite panels (0 credits).
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {Object.values(LOOP_PRESETS).map((preset) => (
                <Button
                  key={preset.id}
                  variant="outline"
                  size="sm"
                  disabled={isPending}
                  onClick={() => handleLoadInstantPreset(preset.id)}
                  className="w-full justify-between text-xs h-auto py-2 px-3"
                >
                  <span className="truncate font-medium">{preset.label}</span>
                  <PlusCircle size={13} className="shrink-0 text-muted-foreground" />
                </Button>
              ))}
            </CardContent>
          </Card>
        </div>

        {/* Right Workspace: Compose Form OR Active Panel Battle Matrix */}
        <div className="lg:col-span-8 space-y-5">
          {isComposeMode || !selectedLoop ? (
            <Card className="border-border/90 shadow-xs">
              <CardHeader>
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <CardTitle className="flex items-center gap-2 text-lg">
                      <Sparkles size={18} className="text-primary" />
                      Map Multi-Round Interview Panel
                    </CardTitle>
                    <CardDescription className="mt-1 text-xs">
                      Costs 1 AI credit. Automatically parses interviewer personas and assigns distinct STAR stories with zero overlap.
                    </CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleGenerateLoop} className="space-y-4">
                  {initialApplications.length > 0 && (
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-muted-foreground">
                        Link Pipeline Application (Optional — injects JD &amp; Company Dossier)
                      </label>
                      <select
                        value={applicationId}
                        onChange={(e) => handleAppSelect(e.target.value)}
                        className="w-full h-9 rounded-md border border-input bg-background px-3 text-xs focus:outline-none focus:ring-2 focus:ring-ring"
                      >
                        <option value="">-- Standalone Panel (No Linked Application) --</option>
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
                        placeholder="e.g. Stripe, Linear, Anthropic"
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
                    <label className="text-xs font-medium">Loop Stage</label>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {LOOP_STAGES.map((st) => (
                        <button
                          key={st.value}
                          type="button"
                          onClick={() => setStageInput(st.value)}
                          className={`text-left p-2.5 rounded-lg border text-xs transition-all ${
                            stageInput === st.value
                              ? "border-primary bg-primary/10 text-foreground"
                              : "border-border hover:bg-muted/50 text-muted-foreground"
                          }`}
                        >
                          <div className="font-semibold text-foreground">{st.label}</div>
                          <div className="text-[10px] leading-tight mt-0.5 line-clamp-2">
                            {st.description}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="text-xs font-medium">
                        Paste Recruiter Schedule / Interviewer Panel (1 round per line)
                      </label>
                      <div className="flex items-center gap-1.5">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-6 px-2 text-[11px]"
                          onClick={() => handleFillPresetDraft("stripe_onsite")}
                        >
                          Sample: Stripe
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-6 px-2 text-[11px]"
                          onClick={() => handleFillPresetDraft("ai_founding")}
                        >
                          Sample: AI Startup
                        </Button>
                      </div>
                    </div>
                    <Textarea
                      value={scheduleInput}
                      onChange={(e) => setScheduleInput(e.target.value)}
                      rows={5}
                      placeholder={`10:00 AM - Alex Chen (Principal Engineer) - System Design & Scale (60m)\n11:15 AM - Priya Nair (Engineering Manager) - Execution & Incident Leadership (45m)\n1:00 PM - Jordan Lee (Product Manager) - Cross-Functional Tradeoffs (45m)\n2:00 PM - David Kim (VP of Engineering) - Technical Strategy & Bar Raiser (45m)`}
                      className="text-xs font-mono"
                    />
                    <p className="text-[11px] text-muted-foreground">
                      Leave blank to auto-scaffold a balanced 4-round Staff panel (Principal IC, EM, PM, VP).
                    </p>
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2">
                    {selectedLoop && (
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
                      <span>Generate Panel Strategy (1 Credit)</span>
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-5">
              {/* Executive Summary & Collision Status Banner */}
              <Card className="border-border/90 bg-gradient-to-br from-indigo-500/5 via-background to-purple-500/5">
                <CardHeader className="pb-3">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge className="bg-indigo-600 text-white hover:bg-indigo-600">
                          {selectedLoop.loopStage.replace(/_/g, " ")}
                        </Badge>
                        {collisionStoryIds.size === 0 ? (
                          <Badge
                            variant="outline"
                            className="border-emerald-500/40 text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 gap-1"
                          >
                            <CheckCircle2 size={11} /> Zero Story Collisions
                          </Badge>
                        ) : (
                          <Badge
                            variant="outline"
                            className="border-amber-500/40 text-amber-600 dark:text-amber-400 bg-amber-500/10 gap-1"
                          >
                            <AlertTriangle size={11} /> Story Overlap Detected — Swap Below
                          </Badge>
                        )}
                      </div>
                      <CardTitle className="text-xl pt-1">
                        {selectedLoop.company} — {selectedLoop.role}
                      </CardTitle>
                    </div>

                    <div className="flex items-center gap-2 print:hidden shrink-0">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => window.print()}
                        className="gap-1.5 text-xs"
                      >
                        <Printer size={14} /> Print Matrix
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={isPending}
                        onClick={() => handleDeleteLoop(selectedLoop.id)}
                        className="text-destructive hover:text-destructive hover:bg-destructive/10"
                      >
                        <Trash2 size={14} />
                      </Button>
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="space-y-4">
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    {selectedLoop.strategy.loopOverview}
                  </p>

                  <div className="p-3 rounded-lg border border-border/70 bg-background/70 text-xs flex items-start gap-2.5">
                    <Target size={15} className="text-indigo-500 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-semibold text-foreground">
                        Story Allocation Strategy:{" "}
                      </span>
                      <span className="text-muted-foreground">
                        {selectedLoop.strategy.storyDistributionNote}
                      </span>
                    </div>
                  </div>

                  {/* Themes & Readiness Progress */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                    <div className="flex flex-wrap gap-1.5">
                      {selectedLoop.strategy.panelThemes.map((theme, idx) => (
                        <Badge
                          key={idx}
                          variant="secondary"
                          className="text-[11px] font-normal py-1"
                        >
                          {theme}
                        </Badge>
                      ))}
                    </div>
                    <div className="text-xs font-mono text-muted-foreground shrink-0">
                      Prepped: {selectedLoop.completedRounds.length} /{" "}
                      {selectedLoop.strategy.rounds.length} Rounds
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Interviewer-by-Interviewer Battle Matrix */}
              <div className="space-y-4">
                {selectedLoop.strategy.rounds.map((round) => {
                  const isDone = selectedLoop.completedRounds.includes(round.id);
                  const hasCollision =
                    Boolean(round.assignedStoryId) &&
                    collisionStoryIds.has(round.assignedStoryId!);

                  return (
                    <Card
                      key={round.id}
                      className={`transition-all ${
                        isDone
                          ? "border-emerald-500/40 bg-emerald-500/[0.02]"
                          : hasCollision
                            ? "border-amber-500/50"
                            : "border-border/80"
                      }`}
                    >
                      <CardHeader className="pb-3">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="flex items-start gap-3">
                            <button
                              type="button"
                              onClick={() => handleToggleRound(selectedLoop.id, round.id)}
                              className="mt-0.5 text-muted-foreground hover:text-primary transition-colors print:hidden"
                              title={isDone ? "Mark as unprepped" : "Mark round prepped"}
                            >
                              {isDone ? (
                                <CheckCircle2 size={20} className="text-emerald-500" />
                              ) : (
                                <Circle size={20} />
                              )}
                            </button>
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <Badge variant="outline" className="font-mono text-[10px]">
                                  Round {round.roundOrder}
                                </Badge>
                                <span className="text-xs text-muted-foreground flex items-center gap-1">
                                  <Clock size={11} /> {round.durationMinutes}m
                                </span>
                                <Badge variant="secondary" className="text-[10px]">
                                  {round.focusCompetency.replace(/_/g, " ")}
                                </Badge>
                              </div>
                              <CardTitle className="text-base mt-1">
                                {round.roundTitle}
                              </CardTitle>
                              <CardDescription className="text-xs font-medium text-foreground/80">
                                {round.interviewerName} • {round.interviewerRole}
                              </CardDescription>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 print:hidden">
                            <Link href="/applications">
                              <Button variant="ghost" size="sm" className="h-7 text-xs gap-1">
                                <MessageSquare size={12} /> Debrief Later
                              </Button>
                            </Link>
                          </div>
                        </div>
                      </CardHeader>

                      <CardContent className="space-y-4">
                        {/* Pinned STAR Story & Manual Swap Selector */}
                        <div
                          className={`p-3.5 rounded-lg border ${
                            hasCollision
                              ? "border-amber-500/50 bg-amber-500/5"
                              : "border-purple-500/30 bg-purple-500/5"
                          }`}
                        >
                          <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 mb-2">
                            <div className="flex items-center gap-1.5 text-xs font-semibold text-purple-600 dark:text-purple-400">
                              <BookMarked size={14} />
                              <span>Assigned STAR Story: {round.assignedStoryTitle}</span>
                              {hasCollision && (
                                <Badge variant="destructive" className="text-[10px] ml-1">
                                  Duplicate Across Loop
                                </Badge>
                              )}
                            </div>

                            {initialStories.length > 0 && (
                              <select
                                value={round.assignedStoryId || "__NONE__"}
                                onChange={(e) =>
                                  handleReassignStory(selectedLoop.id, round.id, e.target.value)
                                }
                                className="h-7 rounded border border-input bg-background px-2 text-[11px] max-w-xs print:hidden"
                              >
                                <option value="__NONE__">Custom / Bespoke Story</option>
                                {initialStories.map((st) => (
                                  <option key={st.id} value={st.id}>
                                    {st.title} ({st.competency.replace(/_/g, " ")})
                                  </option>
                                ))}
                              </select>
                            )}
                          </div>
                          <p className="text-xs text-muted-foreground leading-relaxed">
                            <strong className="text-foreground">Why this angle:</strong>{" "}
                            {round.storySelectionReason}
                          </p>
                          <p className="text-xs text-muted-foreground leading-relaxed mt-1">
                            <strong className="text-foreground">60s Persona Framing:</strong>{" "}
                            {round.customPitchAngle}
                          </p>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                          {/* Evaluation Rubric */}
                          <div className="space-y-1.5">
                            <h4 className="font-semibold text-foreground uppercase tracking-wider text-[10px]">
                              Persona Evaluation Rubric
                            </h4>
                            <ul className="space-y-1.5 text-muted-foreground">
                              {round.evaluationRubric.map((item, i) => (
                                <li key={i} className="flex items-start gap-1.5">
                                  <span className="text-primary font-bold">•</span>
                                  <span>{item}</span>
                                </li>
                              ))}
                            </ul>
                          </div>

                          {/* Likely Probes */}
                          <div className="space-y-1.5">
                            <h4 className="font-semibold text-foreground uppercase tracking-wider text-[10px] flex items-center gap-1">
                              <HelpCircle size={11} /> Likely Follow-Up Probes
                            </h4>
                            <ul className="space-y-1.5 text-muted-foreground">
                              {round.likelyProbes.map((q, i) => (
                                <li key={i} className="italic">
                                  &ldquo;{q}&rdquo;
                                </li>
                              ))}
                            </ul>
                          </div>

                          {/* Smart Reverse Questions */}
                          <div className="space-y-1.5">
                            <h4 className="font-semibold text-foreground uppercase tracking-wider text-[10px]">
                              Questions to Ask {round.interviewerName.split(" ")[0]}
                            </h4>
                            <div className="space-y-1.5">
                              {round.reverseQuestions.map((rq, i) => {
                                const cKey = `${round.id}-rq-${i}`;
                                return (
                                  <div
                                    key={i}
                                    className="p-2 rounded bg-muted/50 border border-border/60 flex items-start justify-between gap-2"
                                  >
                                    <span className="text-foreground/90 leading-snug">{rq}</span>
                                    <button
                                      type="button"
                                      onClick={() => handleCopy(rq, cKey)}
                                      className="text-muted-foreground hover:text-foreground shrink-0 print:hidden"
                                      title="Copy reverse question"
                                    >
                                      {copiedKey === cKey ? (
                                        <Check size={12} className="text-emerald-500" />
                                      ) : (
                                        <Copy size={12} />
                                      )}
                                    </button>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        </div>

                        <Separator />

                        {/* Red-Flag Trap Callout */}
                        <div className="flex items-start gap-2 text-xs text-rose-600 dark:text-rose-400 bg-rose-500/5 border border-rose-500/20 rounded-md p-2.5">
                          <ShieldAlert size={14} className="shrink-0 mt-0.5" />
                          <div>
                            <span className="font-semibold">Red-Flag Trap: </span>
                            <span className="text-muted-foreground">{round.redFlagTrap}</span>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      <LowCreditsModal
        open={lowCreditsOpen}
        onOpenChange={setLowCreditsOpen}
        requiredCredits={1}
        currentBalance={creditBalance}
        actionName="Generate Interview Loop & Panel Strategy"
      />
    </div>
  );
}
