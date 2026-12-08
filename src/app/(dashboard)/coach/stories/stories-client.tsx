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
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import { LowCreditsModal } from "@/components/credits/low-credits-modal";
import {
  BookMarked,
  Sparkles,
  PlusCircle,
  CheckCircle2,
  AlertCircle,
  Copy,
  Check,
  Loader2,
  Zap,
  Mic,
  HelpCircle,
  Award,
  Trash2,
  Search,
  Bookmark,
  ChevronRight,
  Target,
} from "lucide-react";
import {
  BehavioralStoryItem,
  createOrPolishStoryAction,
  seedDemoStoriesAction,
  deleteBehavioralStoryAction,
  getStoryBankOverviewAction,
} from "@/app/actions/stories";
import {
  STORY_COMPETENCIES,
  STORY_PRESETS,
  StoryCompetency,
} from "@/lib/ai/story-generator";

interface StoriesClientProps {
  initialStories: BehavioralStoryItem[];
  initialCreditBalance: number;
}

export function StoriesClient({
  initialStories,
  initialCreditBalance,
}: StoriesClientProps) {
  const { toast } = useToast();
  const [isPending, startTransition] = useTransition();

  const [stories, setStories] = useState<BehavioralStoryItem[]>(initialStories);
  const [selectedId, setSelectedId] = useState<string | null>(initialStories[0]?.id || null);
  const [isComposeMode, setIsComposeMode] = useState<boolean>(initialStories.length === 0);
  const [editingStoryId, setEditingStoryId] = useState<string | undefined>(undefined);
  const [creditBalance, setCreditBalance] = useState<number>(initialCreditBalance);
  const [lowCreditsOpen, setLowCreditsOpen] = useState(false);

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [competencyFilter, setCompetencyFilter] = useState<string>("ALL");

  // Compose Inputs
  const [titleInput, setTitleInput] = useState("");
  const [competencyInput, setCompetencyInput] = useState<StoryCompetency>("CONFLICT_INFLUENCE");
  const [companyContextInput, setCompanyContextInput] = useState("");
  const [rawDraftInput, setRawDraftInput] = useState("");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const selectedStory = useMemo(
    () => stories.find((s) => s.id === selectedId) || stories[0] || null,
    [stories, selectedId]
  );

  // Compute live coverage across 7 competencies
  const coverageMap = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const c of STORY_COMPETENCIES) counts[c.value] = 0;
    for (const s of stories) {
      if (s.competency in counts) counts[s.competency]++;
    }
    return counts;
  }, [stories]);

  const coveredCount = useMemo(
    () => Object.values(coverageMap).filter((n) => n > 0).length,
    [coverageMap]
  );

  const filteredStories = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return stories.filter((s) => {
      if (competencyFilter !== "ALL" && s.competency !== competencyFilter) return false;
      if (!q) return true;
      return (
        s.title.toLowerCase().includes(q) ||
        (s.companyContext || "").toLowerCase().includes(q) ||
        (s.quantifiedMetric || "").toLowerCase().includes(q) ||
        s.action.toLowerCase().includes(q)
      );
    });
  }, [stories, searchQuery, competencyFilter]);

  const handleOpenNewComposer = (presetCompetency?: StoryCompetency) => {
    setEditingStoryId(undefined);
    setTitleInput("");
    setCompetencyInput(presetCompetency || "OWNERSHIP");
    setCompanyContextInput("");
    setRawDraftInput("");
    setIsComposeMode(true);
  };

  const handleRePolishStory = (story: BehavioralStoryItem) => {
    setEditingStoryId(story.id);
    setTitleInput(story.title);
    setCompetencyInput((story.competency as StoryCompetency) || "OWNERSHIP");
    setCompanyContextInput(story.companyContext || "");
    setRawDraftInput(story.rawDraft || `${story.situation} ${story.action} ${story.result}`);
    setIsComposeMode(true);
  };

  const handleLoadPreset = (key: string) => {
    const match = STORY_PRESETS.find((p) => p.key === key);
    if (match) {
      setEditingStoryId(undefined);
      setTitleInput(match.polished.title);
      setCompetencyInput(match.polished.competency);
      setCompanyContextInput(match.polished.companyContext);
      setRawDraftInput(match.rawDraft);
      toast({
        title: `Loaded ${match.polished.competency.replace("_", " ")} Draft`,
        description: "Click 'Polish to Staff STAR' to run live synthesis.",
      });
    }
  };

  const handlePolishSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rawDraftInput.trim() || rawDraftInput.trim().length < 15) {
      toast({
        title: "More Detail Needed",
        description: "Write at least a couple sentences describing what happened and what you built/did.",
        variant: "destructive",
      });
      return;
    }

    if (creditBalance < 1) {
      setLowCreditsOpen(true);
      return;
    }

    startTransition(async () => {
      const res = await createOrPolishStoryAction({
        id: editingStoryId,
        title: titleInput,
        competency: competencyInput,
        companyContext: companyContextInput,
        rawDraft: rawDraftInput,
      });

      if (!res.success || !res.story) {
        if (res.error?.toLowerCase().includes("insufficient")) {
          setLowCreditsOpen(true);
        } else {
          toast({
            title: "Polish Failed",
            description: res.error || "Unable to polish STAR story.",
            variant: "destructive",
          });
        }
        return;
      }

      if (editingStoryId) {
        setStories((prev) => prev.map((s) => (s.id === res.story!.id ? res.story! : s)));
      } else {
        setStories((prev) => [res.story!, ...prev]);
      }

      setSelectedId(res.story.id);
      setIsComposeMode(false);
      setEditingStoryId(undefined);
      if (res.creditBalance !== undefined) setCreditBalance(res.creditBalance);

      toast({
        title: "Staff STAR Story Ready!",
        description: `Scored ${res.story.staffLevelScore ?? 88}/100 with predicted follow-up probes.`,
      });
    });
  };

  const handleSeedSamples = () => {
    startTransition(async () => {
      const res = await seedDemoStoriesAction();
      if (!res.success) {
        toast({
          title: "Seed Failed",
          description: res.error || "Failed to load sample stories.",
          variant: "destructive",
        });
        return;
      }

      const refreshed = await getStoryBankOverviewAction();
      if (refreshed.success && refreshed.stories) {
        setStories(refreshed.stories);
        if (refreshed.stories.length > 0) {
          setSelectedId(refreshed.stories[0].id);
          setIsComposeMode(false);
        }
      }

      toast({
        title: res.addedCount ? `Loaded ${res.addedCount} Verified STAR Stories` : "Samples Already Present",
        description: "Review scripts, metrics, and predicted probes.",
      });
    });
  };

  const handleDelete = (storyId: string) => {
    startTransition(async () => {
      const res = await deleteBehavioralStoryAction(storyId);
      if (res.success) {
        const remaining = stories.filter((s) => s.id !== storyId);
        setStories(remaining);
        if (selectedId === storyId) {
          setSelectedId(remaining[0]?.id || null);
        }
        if (remaining.length === 0) setIsComposeMode(true);
        toast({ title: "Story Deleted" });
      }
    });
  };

  const handleCopy = (key: string, text: string, label: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
    toast({ title: "Copied", description: `${label} copied.` });
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border/60 pb-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center text-purple-400">
              <BookMarked size={20} />
            </div>
            <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
              STAR Story Bank &amp; Behavioral Matrix
              <Badge variant="outline" className="text-xs bg-purple-500/10 text-purple-400 border-purple-500/25">
                Phase 34
              </Badge>
            </h1>
          </div>
          <p className="text-sm text-muted-foreground">
            Transform raw memories into quantified 2-minute Staff behavioral narratives with tough follow-up probes across 7 leadership pillars.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Badge variant="secondary" className="px-3 py-1.5 font-mono text-xs flex items-center gap-1.5">
            <Zap size={13} className="text-amber-500" />
            <span>{creditBalance} Credits</span>
          </Badge>
          <Button variant="outline" size="sm" onClick={handleSeedSamples} disabled={isPending} className="h-9 text-xs gap-1.5">
            <Sparkles size={14} className="text-purple-400" /> Load Sample Vault
          </Button>
          <Button
            size="sm"
            onClick={() => handleOpenNewComposer()}
            className="h-9 text-xs gap-1.5 bg-purple-600 hover:bg-purple-700 text-white"
          >
            <PlusCircle size={14} /> Add &amp; Polish Story
          </Button>
        </div>
      </div>

      {/* 7-Pillar Competency Coverage Matrix */}
      <Card className="border-border/80 bg-card/60">
        <CardHeader className="pb-3 pt-4 flex flex-row items-center justify-between gap-2">
          <div>
            <CardTitle className="text-sm font-bold flex items-center gap-2">
              Behavioral Competency Matrix Coverage
              <Badge variant="outline" className="text-[11px] font-mono">
                {coveredCount} / {STORY_COMPETENCIES.length} Pillars Covered
              </Badge>
            </CardTitle>
            <CardDescription className="text-xs">
              Click any pillar to filter your story bank or fill coverage blind spots before final loops.
            </CardDescription>
          </div>
          {competencyFilter !== "ALL" && (
            <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => setCompetencyFilter("ALL")}>
              Show All
            </Button>
          )}
        </CardHeader>
        <CardContent className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 pt-0">
          {STORY_COMPETENCIES.map((comp) => {
            const count = coverageMap[comp.value] || 0;
            const isSelected = competencyFilter === comp.value;
            return (
              <button
                key={comp.value}
                type="button"
                onClick={() =>
                  setCompetencyFilter(isSelected ? "ALL" : comp.value)
                }
                className={`p-2.5 rounded-xl border text-left transition-all space-y-1 ${
                  isSelected
                    ? "border-purple-500 bg-purple-500/15"
                    : count > 0
                    ? "border-emerald-500/30 bg-emerald-500/5 hover:bg-emerald-500/10"
                    : "border-amber-500/25 bg-amber-500/5 hover:bg-amber-500/10"
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-bold truncate">{comp.shortLabel}</span>
                  {count > 0 ? (
                    <CheckCircle2 size={13} className="text-emerald-400 shrink-0" />
                  ) : (
                    <AlertCircle size={13} className="text-amber-400 shrink-0" />
                  )}
                </div>
                <p className="text-[10px] font-mono text-muted-foreground">
                  {count} {count === 1 ? "story" : "stories"}
                </p>
              </button>
            );
          })}
        </CardContent>
      </Card>

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN: Story List */}
        <div className="lg:col-span-4 space-y-3">
          <Card className="border-border/80">
            <CardHeader className="pb-3">
              <div className="relative">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search stories, metrics, systems..."
                  className="pl-8 h-9 text-xs"
                />
              </div>
            </CardHeader>
            <CardContent className="space-y-2 pt-0 max-h-[620px] overflow-y-auto">
              {filteredStories.length === 0 ? (
                <div className="py-10 text-center space-y-3 border border-dashed border-border rounded-xl bg-muted/10 px-4">
                  <BookMarked size={26} className="mx-auto text-muted-foreground/60" />
                  <p className="text-xs text-muted-foreground">
                    No matching STAR stories. Load sample Staff stories or draft a new one!
                  </p>
                  <Button size="sm" variant="outline" className="text-xs h-8" onClick={handleSeedSamples}>
                    Load Sample Vault
                  </Button>
                </div>
              ) : (
                filteredStories.map((story) => {
                  const isActive = !isComposeMode && story.id === selectedStory?.id;
                  const compLabel =
                    STORY_COMPETENCIES.find((c) => c.value === story.competency)?.shortLabel ||
                    story.competency;

                  return (
                    <div
                      key={story.id}
                      onClick={() => {
                        setSelectedId(story.id);
                        setIsComposeMode(false);
                      }}
                      className={`p-3.5 rounded-xl border transition-all cursor-pointer space-y-1.5 ${
                        isActive
                          ? "border-purple-500/50 bg-purple-500/10 shadow-sm"
                          : "border-border/60 bg-card/40 hover:bg-muted/40"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <Badge variant="outline" className="text-[10px]">
                          {compLabel}
                        </Badge>
                        {story.staffLevelScore && (
                          <span className="text-[11px] font-mono font-bold text-purple-400">
                            {story.staffLevelScore}/100
                          </span>
                        )}
                      </div>
                      <h3 className="text-xs font-bold leading-snug">{story.title}</h3>
                      {story.quantifiedMetric && (
                        <p className="text-[11px] text-emerald-400 truncate flex items-center gap-1">
                          <Target size={11} className="shrink-0" /> {story.quantifiedMetric}
                        </p>
                      )}
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>
        </div>

        {/* RIGHT COLUMN: Composer or Story Detail */}
        <div className="lg:col-span-8">
          {isComposeMode ? (
            <Card className="border-purple-500/30 bg-card/70 shadow-md">
              <CardHeader className="border-b border-border/60 pb-4 flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="text-lg font-bold flex items-center gap-2">
                    <Sparkles size={18} className="text-purple-400" />
                    {editingStoryId ? "Re-Polish Behavioral Story" : "Draft & Polish New STAR Story"}
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Paste messy bullet points—we structure tight STAR framing, a 2-minute spoken script, and tough interviewer probes.
                  </CardDescription>
                </div>
                {stories.length > 0 && (
                  <Button variant="outline" size="sm" onClick={() => setIsComposeMode(false)} className="text-xs h-8 gap-1">
                    <ChevronRight size={13} className="rotate-180" /> Back to Vault
                  </Button>
                )}
              </CardHeader>

              <CardContent className="pt-5 space-y-4">
                <div className="flex items-center gap-2 flex-wrap text-xs">
                  <span className="text-muted-foreground font-medium flex items-center gap-1">
                    <Bookmark size={13} /> Sample Brain-Dumps:
                  </span>
                  <Button type="button" variant="outline" size="sm" className="h-7 text-xs" onClick={() => handleLoadPreset("conflict")}>
                    Kafka vs Postgres Dispute
                  </Button>
                  <Button type="button" variant="outline" size="sm" className="h-7 text-xs" onClick={() => handleLoadPreset("incident")}>
                    Black Friday P0 Incident
                  </Button>
                  <Button type="button" variant="outline" size="sm" className="h-7 text-xs" onClick={() => handleLoadPreset("ambiguity")}>
                    Ambiguous Enterprise Spec
                  </Button>
                </div>

                <form onSubmit={handlePolishSubmit} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs font-semibold">Competency Pillar</label>
                      <select
                        value={competencyInput}
                        onChange={(e) => setCompetencyInput(e.target.value as StoryCompetency)}
                        className="w-full h-9 rounded-md border border-input bg-background px-2.5 text-xs"
                      >
                        {STORY_COMPETENCIES.map((c) => (
                          <option key={c.value} value={c.value}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-semibold">Company / Team Context</label>
                      <Input
                        value={companyContextInput}
                        onChange={(e) => setCompanyContextInput(e.target.value)}
                        placeholder="e.g. CloudScale Payments Core"
                        className="h-9 text-xs"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold">Story Headline (Optional — AI can name it)</label>
                    <Input
                      value={titleInput}
                      onChange={(e) => setTitleInput(e.target.value)}
                      placeholder="e.g. Eliminating Webhook Retry Storms"
                      className="h-9 text-xs"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold">Raw Story Notes / Bullet Points *</label>
                    <Textarea
                      value={rawDraftInput}
                      onChange={(e) => setRawDraftInput(e.target.value)}
                      rows={6}
                      required
                      placeholder="What broke or was unclear? What did YOU specifically propose, build, benchmark, or lead? What concrete metric improved?"
                      className="text-xs leading-relaxed"
                    />
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <span className="text-xs text-muted-foreground">Cost: 1 Credit • Automatically feeds Pre-Interview War Room</span>
                    <Button
                      type="submit"
                      disabled={isPending}
                      className="bg-purple-600 hover:bg-purple-700 text-white text-xs gap-1.5"
                    >
                      {isPending ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
                      <span>Polish to Staff STAR (1 Credit)</span>
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          ) : selectedStory ? (
            <Card className="border-border/80 shadow-md">
              <CardHeader className="border-b border-border/60 pb-4 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge variant="outline" className="text-xs bg-purple-500/10 text-purple-400 border-purple-500/30">
                        {STORY_COMPETENCIES.find((c) => c.value === selectedStory.competency)?.label || selectedStory.competency}
                      </Badge>
                      {selectedStory.companyContext && (
                        <Badge variant="secondary" className="text-xs">
                          {selectedStory.companyContext}
                        </Badge>
                      )}
                    </div>
                    <h2 className="text-xl font-bold leading-snug">{selectedStory.title}</h2>
                    {selectedStory.quantifiedMetric && (
                      <p className="text-xs font-semibold text-emerald-400 flex items-center gap-1.5">
                        <Award size={14} /> Impact: {selectedStory.quantifiedMetric}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {selectedStory.staffLevelScore && (
                      <div className="px-3 py-1.5 rounded-lg border border-border bg-background text-center">
                        <span className="text-[10px] uppercase font-semibold text-muted-foreground block">
                          Staff Score
                        </span>
                        <span className="text-base font-bold font-mono text-purple-400">
                          {selectedStory.staffLevelScore}/100
                        </span>
                      </div>
                    )}
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleRePolishStory(selectedStory)}
                      className="h-9 text-xs"
                    >
                      Edit / Re-Polish
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => handleDelete(selectedStory.id)}
                      className="h-9 w-9 text-muted-foreground hover:text-destructive"
                      title="Delete story"
                    >
                      <Trash2 size={15} />
                    </Button>
                  </div>
                </div>
              </CardHeader>

              <CardContent className="pt-5">
                <Tabs defaultValue="star" className="w-full">
                  <TabsList className="grid grid-cols-3 w-full bg-muted/60 p-1 rounded-xl">
                    <TabsTrigger value="star" className="text-xs gap-1.5">
                      <BookMarked size={13} />
                      <span>STAR Structure</span>
                    </TabsTrigger>
                    <TabsTrigger value="script" className="text-xs gap-1.5">
                      <Mic size={13} />
                      <span>2-Min Spoken Script</span>
                    </TabsTrigger>
                    <TabsTrigger value="probes" className="text-xs gap-1.5">
                      <HelpCircle size={13} />
                      <span>Follow-Up Probes ({selectedStory.followUpProbes.length})</span>
                    </TabsTrigger>
                  </TabsList>

                  {/* TAB 1: STRUCTURED STAR */}
                  <TabsContent value="star" className="mt-4 space-y-3">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                      <div className="p-3.5 rounded-xl border border-border/60 bg-muted/20 space-y-1">
                        <span className="font-bold uppercase text-[10px] tracking-wider text-muted-foreground">
                          S — Situation
                        </span>
                        <p className="leading-relaxed text-foreground/90">{selectedStory.situation}</p>
                      </div>
                      <div className="p-3.5 rounded-xl border border-border/60 bg-muted/20 space-y-1">
                        <span className="font-bold uppercase text-[10px] tracking-wider text-muted-foreground">
                          T — Task
                        </span>
                        <p className="leading-relaxed text-foreground/90">{selectedStory.task}</p>
                      </div>
                    </div>

                    <div className="p-4 rounded-xl border border-purple-500/25 bg-purple-500/5 space-y-1.5 text-xs">
                      <span className="font-bold uppercase text-[10px] tracking-wider text-purple-400">
                        A — Individual Action (60% Focus)
                      </span>
                      <p className="text-sm leading-relaxed text-foreground">{selectedStory.action}</p>
                    </div>

                    <div className="p-4 rounded-xl border border-emerald-500/25 bg-emerald-500/5 space-y-1.5 text-xs">
                      <span className="font-bold uppercase text-[10px] tracking-wider text-emerald-400">
                        R — Quantified Result
                      </span>
                      <p className="text-sm leading-relaxed text-foreground">{selectedStory.result}</p>
                    </div>

                    {selectedStory.coachingTips.length > 0 && (
                      <>
                        <Separator />
                        <div className="bg-muted/20 border border-border/50 rounded-xl p-3.5 space-y-1.5 text-xs">
                          <span className="font-semibold uppercase text-[10px] tracking-wider text-amber-400 flex items-center gap-1">
                            <Sparkles size={12} /> Calibration Coaching Notes
                          </span>
                          {selectedStory.coachingTips.map((tip, i) => (
                            <p key={i} className="text-muted-foreground flex items-start gap-2">
                              <span className="text-amber-400 font-bold">•</span>
                              <span>{tip}</span>
                            </p>
                          ))}
                        </div>
                      </>
                    )}
                  </TabsContent>

                  {/* TAB 2: 2-MINUTE SPOKEN SCRIPT */}
                  <TabsContent value="script" className="mt-4 space-y-3">
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <span>Natural spoken pacing (~90–120 seconds aloud)</span>
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-7 text-xs gap-1"
                        onClick={() => handleCopy("script", selectedStory.spokenScript2Min, "2-min spoken script")}
                      >
                        {copiedKey === "script" ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
                        <span>{copiedKey === "script" ? "Copied" : "Copy Script"}</span>
                      </Button>
                    </div>
                    <div className="p-5 rounded-xl border border-border bg-background text-sm leading-relaxed whitespace-pre-wrap">
                      {selectedStory.spokenScript2Min}
                    </div>
                  </TabsContent>

                  {/* TAB 3: TOUGH FOLLOW-UP PROBES */}
                  <TabsContent value="probes" className="mt-4 space-y-3">
                    {selectedStory.followUpProbes.map((fp, idx) => (
                      <Card key={idx} className="border-border/70 bg-card/60">
                        <CardHeader className="pb-2 pt-3.5">
                          <CardTitle className="text-sm font-semibold leading-snug flex items-start gap-2">
                            <Badge variant="outline" className="font-mono text-[10px] shrink-0 mt-0.5">
                              Probe {idx + 1}
                            </Badge>
                            <span>&ldquo;{fp.probe}&rdquo;</span>
                          </CardTitle>
                        </CardHeader>
                        <CardContent className="pt-0 text-xs">
                          <div className="bg-emerald-500/5 border border-emerald-500/20 p-3 rounded-lg">
                            <span className="font-semibold uppercase text-[10px] text-emerald-400 block mb-0.5">
                              High-Signal Reply
                            </span>
                            <p className="text-muted-foreground leading-relaxed">{fp.recommendedReply}</p>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </TabsContent>
                </Tabs>
              </CardContent>
            </Card>
          ) : null}
        </div>
      </div>

      <LowCreditsModal
        open={lowCreditsOpen}
        onOpenChange={setLowCreditsOpen}
        requiredCredits={1}
        currentBalance={creditBalance}
        actionName="Polish Staff Behavioral STAR Story"
      />
    </div>
  );
}
