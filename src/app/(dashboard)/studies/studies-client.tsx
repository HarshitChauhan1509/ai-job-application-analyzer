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
  FileCode2,
  Sparkles,
  PlusCircle,
  Globe,
  Lock,
  Copy,
  Check,
  Loader2,
  Trash2,
  Search,
  Zap,
  GitBranch,
  Scale,
  TrendingUp,
  ExternalLink,
  BookMarked,
  ChevronRight,
  Layers,
} from "lucide-react";
import {
  TechnicalCaseStudyItem,
  CaseStudyStoryImportOption,
  createOrSynthesizeCaseStudyAction,
  loadPresetCaseStudyAction,
  toggleCaseStudyPublishAction,
  deleteCaseStudyAction,
} from "@/app/actions/case-studies";
import {
  CASE_STUDY_DOMAINS,
  CASE_STUDY_PRESETS,
  CaseStudyDomain,
  formatCaseStudyMarkdown,
} from "@/lib/ai/case-study-generator";

interface StudiesClientProps {
  initialStudies: TechnicalCaseStudyItem[];
  importableStories: CaseStudyStoryImportOption[];
  publicUsername: string | null;
  initialCreditBalance: number;
}

export function StudiesClient({
  initialStudies,
  importableStories,
  publicUsername,
  initialCreditBalance,
}: StudiesClientProps) {
  const { toast } = useToast();
  const [isPending, startTransition] = useTransition();

  const [studies, setStudies] = useState<TechnicalCaseStudyItem[]>(initialStudies);
  const [selectedId, setSelectedId] = useState<string | null>(initialStudies[0]?.id || null);
  const [isComposeMode, setIsComposeMode] = useState<boolean>(initialStudies.length === 0);
  const [creditBalance, setCreditBalance] = useState<number>(initialCreditBalance);
  const [lowCreditsOpen, setLowCreditsOpen] = useState(false);

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [domainFilter, setDomainFilter] = useState<string>("ALL");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Compose inputs
  const [titleInput, setTitleInput] = useState("");
  const [companyContextInput, setCompanyContextInput] = useState("");
  const [domainInput, setDomainInput] = useState<CaseStudyDomain>("DISTRIBUTED_SYSTEMS");
  const [rawNotesInput, setRawNotesInput] = useState("");

  const filteredStudies = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return studies.filter((s) => {
      if (domainFilter !== "ALL" && s.domainTag !== domainFilter) return false;
      if (!q) return true;
      return (
        s.title.toLowerCase().includes(q) ||
        (s.companyContext || "").toLowerCase().includes(q) ||
        s.techStack.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [studies, searchQuery, domainFilter]);

  const selectedStudy = useMemo(
    () => studies.find((s) => s.id === selectedId) || studies[0] || null,
    [studies, selectedId]
  );

  const publishedCount = useMemo(
    () => studies.filter((s) => s.isPublished).length,
    [studies]
  );

  const handleCopy = (text: string, key: string, message = "Copied to clipboard") => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    toast({ title: message });
    setTimeout(() => setCopiedKey(null), 1600);
  };

  const handleImportStarStory = (storyId: string) => {
    const story = importableStories.find((s) => s.id === storyId);
    if (!story) return;
    setTitleInput(story.title);
    setCompanyContextInput(story.companyContext || "");
    setRawNotesInput(
      `Situation: ${story.situation}\n\nArchitecture & Execution: ${story.action}\n\nImpact: ${story.result}`
    );
    toast({
      title: "Imported from STAR Story Bank",
      description: "Ready to expand into a full architecture RFC case study.",
    });
  };

  const handleSynthesize = (e: React.FormEvent) => {
    e.preventDefault();
    if (rawNotesInput.trim().length < 20) {
      toast({
        title: "Need more technical context",
        description: "Share at least 20 characters describing the bottleneck and system design.",
        variant: "destructive",
      });
      return;
    }

    startTransition(async () => {
      const res = await createOrSynthesizeCaseStudyAction({
        title: titleInput,
        companyContext: companyContextInput,
        domainTag: domainInput,
        rawNotes: rawNotesInput,
      });

      if (!res.success) {
        if (typeof res.creditBalance === "number" && res.creditBalance < 1) {
          setCreditBalance(res.creditBalance);
          setLowCreditsOpen(true);
        } else {
          toast({
            title: "Generation failed",
            description: res.error || "Please try again.",
            variant: "destructive",
          });
        }
        return;
      }

      if (typeof res.creditBalance === "number") {
        setCreditBalance(res.creditBalance);
      }

      if (res.study) {
        setStudies((prev) => [res.study!, ...prev]);
        setSelectedId(res.study.id);
        setIsComposeMode(false);
        toast({
          title: "Case study synthesized",
          description: "Toggle 'Publish to Portfolio' whenever you're ready to showcase it.",
        });
      }
    });
  };

  const handleLoadPreset = (presetId: string) => {
    startTransition(async () => {
      const res = await loadPresetCaseStudyAction(presetId);
      if (res.success && res.study) {
        setStudies((prev) => [res.study!, ...prev]);
        setSelectedId(res.study.id);
        setIsComposeMode(false);
        toast({
          title: "Loaded Staff Case Study demo",
          description: "Inspect the Mermaid topology, tradeoffs matrix, and Markdown export.",
        });
      }
    });
  };

  const handleTogglePublish = (studyId: string) => {
    startTransition(async () => {
      const res = await toggleCaseStudyPublishAction(studyId);
      if (res.success && typeof res.isPublished === "boolean") {
        setStudies((prev) =>
          prev.map((s) => (s.id === studyId ? { ...s, isPublished: res.isPublished! } : s))
        );
        toast({
          title: res.isPublished
            ? "Published to Public Portfolio"
            : "Unpublished (Private Draft)",
          description: res.isPublished && publicUsername
            ? `Now visible on /p/${publicUsername}`
            : undefined,
        });
      }
    });
  };

  const handleDelete = (studyId: string) => {
    startTransition(async () => {
      const res = await deleteCaseStudyAction(studyId);
      if (res.success) {
        const remaining = studies.filter((s) => s.id !== studyId);
        setStudies(remaining);
        if (selectedId === studyId) {
          setSelectedId(remaining[0]?.id || null);
          if (remaining.length === 0) setIsComposeMode(true);
        }
        toast({ title: "Case study deleted" });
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
              <FileCode2 size={12} /> Proof-of-Work RFC Studio
            </Badge>
            <Badge variant="secondary" className="text-xs font-medium">
              {publishedCount} Published Live
            </Badge>
            <Badge variant="outline" className="text-xs font-mono">
              {creditBalance} AI Credits
            </Badge>
          </div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight">
            Engineering Case Studies &amp; RFC Vault
          </h1>
          <p className="text-sm text-muted-foreground max-w-2xl">
            Convert raw project memories or STAR stories into Staff-grade architectural deep-dives with tradeoffs, Mermaid diagrams, and live portfolio publishing.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {publicUsername && (
            <Link href={`/p/${publicUsername}`} target="_blank">
              <Button variant="outline" size="sm" className="gap-1.5">
                <Globe size={14} />
                <span>View /p/{publicUsername}</span>
                <ExternalLink size={12} />
              </Button>
            </Link>
          )}
          <Button
            size="sm"
            onClick={() => setIsComposeMode((prev) => !prev)}
            className="gap-1.5 font-semibold"
          >
            <PlusCircle size={15} />
            <span>{isComposeMode && selectedStudy ? "View Active Study" : "New Case Study"}</span>
          </Button>
        </div>
      </div>

      {/* Main Split Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Sidebar */}
        <div className="lg:col-span-4 space-y-4">
          <Card className="border-border/80">
            <CardHeader className="pb-3 space-y-2.5">
              <CardTitle className="text-base flex items-center justify-between">
                <span>Saved Case Studies</span>
                <Badge variant="secondary" className="font-mono text-xs">
                  {studies.length}
                </Badge>
              </CardTitle>
              <div className="relative">
                <Search
                  size={14}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search title, context, stack..."
                  className="pl-8 h-9 text-xs"
                />
              </div>
              <div className="flex flex-wrap gap-1">
                <button
                  type="button"
                  onClick={() => setDomainFilter("ALL")}
                  className={`text-[10px] px-2 py-1 rounded border font-medium ${
                    domainFilter === "ALL"
                      ? "bg-primary text-primary-foreground border-primary"
                      : "border-border text-muted-foreground hover:bg-muted"
                  }`}
                >
                  All
                </button>
                {CASE_STUDY_DOMAINS.map((d) => (
                  <button
                    key={d.value}
                    type="button"
                    onClick={() => setDomainFilter(d.value)}
                    className={`text-[10px] px-2 py-1 rounded border font-medium ${
                      domainFilter === d.value
                        ? "bg-primary text-primary-foreground border-primary"
                        : "border-border text-muted-foreground hover:bg-muted"
                    }`}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
            </CardHeader>

            <CardContent className="space-y-2 max-h-[380px] overflow-y-auto">
              {filteredStudies.length === 0 ? (
                <p className="text-xs text-muted-foreground text-center py-6">
                  No case studies match this filter yet.
                </p>
              ) : (
                filteredStudies.map((study) => {
                  const active = !isComposeMode && selectedStudy?.id === study.id;
                  return (
                    <button
                      key={study.id}
                      type="button"
                      onClick={() => {
                        setSelectedId(study.id);
                        setIsComposeMode(false);
                      }}
                      className={`w-full text-left p-3 rounded-lg border transition-all ${
                        active
                          ? "border-primary bg-primary/5 shadow-xs"
                          : "border-border/70 hover:bg-muted/50"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-semibold text-xs leading-snug line-clamp-2">
                          {study.title}
                        </span>
                        {study.isPublished ? (
                          <Globe size={13} className="text-emerald-500 shrink-0 mt-0.5" />
                        ) : (
                          <Lock size={13} className="text-muted-foreground shrink-0 mt-0.5" />
                        )}
                      </div>
                      <div className="mt-2 flex items-center justify-between text-[11px] text-muted-foreground">
                        <span className="truncate">
                          {study.headlineMetric || study.domainTag.replace(/_/g, " ")}
                        </span>
                        <ChevronRight size={12} className="shrink-0 text-primary" />
                      </div>
                    </button>
                  );
                })
              )}
            </CardContent>
          </Card>

          {/* Instant Staff Presets */}
          <Card className="border-border/80 bg-muted/20">
            <CardHeader className="pb-2.5">
              <CardTitle className="text-sm flex items-center gap-1.5">
                <Zap size={14} className="text-amber-500" />
                Instant Staff Case Study Demos
              </CardTitle>
              <CardDescription className="text-xs">
                Load example RFC deep-dives immediately (0 credits).
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {Object.values(CASE_STUDY_PRESETS).map((preset) => (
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
          {isComposeMode || !selectedStudy ? (
            <Card className="border-border/90 shadow-xs">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Sparkles size={18} className="text-primary" />
                  Draft Staff Engineering Case Study
                </CardTitle>
                <CardDescription className="text-xs">
                  Costs 1 AI credit. Imports cleanly from your STAR Story Bank or raw architecture notes.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleSynthesize} className="space-y-4">
                  {importableStories.length > 0 && (
                    <div className="p-3 rounded-lg border border-purple-500/25 bg-purple-500/5 space-y-1.5">
                      <label className="text-xs font-semibold flex items-center gap-1.5 text-purple-600 dark:text-purple-400">
                        <BookMarked size={13} />
                        Import Seed Material from STAR Story Bank (Optional)
                      </label>
                      <select
                        defaultValue=""
                        onChange={(e) => {
                          if (e.target.value) handleImportStarStory(e.target.value);
                        }}
                        className="w-full h-9 rounded-md border border-input bg-background px-3 text-xs"
                      >
                        <option value="">-- Choose a saved STAR story to expand --</option>
                        {importableStories.map((st) => (
                          <option key={st.id} value={st.id}>
                            {st.title}
                            {st.companyContext ? ` (${st.companyContext})` : ""}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium">Project / RFC Title (Optional)</label>
                      <Input
                        value={titleInput}
                        onChange={(e) => setTitleInput(e.target.value)}
                        placeholder="e.g. Scaling Webhook Outbox to 40k RPS"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium">Company / Org Context</label>
                      <Input
                        value={companyContextInput}
                        onChange={(e) => setCompanyContextInput(e.target.value)}
                        placeholder="e.g. Payments Platform Team"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-medium">Architecture Domain</label>
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                      {CASE_STUDY_DOMAINS.map((dom) => (
                        <button
                          key={dom.value}
                          type="button"
                          onClick={() => setDomainInput(dom.value)}
                          className={`text-left p-2 rounded-lg border text-xs transition-all ${
                            domainInput === dom.value
                              ? "border-primary bg-primary/10 text-foreground"
                              : "border-border hover:bg-muted/50 text-muted-foreground"
                          }`}
                        >
                          <div className="font-semibold text-[11px] text-foreground">
                            {dom.label}
                          </div>
                          <div className="text-[10px] leading-tight mt-0.5 line-clamp-2">
                            {dom.description}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-medium">
                      Raw Technical Notes, Bottlenecks, &amp; Metrics *
                    </label>
                    <Textarea
                      value={rawNotesInput}
                      onChange={(e) => setRawNotesInput(e.target.value)}
                      rows={6}
                      required
                      placeholder="Describe the bottleneck, scale targets, options you rejected (e.g. Redis locks vs Postgres transactional outbox), and concrete latency/revenue metrics..."
                      className="text-xs leading-relaxed"
                    />
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2">
                    {selectedStudy && (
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
                      <span>Synthesize Case Study (1 Credit)</span>
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          ) : (
            <Card className="border-border/90 shadow-xs">
              <CardHeader className="pb-4 border-b border-border/60 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="outline" className="text-[11px]">
                      {selectedStudy.domainTag.replace(/_/g, " ")}
                    </Badge>
                    {selectedStudy.companyContext && (
                      <Badge variant="secondary" className="text-[11px]">
                        {selectedStudy.companyContext}
                      </Badge>
                    )}
                    {selectedStudy.headlineMetric && (
                      <Badge className="bg-emerald-600 text-white hover:bg-emerald-600 text-[11px]">
                        {selectedStudy.headlineMetric}
                      </Badge>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      variant={selectedStudy.isPublished ? "default" : "outline"}
                      size="sm"
                      disabled={isPending}
                      onClick={() => handleTogglePublish(selectedStudy.id)}
                      className="gap-1.5 text-xs"
                    >
                      {selectedStudy.isPublished ? <Globe size={13} /> : <Lock size={13} />}
                      <span>
                        {selectedStudy.isPublished
                          ? "Published Live"
                          : "Publish to Portfolio"}
                      </span>
                    </Button>

                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        handleCopy(
                          formatCaseStudyMarkdown({
                            title: selectedStudy.title,
                            slug: selectedStudy.slug,
                            domainTag: selectedStudy.domainTag as CaseStudyDomain,
                            companyContext: selectedStudy.companyContext || "Production",
                            headlineMetric: selectedStudy.headlineMetric || "",
                            problemStatement: selectedStudy.problemStatement,
                            architectureSummary: selectedStudy.architectureSummary,
                            mermaidDiagram: selectedStudy.mermaidDiagram,
                            tradeoffs: selectedStudy.tradeoffs,
                            impactMetrics: selectedStudy.impactMetrics,
                            lessonsAndNextScale: selectedStudy.lessonsAndNextScale,
                            techStack: selectedStudy.techStack,
                          }),
                          "md",
                          "Copied full Markdown RFC"
                        )
                      }
                      className="gap-1.5 text-xs"
                    >
                      {copiedKey === "md" ? (
                        <Check size={13} className="text-emerald-500" />
                      ) : (
                        <Copy size={13} />
                      )}
                      <span>Copy Markdown</span>
                    </Button>

                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={isPending}
                      onClick={() => handleDelete(selectedStudy.id)}
                      className="text-destructive hover:bg-destructive/10"
                    >
                      <Trash2 size={14} />
                    </Button>
                  </div>
                </div>

                <div>
                  <CardTitle className="text-xl leading-snug">{selectedStudy.title}</CardTitle>
                  {selectedStudy.techStack.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-2.5">
                      {selectedStudy.techStack.map((tech, idx) => (
                        <Badge
                          key={idx}
                          variant="secondary"
                          className="text-[11px] font-mono font-normal"
                        >
                          {tech}
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>
              </CardHeader>

              <CardContent className="pt-5">
                <Tabs defaultValue="architecture">
                  <TabsList className="grid w-full grid-cols-3">
                    <TabsTrigger value="architecture" className="text-xs gap-1.5">
                      <Layers size={13} /> Architecture &amp; Spec
                    </TabsTrigger>
                    <TabsTrigger value="tradeoffs" className="text-xs gap-1.5">
                      <Scale size={13} /> Tradeoffs &amp; Impact
                    </TabsTrigger>
                    <TabsTrigger value="scale" className="text-xs gap-1.5">
                      <TrendingUp size={13} /> 10x Scale &amp; Lessons
                    </TabsTrigger>
                  </TabsList>

                  <TabsContent value="architecture" className="mt-4 space-y-4">
                    <div className="p-4 rounded-xl border border-border/70 bg-muted/20 space-y-1.5">
                      <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        Problem &amp; Constraints
                      </h4>
                      <p className="text-sm leading-relaxed text-foreground">
                        {selectedStudy.problemStatement}
                      </p>
                    </div>

                    <div className="p-4 rounded-xl border border-border/70 bg-background space-y-1.5">
                      <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        System Architecture Overview
                      </h4>
                      <p className="text-sm leading-relaxed text-muted-foreground">
                        {selectedStudy.architectureSummary}
                      </p>
                    </div>

                    <div className="rounded-xl border border-border bg-zinc-950 text-zinc-100 p-4 space-y-2">
                      <div className="flex items-center justify-between text-xs text-zinc-400">
                        <span className="flex items-center gap-1.5 font-mono">
                          <GitBranch size={13} /> Mermaid System Topology
                        </span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            handleCopy(
                              selectedStudy.mermaidDiagram,
                              "mermaid",
                              "Copied Mermaid diagram"
                            )
                          }
                          className="h-6 px-2 text-xs text-zinc-300 hover:text-white hover:bg-zinc-800"
                        >
                          {copiedKey === "mermaid" ? "Copied" : "Copy Diagram"}
                        </Button>
                      </div>
                      <pre className="text-xs font-mono overflow-x-auto leading-relaxed text-emerald-300">
                        {selectedStudy.mermaidDiagram}
                      </pre>
                    </div>
                  </TabsContent>

                  <TabsContent value="tradeoffs" className="mt-4 space-y-4">
                    <div className="space-y-3">
                      {selectedStudy.tradeoffs.map((t, idx) => (
                        <Card key={idx} className="border-border/70">
                          <CardHeader className="pb-2 pt-3.5">
                            <CardTitle className="text-sm">{t.decision}</CardTitle>
                          </CardHeader>
                          <CardContent className="space-y-2 text-xs">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                              <div className="p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/25">
                                <span className="font-semibold text-[10px] uppercase text-emerald-600 dark:text-emerald-400 block mb-0.5">
                                  Chosen Design
                                </span>
                                <p className="text-foreground font-medium">{t.chosen}</p>
                              </div>
                              <div className="p-2.5 rounded-lg bg-rose-500/5 border border-rose-500/20">
                                <span className="font-semibold text-[10px] uppercase text-rose-600 dark:text-rose-400 block mb-0.5">
                                  Rejected Alternative
                                </span>
                                <p className="text-muted-foreground">{t.rejected}</p>
                              </div>
                            </div>
                            <p className="text-muted-foreground leading-relaxed pt-1">
                              <strong className="text-foreground">Engineering Rationale:</strong>{" "}
                              {t.rationale}
                            </p>
                          </CardContent>
                        </Card>
                      ))}
                    </div>

                    <div className="p-4 rounded-xl border border-emerald-500/25 bg-emerald-500/5 space-y-2">
                      <h4 className="text-xs font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                        Measured Production Impact
                      </h4>
                      <ul className="space-y-1.5 text-sm">
                        {selectedStudy.impactMetrics.map((metric, i) => (
                          <li key={i} className="flex items-start gap-2">
                            <span className="text-emerald-500 font-bold">✓</span>
                            <span>{metric}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </TabsContent>

                  <TabsContent value="scale" className="mt-4">
                    <div className="p-5 rounded-xl border border-border bg-muted/20 space-y-2">
                      <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        Post-Launch Insights &amp; 10x Scale Evolution
                      </h4>
                      <p className="text-sm leading-relaxed text-foreground">
                        {selectedStudy.lessonsAndNextScale}
                      </p>
                    </div>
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
        actionName="Synthesize Engineering Case Study"
      />
    </div>
  );
}
