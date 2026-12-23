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
  ScrollText,
  Sparkles,
  PlusCircle,
  Copy,
  Check,
  Loader2,
  Trash2,
  Zap,
  ArrowLeft,
  ChevronRight,
  Globe,
  ExternalLink,
  MessageSquare,
  Code2,
  Flame,
  BatteryWarning,
  FileCode2,
  Compass,
} from "lucide-react";
import {
  OperatingManualItem,
  generateOperatingManualAction,
  loadPresetOperatingManualAction,
  toggleOperatingManualPublishAction,
  deleteOperatingManualAction,
} from "@/app/actions/manual";
import {
  MANUAL_PERSONA_TRACKS,
  ManualPersonaTrack,
  OPERATING_MANUAL_PRESETS,
} from "@/lib/ai/manual-generator";

interface OperatingManualClientProps {
  initialManuals: OperatingManualItem[];
  portfolioUsername: string | null;
  initialCreditBalance: number;
}

export function OperatingManualClient({
  initialManuals,
  portfolioUsername,
  initialCreditBalance,
}: OperatingManualClientProps) {
  const { toast } = useToast();
  const [isPending, startTransition] = useTransition();

  const [manuals, setManuals] = useState<OperatingManualItem[]>(initialManuals);
  const [selectedId, setSelectedId] = useState<string | null>(
    initialManuals[0]?.id || null
  );
  const [isComposeMode, setIsComposeMode] = useState<boolean>(
    initialManuals.length === 0
  );
  const [creditBalance, setCreditBalance] = useState<number>(initialCreditBalance);
  const [lowCreditsOpen, setLowCreditsOpen] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Composer inputs
  const [titleInput, setTitleInput] = useState("Working With Me — Operating Manual");
  const [personaTrack, setPersonaTrack] = useState<ManualPersonaTrack>("STAFF_IC");
  const [coreValuesInput, setCoreValuesInput] = useState("");

  const activeManual = useMemo(
    () => manuals.find((m) => m.id === selectedId) || manuals[0] || null,
    [manuals, selectedId]
  );

  const handleCopy = (text: string, key: string, label: string = "Copied Markdown README!") => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    toast({ title: label });
    setTimeout(() => setCopiedKey(null), 1500);
  };

  const handleGenerate = () => {
    startTransition(async () => {
      const res = await generateOperatingManualAction({
        title: titleInput,
        personaTrack,
        coreValues: coreValuesInput,
      });

      if (!res.success) {
        if (res.creditBalance !== undefined && res.creditBalance < 1) {
          setLowCreditsOpen(true);
        }
        toast({
          title: "Synthesis Failed",
          description: res.error || "Could not generate operating manual.",
          variant: "destructive",
        });
        return;
      }

      if (res.manual) {
        setManuals((prev) => [res.manual!, ...prev]);
        setSelectedId(res.manual.id);
        setIsComposeMode(false);
        if (res.creditBalance !== undefined) setCreditBalance(res.creditBalance);
        toast({
          title: "Operating Manual Synthesized",
          description: "Ready to review, export Markdown, or publish to your public link.",
        });
      }
    });
  };

  const handleLoadPreset = (presetId: string) => {
    startTransition(async () => {
      const res = await loadPresetOperatingManualAction(presetId);
      if (res.success && res.manual) {
        setManuals((prev) => [res.manual!, ...prev]);
        setSelectedId(res.manual.id);
        setIsComposeMode(false);
        toast({
          title: "Operating Manual Preset Loaded",
          description: res.manual.title,
        });
      } else {
        toast({
          title: "Preset Failed",
          description: res.error || "Could not load sample manual.",
          variant: "destructive",
        });
      }
    });
  };

  const handleTogglePublish = (id: string) => {
    startTransition(async () => {
      const res = await toggleOperatingManualPublishAction(id);
      if (res.success) {
        setManuals((prev) =>
          prev.map((m) =>
            m.id === id
              ? { ...m, isPublished: Boolean(res.isPublished) }
              : res.isPublished
              ? { ...m, isPublished: false }
              : m
          )
        );
        toast({
          title: res.isPublished
            ? "Published to Public Portfolio!"
            : "Unpublished from Portfolio",
          description:
            res.isPublished && portfolioUsername
              ? `Live on /p/${portfolioUsername}`
              : undefined,
        });
      }
    });
  };

  const handleDelete = (id: string) => {
    startTransition(async () => {
      const res = await deleteOperatingManualAction(id);
      if (res.success) {
        const remaining = manuals.filter((m) => m.id !== id);
        setManuals(remaining);
        if (selectedId === id) {
          setSelectedId(remaining[0]?.id || null);
          if (remaining.length === 0) setIsComposeMode(true);
        }
        toast({ title: "Operating manual deleted" });
      }
    });
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16">
      <LowCreditsModal
        open={lowCreditsOpen}
        onOpenChange={setLowCreditsOpen}
        actionName="Operating Manual Synthesis"
        requiredCredits={1}
        currentBalance={creditBalance}
      />

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border/60 pb-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400">
              <ScrollText size={19} />
            </div>
            <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
              Executive &ldquo;Work-With-Me&rdquo; Operating Manual
              <Badge
                variant="outline"
                className="text-xs bg-blue-500/10 text-blue-400 border-blue-500/25"
              >
                Phase 49
              </Badge>
            </h1>
          </div>
          <p className="text-sm text-muted-foreground">
            Create an authentic engineering README for Hiring Manager finals, Week-1 team onboarding, and your public portfolio.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link href="/brand">
            <Button variant="outline" size="sm" className="gap-1.5 text-xs h-9">
              <ArrowLeft size={14} />
              Brand Studio
            </Button>
          </Link>

          {portfolioUsername && (
            <Link href={`/p/${portfolioUsername}`} target="_blank">
              <Button variant="outline" size="sm" className="gap-1.5 text-xs h-9">
                <Globe size={14} className="text-emerald-400" />
                /p/{portfolioUsername}
                <ExternalLink size={12} />
              </Button>
            </Link>
          )}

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
            className="gap-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs h-9"
          >
            <PlusCircle size={14} />
            New Manual
          </Button>
        </div>
      </div>

      {/* Main Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Sidebar */}
        <div className="lg:col-span-4 space-y-4">
          <Card className="border-border/80 bg-card/60">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold flex items-center justify-between">
                <span>Saved Manuals ({manuals.length})</span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setIsComposeMode(true)}
                  className="h-7 px-2 text-xs text-blue-400"
                >
                  + Create
                </Button>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
              {manuals.length === 0 ? (
                <p className="text-xs text-muted-foreground py-4 text-center">
                  No manuals created yet. Synthesize your charter or load a Staff/EM template below.
                </p>
              ) : (
                manuals.map((item) => {
                  const isSelected = !isComposeMode && activeManual?.id === item.id;
                  return (
                    <div
                      key={item.id}
                      onClick={() => {
                        setSelectedId(item.id);
                        setIsComposeMode(false);
                      }}
                      className={`group p-3 rounded-lg border cursor-pointer transition-all ${
                        isSelected
                          ? "border-blue-500/50 bg-blue-500/10"
                          : "border-border/60 bg-background/40 hover:border-border"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-medium truncate">{item.title}</p>
                          <p className="text-[11px] text-muted-foreground truncate">
                            {item.personaTrack.replace(/_/g, " ")}
                          </p>
                        </div>
                        {item.isPublished && (
                          <Badge
                            variant="outline"
                            className="text-[10px] shrink-0 bg-emerald-500/15 text-emerald-400 border-emerald-500/30"
                          >
                            Live
                          </Badge>
                        )}
                      </div>
                      <div className="mt-2 flex items-center justify-between text-[11px] text-muted-foreground">
                        <span>{new Date(item.updatedAt).toLocaleDateString()}</span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDelete(item.id);
                          }}
                          className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-destructive transition-opacity"
                          title="Delete manual"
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

          {/* 0-Credit Presets */}
          <Card className="border-border/80 bg-card/60">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold flex items-center gap-1.5">
                <Sparkles size={14} className="text-amber-400" />
                Staff &amp; EM Benchmark READMEs (0 Credits)
              </CardTitle>
              <CardDescription className="text-xs">
                Inspect leadership charters used by Principal ICs and EMs.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {Object.values(OPERATING_MANUAL_PRESETS).map((preset) => (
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

        {/* Right Workspace */}
        <div className="lg:col-span-8 space-y-6">
          {isComposeMode || !activeManual ? (
            <Card className="border-border/80 bg-card/70">
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <CardTitle className="text-lg">
                      Author Your &ldquo;Work-With-Me&rdquo; Manual
                    </CardTitle>
                    <CardDescription className="text-xs mt-1">
                      Fuses your CareerPilot profile headline and STAR leadership stories into a candid collaboration charter (1 Credit).
                    </CardDescription>
                  </div>
                  {activeManual && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setIsComposeMode(false)}
                      className="text-xs"
                    >
                      View Saved Manual
                    </Button>
                  )}
                </div>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-muted-foreground">
                    Document Title
                  </label>
                  <Input
                    value={titleInput}
                    onChange={(e) => setTitleInput(e.target.value)}
                    placeholder="e.g. Working With Me — Staff Platform Engineer"
                  />
                </div>

                {/* Track Selector */}
                <div className="space-y-2">
                  <label className="text-xs font-medium text-muted-foreground">
                    Leadership &amp; Collaboration Track
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {MANUAL_PERSONA_TRACKS.map((track) => (
                      <button
                        key={track.value}
                        type="button"
                        onClick={() => setPersonaTrack(track.value)}
                        className={`p-3 rounded-lg border text-left transition-all ${
                          personaTrack === track.value
                            ? "border-blue-500/60 bg-blue-500/10"
                            : "border-border/60 bg-background/40 hover:border-border"
                        }`}
                      >
                        <div className="text-xs font-semibold">{track.label}</div>
                        <div className="text-[11px] text-muted-foreground mt-0.5">
                          {track.cue}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-muted-foreground">
                    Non-Negotiable Habits, Pet Peeves &amp; Focus Style (Optional)
                  </label>
                  <Textarea
                    rows={4}
                    value={coreValuesInput}
                    onChange={(e) => setCoreValuesInput(e.target.value)}
                    placeholder="e.g. Prefer written RFC pre-reads before architecture meetings; morning deep-work block 9-12; hate passive-aggressive PR comments..."
                  />
                </div>

                <div className="flex items-center justify-between pt-2">
                  <p className="text-xs text-muted-foreground">
                    Outputs structured norms + 1-click Notion/GitHub README Markdown.
                  </p>
                  <Button
                    onClick={handleGenerate}
                    disabled={isPending}
                    className="gap-2 bg-blue-600 hover:bg-blue-700 text-white"
                  >
                    {isPending ? (
                      <Loader2 size={15} className="animate-spin" />
                    ) : (
                      <Sparkles size={15} />
                    )}
                    Generate Manual (1 Credit)
                  </Button>
                </div>
              </CardContent>
            </Card>
          ) : (
            <>
              {/* Header Banner */}
              <Card className="border-border/80 bg-card/70">
                <CardContent className="p-5 space-y-4">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="outline" className="text-xs">
                          {activeManual.personaTrack.replace(/_/g, " ")}
                        </Badge>
                        {activeManual.isPublished && (
                          <Badge className="bg-emerald-600 text-white text-xs">
                            Live on /p/{portfolioUsername || "portfolio"}
                          </Badge>
                        )}
                      </div>
                      <h2 className="text-lg font-bold">{activeManual.title}</h2>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <Button
                        variant={activeManual.isPublished ? "outline" : "default"}
                        size="sm"
                        disabled={isPending}
                        onClick={() => handleTogglePublish(activeManual.id)}
                        className="gap-1.5 text-xs h-8"
                      >
                        <Globe size={13} />
                        {activeManual.isPublished ? "Unpublish" : "Publish to Portfolio"}
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() =>
                          handleCopy(activeManual.manual.markdownExport, "md-top")
                        }
                        className="gap-1.5 text-xs h-8"
                      >
                        {copiedKey === "md-top" ? (
                          <Check size={13} className="text-emerald-400" />
                        ) : (
                          <Copy size={13} />
                        )}
                        Copy README.md
                      </Button>
                    </div>
                  </div>

                  <div className="p-3.5 rounded-lg bg-muted/40 border border-border/60 text-xs leading-relaxed">
                    <strong className="text-blue-400">TL;DR: </strong>
                    {activeManual.manual.tldrSummary}
                  </div>
                </CardContent>
              </Card>

              <Tabs defaultValue="norms" className="space-y-4">
                <TabsList>
                  <TabsTrigger value="norms">Comms &amp; Beliefs</TabsTrigger>
                  <TabsTrigger value="craft">RFC Bar &amp; Energy Map</TabsTrigger>
                  <TabsTrigger value="markdown">Markdown Export</TabsTrigger>
                </TabsList>

                {/* Tab 1: Beliefs + Comms + Conflict */}
                <TabsContent value="norms" className="space-y-4">
                  <Card className="border-border/80 bg-card/60">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm font-semibold flex items-center gap-1.5">
                        <Compass size={15} className="text-blue-400" />
                        Core Engineering Beliefs
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-2">
                      {activeManual.manual.coreBeliefs.map((belief, i) => (
                        <div key={i} className="flex items-start gap-2 text-xs">
                          <Check size={13} className="text-blue-400 shrink-0 mt-0.5" />
                          <span>{belief}</span>
                        </div>
                      ))}
                    </CardContent>
                  </Card>

                  <Card className="border-border/80 bg-card/60">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm font-semibold flex items-center gap-1.5">
                        <MessageSquare size={15} className="text-sky-400" />
                        Communication &amp; Focus Protocols
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                      <div className="p-3 rounded-lg bg-background/50 border border-border/60">
                        <p className="font-semibold text-rose-400 mb-1">Urgent / Escalations</p>
                        <p className="text-muted-foreground">
                          {activeManual.manual.communicationProtocols.urgentChannel}
                        </p>
                      </div>
                      <div className="p-3 rounded-lg bg-background/50 border border-border/60">
                        <p className="font-semibold text-sky-400 mb-1">Async Default</p>
                        <p className="text-muted-foreground">
                          {activeManual.manual.communicationProtocols.asyncDefault}
                        </p>
                      </div>
                      <div className="p-3 rounded-lg bg-background/50 border border-border/60">
                        <p className="font-semibold text-amber-400 mb-1">Protected Focus Hours</p>
                        <p className="text-muted-foreground">
                          {activeManual.manual.communicationProtocols.deepWorkHours}
                        </p>
                      </div>
                      <div className="p-3 rounded-lg bg-background/50 border border-border/60">
                        <p className="font-semibold text-emerald-400 mb-1">Disagreement Tie-Breaker</p>
                        <p className="text-muted-foreground">
                          {activeManual.manual.communicationProtocols.decisionEscalation}
                        </p>
                      </div>
                    </CardContent>
                  </Card>

                  <Card className="border-border/80 bg-card/60">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm font-semibold">
                        Feedback &amp; Healthy Conflict Norms
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-2">
                      {activeManual.manual.feedbackAndConflictNorms.map((norm, i) => (
                        <div key={i} className="flex items-start gap-2 text-xs text-muted-foreground">
                          <Check size={13} className="text-emerald-400 shrink-0 mt-0.5" />
                          <span>{norm}</span>
                        </div>
                      ))}
                    </CardContent>
                  </Card>
                </TabsContent>

                {/* Tab 2: RFC / Code Review Bar + Energy + First 30 Days */}
                <TabsContent value="craft" className="space-y-4">
                  <Card className="border-border/80 bg-card/60">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm font-semibold flex items-center gap-1.5">
                        <Code2 size={15} className="text-indigo-400" />
                        Code Review &amp; Architecture RFC Standards
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-2.5 text-xs">
                      <p>
                        <strong>Review SLA:</strong>{" "}
                        <span className="text-muted-foreground">
                          {activeManual.manual.codeReviewAndRfcBar.reviewSpeedTarget}
                        </span>
                      </p>
                      <p>
                        <strong>Nitpick Policy:</strong>{" "}
                        <span className="text-muted-foreground">
                          {activeManual.manual.codeReviewAndRfcBar.nitpickPolicy}
                        </span>
                      </p>
                      <p>
                        <strong>RFC Expectation:</strong>{" "}
                        <span className="text-muted-foreground">
                          {activeManual.manual.codeReviewAndRfcBar.rfcExpectation}
                        </span>
                      </p>
                    </CardContent>
                  </Card>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <Card className="border-border/80 bg-card/60">
                      <CardHeader className="pb-2">
                        <CardTitle className="text-sm font-semibold flex items-center gap-1.5 text-emerald-400">
                          <Flame size={14} />
                          What Gives Me Energy
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-2 text-xs">
                        {activeManual.manual.whatEnergizesMe.map((item, i) => (
                          <p key={i} className="text-muted-foreground">
                            • {item}
                          </p>
                        ))}
                      </CardContent>
                    </Card>

                    <Card className="border-border/80 bg-card/60">
                      <CardHeader className="pb-2">
                        <CardTitle className="text-sm font-semibold flex items-center gap-1.5 text-amber-400">
                          <BatteryWarning size={14} />
                          What Drains Momentum
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-2 text-xs">
                        {activeManual.manual.whatDrainsMe.map((item, i) => (
                          <p key={i} className="text-muted-foreground">
                            • {item}
                          </p>
                        ))}
                      </CardContent>
                    </Card>
                  </div>

                  <Card className="border-blue-500/20 bg-blue-500/5">
                    <CardHeader className="pb-1">
                      <CardTitle className="text-sm font-semibold">
                        How to Best Partner With Me in My First 30 Days
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="text-xs text-muted-foreground leading-relaxed">
                      {activeManual.manual.first30DaysPartnerGuide}
                    </CardContent>
                  </Card>
                </TabsContent>

                {/* Tab 3: Markdown Export */}
                <TabsContent value="markdown">
                  <Card className="border-border/80 bg-card/60">
                    <CardHeader className="pb-2">
                      <div className="flex items-center justify-between gap-2">
                        <CardTitle className="text-sm font-semibold flex items-center gap-1.5">
                          <FileCode2 size={15} className="text-blue-400" />
                          GitHub / Notion Ready Markdown
                        </CardTitle>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() =>
                            handleCopy(activeManual.manual.markdownExport, "md-body")
                          }
                          className="h-8 gap-1.5 text-xs"
                        >
                          {copiedKey === "md-body" ? (
                            <Check size={13} className="text-emerald-400" />
                          ) : (
                            <Copy size={13} />
                          )}
                          Copy Full Markdown
                        </Button>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <pre className="p-4 rounded-lg bg-background/80 border border-border/60 text-xs font-mono whitespace-pre-wrap overflow-x-auto leading-relaxed">
                        {activeManual.manual.markdownExport}
                      </pre>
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
