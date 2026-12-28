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
  PenTool,
  Sparkles,
  PlusCircle,
  Copy,
  Check,
  Loader2,
  Trash2,
  Zap,
  ArrowLeft,
  ChevronRight,
  Layers,
  MessageSquare,
  FileText,
  Wand2,
} from "lucide-react";
import {
  TechnicalPostDraftItem,
  ContentSeedSourceOption,
  generateTechnicalPostAction,
  loadPresetTechnicalPostAction,
  deleteTechnicalPostDraftAction,
} from "@/app/actions/content";
import {
  CONTENT_POST_PRESETS,
  POST_CONTENT_ANGLES,
  PostAudienceBar,
  PostContentAngle,
} from "@/lib/ai/content-generator";

interface ContentStudioClientProps {
  initialDrafts: TechnicalPostDraftItem[];
  seedSources: ContentSeedSourceOption[];
  portfolioUrl: string | null;
  initialCreditBalance: number;
}

export function ContentStudioClient({
  initialDrafts,
  seedSources,
  portfolioUrl,
  initialCreditBalance,
}: ContentStudioClientProps) {
  const { toast } = useToast();
  const [isPending, startTransition] = useTransition();

  const [drafts, setDrafts] = useState<TechnicalPostDraftItem[]>(initialDrafts);
  const [selectedId, setSelectedId] = useState<string | null>(
    initialDrafts[0]?.id || null
  );
  const [isComposeMode, setIsComposeMode] = useState<boolean>(
    initialDrafts.length === 0
  );
  const [creditBalance, setCreditBalance] = useState<number>(initialCreditBalance);
  const [lowCreditsOpen, setLowCreditsOpen] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Composer inputs
  const [title, setTitle] = useState("");
  const [angle, setAngle] = useState<PostContentAngle>("ARCHITECTURE_TRADEOFF");
  const [audienceBar, setAudienceBar] =
    useState<PostAudienceBar>("CTOS_AND_FOUNDERS");
  const [sourceNotes, setSourceNotes] = useState("");

  const activeDraft = useMemo(
    () => drafts.find((d) => d.id === selectedId) || drafts[0] || null,
    [drafts, selectedId]
  );

  const handleImportSeed = (seedId: string) => {
    const found = seedSources.find((s) => s.id === seedId);
    if (!found) return;
    setTitle(found.title);
    setSourceNotes(found.notes);
    toast({
      title: `Imported ${found.sourceType === "CASE_STUDY" ? "Case Study" : "STAR Story"}`,
      description: `Populated "${found.title}" — select angle & generate!`,
    });
  };

  const handleCopy = (text: string, key: string, label: string = "Copied to clipboard") => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    toast({ title: label });
    setTimeout(() => setCopiedKey(null), 1500);
  };

  const handleGenerate = () => {
    if (title.trim().length < 3 || sourceNotes.trim().length < 25) {
      toast({
        title: "Missing source details",
        description: "Provide a crisp topic title and at least 25 characters of real engineering notes.",
        variant: "destructive",
      });
      return;
    }

    startTransition(async () => {
      const res = await generateTechnicalPostAction({
        title,
        angle,
        sourceNotes,
        audienceBar,
      });

      if (!res.success) {
        if (res.creditBalance !== undefined && res.creditBalance < 1) {
          setLowCreditsOpen(true);
        }
        toast({
          title: "Generation Failed",
          description: res.error || "Could not synthesize post bundle.",
          variant: "destructive",
        });
        return;
      }

      if (res.draft) {
        setDrafts((prev) => [res.draft!, ...prev]);
        setSelectedId(res.draft.id);
        setIsComposeMode(false);
        if (res.creditBalance !== undefined) setCreditBalance(res.creditBalance);
        toast({
          title: `Inbound Signal: ${res.draft.bundle.inboundSignalScore}/100`,
          description: "LinkedIn breakdown, X thread & Substack outline ready.",
        });
      }
    });
  };

  const handleLoadPreset = (presetId: string) => {
    startTransition(async () => {
      const res = await loadPresetTechnicalPostAction(presetId);
      if (res.success && res.draft) {
        setDrafts((prev) => [res.draft!, ...prev]);
        setSelectedId(res.draft.id);
        setIsComposeMode(false);
        toast({
          title: "Benchmark Post Loaded",
          description: res.draft.title,
        });
      } else {
        toast({
          title: "Preset Failed",
          description: res.error || "Could not load preset post.",
          variant: "destructive",
        });
      }
    });
  };

  const handleDelete = (id: string) => {
    startTransition(async () => {
      const res = await deleteTechnicalPostDraftAction(id);
      if (res.success) {
        const remaining = drafts.filter((d) => d.id !== id);
        setDrafts(remaining);
        if (selectedId === id) {
          setSelectedId(remaining[0]?.id || null);
          if (remaining.length === 0) setIsComposeMode(true);
        }
        toast({ title: "Post draft deleted" });
      }
    });
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16">
      <LowCreditsModal
        open={lowCreditsOpen}
        onOpenChange={setLowCreditsOpen}
        actionName="Inbound Engineering Post Bundle"
        requiredCredits={1}
        currentBalance={creditBalance}
      />

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border/60 pb-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-sky-500/10 border border-sky-500/20 flex items-center justify-center text-sky-400">
              <PenTool size={19} />
            </div>
            <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
              Inbound Engineering Post &amp; Thread Studio
              <Badge
                variant="outline"
                className="text-xs bg-sky-500/10 text-sky-400 border-sky-500/25"
              >
                Phase 54
              </Badge>
            </h1>
          </div>
          <p className="text-sm text-muted-foreground">
            Turn shipped Case Studies &amp; production scars into high-signal LinkedIn breakdowns, X threads &amp; blog outlines that attract inbound founder DMs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link href="/brand">
            <Button variant="outline" size="sm" className="gap-1.5 text-xs h-9">
              <ArrowLeft size={14} />
              Brand Studio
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
            className="gap-1.5 bg-sky-600 hover:bg-sky-700 text-white text-xs h-9"
          >
            <PlusCircle size={14} />
            New Post Bundle
          </Button>
        </div>
      </div>

      {/* Main Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column */}
        <div className="lg:col-span-4 space-y-4">
          <Card className="border-border/80 bg-card/60">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold flex items-center justify-between">
                <span>Saved Drafts ({drafts.length})</span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setIsComposeMode(true)}
                  className="h-7 px-2 text-xs text-sky-400"
                >
                  + Create
                </Button>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
              {drafts.length === 0 ? (
                <p className="text-xs text-muted-foreground py-4 text-center">
                  No engineering posts created yet. Import a Case Study or load a preset below.
                </p>
              ) : (
                drafts.map((item) => {
                  const isSelected = !isComposeMode && activeDraft?.id === item.id;
                  return (
                    <div
                      key={item.id}
                      onClick={() => {
                        setSelectedId(item.id);
                        setIsComposeMode(false);
                      }}
                      className={`group p-3 rounded-lg border cursor-pointer transition-all ${
                        isSelected
                          ? "border-sky-500/50 bg-sky-500/10"
                          : "border-border/60 bg-background/40 hover:border-border"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-medium truncate">{item.title}</p>
                          <p className="text-[11px] text-muted-foreground truncate">
                            {item.angle.replace(/_/g, " ")}
                          </p>
                        </div>
                        <Badge
                          variant="outline"
                          className="text-[11px] font-mono shrink-0 bg-emerald-500/10 text-emerald-400 border-emerald-500/25"
                        >
                          {item.bundle.inboundSignalScore}/100
                        </Badge>
                      </div>
                      <div className="mt-2 flex items-center justify-between text-[11px] text-muted-foreground">
                        <span>{item.audienceBar.replace(/_/g, " ")}</span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDelete(item.id);
                          }}
                          className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-destructive transition-opacity"
                          title="Delete draft"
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
                Zero-Fluff Builder Examples (0 Credits)
              </CardTitle>
              <CardDescription className="text-xs">
                Inspect real tradeoff posts that attract CTO &amp; Staff peer engagement.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {Object.values(CONTENT_POST_PRESETS).map((preset) => (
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
          {isComposeMode || !activeDraft ? (
            <Card className="border-border/80 bg-card/70">
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <CardTitle className="text-lg">
                      Synthesize Multi-Channel Technical Proof Posts
                    </CardTitle>
                    <CardDescription className="text-xs mt-1">
                      Outputs an authentic LinkedIn breakdown, 5-part X thread, and Substack/Dev.to outline (1 Credit).
                    </CardDescription>
                  </div>
                  {activeDraft && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setIsComposeMode(false)}
                      className="text-xs"
                    >
                      View Last Draft
                    </Button>
                  )}
                </div>
              </CardHeader>
              <CardContent className="space-y-5">
                {seedSources.length > 0 && (
                  <div className="p-3 rounded-lg bg-muted/40 border border-border/60 space-y-2">
                    <label className="text-xs font-medium flex items-center gap-1.5 text-muted-foreground">
                      <Layers size={13} className="text-sky-400" />
                      Quick-Import from Your Case Studies or STAR Story Bank
                    </label>
                    <select
                      onChange={(e) => handleImportSeed(e.target.value)}
                      defaultValue=""
                      className="w-full h-9 rounded-md border border-input bg-background px-3 text-xs"
                    >
                      <option value="">-- Pick a saved project/story or write manually --</option>
                      {seedSources.map((s) => (
                        <option key={s.id} value={s.id}>
                          [{s.sourceType === "CASE_STUDY" ? "Case Study" : "STAR Story"}] {s.title}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-muted-foreground">
                      Post Topic / Working Title
                    </label>
                    <Input
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="e.g. Replacing Distributed Locks with SKIP LOCKED"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-muted-foreground">
                      Target Reader Bar
                    </label>
                    <select
                      value={audienceBar}
                      onChange={(e) => setAudienceBar(e.target.value as PostAudienceBar)}
                      className="w-full h-9 rounded-md border border-input bg-background px-3 text-xs"
                    >
                      <option value="CTOS_AND_FOUNDERS">Startup CTOs &amp; Founders</option>
                      <option value="STAFF_PEERS">Staff &amp; Principal Engineering Peers</option>
                      <option value="AI_ENGINEERS">AI / LLM Infrastructure Teams</option>
                    </select>
                  </div>
                </div>

                {/* Angle Selector */}
                <div className="space-y-2">
                  <label className="text-xs font-medium text-muted-foreground">
                    Narrative Angle
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {POST_CONTENT_ANGLES.map((a) => (
                      <button
                        key={a.value}
                        type="button"
                        onClick={() => setAngle(a.value)}
                        className={`p-3 rounded-lg border text-left transition-all ${
                          angle === a.value
                            ? "border-sky-500/60 bg-sky-500/10"
                            : "border-border/60 bg-background/40 hover:border-border"
                        }`}
                      >
                        <div className="text-xs font-semibold">{a.label}</div>
                        <div className="text-[11px] text-muted-foreground mt-0.5">
                          {a.cue}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-muted-foreground">
                    Raw Engineering Notes, Metrics &amp; Tradeoffs
                  </label>
                  <Textarea
                    rows={6}
                    value={sourceNotes}
                    onChange={(e) => setSourceNotes(e.target.value)}
                    placeholder="What problem broke, what metrics changed (e.g. p99 latency -58%), and which alternative you rejected..."
                    className="text-xs leading-relaxed"
                  />
                </div>

                <div className="flex items-center justify-between pt-2">
                  <span className="text-xs text-muted-foreground">
                    {portfolioUrl
                      ? `Will cross-link ${portfolioUrl} in the 1st comment`
                      : "Links your Case Study inside the first comment"}
                  </span>
                  <Button
                    onClick={handleGenerate}
                    disabled={isPending}
                    className="gap-2 bg-sky-600 hover:bg-sky-700 text-white"
                  >
                    {isPending ? (
                      <Loader2 size={15} className="animate-spin" />
                    ) : (
                      <Wand2 size={15} />
                    )}
                    Generate Post Bundle (1 Credit)
                  </Button>
                </div>
              </CardContent>
            </Card>
          ) : (
            <>
              {/* Score Banner */}
              <Card className="border-border/80 bg-card/70">
                <CardContent className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="outline" className="text-xs">
                        {activeDraft.angle.replace(/_/g, " ")}
                      </Badge>
                      <Badge variant="secondary" className="text-xs">
                        {activeDraft.audienceBar.replace(/_/g, " ")}
                      </Badge>
                    </div>
                    <h2 className="text-lg font-bold">{activeDraft.title}</h2>
                    <p className="text-xs text-muted-foreground">
                      {activeDraft.bundle.hookCritique}
                    </p>
                  </div>

                  <div className="px-4 py-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-400 text-center shrink-0">
                    <div className="text-2xl font-bold font-mono">
                      {activeDraft.bundle.inboundSignalScore}/100
                    </div>
                    <div className="text-[10px] uppercase tracking-wider font-semibold">
                      Inbound Signal
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Tabs defaultValue="linkedin" className="space-y-4">
                <TabsList>
                  <TabsTrigger value="linkedin">LinkedIn Breakdown</TabsTrigger>
                  <TabsTrigger value="x-thread">
                    X / Twitter Thread ({activeDraft.bundle.xThreadTweets.length})
                  </TabsTrigger>
                  <TabsTrigger value="blog">Blog / Substack Outline</TabsTrigger>
                </TabsList>

                {/* Tab 1: LinkedIn + First Comment */}
                <TabsContent value="linkedin" className="space-y-4">
                  <Card className="border-border/80 bg-card/60">
                    <CardHeader className="pb-2">
                      <div className="flex items-center justify-between gap-2">
                        <CardTitle className="text-sm font-semibold">
                          LinkedIn Post Body (Zero-Cliché Builder Format)
                        </CardTitle>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() =>
                            handleCopy(
                              activeDraft.bundle.linkedinPost,
                              "li-body",
                              "LinkedIn post copied!"
                            )
                          }
                          className="h-8 gap-1.5 text-xs"
                        >
                          {copiedKey === "li-body" ? (
                            <Check size={13} className="text-emerald-400" />
                          ) : (
                            <Copy size={13} />
                          )}
                          Copy Post
                        </Button>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="p-4 rounded-lg bg-background/70 border border-border/60 text-sm whitespace-pre-wrap leading-relaxed">
                        {activeDraft.bundle.linkedinPost}
                      </div>
                    </CardContent>
                  </Card>

                  <Card className="border-border/80 bg-card/60">
                    <CardHeader className="pb-2">
                      <div className="flex items-center justify-between gap-2">
                        <CardTitle className="text-sm font-semibold flex items-center gap-1.5">
                          <MessageSquare size={14} className="text-sky-400" />
                          Suggested First Comment (Algorithm-Safe Portfolio Link)
                        </CardTitle>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            handleCopy(
                              activeDraft.bundle.linkedinFirstComment,
                              "li-comment",
                              "First comment copied!"
                            )
                          }
                          className="h-7 px-2 text-xs gap-1"
                        >
                          {copiedKey === "li-comment" ? (
                            <Check size={12} className="text-emerald-400" />
                          ) : (
                            <Copy size={12} />
                          )}
                          Copy
                        </Button>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="p-3 rounded-lg bg-background/50 border border-border/60 text-xs font-mono">
                        {activeDraft.bundle.linkedinFirstComment}
                      </div>
                    </CardContent>
                  </Card>
                </TabsContent>

                {/* Tab 2: X Thread */}
                <TabsContent value="x-thread" className="space-y-3">
                  <Card className="border-border/80 bg-card/60">
                    <CardHeader className="pb-2">
                      <div className="flex items-center justify-between gap-2">
                        <CardTitle className="text-sm font-semibold">
                          5-Part Engineering Thread
                        </CardTitle>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() =>
                            handleCopy(
                              activeDraft.bundle.xThreadTweets.join("\n\n---\n\n"),
                              "x-all",
                              "Full X thread copied!"
                            )
                          }
                          className="h-8 gap-1.5 text-xs"
                        >
                          {copiedKey === "x-all" ? (
                            <Check size={13} className="text-emerald-400" />
                          ) : (
                            <Copy size={13} />
                          )}
                          Copy Thread
                        </Button>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-2.5">
                      {activeDraft.bundle.xThreadTweets.map((tw, idx) => (
                        <div
                          key={idx}
                          className="p-3 rounded-lg bg-background/60 border border-border/60 text-xs leading-relaxed flex items-start justify-between gap-3"
                        >
                          <span>{tw}</span>
                          <button
                            type="button"
                            onClick={() => handleCopy(tw, `tw-${idx}`, "Tweet copied")}
                            className="text-muted-foreground hover:text-foreground shrink-0"
                            title="Copy tweet"
                          >
                            {copiedKey === `tw-${idx}` ? (
                              <Check size={13} className="text-emerald-400" />
                            ) : (
                              <Copy size={13} />
                            )}
                          </button>
                        </div>
                      ))}
                    </CardContent>
                  </Card>
                </TabsContent>

                {/* Tab 3: Substack / Blog Outline */}
                <TabsContent value="blog" className="space-y-4">
                  <Card className="border-border/80 bg-card/60">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm font-semibold flex items-center gap-1.5">
                        <FileText size={14} className="text-sky-400" />
                        High-CTR Technical Article Titles &amp; Outline
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4 text-xs">
                      <div className="space-y-1.5">
                        <p className="font-semibold text-muted-foreground uppercase text-[11px]">
                          Title Options
                        </p>
                        {activeDraft.bundle.blogPostTitles.map((bt, idx) => (
                          <div
                            key={idx}
                            className="p-2.5 rounded-md bg-background/50 border border-border/60 font-medium"
                          >
                            {bt}
                          </div>
                        ))}
                      </div>

                      <div className="space-y-1.5">
                        <p className="font-semibold text-muted-foreground uppercase text-[11px]">
                          Recommended Sections
                        </p>
                        {activeDraft.bundle.blogOutlineSections.map((sec, idx) => (
                          <div
                            key={idx}
                            className="p-2.5 rounded-md bg-background/40 border border-border/50 text-muted-foreground"
                          >
                            {sec}
                          </div>
                        ))}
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
