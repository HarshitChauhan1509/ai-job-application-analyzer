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
  FolderGit2,
  Sparkles,
  PlusCircle,
  AlertTriangle,
  CheckCircle2,
  Copy,
  Check,
  Loader2,
  Trash2,
  Zap,
  ArrowLeft,
  ChevronRight,
  Wand2,
  Mic,
  FileCode2,
  ExternalLink,
  Layers,
} from "lucide-react";
import {
  GitHubRepoAuditItem,
  PinnedRepoImportOption,
  runGitHubRepoAuditAction,
  loadPresetGitHubAuditAction,
  deleteGitHubAuditAction,
} from "@/app/actions/github-audit";
import {
  GITHUB_AUDIT_PRESETS,
  GITHUB_AUDIT_TIERS,
  GitHubAuditRoleTier,
} from "@/lib/ai/github-auditor";

interface GitHubAuditClientProps {
  initialAudits: GitHubRepoAuditItem[];
  pinnedOptions: PinnedRepoImportOption[];
  initialCreditBalance: number;
}

export function GitHubAuditClient({
  initialAudits,
  pinnedOptions,
  initialCreditBalance,
}: GitHubAuditClientProps) {
  const { toast } = useToast();
  const [isPending, startTransition] = useTransition();

  const [audits, setAudits] = useState<GitHubRepoAuditItem[]>(initialAudits);
  const [selectedId, setSelectedId] = useState<string | null>(
    initialAudits[0]?.id || null
  );
  const [isComposeMode, setIsComposeMode] = useState<boolean>(
    initialAudits.length === 0
  );
  const [creditBalance, setCreditBalance] = useState<number>(initialCreditBalance);
  const [lowCreditsOpen, setLowCreditsOpen] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Composer inputs
  const [repoFullName, setRepoFullName] = useState("");
  const [repoUrl, setRepoUrl] = useState("");
  const [targetRoleTier, setTargetRoleTier] =
    useState<GitHubAuditRoleTier>("STAFF_ENGINEER");
  const [readmeSnippet, setReadmeSnippet] = useState("");

  const activeAudit = useMemo(
    () => audits.find((a) => a.id === selectedId) || audits[0] || null,
    [audits, selectedId]
  );

  const handleImportPinned = (fullName: string) => {
    const found = pinnedOptions.find((p) => p.fullName === fullName);
    if (!found) return;
    setRepoFullName(found.fullName);
    setRepoUrl(found.url);
    setReadmeSnippet(found.formattedSummary);
    toast({
      title: `Imported ${found.fullName}`,
      description: "Populated pinned repo metadata — add README details or run audit now.",
    });
  };

  const handleCopy = (text: string, key: string, label: string = "Copied to clipboard") => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    toast({ title: label });
    setTimeout(() => setCopiedKey(null), 1500);
  };

  const handleRunAudit = () => {
    if (repoFullName.trim().length < 2 || readmeSnippet.trim().length < 25) {
      toast({
        title: "Missing repository content",
        description: "Enter the repository name and at least 25 characters of README/project notes.",
        variant: "destructive",
      });
      return;
    }

    startTransition(async () => {
      const res = await runGitHubRepoAuditAction({
        repoFullName,
        repoUrl,
        targetRoleTier,
        readmeSnippet,
      });

      if (!res.success) {
        if (res.creditBalance !== undefined && res.creditBalance < 1) {
          setLowCreditsOpen(true);
        }
        toast({
          title: "Audit Failed",
          description: res.error || "Could not audit repository proof.",
          variant: "destructive",
        });
        return;
      }

      if (res.audit) {
        setAudits((prev) => [res.audit!, ...prev]);
        setSelectedId(res.audit.id);
        setIsComposeMode(false);
        if (res.creditBalance !== undefined) setCreditBalance(res.creditBalance);
        toast({
          title: `GitHub Signal Score: ${res.audit.signalScore}/100`,
          description: "Upgraded README hero and 2-min demo script ready.",
        });
      }
    });
  };

  const handleLoadPreset = (presetId: string) => {
    startTransition(async () => {
      const res = await loadPresetGitHubAuditAction(presetId);
      if (res.success && res.audit) {
        setAudits((prev) => [res.audit!, ...prev]);
        setSelectedId(res.audit.id);
        setIsComposeMode(false);
        toast({
          title: "Repo Benchmark Audited",
          description: `${res.audit.repoFullName} score: ${res.audit.signalScore}/100`,
        });
      } else {
        toast({
          title: "Preset Failed",
          description: res.error || "Could not load benchmark repository.",
          variant: "destructive",
        });
      }
    });
  };

  const handleDelete = (id: string) => {
    startTransition(async () => {
      const res = await deleteGitHubAuditAction(id);
      if (res.success) {
        const remaining = audits.filter((a) => a.id !== id);
        setAudits(remaining);
        if (selectedId === id) {
          setSelectedId(remaining[0]?.id || null);
          if (remaining.length === 0) setIsComposeMode(true);
        }
        toast({ title: "Repository audit deleted" });
      }
    });
  };

  const scoreColor = (score: number) =>
    score >= 76
      ? "text-emerald-400 border-emerald-500/30 bg-emerald-500/10"
      : score >= 52
      ? "text-amber-400 border-amber-500/30 bg-amber-500/10"
      : "text-rose-400 border-rose-500/30 bg-rose-500/10";

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16">
      <LowCreditsModal
        open={lowCreditsOpen}
        onOpenChange={setLowCreditsOpen}
        actionName="GitHub Repo Proof Audit"
        requiredCredits={1}
        currentBalance={creditBalance}
      />

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border/60 pb-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
              <FolderGit2 size={19} />
            </div>
            <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
              GitHub Proof-of-Work &amp; Repo Recruiter Auditor
              <Badge
                variant="outline"
                className="text-xs bg-emerald-500/10 text-emerald-400 border-emerald-500/25"
              >
                Phase 51
              </Badge>
            </h1>
          </div>
          <p className="text-sm text-muted-foreground">
            Turn pinned GitHub projects from generic side-projects into CTO-ready proof with benchmarks, rewritten READMEs &amp; onsite demo talk tracks.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link href="/profile">
            <Button variant="outline" size="sm" className="gap-1.5 text-xs h-9">
              <ArrowLeft size={14} />
              Profile &amp; Pins
            </Button>
          </Link>

          <Link href="/studies">
            <Button variant="outline" size="sm" className="gap-1.5 text-xs h-9">
              <Layers size={14} className="text-emerald-400" />
              Case Studies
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
            className="gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs h-9"
          >
            <PlusCircle size={14} />
            Audit Repository
          </Button>
        </div>
      </div>

      {/* Split Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Sidebar */}
        <div className="lg:col-span-4 space-y-4">
          <Card className="border-border/80 bg-card/60">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold flex items-center justify-between">
                <span>Audited Repositories ({audits.length})</span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setIsComposeMode(true)}
                  className="h-7 px-2 text-xs text-emerald-400"
                >
                  + New Audit
                </Button>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
              {audits.length === 0 ? (
                <p className="text-xs text-muted-foreground py-4 text-center">
                  No repos audited yet. Import a pinned repo or test a benchmark below.
                </p>
              ) : (
                audits.map((item) => {
                  const isSelected = !isComposeMode && activeAudit?.id === item.id;
                  return (
                    <div
                      key={item.id}
                      onClick={() => {
                        setSelectedId(item.id);
                        setIsComposeMode(false);
                      }}
                      className={`group p-3 rounded-lg border cursor-pointer transition-all ${
                        isSelected
                          ? "border-emerald-500/50 bg-emerald-500/10"
                          : "border-border/60 bg-background/40 hover:border-border"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-medium truncate font-mono">
                            {item.repoFullName}
                          </p>
                          <p className="text-[11px] text-muted-foreground truncate">
                            {item.targetRoleTier.replace(/_/g, " ")}
                          </p>
                        </div>
                        <Badge
                          variant="outline"
                          className={`text-[11px] font-mono shrink-0 ${scoreColor(
                            item.signalScore
                          )}`}
                        >
                          {item.signalScore}/100
                        </Badge>
                      </div>
                      <div className="mt-2 flex items-center justify-between text-[11px] text-muted-foreground">
                        <span>{item.verdictLabel.replace(/_/g, " ")}</span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDelete(item.id);
                          }}
                          className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-destructive transition-opacity"
                          title="Delete audit"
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
                Recruiter Benchmark Repos (0 Credits)
              </CardTitle>
              <CardDescription className="text-xs">
                Contrast a weak tutorial CRUD trap against a Staff webhook engine.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {Object.values(GITHUB_AUDIT_PRESETS).map((preset) => (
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
          {isComposeMode || !activeAudit ? (
            <Card className="border-border/80 bg-card/70">
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <CardTitle className="text-lg">
                      Audit a GitHub Repository for Proof-of-Work Signal
                    </CardTitle>
                    <CardDescription className="text-xs mt-1">
                      Evaluates benchmarks, architecture tradeoffs, CI/tests, and rewrites your GitHub About + Hero README (1 Credit).
                    </CardDescription>
                  </div>
                  {activeAudit && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setIsComposeMode(false)}
                      className="text-xs"
                    >
                      View Last Audit
                    </Button>
                  )}
                </div>
              </CardHeader>
              <CardContent className="space-y-5">
                {pinnedOptions.length > 0 && (
                  <div className="p-3 rounded-lg bg-muted/40 border border-border/60 space-y-2">
                    <label className="text-xs font-medium flex items-center gap-1.5 text-muted-foreground">
                      <FolderGit2 size={13} className="text-emerald-400" />
                      Quick-Import Pinned Repo from Your Portfolio
                    </label>
                    <select
                      onChange={(e) => handleImportPinned(e.target.value)}
                      defaultValue=""
                      className="w-full h-9 rounded-md border border-input bg-background px-3 text-xs"
                    >
                      <option value="">-- Pick a pinned GitHub repo or enter manually --</option>
                      {pinnedOptions.map((p) => (
                        <option key={p.fullName} value={p.fullName}>
                          {p.fullName}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-muted-foreground">
                      Repository Full Name
                    </label>
                    <Input
                      value={repoFullName}
                      onChange={(e) => setRepoFullName(e.target.value)}
                      placeholder="e.g. username/distributed-rate-limiter"
                      className="font-mono text-sm"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-muted-foreground">
                      GitHub URL (Optional)
                    </label>
                    <Input
                      value={repoUrl}
                      onChange={(e) => setRepoUrl(e.target.value)}
                      placeholder="https://github.com/..."
                      className="text-sm"
                    />
                  </div>
                </div>

                {/* Role Calibration */}
                <div className="space-y-2">
                  <label className="text-xs font-medium text-muted-foreground">
                    Target Hiring Bar
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {GITHUB_AUDIT_TIERS.map((tier) => (
                      <button
                        key={tier.value}
                        type="button"
                        onClick={() => setTargetRoleTier(tier.value)}
                        className={`p-3 rounded-lg border text-left transition-all ${
                          targetRoleTier === tier.value
                            ? "border-emerald-500/60 bg-emerald-500/10"
                            : "border-border/60 bg-background/40 hover:border-border"
                        }`}
                      >
                        <div className="text-xs font-semibold">{tier.label}</div>
                        <div className="text-[11px] text-muted-foreground mt-0.5">
                          {tier.barCue}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-muted-foreground">
                    README.md Excerpt &amp; Architecture Summary
                  </label>
                  <Textarea
                    rows={7}
                    value={readmeSnippet}
                    onChange={(e) => setReadmeSnippet(e.target.value)}
                    placeholder="Paste your repo README intro, architecture decisions, benchmarks, and test/CI setup..."
                    className="text-xs font-mono leading-relaxed"
                  />
                </div>

                <div className="flex justify-end pt-2">
                  <Button
                    onClick={handleRunAudit}
                    disabled={isPending}
                    className="gap-2 bg-emerald-600 hover:bg-emerald-700 text-white"
                  >
                    {isPending ? (
                      <Loader2 size={15} className="animate-spin" />
                    ) : (
                      <Wand2 size={15} />
                    )}
                    Audit GitHub Signal (1 Credit)
                  </Button>
                </div>
              </CardContent>
            </Card>
          ) : (
            <>
              {/* Score Banner */}
              <Card className="border-border/80 bg-card/70">
                <CardContent className="p-5">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="outline" className="text-xs font-mono">
                          {activeAudit.repoFullName}
                        </Badge>
                        <Badge variant="secondary" className="text-xs">
                          {activeAudit.targetRoleTier.replace(/_/g, " ")}
                        </Badge>
                        {activeAudit.repoUrl && (
                          <a
                            href={activeAudit.repoUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs text-primary hover:underline flex items-center gap-1"
                          >
                            GitHub <ExternalLink size={11} />
                          </a>
                        )}
                      </div>
                      <h2 className="text-lg font-bold">
                        {activeAudit.report.executiveVerdict}
                      </h2>
                    </div>

                    <div
                      className={`px-4 py-2.5 rounded-xl border text-center shrink-0 ${scoreColor(
                        activeAudit.signalScore
                      )}`}
                    >
                      <div className="text-2xl font-bold font-mono">
                        {activeAudit.signalScore}/100
                      </div>
                      <div className="text-[10px] uppercase tracking-wider font-semibold">
                        Proof Signal
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Tabs defaultValue="audit" className="space-y-4">
                <TabsList>
                  <TabsTrigger value="audit">
                    Signal Gaps ({activeAudit.report.signalGaps.length})
                  </TabsTrigger>
                  <TabsTrigger value="rewrite">Upgraded README &amp; Tagline</TabsTrigger>
                  <TabsTrigger value="talk-track">2-Min Demo Talk Track</TabsTrigger>
                </TabsList>

                {/* Tab 1: Signal Audit */}
                <TabsContent value="audit" className="space-y-4">
                  <Card className="border-border/80 bg-card/60">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm font-semibold flex items-center gap-1.5 text-emerald-400">
                        <CheckCircle2 size={15} />
                        Signals Detected Above the Fold
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-1.5">
                      {activeAudit.report.signalsDetected.map((sig, i) => (
                        <div key={i} className="text-xs flex items-start gap-2">
                          <Check size={13} className="text-emerald-400 shrink-0 mt-0.5" />
                          <span>{sig}</span>
                        </div>
                      ))}
                    </CardContent>
                  </Card>

                  <Card className="border-border/80 bg-card/60">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm font-semibold flex items-center gap-1.5">
                        <AlertTriangle size={15} className="text-amber-400" />
                        Missing CTO / Recruiter Credibility Signals
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      {activeAudit.report.signalGaps.map((gap, i) => (
                        <div
                          key={i}
                          className="p-3.5 rounded-lg bg-background/50 border border-border/60 space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold">{gap.gap}</span>
                            <Badge
                              variant="outline"
                              className={`text-[10px] ${
                                gap.priority === "HIGH"
                                  ? "bg-rose-500/15 text-rose-400 border-rose-500/30"
                                  : "bg-amber-500/15 text-amber-400 border-amber-500/30"
                              }`}
                            >
                              {gap.priority}
                            </Badge>
                          </div>
                          <p className="text-xs text-muted-foreground">
                            <strong>Reviewer reaction:</strong> {gap.reviewerReaction}
                          </p>
                          <p className="text-xs text-emerald-400">
                            <strong>Quick Fix:</strong> {gap.quickFix}
                          </p>
                        </div>
                      ))}
                    </CardContent>
                  </Card>
                </TabsContent>

                {/* Tab 2: Upgraded Tagline + Hero README.md */}
                <TabsContent value="rewrite" className="space-y-4">
                  <Card className="border-border/80 bg-card/60">
                    <CardHeader className="pb-2">
                      <div className="flex items-center justify-between gap-2">
                        <CardTitle className="text-sm font-semibold">
                          Upgraded GitHub Repository &ldquo;About&rdquo; Tagline
                        </CardTitle>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() =>
                            handleCopy(
                              activeAudit.report.rewrittenRepoTagline,
                              "tagline",
                              "Tagline copied!"
                            )
                          }
                          className="h-7 gap-1 text-xs"
                        >
                          {copiedKey === "tagline" ? (
                            <Check size={12} className="text-emerald-400" />
                          ) : (
                            <Copy size={12} />
                          )}
                          Copy Tagline
                        </Button>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="p-3 rounded-lg bg-background/70 border border-border/60 text-xs font-medium">
                        {activeAudit.report.rewrittenRepoTagline}
                      </div>
                    </CardContent>
                  </Card>

                  <Card className="border-border/80 bg-card/60">
                    <CardHeader className="pb-2">
                      <div className="flex items-center justify-between gap-2">
                        <CardTitle className="text-sm font-semibold flex items-center gap-1.5">
                          <FileCode2 size={15} className="text-emerald-400" />
                          Rewritten README.md Hero &amp; Proof Section
                        </CardTitle>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() =>
                            handleCopy(
                              activeAudit.report.rewrittenReadmeHero,
                              "readme",
                              "README Markdown copied!"
                            )
                          }
                          className="h-8 gap-1.5 text-xs"
                        >
                          {copiedKey === "readme" ? (
                            <Check size={13} className="text-emerald-400" />
                          ) : (
                            <Copy size={13} />
                          )}
                          Copy README.md
                        </Button>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <pre className="p-4 rounded-lg bg-background/80 border border-border/60 text-xs font-mono whitespace-pre-wrap leading-relaxed">
                        {activeAudit.report.rewrittenReadmeHero}
                      </pre>
                    </CardContent>
                  </Card>
                </TabsContent>

                {/* Tab 3: Live Demo Talk Track */}
                <TabsContent value="talk-track" className="space-y-4">
                  <Card className="border-border/80 bg-card/60">
                    <CardHeader className="pb-2">
                      <div className="flex items-center justify-between gap-2">
                        <CardTitle className="text-sm font-semibold flex items-center gap-1.5">
                          <Mic size={15} className="text-emerald-400" />
                          2-Minute Onsite Demo Talk Track
                        </CardTitle>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() =>
                            handleCopy(
                              activeAudit.report.liveDemoTalkTrack,
                              "talk-track",
                              "Demo script copied!"
                            )
                          }
                          className="h-8 gap-1.5 text-xs"
                        >
                          {copiedKey === "talk-track" ? (
                            <Check size={13} className="text-emerald-400" />
                          ) : (
                            <Copy size={13} />
                          )}
                          Copy Script
                        </Button>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="p-4 rounded-lg bg-background/70 border border-border/60 text-sm leading-relaxed">
                        {activeAudit.report.liveDemoTalkTrack}
                      </div>

                      <div className="flex items-center justify-between p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-xs">
                        <span>
                          Ready to publish this repo as a full architecture RFC on your portfolio?
                        </span>
                        <Link href="/studies">
                          <Button size="sm" variant="outline" className="h-7 text-xs gap-1">
                            Open Case Studies <ChevronRight size={13} />
                          </Button>
                        </Link>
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
