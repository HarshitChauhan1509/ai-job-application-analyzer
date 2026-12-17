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
import { useToast } from "@/hooks/use-toast";
import { LowCreditsModal } from "@/components/credits/low-credits-modal";
import {
  SearchCheck,
  Sparkles,
  PlusCircle,
  AlertTriangle,
  CheckCircle2,
  Copy,
  Check,
  Loader2,
  Trash2,
  Zap,
  ShieldCheck,
  HelpCircle,
  ChevronRight,
  Activity,
} from "lucide-react";
import {
  CompanyDiligenceItem,
  DiligenceAppOption,
  runCompanyDiligenceAction,
  loadPresetDiligenceAction,
  deleteCompanyDiligenceAction,
} from "@/app/actions/diligence";
import {
  DILIGENCE_PRESETS,
  DILIGENCE_STAGES,
  DiligenceStage,
} from "@/lib/ai/diligence-generator";

interface DiligenceClientProps {
  initialAudits: CompanyDiligenceItem[];
  initialApplications: DiligenceAppOption[];
  initialCreditBalance: number;
  prefillCompany?: string;
  prefillRole?: string;
  prefillApplicationId?: string;
}

export function DiligenceClient({
  initialAudits,
  initialApplications,
  initialCreditBalance,
  prefillCompany,
  prefillRole,
  prefillApplicationId,
}: DiligenceClientProps) {
  const { toast } = useToast();
  const [isPending, startTransition] = useTransition();

  const [audits, setAudits] = useState<CompanyDiligenceItem[]>(initialAudits);
  const [selectedId, setSelectedId] = useState<string | null>(
    initialAudits[0]?.id || null
  );
  const [isComposeMode, setIsComposeMode] = useState<boolean>(
    Boolean(prefillCompany || prefillRole || initialAudits.length === 0)
  );
  const [creditBalance, setCreditBalance] = useState<number>(initialCreditBalance);
  const [lowCreditsOpen, setLowCreditsOpen] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [checkedVerifications, setCheckedVerifications] = useState<Record<string, boolean>>({});

  // Form state
  const [applicationId, setApplicationId] = useState<string>(prefillApplicationId || "");
  const [companyInput, setCompanyInput] = useState<string>(prefillCompany || "");
  const [roleInput, setRoleInput] = useState<string>(prefillRole || "");
  const [stageInput, setStageInput] = useState<DiligenceStage>("GROWTH_UNICORN");
  const [notesInput, setNotesInput] = useState<string>("");

  const activeAudit = useMemo(
    () => audits.find((a) => a.id === selectedId) || audits[0] || null,
    [audits, selectedId]
  );

  const handleCopy = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    toast({ title: "Question copied to clipboard" });
    setTimeout(() => setCopiedKey(null), 1500);
  };

  const handleAppSelect = (appId: string) => {
    setApplicationId(appId);
    const found = initialApplications.find((a) => a.id === appId);
    if (found) {
      setCompanyInput(found.company);
      setRoleInput(found.position);
    }
  };

  const handleRunDiligence = (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyInput.trim() || !roleInput.trim()) {
      toast({
        title: "Missing company or role",
        description: "Company name and target role are required.",
        variant: "destructive",
      });
      return;
    }

    startTransition(async () => {
      const res = await runCompanyDiligenceAction({
        applicationId: applicationId || undefined,
        company: companyInput,
        role: roleInput,
        companyStage: stageInput,
        interviewerNotes: notesInput,
      });

      if (!res.success) {
        if (typeof res.creditBalance === "number" && res.creditBalance < 1) {
          setCreditBalance(res.creditBalance);
          setLowCreditsOpen(true);
        } else {
          toast({
            title: "Diligence audit failed",
            description: res.error || "Please try again.",
            variant: "destructive",
          });
        }
        return;
      }

      if (typeof res.creditBalance === "number") {
        setCreditBalance(res.creditBalance);
      }

      if (res.audit) {
        setAudits((prev) => [res.audit!, ...prev]);
        setSelectedId(res.audit.id);
        setIsComposeMode(false);
        toast({
          title: `Org Health Score: ${res.audit.healthScore}/100`,
          description: res.audit.verdictLabel,
        });
      }
    });
  };

  const handleLoadPreset = (presetId: string) => {
    startTransition(async () => {
      const res = await loadPresetDiligenceAction(presetId);
      if (res.success && res.audit) {
        setAudits((prev) => [res.audit!, ...prev]);
        setSelectedId(res.audit.id);
        setIsComposeMode(false);
        toast({ title: `Loaded ${res.audit.company} diligence sample` });
      }
    });
  };

  const handleDelete = (id: string) => {
    startTransition(async () => {
      const res = await deleteCompanyDiligenceAction(id);
      if (res.success) {
        const remaining = audits.filter((a) => a.id !== id);
        setAudits(remaining);
        if (selectedId === id) {
          setSelectedId(remaining[0]?.id || null);
          if (remaining.length === 0) setIsComposeMode(true);
        }
        toast({ title: "Diligence audit removed" });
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
              className="bg-teal-500/10 text-teal-600 dark:text-teal-400 border-teal-500/30 font-semibold gap-1"
            >
              <SearchCheck size={12} /> Reverse-Interview Diligence
            </Badge>
            <Badge variant="outline" className="text-xs font-mono">
              {creditBalance} AI Credits
            </Badge>
          </div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight">
            Engineering Culture &amp; Org Due-Diligence Studio
          </h1>
          <p className="text-sm text-muted-foreground max-w-2xl">
            Spot re-org instability, promo freezes, CI/on-call toil, and equity traps before you sign—backed by diagnostic questions tailored for every interviewer.
          </p>
        </div>

        <Button
          size="sm"
          onClick={() => setIsComposeMode((prev) => !prev)}
          className="gap-1.5 font-semibold shrink-0"
        >
          <PlusCircle size={15} />
          <span>{isComposeMode && activeAudit ? "View Active Audit" : "New Org Audit"}</span>
        </Button>
      </div>

      {/* Main Split Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Sidebar */}
        <div className="lg:col-span-4 space-y-4">
          <Card className="border-border/80">
            <CardHeader className="pb-2.5">
              <CardTitle className="text-base flex items-center justify-between">
                <span>Org Diligence Audits</span>
                <Badge variant="secondary" className="font-mono text-xs">
                  {audits.length}
                </Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 max-h-[340px] overflow-y-auto">
              {audits.length === 0 ? (
                <p className="text-xs text-muted-foreground text-center py-5">
                  No org audits logged yet. Analyze a company or load a sample below.
                </p>
              ) : (
                audits.map((aud) => {
                  const active = !isComposeMode && activeAudit?.id === aud.id;
                  return (
                    <button
                      key={aud.id}
                      type="button"
                      onClick={() => {
                        setSelectedId(aud.id);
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
                          <div className="font-semibold text-sm truncate">{aud.company}</div>
                          <div className="text-xs text-muted-foreground truncate">
                            {aud.role}
                          </div>
                        </div>
                        <Badge
                          className={`font-mono text-[10px] shrink-0 ${
                            aud.healthScore >= 80
                              ? "bg-emerald-600 text-white"
                              : aud.healthScore >= 66
                                ? "bg-amber-600 text-white"
                                : "bg-rose-600 text-white"
                          }`}
                        >
                          {aud.healthScore}/100
                        </Badge>
                      </div>
                      <div className="mt-1.5 flex items-center justify-between text-[10px] text-muted-foreground">
                        <span className="truncate">{aud.verdictLabel}</span>
                        <ChevronRight size={11} className="shrink-0 text-primary" />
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
                Instant Diligence Case Samples
              </CardTitle>
              <CardDescription className="text-xs">
                Inspect realistic yellow/green org audits immediately (0 credits).
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {Object.values(DILIGENCE_PRESETS).map((preset) => (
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
          {isComposeMode || !activeAudit ? (
            <Card className="border-border/90 shadow-xs">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Sparkles size={18} className="text-primary" />
                  Audit Engineering Culture &amp; Generate Probing Questions
                </CardTitle>
                <CardDescription className="text-xs">
                  Costs 1 AI credit. Combines interviewer clues, saved Debrief notes, and cached Dossier signals.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleRunDiligence} className="space-y-4">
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
                        <option value="">-- Standalone Diligence Audit --</option>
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
                      <label className="text-xs font-medium">Company Name *</label>
                      <Input
                        value={companyInput}
                        onChange={(e) => setCompanyInput(e.target.value)}
                        placeholder="e.g. Stripe, Scale AI, Seed DevTool"
                        required
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium">Role Target *</label>
                      <Input
                        value={roleInput}
                        onChange={(e) => setRoleInput(e.target.value)}
                        placeholder="e.g. Staff Backend Engineer"
                        required
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-medium">Company Stage Profile</label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {DILIGENCE_STAGES.map((st) => (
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
                          <div className="text-[10px] mt-0.5">{st.keyRiskFocus}</div>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-medium">
                      Interviewer Clues, Red-Flag Vibes, or Notes Heard So Far (Optional)
                    </label>
                    <Textarea
                      value={notesInput}
                      onChange={(e) => setNotesInput(e.target.value)}
                      rows={4}
                      placeholder="e.g. Mentioned 2 reorgs this year, CI takes 35 mins, recruiter avoided sharing promo counts, or conversely 28m runway + fast daily deploys..."
                      className="text-xs"
                    />
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2">
                    {activeAudit && (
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
                      <span>Run Culture Diligence (1 Credit)</span>
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-5">
              {/* Verdict Header */}
              <Card
                className={`border-2 ${
                  activeAudit.healthScore >= 80
                    ? "border-emerald-500/35 bg-emerald-500/[0.03]"
                    : activeAudit.healthScore >= 66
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
                            activeAudit.healthScore >= 80
                              ? "bg-emerald-600 text-white"
                              : activeAudit.healthScore >= 66
                                ? "bg-amber-600 text-white"
                                : "bg-rose-600 text-white"
                          }
                        >
                          {activeAudit.verdictLabel}
                        </Badge>
                        <Badge variant="outline" className="text-[11px]">
                          {activeAudit.companyStage.replace(/_/g, " ")}
                        </Badge>
                      </div>
                      <CardTitle className="text-xl pt-1">
                        {activeAudit.company} — {activeAudit.role}
                      </CardTitle>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <Badge className="text-base font-mono px-3 py-1 bg-foreground text-background">
                        {activeAudit.healthScore}/100
                      </Badge>
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={isPending}
                        onClick={() => handleDelete(activeAudit.id)}
                        className="text-destructive hover:bg-destructive/10"
                      >
                        <Trash2 size={14} />
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    {activeAudit.report.executiveTakeaway}
                  </p>
                </CardContent>
              </Card>

              {/* Tabs */}
              <Card className="border-border/90">
                <CardContent className="pt-5">
                  <Tabs defaultValue="scorecard">
                    <TabsList className="grid w-full grid-cols-3">
                      <TabsTrigger value="scorecard" className="text-xs gap-1.5">
                        <Activity size={13} /> Org Health &amp; Flags
                      </TabsTrigger>
                      <TabsTrigger value="questions" className="text-xs gap-1.5">
                        <HelpCircle size={13} /> Probing Questions
                      </TabsTrigger>
                      <TabsTrigger value="presign" className="text-xs gap-1.5">
                        <ShieldCheck size={13} /> Pre-Sign Checks
                      </TabsTrigger>
                    </TabsList>

                    <TabsContent value="scorecard" className="mt-4 space-y-4">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                        {activeAudit.report.pillarScores.map((p, idx) => (
                          <div
                            key={idx}
                            className="p-3.5 rounded-xl border border-border/70 bg-muted/20 space-y-2"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-semibold text-foreground">{p.pillar}</span>
                              <Badge
                                variant="outline"
                                className={`font-mono text-[10px] ${
                                  p.status === "GREEN"
                                    ? "border-emerald-500/40 text-emerald-600 dark:text-emerald-400"
                                    : p.status === "YELLOW"
                                      ? "border-amber-500/40 text-amber-600 dark:text-amber-400"
                                      : "border-rose-500/40 text-rose-600 dark:text-rose-400"
                                }`}
                              >
                                {p.score}/100 • {p.status}
                              </Badge>
                            </div>
                            <p className="text-muted-foreground leading-relaxed">{p.evidence}</p>
                          </div>
                        ))}
                      </div>

                      <div className="p-4 rounded-xl border border-rose-500/25 bg-rose-500/5 space-y-2 text-xs">
                        <h4 className="font-semibold text-rose-600 dark:text-rose-400 flex items-center gap-1.5">
                          <AlertTriangle size={14} /> Detected Risk Signals &amp; Areas to Probe
                        </h4>
                        <ul className="space-y-1 text-foreground">
                          {activeAudit.report.redFlagsDetected.map((rf, i) => (
                            <li key={i}>• {rf}</li>
                          ))}
                        </ul>
                      </div>
                    </TabsContent>

                    <TabsContent value="questions" className="mt-4 space-y-3">
                      {activeAudit.report.reverseQuestions.map((rq, idx) => (
                        <Card key={idx} className="border-border/70">
                          <CardHeader className="pb-2 pt-3.5">
                            <div className="flex items-start justify-between gap-2">
                              <div className="space-y-1">
                                <Badge variant="secondary" className="text-[10px] font-mono">
                                  Ask: {rq.audience.replace(/_/g, " ")}
                                </Badge>
                                <CardTitle className="text-sm leading-snug pt-0.5">
                                  &ldquo;{rq.question}&rdquo;
                                </CardTitle>
                              </div>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => handleCopy(rq.question, `rq-${idx}`)}
                                className="h-7 px-2 text-xs shrink-0 gap-1"
                              >
                                {copiedKey === `rq-${idx}` ? (
                                  <Check size={12} className="text-emerald-500" />
                                ) : (
                                  <Copy size={12} />
                                )}
                                Copy
                              </Button>
                            </div>
                          </CardHeader>
                          <CardContent className="space-y-2 text-xs">
                            <p className="text-muted-foreground">
                              <strong className="text-foreground">Why this works:</strong>{" "}
                              {rq.whatItUnlocks}
                            </p>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                              <div className="p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20">
                                <span className="font-semibold text-[10px] uppercase text-emerald-600 dark:text-emerald-400 block">
                                  Green Flag Signal
                                </span>
                                <span className="text-foreground">{rq.greenFlagAnswer}</span>
                              </div>
                              <div className="p-2.5 rounded-lg bg-rose-500/5 border border-rose-500/20">
                                <span className="font-semibold text-[10px] uppercase text-rose-600 dark:text-rose-400 block">
                                  Red Flag Evasion
                                </span>
                                <span className="text-muted-foreground">{rq.redFlagAnswer}</span>
                              </div>
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                    </TabsContent>

                    <TabsContent value="presign" className="mt-4 space-y-2.5">
                      {activeAudit.report.preSignVerifications.map((item, idx) => {
                        const k = `${activeAudit.id}-${idx}`;
                        const checked = Boolean(checkedVerifications[k]);
                        return (
                          <button
                            key={idx}
                            type="button"
                            onClick={() =>
                              setCheckedVerifications((prev) => ({
                                ...prev,
                                [k]: !checked,
                              }))
                            }
                            className={`w-full text-left p-3.5 rounded-xl border flex items-center gap-3 text-xs transition-colors ${
                              checked
                                ? "border-emerald-500/30 bg-emerald-500/5"
                                : "border-border/70 bg-background hover:bg-muted/30"
                            }`}
                          >
                            <CheckCircle2
                              size={16}
                              className={
                                checked ? "text-emerald-500 shrink-0" : "text-muted-foreground shrink-0"
                              }
                            />
                            <span className={checked ? "line-through text-muted-foreground" : "text-foreground"}>
                              {item}
                            </span>
                          </button>
                        );
                      })}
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
        actionName="Run Reverse-Interview Org Diligence Audit"
      />
    </div>
  );
}
