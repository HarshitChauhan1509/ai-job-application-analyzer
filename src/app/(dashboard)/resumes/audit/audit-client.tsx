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
  Eye,
  Sparkles,
  PlusCircle,
  AlertTriangle,
  CheckCircle2,
  Copy,
  Check,
  Loader2,
  Trash2,
  Zap,
  Eraser,
  Wand2,
  ArrowLeft,
  ChevronRight,
  FileText,
} from "lucide-react";
import {
  ResumeEyeScanItem,
  TailoredImportOption,
  runResumeEyeScanAction,
  loadPresetEyeScanAction,
  deleteEyeScanAction,
} from "@/app/actions/eye-scan";
import {
  EYE_SCAN_PRESETS,
  EYE_SCAN_TRACKS,
  ResumeTrackTarget,
} from "@/lib/ai/eye-scan-auditor";

interface AuditClientProps {
  initialScans: ResumeEyeScanItem[];
  tailoredOptions: TailoredImportOption[];
  initialCreditBalance: number;
}

export function AuditClient({
  initialScans,
  tailoredOptions,
  initialCreditBalance,
}: AuditClientProps) {
  const { toast } = useToast();
  const [isPending, startTransition] = useTransition();

  const [scans, setScans] = useState<ResumeEyeScanItem[]>(initialScans);
  const [selectedId, setSelectedId] = useState<string | null>(
    initialScans[0]?.id || null
  );
  const [isComposeMode, setIsComposeMode] = useState<boolean>(
    initialScans.length === 0
  );
  const [creditBalance, setCreditBalance] = useState<number>(initialCreditBalance);
  const [lowCreditsOpen, setLowCreditsOpen] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [checkedItems, setCheckedItems] = useState<Record<string, boolean>>({});

  // Form inputs
  const [trackInput, setTrackInput] = useState<ResumeTrackTarget>("STAFF_BACKEND");
  const [companyTargetInput, setCompanyTargetInput] = useState("");
  const [resumeTextInput, setResumeTextInput] = useState("");

  const activeScan = useMemo(
    () => scans.find((s) => s.id === selectedId) || scans[0] || null,
    [scans, selectedId]
  );

  const handleCopy = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    toast({ title: "Copied rewritten top-third" });
    setTimeout(() => setCopiedKey(null), 1500);
  };

  const handleImportTailored = (tailoredId: string) => {
    const found = tailoredOptions.find((t) => t.id === tailoredId);
    if (!found) return;
    setCompanyTargetInput(found.targetCompany);
    setResumeTextInput(found.formattedText);
    toast({ title: `Imported "${found.title}" into Eye-Scan` });
  };

  const handleFillSample = (presetId: string) => {
    const preset = EYE_SCAN_PRESETS[presetId];
    if (!preset) return;
    setTrackInput(preset.targetRoleTrack);
    setCompanyTargetInput(preset.companyTarget);
    setResumeTextInput(preset.resumeSnapshotText);
    toast({ title: "Loaded sample resume draft" });
  };

  const handleRunScan = (e: React.FormEvent) => {
    e.preventDefault();
    if (resumeTextInput.trim().length < 40) {
      toast({
        title: "Need more resume text",
        description: "Paste your resume header, summary, and top experience bullets (40+ chars).",
        variant: "destructive",
      });
      return;
    }

    startTransition(async () => {
      const res = await runResumeEyeScanAction({
        targetRoleTrack: trackInput,
        companyTarget: companyTargetInput,
        resumeSnapshotText: resumeTextInput,
      });

      if (!res.success) {
        if (typeof res.creditBalance === "number" && res.creditBalance < 1) {
          setCreditBalance(res.creditBalance);
          setLowCreditsOpen(true);
        } else {
          toast({
            title: "Scan failed",
            description: res.error || "Please try again.",
            variant: "destructive",
          });
        }
        return;
      }

      if (typeof res.creditBalance === "number") {
        setCreditBalance(res.creditBalance);
      }

      if (res.scan) {
        setScans((prev) => [res.scan!, ...prev]);
        setSelectedId(res.scan.id);
        setIsComposeMode(false);
        toast({
          title: `6-Sec Eye-Scan Score: ${res.scan.scanScore}/100`,
          description: res.scan.firstImpressionVerdict,
        });
      }
    });
  };

  const handleLoadPreset = (presetId: string) => {
    startTransition(async () => {
      const res = await loadPresetEyeScanAction(presetId);
      if (res.success && res.scan) {
        setScans((prev) => [res.scan!, ...prev]);
        setSelectedId(res.scan.id);
        setIsComposeMode(false);
        toast({ title: "Loaded benchmark Eye-Scan" });
      }
    });
  };

  const handleDelete = (id: string) => {
    startTransition(async () => {
      const res = await deleteEyeScanAction(id);
      if (res.success) {
        const remaining = scans.filter((s) => s.id !== id);
        setScans(remaining);
        if (selectedId === id) {
          setSelectedId(remaining[0]?.id || null);
          if (remaining.length === 0) setIsComposeMode(true);
        }
        toast({ title: "Eye-scan removed" });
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
              className="bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/30 font-semibold gap-1"
            >
              <Eye size={12} /> 6-Second Recruiter Skim Simulator
            </Badge>
            <Badge variant="outline" className="text-xs font-mono">
              {creditBalance} AI Credits
            </Badge>
          </div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight">
            6-Second Recruiter Eye-Scan &amp; Rejection Auditor
          </h1>
          <p className="text-sm text-muted-foreground max-w-2xl">
            See what a tired human tech recruiter spots in the first 6 seconds—fix title dilution, purge passive fluff, catch tenure triggers, and rewrite your top-third summary.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Link href="/resumes">
            <Button variant="outline" size="sm" className="gap-1.5">
              <ArrowLeft size={14} /> Resumes Hub
            </Button>
          </Link>
          <Link href="/improve">
            <Button variant="outline" size="sm" className="gap-1.5">
              <Wand2 size={14} /> Bullet Improver
            </Button>
          </Link>
          <Button
            size="sm"
            onClick={() => setIsComposeMode((prev) => !prev)}
            className="gap-1.5 font-semibold"
          >
            <PlusCircle size={15} />
            <span>{isComposeMode && activeScan ? "View Active Scan" : "New 6s Eye-Scan"}</span>
          </Button>
        </div>
      </div>

      {/* Main Split Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Sidebar */}
        <div className="lg:col-span-4 space-y-4">
          <Card className="border-border/80">
            <CardHeader className="pb-2.5">
              <CardTitle className="text-base flex items-center justify-between">
                <span>Saved Eye-Scans</span>
                <Badge variant="secondary" className="font-mono text-xs">
                  {scans.length}
                </Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 max-h-[340px] overflow-y-auto">
              {scans.length === 0 ? (
                <p className="text-xs text-muted-foreground text-center py-5">
                  Paste your resume snippet on the right or inspect a comparison sample below.
                </p>
              ) : (
                scans.map((sc) => {
                  const active = !isComposeMode && activeScan?.id === sc.id;
                  return (
                    <button
                      key={sc.id}
                      type="button"
                      onClick={() => {
                        setSelectedId(sc.id);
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
                          <div className="font-semibold text-xs truncate">
                            {sc.targetRoleTrack.replace(/_/g, " ")}
                            {sc.companyTarget ? ` • ${sc.companyTarget}` : ""}
                          </div>
                          <div className="text-[11px] text-muted-foreground truncate mt-0.5">
                            {sc.firstImpressionVerdict}
                          </div>
                        </div>
                        <Badge
                          className={`font-mono text-[10px] shrink-0 ${
                            sc.scanScore >= 80
                              ? "bg-emerald-600 text-white"
                              : sc.scanScore >= 64
                                ? "bg-amber-600 text-white"
                                : "bg-rose-600 text-white"
                          }`}
                        >
                          {sc.scanScore}/100
                        </Badge>
                      </div>
                      <div className="mt-1.5 flex items-center justify-end text-[10px] text-primary font-medium">
                        Inspect <ChevronRight size={11} />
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
                Weak vs. Strong Resume Samples
              </CardTitle>
              <CardDescription className="text-xs">
                Compare vague generic openings vs. Staff fast-track resumes (0 credits).
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {Object.values(EYE_SCAN_PRESETS).map((preset) => (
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
          {isComposeMode || !activeScan ? (
            <Card className="border-border/90 shadow-xs">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Sparkles size={18} className="text-primary" />
                  Run 6-Second Recruiter Eye-Scan
                </CardTitle>
                <CardDescription className="text-xs">
                  Costs 1 AI credit. Paste your resume header, summary, and top experience roles (or import a tailored variant).
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleRunScan} className="space-y-4">
                  {tailoredOptions.length > 0 && (
                    <div className="p-3 rounded-lg border border-blue-500/25 bg-blue-500/5 space-y-1.5">
                      <label className="text-xs font-semibold flex items-center gap-1.5 text-blue-600 dark:text-blue-400">
                        <FileText size={13} />
                        Import Saved Tailored Resume (Optional)
                      </label>
                      <select
                        defaultValue=""
                        onChange={(e) => {
                          if (e.target.value) handleImportTailored(e.target.value);
                        }}
                        className="w-full h-9 rounded-md border border-input bg-background px-3 text-xs"
                      >
                        <option value="">-- Choose a Tailored Resume to audit --</option>
                        {tailoredOptions.map((tr) => (
                          <option key={tr.id} value={tr.id}>
                            {tr.title} ({tr.targetCompany})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <label className="text-xs font-medium">Target Role Calibration</label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {EYE_SCAN_TRACKS.map((tr) => (
                        <button
                          key={tr.value}
                          type="button"
                          onClick={() => setTrackInput(tr.value)}
                          className={`text-left p-2.5 rounded-lg border text-xs transition-all ${
                            trackInput === tr.value
                              ? "border-primary bg-primary/10 text-foreground"
                              : "border-border hover:bg-muted/50 text-muted-foreground"
                          }`}
                        >
                          <div className="font-semibold text-foreground">{tr.label}</div>
                          <div className="text-[10px] mt-0.5">{tr.anchorCue}</div>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-medium">Target Company (Optional)</label>
                    <Input
                      value={companyTargetInput}
                      onChange={(e) => setCompanyTargetInput(e.target.value)}
                      placeholder="e.g. Stripe, Linear, Anthropic"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="text-xs font-medium">
                        Paste Top Third &amp; Experience Text *
                      </label>
                      <div className="flex items-center gap-1.5">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-6 px-2 text-[11px]"
                          onClick={() => handleFillSample("fluffy_vague_draft")}
                        >
                          Sample: Vague Draft
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-6 px-2 text-[11px]"
                          onClick={() => handleFillSample("strong_staff_draft")}
                        >
                          Sample: Staff Draft
                        </Button>
                      </div>
                    </div>
                    <Textarea
                      value={resumeTextInput}
                      onChange={(e) => setResumeTextInput(e.target.value)}
                      rows={7}
                      required
                      placeholder="Paste your Name/Headline, Summary, and latest 2 experience blocks..."
                      className="text-xs leading-relaxed font-mono"
                    />
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2">
                    {activeScan && (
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
                        <Eye size={15} />
                      )}
                      <span>Run 6s Eye-Scan (1 Credit)</span>
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-5">
              {/* Verdict Summary Header */}
              <Card
                className={`border-2 ${
                  activeScan.scanScore >= 80
                    ? "border-emerald-500/35 bg-emerald-500/[0.03]"
                    : activeScan.scanScore >= 64
                      ? "border-amber-500/35 bg-amber-500/[0.03]"
                      : "border-rose-500/35 bg-rose-500/[0.03]"
                }`}
              >
                <CardHeader className="pb-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge
                          className={
                            activeScan.scanScore >= 80
                              ? "bg-emerald-600 text-white"
                              : activeScan.scanScore >= 64
                                ? "bg-amber-600 text-white"
                                : "bg-rose-600 text-white"
                          }
                        >
                          {activeScan.firstImpressionVerdict}
                        </Badge>
                        <Badge variant="outline" className="text-[11px]">
                          Above-the-Fold: {activeScan.report.aboveTheFoldGrade}
                        </Badge>
                      </div>
                      <CardTitle className="text-xl pt-1">
                        {activeScan.targetRoleTrack.replace(/_/g, " ")}
                        {activeScan.companyTarget ? ` — ${activeScan.companyTarget}` : ""}
                      </CardTitle>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <Badge className="text-base font-mono px-3 py-1 bg-foreground text-background">
                        {activeScan.scanScore}/100
                      </Badge>
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={isPending}
                        onClick={() => handleDelete(activeScan.id)}
                        className="text-destructive hover:bg-destructive/10"
                      >
                        <Trash2 size={14} />
                      </Button>
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs pt-0">
                  <div className="p-2.5 rounded-lg border border-border/60 bg-background/70">
                    <span className="text-muted-foreground block">Quantified Metrics Found</span>
                    <span className="text-base font-bold font-mono">
                      {activeScan.report.quantifiedMetricCount}
                    </span>
                  </div>
                  <div className="p-2.5 rounded-lg border border-border/60 bg-background/70">
                    <span className="text-muted-foreground block">Line Metric Density</span>
                    <span className="text-base font-bold font-mono">
                      {activeScan.report.bulletDensityPct}%
                    </span>
                  </div>
                  <div className="p-2.5 rounded-lg border border-border/60 bg-background/70">
                    <span className="text-muted-foreground block">Fluff Terms Flagged</span>
                    <span className="text-base font-bold font-mono">
                      {activeScan.report.buzzwordPurgeList.length}
                    </span>
                  </div>
                </CardContent>
              </Card>

              {/* 3 Tabs */}
              <Card className="border-border/90">
                <CardContent className="pt-5">
                  <Tabs defaultValue="skim">
                    <TabsList className="grid w-full grid-cols-3">
                      <TabsTrigger value="skim" className="text-xs gap-1.5">
                        <Eye size={13} /> 6s Trace &amp; Triggers
                      </TabsTrigger>
                      <TabsTrigger value="purge" className="text-xs gap-1.5">
                        <Eraser size={13} /> Buzzword Purge ({activeScan.report.buzzwordPurgeList.length})
                      </TabsTrigger>
                      <TabsTrigger value="rewrite" className="text-xs gap-1.5">
                        <Wand2 size={13} /> Top-Third Rewrite
                      </TabsTrigger>
                    </TabsList>

                    <TabsContent value="skim" className="mt-4 space-y-4 text-xs">
                      <div className="p-4 rounded-xl border border-blue-500/25 bg-blue-500/5 space-y-2">
                        <h4 className="font-semibold text-blue-600 dark:text-blue-400">
                          What a Recruiter Notices in Seconds 1–6
                        </h4>
                        <ul className="space-y-1.5 text-foreground">
                          {activeScan.report.whatRecruiterNoticesIn6Seconds.map((obs, idx) => (
                            <li key={idx}>{obs}</li>
                          ))}
                        </ul>
                      </div>

                      <div className="space-y-2.5">
                        <h4 className="font-semibold uppercase text-[10px] tracking-wider text-muted-foreground">
                          Rejection &amp; Pass-Over Triggers
                        </h4>
                        {activeScan.report.rejectionTriggers.map((rt, idx) => (
                          <Card
                            key={idx}
                            className={
                              rt.severity === "HIGH"
                                ? "border-rose-500/35 bg-rose-500/[0.03]"
                                : "border-amber-500/35 bg-amber-500/[0.03]"
                            }
                          >
                            <CardHeader className="pb-1.5 pt-3">
                              <div className="flex items-center justify-between gap-2">
                                <CardTitle className="text-sm flex items-center gap-1.5">
                                  <AlertTriangle size={13} className="text-rose-500" />
                                  {rt.trigger}
                                </CardTitle>
                                <Badge variant="outline" className="text-[10px] font-mono">
                                  {rt.severity}
                                </Badge>
                              </div>
                            </CardHeader>
                            <CardContent className="space-y-1.5 text-xs">
                              <p className="text-muted-foreground">
                                <strong className="text-foreground">Recruiter Reaction:</strong>{" "}
                                {rt.recruiterReaction}
                              </p>
                              <p className="text-emerald-600 dark:text-emerald-400">
                                <strong>Fix:</strong> {rt.fixScript}
                              </p>
                            </CardContent>
                          </Card>
                        ))}
                      </div>
                    </TabsContent>

                    <TabsContent value="purge" className="mt-4 space-y-3 text-xs">
                      {activeScan.report.buzzwordPurgeList.length === 0 ? (
                        <div className="p-6 rounded-xl border border-emerald-500/30 bg-emerald-500/5 text-center space-y-1">
                          <CheckCircle2 size={20} className="mx-auto text-emerald-500" />
                          <p className="font-semibold text-sm text-foreground">
                            Zero Resume Clichés Flagged!
                          </p>
                          <p className="text-muted-foreground">
                            Clean active engineering language detected above the fold.
                          </p>
                        </div>
                      ) : (
                        activeScan.report.buzzwordPurgeList.map((bw, idx) => (
                          <div
                            key={idx}
                            className="p-3.5 rounded-xl border border-amber-500/30 bg-amber-500/5 space-y-1"
                          >
                            <div className="font-semibold text-rose-600 dark:text-rose-400 line-through">
                              &ldquo;{bw.phrase}&rdquo;
                            </div>
                            <div className="text-foreground">{bw.replacementTip}</div>
                          </div>
                        ))
                      )}
                    </TabsContent>

                    <TabsContent value="rewrite" className="mt-4 space-y-4">
                      <div className="p-4 rounded-xl border border-emerald-500/30 bg-emerald-500/5 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                            Calibrated Top-Third Headline &amp; Summary
                          </span>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() =>
                              handleCopy(activeScan.report.rewrittenTopThird, "top")
                            }
                            className="h-7 px-2 text-xs gap-1"
                          >
                            {copiedKey === "top" ? (
                              <Check size={12} className="text-emerald-500" />
                            ) : (
                              <Copy size={12} />
                            )}
                            Copy Rewrite
                          </Button>
                        </div>
                        <pre className="whitespace-pre-wrap font-sans text-sm text-foreground leading-relaxed">
                          {activeScan.report.rewrittenTopThird}
                        </pre>
                      </div>

                      <div className="space-y-2">
                        <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                          Fix Checklist Before Submitting
                        </h4>
                        {activeScan.report.actionChecklist.map((item, idx) => {
                          const k = `${activeScan.id}-${idx}`;
                          const done = Boolean(checkedItems[k]);
                          return (
                            <button
                              key={idx}
                              type="button"
                              onClick={() =>
                                setCheckedItems((prev) => ({ ...prev, [k]: !done }))
                              }
                              className={`w-full text-left p-3 rounded-lg border flex items-center gap-2.5 text-xs ${
                                done
                                  ? "border-emerald-500/30 bg-emerald-500/5"
                                  : "border-border/70 bg-background hover:bg-muted/30"
                              }`}
                            >
                              <CheckCircle2
                                size={15}
                                className={
                                  done ? "text-emerald-500 shrink-0" : "text-muted-foreground shrink-0"
                                }
                              />
                              <span className={done ? "line-through text-muted-foreground" : "text-foreground"}>
                                {item}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </TabsContent>
                  </Tabs>
                </CardContent>
              </Card>
            </div>
          )}
        </div>
      </div>

      <LowCreditsModal
        open={lowCreditsOpen}
        onOpenChange={setLowCreditsOpen}
        requiredCredits={1}
        currentBalance={creditBalance}
        actionName="Run 6-Second Recruiter Eye-Scan"
      />
    </div>
  );
}
