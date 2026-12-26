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
  ScanSearch,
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
  Briefcase,
  ShieldAlert,
  HelpCircle,
  Target,
} from "lucide-react";
import {
  JobSignalDecodeItem,
  SavedJobDecodeOption,
  runJobSignalDecodeAction,
  loadPresetJobDecodeAction,
  deleteJobSignalDecodeAction,
} from "@/app/actions/job-decoder";
import { JOB_DECODER_PRESETS } from "@/lib/ai/job-decoder";

interface JobDecoderClientProps {
  initialDecodes: JobSignalDecodeItem[];
  savedJobs: SavedJobDecodeOption[];
  initialCreditBalance: number;
  initialJobId?: string;
}

export function JobDecoderClient({
  initialDecodes,
  savedJobs,
  initialCreditBalance,
  initialJobId,
}: JobDecoderClientProps) {
  const { toast } = useToast();
  const [isPending, startTransition] = useTransition();

  const initialJob = initialJobId
    ? savedJobs.find((j) => j.id === initialJobId) || null
    : null;

  const [decodes, setDecodes] = useState<JobSignalDecodeItem[]>(initialDecodes);
  const [selectedId, setSelectedId] = useState<string | null>(
    initialDecodes[0]?.id || null
  );
  const [isComposeMode, setIsComposeMode] = useState<boolean>(
    initialDecodes.length === 0 || Boolean(initialJob)
  );
  const [creditBalance, setCreditBalance] = useState<number>(initialCreditBalance);
  const [lowCreditsOpen, setLowCreditsOpen] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Form inputs
  const [selectedJobId, setSelectedJobId] = useState<string>(initialJob?.id || "");
  const [company, setCompany] = useState<string>(initialJob?.company || "");
  const [position, setPosition] = useState<string>(initialJob?.position || "");
  const [rawJdText, setRawJdText] = useState<string>(
    initialJob
      ? `${initialJob.salaryRange ? `Comp: ${initialJob.salaryRange}\n\n` : ""}${initialJob.description}`
      : ""
  );

  const activeDecode = useMemo(
    () => decodes.find((d) => d.id === selectedId) || decodes[0] || null,
    [decodes, selectedId]
  );

  const handleImportJob = (jobId: string) => {
    setSelectedJobId(jobId);
    const found = savedJobs.find((j) => j.id === jobId);
    if (!found) return;
    setCompany(found.company);
    setPosition(found.position);
    setRawJdText(
      `${found.salaryRange ? `Comp: ${found.salaryRange}\n\n` : ""}${found.description}`
    );
    toast({
      title: `Loaded ${found.company}`,
      description: `Populated ${found.position} description from Saved Jobs.`,
    });
  };

  const handleCopy = (text: string, key: string, label: string = "Copied to clipboard") => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    toast({ title: label });
    setTimeout(() => setCopiedKey(null), 1500);
  };

  const handleRunDecode = () => {
    if (rawJdText.trim().length < 40) {
      toast({
        title: "JD text too short",
        description: "Paste at least 40 characters of the Job Description to decode signals.",
        variant: "destructive",
      });
      return;
    }

    startTransition(async () => {
      const res = await runJobSignalDecodeAction({
        jobId: selectedJobId || undefined,
        company,
        position,
        rawJdText,
      });

      if (!res.success) {
        if (res.creditBalance !== undefined && res.creditBalance < 1) {
          setLowCreditsOpen(true);
        }
        toast({
          title: "Decode Failed",
          description: res.error || "Could not decode JD signals.",
          variant: "destructive",
        });
        return;
      }

      if (res.decode) {
        setDecodes((prev) => [res.decode!, ...prev]);
        setSelectedId(res.decode.id);
        setIsComposeMode(false);
        if (res.creditBalance !== undefined) setCreditBalance(res.creditBalance);
        toast({
          title: `JD Clarity Score: ${res.decode.clarityScore}/100`,
          description: `Inferred Level: ${res.decode.inferredRealLevel}`,
        });
      }
    });
  };

  const handleLoadPreset = (presetId: string) => {
    startTransition(async () => {
      const res = await loadPresetJobDecodeAction(presetId);
      if (res.success && res.decode) {
        setDecodes((prev) => [res.decode!, ...prev]);
        setSelectedId(res.decode.id);
        setIsComposeMode(false);
        toast({
          title: "JD Benchmark Decoded",
          description: `${res.decode.company} score: ${res.decode.clarityScore}/100`,
        });
      } else {
        toast({
          title: "Preset Failed",
          description: res.error || "Could not load preset JD.",
          variant: "destructive",
        });
      }
    });
  };

  const handleDelete = (id: string) => {
    startTransition(async () => {
      const res = await deleteJobSignalDecodeAction(id);
      if (res.success) {
        const remaining = decodes.filter((d) => d.id !== id);
        setDecodes(remaining);
        if (selectedId === id) {
          setSelectedId(remaining[0]?.id || null);
          if (remaining.length === 0) setIsComposeMode(true);
        }
        toast({ title: "JD decode deleted" });
      }
    });
  };

  const scoreColor = (score: number) =>
    score >= 72
      ? "text-emerald-400 border-emerald-500/30 bg-emerald-500/10"
      : score >= 48
      ? "text-amber-400 border-amber-500/30 bg-amber-500/10"
      : "text-rose-400 border-rose-500/30 bg-rose-500/10";

  const severityBadge = (sev: "RED_FLAG" | "YELLOW_SIGNAL" | "GREEN_FLAG") =>
    sev === "RED_FLAG"
      ? "bg-rose-500/15 text-rose-400 border-rose-500/30"
      : sev === "YELLOW_SIGNAL"
      ? "bg-amber-500/15 text-amber-400 border-amber-500/30"
      : "bg-emerald-500/15 text-emerald-400 border-emerald-500/30";

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16">
      <LowCreditsModal
        open={lowCreditsOpen}
        onOpenChange={setLowCreditsOpen}
        actionName="JD Red-Flag Signal Decode"
        requiredCredits={1}
        currentBalance={creditBalance}
      />

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border/60 pb-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
              <ScanSearch size={19} />
            </div>
            <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
              Job Description Red-Flag &amp; Signal Decoder
              <Badge
                variant="outline"
                className="text-xs bg-amber-500/10 text-amber-400 border-amber-500/25"
              >
                Phase 52
              </Badge>
            </h1>
          </div>
          <p className="text-sm text-muted-foreground">
            Translate coded JD euphemisms, detect unicorn wishlist reqs &amp; down-leveling risk before investing hours applying.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link href="/jobs">
            <Button variant="outline" size="sm" className="gap-1.5 text-xs h-9">
              <ArrowLeft size={14} />
              Saved Jobs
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
            className="gap-1.5 bg-amber-600 hover:bg-amber-700 text-white text-xs h-9"
          >
            <PlusCircle size={14} />
            Decode New JD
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
                <span>Decoded Postings ({decodes.length})</span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setIsComposeMode(true)}
                  className="h-7 px-2 text-xs text-amber-400"
                >
                  + Decode
                </Button>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
              {decodes.length === 0 ? (
                <p className="text-xs text-muted-foreground py-4 text-center">
                  No JDs decoded yet. Import a saved job or load a benchmark preset below.
                </p>
              ) : (
                decodes.map((item) => {
                  const isSelected = !isComposeMode && activeDecode?.id === item.id;
                  return (
                    <div
                      key={item.id}
                      onClick={() => {
                        setSelectedId(item.id);
                        setIsComposeMode(false);
                      }}
                      className={`group p-3 rounded-lg border cursor-pointer transition-all ${
                        isSelected
                          ? "border-amber-500/50 bg-amber-500/10"
                          : "border-border/60 bg-background/40 hover:border-border"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-medium truncate">{item.company}</p>
                          <p className="text-[11px] text-muted-foreground truncate">
                            {item.position}
                          </p>
                        </div>
                        <Badge
                          variant="outline"
                          className={`text-[11px] font-mono shrink-0 ${scoreColor(
                            item.clarityScore
                          )}`}
                        >
                          {item.clarityScore}/100
                        </Badge>
                      </div>
                      <div className="mt-2 flex items-center justify-between text-[11px] text-muted-foreground">
                        <span>{item.inferredRealLevel}</span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDelete(item.id);
                          }}
                          className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-destructive transition-opacity"
                          title="Delete decode"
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

          {/* 0-Credit Benchmark Samples */}
          <Card className="border-border/80 bg-card/60">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold flex items-center gap-1.5">
                <Sparkles size={14} className="text-amber-400" />
                Benchmark Decodes (0 Credits)
              </CardTitle>
              <CardDescription className="text-xs">
                Compare a chaotic stealth wishlist trap against a crisp Staff posting.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {Object.values(JOB_DECODER_PRESETS).map((preset) => (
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
          {isComposeMode || !activeDecode ? (
            <Card className="border-border/80 bg-card/70">
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <CardTitle className="text-lg">
                      Scan a Job Description for Hidden Signals
                    </CardTitle>
                    <CardDescription className="text-xs mt-1">
                      Exposes toxic euphemisms, uncalibrated level creep &amp; missing comp clarity before you apply (1 Credit).
                    </CardDescription>
                  </div>
                  {activeDecode && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setIsComposeMode(false)}
                      className="text-xs"
                    >
                      View Last Decode
                    </Button>
                  )}
                </div>
              </CardHeader>
              <CardContent className="space-y-5">
                {savedJobs.length > 0 && (
                  <div className="p-3 rounded-lg bg-muted/40 border border-border/60 space-y-2">
                    <label className="text-xs font-medium flex items-center gap-1.5 text-muted-foreground">
                      <Briefcase size={13} className="text-amber-400" />
                      Quick-Import from Saved Jobs (/jobs)
                    </label>
                    <select
                      value={selectedJobId}
                      onChange={(e) => handleImportJob(e.target.value)}
                      className="w-full h-9 rounded-md border border-input bg-background px-3 text-xs"
                    >
                      <option value="">-- Paste manually or select a saved posting --</option>
                      {savedJobs.map((j) => (
                        <option key={j.id} value={j.id}>
                          {j.company} — {j.position}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-muted-foreground">
                      Company Name
                    </label>
                    <Input
                      value={company}
                      onChange={(e) => setCompany(e.target.value)}
                      placeholder="e.g. Stripe, Stealth AI"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-muted-foreground">
                      Listed Role Title
                    </label>
                    <Input
                      value={position}
                      onChange={(e) => setPosition(e.target.value)}
                      placeholder="e.g. Founding Engineer, Staff SWE"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-muted-foreground">
                    Full Job Description Text
                  </label>
                  <Textarea
                    rows={8}
                    value={rawJdText}
                    onChange={(e) => setRawJdText(e.target.value)}
                    placeholder="Paste the complete LinkedIn / Greenhouse / Lever job description here..."
                    className="text-xs leading-relaxed"
                  />
                </div>

                <div className="flex justify-end pt-2">
                  <Button
                    onClick={handleRunDecode}
                    disabled={isPending}
                    className="gap-2 bg-amber-600 hover:bg-amber-700 text-white"
                  >
                    {isPending ? (
                      <Loader2 size={15} className="animate-spin" />
                    ) : (
                      <Wand2 size={15} />
                    )}
                    Decode JD Signals (1 Credit)
                  </Button>
                </div>
              </CardContent>
            </Card>
          ) : (
            <>
              {/* Score & Verdict Banner */}
              <Card className="border-border/80 bg-card/70">
                <CardContent className="p-5">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="outline" className="text-xs">
                          {activeDecode.company}
                        </Badge>
                        <Badge variant="secondary" className="text-xs">
                          Inferred: {activeDecode.inferredRealLevel}
                        </Badge>
                        <Badge
                          variant="outline"
                          className={`text-xs ${scoreColor(activeDecode.clarityScore)}`}
                        >
                          {activeDecode.applyVerdict.replace(/_/g, " ")}
                        </Badge>
                      </div>
                      <h2 className="text-lg font-bold">{activeDecode.position}</h2>
                      <p className="text-xs text-muted-foreground">
                        {activeDecode.report.summaryDiagnosis}
                      </p>
                    </div>

                    <div
                      className={`px-4 py-2.5 rounded-xl border text-center shrink-0 ${scoreColor(
                        activeDecode.clarityScore
                      )}`}
                    >
                      <div className="text-2xl font-bold font-mono">
                        {activeDecode.clarityScore}/100
                      </div>
                      <div className="text-[10px] uppercase tracking-wider font-semibold">
                        Clarity Score
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Tabs defaultValue="signals" className="space-y-4">
                <TabsList>
                  <TabsTrigger value="signals">
                    Decoded Phrases ({activeDecode.report.decodedSignals.length})
                  </TabsTrigger>
                  <TabsTrigger value="questions">
                    HM Screen Questions ({activeDecode.report.hmScreenQuestions.length})
                  </TabsTrigger>
                  <TabsTrigger value="hooks">Resume Positioning Hooks</TabsTrigger>
                </TabsList>

                {/* Tab 1: Translated JD Phrases */}
                <TabsContent value="signals" className="space-y-4">
                  <Card className="border-border/80 bg-card/60">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm font-semibold flex items-center gap-1.5">
                        <ShieldAlert size={15} className="text-amber-400" />
                        Phrase-by-Phrase Subtext Translation
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      {activeDecode.report.decodedSignals.map((sig, i) => (
                        <div
                          key={i}
                          className="p-3.5 rounded-lg bg-background/50 border border-border/60 space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold flex items-center gap-1.5">
                              {sig.severity === "GREEN_FLAG" ? (
                                <CheckCircle2 size={13} className="text-emerald-400" />
                              ) : (
                                <AlertTriangle size={13} className="text-amber-400" />
                              )}
                              {sig.quotedPhrase}
                            </span>
                            <Badge
                              variant="outline"
                              className={`text-[10px] ${severityBadge(sig.severity)}`}
                            >
                              {sig.severity.replace(/_/g, " ")}
                            </Badge>
                          </div>
                          <p className="text-xs text-muted-foreground">
                            <strong>Translation:</strong> {sig.decodedTranslation}
                          </p>
                          <p className="text-xs text-sky-400">
                            <strong>Verify in screen:</strong> {sig.verificationQuestion}
                          </p>
                        </div>
                      ))}
                    </CardContent>
                  </Card>

                  <Card className="border-border/80 bg-card/60">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm font-semibold flex items-center gap-1.5 text-emerald-400">
                        <CheckCircle2 size={15} />
                        Maturity &amp; Transparency Green Flags
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-1.5">
                      {activeDecode.report.greenFlags.map((gf, idx) => (
                        <div key={idx} className="text-xs flex items-start gap-2">
                          <Check size={13} className="text-emerald-400 shrink-0 mt-0.5" />
                          <span>{gf}</span>
                        </div>
                      ))}
                    </CardContent>
                  </Card>
                </TabsContent>

                {/* Tab 2: Screen Questions */}
                <TabsContent value="questions" className="space-y-3">
                  <Card className="border-border/80 bg-card/60">
                    <CardHeader className="pb-2">
                      <div className="flex items-center justify-between gap-2">
                        <CardTitle className="text-sm font-semibold flex items-center gap-1.5">
                          <HelpCircle size={15} className="text-sky-400" />
                          Polite Screen Questions to Smoke-Test Role Reality
                        </CardTitle>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() =>
                            handleCopy(
                              activeDecode.report.hmScreenQuestions
                                .map((q, idx) => `${idx + 1}. ${q}`)
                                .join("\n"),
                              "qs-all",
                              "Copied screen questions!"
                            )
                          }
                          className="h-7 gap-1 text-xs"
                        >
                          {copiedKey === "qs-all" ? (
                            <Check size={12} className="text-emerald-400" />
                          ) : (
                            <Copy size={12} />
                          )}
                          Copy All
                        </Button>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-2.5">
                      {activeDecode.report.hmScreenQuestions.map((q, idx) => (
                        <div
                          key={idx}
                          className="p-3 rounded-lg bg-background/60 border border-border/60 text-xs flex items-start justify-between gap-3"
                        >
                          <span>
                            <strong className="text-sky-400 mr-1.5">Q{idx + 1}.</strong>
                            {q}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleCopy(q, `q-${idx}`, "Copied question")}
                            className="text-muted-foreground hover:text-foreground shrink-0"
                            title="Copy question"
                          >
                            {copiedKey === `q-${idx}` ? (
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

                {/* Tab 3: Resume Hooks */}
                <TabsContent value="hooks" className="space-y-3">
                  <Card className="border-border/80 bg-card/60">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm font-semibold flex items-center gap-1.5">
                        <Target size={15} className="text-amber-400" />
                        Top 3 Resume &amp; Pitch Angles for {activeDecode.company}
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-2.5">
                      {activeDecode.report.top3ResumeHooks.map((hook, idx) => (
                        <div
                          key={idx}
                          className="p-3 rounded-lg bg-background/60 border border-border/60 text-xs leading-relaxed"
                        >
                          <strong className="text-amber-400 mr-1.5">Hook {idx + 1}:</strong>
                          {hook}
                        </div>
                      ))}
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
