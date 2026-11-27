"use client";

import React, { useState, useEffect, useTransition } from "react";
import Link from "next/link";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import { LowCreditsModal } from "@/components/credits/low-credits-modal";
import {
  Building2,
  Clock,
  Layers,
  DollarSign,
  Star,
  CheckCircle2,
  Sparkles,
  ExternalLink,
  Copy,
  Check,
  AlertCircle,
  HelpCircle,
  Loader2,
  Cpu,
  TrendingUp,
  MessageSquare,
  ShieldCheck,
  ChevronRight,
  Mic,
  ArrowRight,
  FileText,
  MapPin,
  Users,
  Compass,
} from "lucide-react";
import {
  CompanyIntelligenceDossier,
  InterviewStageDetail,
  COMPANY_DOSSIER_PRESETS,
} from "@/lib/ai/company-dossier-generator";
import {
  getCompanyDossierAction,
  generateCompanyDossierAction,
} from "@/app/actions/company-dossier";

interface CompanyDossierDialogProps {
  company: string;
  role?: string;
  initialDossier?: CompanyIntelligenceDossier | null;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  trigger?: React.ReactNode;
}

export function CompanyDossierDialog({
  company,
  role = "Senior Software Engineer",
  initialDossier,
  open: controlledOpen,
  onOpenChange: setControlledOpen,
  trigger,
}: CompanyDossierDialogProps) {
  const [internalOpen, setInternalOpen] = useState(false);
  const isControlled = controlledOpen !== undefined;
  const open = isControlled ? controlledOpen : internalOpen;
  const setOpen = (newOpen: boolean) => {
    if (isControlled && setControlledOpen) {
      setControlledOpen(newOpen);
    } else {
      setInternalOpen(newOpen);
    }
  };

  const { toast } = useToast();
  const [isGenerating, startGenerateTransition] = useTransition();
  const [isLoading, setIsLoading] = useState(false);

  const [dossier, setDossier] = useState<CompanyIntelligenceDossier | null>(
    initialDossier || null
  );
  const [creditBalance, setCreditBalance] = useState<number>(50);
  const [lowCreditsOpen, setLowCreditsOpen] = useState(false);
  const [copiedQuestionIdx, setCopiedQuestionIdx] = useState<number | null>(null);
  const [activeTab, setActiveTab] = useState<string>("stages");

  // Load dossier or check cache when dialog opens
  useEffect(() => {
    if (!open) return;

    if (dossier) return;

    setIsLoading(true);
    getCompanyDossierAction(company, role)
      .then((res) => {
        if (res.success && res.dossier) {
          setDossier(res.dossier);
        }
        if (res.creditBalance !== undefined) {
          setCreditBalance(res.creditBalance);
        }
      })
      .catch((err) => console.warn(err))
      .finally(() => setIsLoading(false));
  }, [open, company, role, dossier]);

  const handleGenerate = () => {
    startGenerateTransition(async () => {
      const res = await generateCompanyDossierAction(company, role);
      if (!res.success) {
        if (res.lowCredits) {
          setLowCreditsOpen(true);
        } else {
          toast({
            title: "Generation failed",
            description: res.error || "Could not synthesize company dossier",
            variant: "destructive",
          });
        }
        return;
      }

      if (res.dossier) {
        setDossier(res.dossier);
        if (res.creditBalance !== undefined) setCreditBalance(res.creditBalance);
        toast({
          title: "Dossier Decoded!",
          description: `Full intelligence dossier and 5-stage interview loop generated for ${company}.`,
        });
      }
    });
  };

  const handleCopyQuestion = (text: string, idx: number) => {
    navigator.clipboard.writeText(text);
    setCopiedQuestionIdx(idx);
    setTimeout(() => setCopiedQuestionIdx(null), 2000);
    toast({
      title: "Copied Question",
      description: "Added to clipboard. Ask this in your interview loop!",
    });
  };

  return (
    <>
      {trigger ? (
        <div onClick={() => setOpen(true)} className="inline-block cursor-pointer">
          {trigger}
        </div>
      ) : (
        <Button
          variant="outline"
          size="sm"
          onClick={() => setOpen(true)}
          className="h-8 gap-1.5 text-xs shadow-xs border-indigo-500/30 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-500/10 cursor-pointer"
        >
          <Building2 size={13} />
          <span>Decode Interview Loop</span>
        </Button>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-3xl max-h-[92vh] overflow-y-auto p-6">
          <DialogHeader className="pb-3 border-b border-border/50">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 font-bold text-lg flex items-center justify-center shrink-0 border border-indigo-500/20">
                  {company.charAt(0).toUpperCase()}
                </div>
                <div>
                  <DialogTitle className="text-lg font-bold flex items-center gap-2">
                    {company} Intelligence Dossier
                    <Badge variant="outline" className="text-[10px] text-indigo-600 border-indigo-500/30">
                      Stage Decoder
                    </Badge>
                  </DialogTitle>
                  <DialogDescription className="text-xs text-muted-foreground mt-0.5">
                    Interview loop breakdown, compensation bands, Glassdoor sentiment &amp; reverse questions for {role}.
                  </DialogDescription>
                </div>
              </div>

              {dossier && (
                <div className="flex items-center gap-2">
                  <Badge variant="secondary" className="text-xs py-1 px-2.5 font-medium">
                    {dossier.stage}
                  </Badge>
                  {dossier.website && (
                    <a
                      href={dossier.website}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs text-primary hover:underline inline-flex items-center gap-1"
                    >
                      Website <ExternalLink size={11} />
                    </a>
                  )}
                </div>
              )}
            </div>
          </DialogHeader>

          {/* Loading or Unanalyzed State */}
          {isLoading && !dossier && (
            <div className="py-16 text-center space-y-3">
              <Loader2 className="h-8 w-8 animate-spin text-primary mx-auto" />
              <p className="text-sm font-medium text-foreground">
                Checking verified dossier records for {company}...
              </p>
            </div>
          )}

          {!isLoading && !dossier && (
            <div className="py-8 space-y-6">
              <div className="rounded-2xl border border-indigo-500/30 bg-gradient-to-r from-indigo-500/10 via-background to-primary/10 p-6 text-center space-y-3">
                <div className="h-12 w-12 rounded-full bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 mx-auto flex items-center justify-center">
                  <Compass size={24} />
                </div>
                <div className="space-y-1 max-w-md mx-auto">
                  <h3 className="text-base font-bold text-foreground">
                    Decode {company}&apos;s Interview Loop &amp; Culture
                  </h3>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Uncover exact interview rounds, typical CoderPad questions, distributed system architecture prompts, Levels.fyi compensation benchmarks, and culture sentiment.
                  </p>
                </div>

                <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
                  <Button
                    onClick={handleGenerate}
                    disabled={isGenerating}
                    className="gap-2 text-xs h-9 bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm"
                  >
                    {isGenerating ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        <span>Synthesizing Intelligence Dossier...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles size={13} />
                        <span>Decode Company Dossier (1 Credit)</span>
                      </>
                    )}
                  </Button>
                </div>
              </div>

              {/* Verified preset exploratory preview */}
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Or explore verified instant company intelligence:
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {Object.entries(COMPANY_DOSSIER_PRESETS).map(([k, p]) => (
                    <button
                      key={k}
                      onClick={() => setDossier(p)}
                      className="p-3 rounded-lg border border-border/60 hover:border-primary/50 hover:bg-primary/5 transition-all text-left space-y-1 cursor-pointer"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-xs text-foreground">{p.company}</span>
                        <Badge variant="outline" className="text-[9px]">Verified</Badge>
                      </div>
                      <p className="text-[11px] text-muted-foreground line-clamp-1">{p.industry}</p>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Analyzed Dossier Tabs */}
          {dossier && (
            <div className="space-y-4 pt-1">
              {/* Tagline & Key metadata bar */}
              <div className="p-3 rounded-lg border border-border/60 bg-muted/20 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-foreground italic">
                  &ldquo;{dossier.tagline}&rdquo;
                </span>
                <div className="flex items-center gap-3 text-muted-foreground">
                  <span className="inline-flex items-center gap-1">
                    <MapPin size={12} className="text-primary" /> {dossier.headquarters}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Users size={12} className="text-primary" /> {dossier.headcountEstimate}
                  </span>
                </div>
              </div>

              <Tabs value={activeTab} onValueChange={setActiveTab}>
                <TabsList className="grid grid-cols-4 h-9 p-1 bg-muted/60">
                  <TabsTrigger value="stages" className="text-xs font-semibold gap-1.5">
                    <Layers size={13} />
                    <span className="hidden sm:inline">Interview</span> Loops
                  </TabsTrigger>
                  <TabsTrigger value="dna" className="text-xs font-semibold gap-1.5">
                    <Cpu size={13} />
                    Tech &amp; Culture
                  </TabsTrigger>
                  <TabsTrigger value="comp" className="text-xs font-semibold gap-1.5">
                    <DollarSign size={13} />
                    Compensation
                  </TabsTrigger>
                  <TabsTrigger value="questions" className="text-xs font-semibold gap-1.5">
                    <MessageSquare size={13} />
                    Questions
                  </TabsTrigger>
                </TabsList>

                {/* TAB 1: INTERVIEW STAGES */}
                <TabsContent value="stages" className="space-y-4 pt-3">
                  <div className="flex items-center justify-between text-xs text-muted-foreground px-1">
                    <span>Standard {dossier.interviewStages.length}-Stage Evaluation Cadence</span>
                    <Link
                      href={`/coach?role=${encodeURIComponent(role)}`}
                      className="text-primary font-semibold hover:underline inline-flex items-center gap-1"
                    >
                      <Mic size={12} /> Practice in AI Voice Coach <ArrowRight size={11} />
                    </Link>
                  </div>

                  <div className="space-y-3">
                    {dossier.interviewStages.map((stage) => (
                      <div
                        key={stage.order}
                        className="p-4 rounded-xl border border-border/60 bg-card hover:border-primary/40 transition-colors space-y-3 shadow-2xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="h-6 w-6 rounded-full bg-primary/10 text-primary font-bold text-xs flex items-center justify-center shrink-0">
                              {stage.order}
                            </span>
                            <h4 className="text-sm font-bold text-foreground">{stage.name}</h4>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <Badge variant="outline" className="text-[10px] gap-1">
                              <Clock size={10} /> {stage.durationMinutes} mins
                            </Badge>
                            <Badge variant="secondary" className="text-[10px]">
                              {stage.format}
                            </Badge>
                          </div>
                        </div>

                        <p className="text-xs text-muted-foreground leading-relaxed">
                          {stage.description}
                        </p>

                        {/* Focus areas pills */}
                        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                          <span className="text-[11px] font-semibold text-foreground">Focus:</span>
                          {stage.focusAreas.map((f, i) => (
                            <Badge key={i} variant="outline" className="text-[10px] py-0 px-1.5 bg-muted/40">
                              {f}
                            </Badge>
                          ))}
                        </div>

                        {/* Common Questions & Tips */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 pt-1 text-xs">
                          <div className="p-2.5 rounded-lg bg-muted/30 border border-border/50 space-y-1.5">
                            <span className="font-semibold text-foreground flex items-center gap-1">
                              <HelpCircle size={12} className="text-amber-500" /> Typical Questions:
                            </span>
                            <ul className="list-disc list-inside text-muted-foreground space-y-1 text-[11px] leading-relaxed">
                              {stage.commonQuestions.map((q, idx) => (
                                <li key={idx}>{q}</li>
                              ))}
                            </ul>
                          </div>

                          <div className="p-2.5 rounded-lg bg-emerald-500/5 border border-emerald-500/20 space-y-1.5">
                            <span className="font-semibold text-emerald-800 dark:text-emerald-300 flex items-center gap-1">
                              <CheckCircle2 size={12} className="text-emerald-600 dark:text-emerald-400" /> Tips to Ace:
                            </span>
                            <ul className="list-disc list-inside text-muted-foreground space-y-1 text-[11px] leading-relaxed">
                              {stage.tipsToAce.map((t, idx) => (
                                <li key={idx}>{t}</li>
                              ))}
                            </ul>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </TabsContent>

                {/* TAB 2: TECH STACK & CULTURE */}
                <TabsContent value="dna" className="space-y-4 pt-3">
                  {/* Business Model */}
                  <Card className="border-border/60 shadow-xs">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        Business Model &amp; Revenue Engine
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="pt-0">
                      <p className="text-xs text-foreground leading-relaxed">
                        {dossier.businessModel}
                      </p>
                    </CardContent>
                  </Card>

                  {/* Tech Stack Matrix */}
                  <Card className="border-border/60 shadow-xs">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                        <Cpu size={13} className="text-primary" /> Core Technology Stack
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="pt-0 space-y-2.5">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                        <div>
                          <span className="font-semibold text-muted-foreground text-[11px]">Languages:</span>
                          <div className="flex flex-wrap gap-1 mt-1">
                            {dossier.techStackSummary.languages.map((l, i) => (
                              <Badge key={i} variant="secondary" className="text-[10px]">{l}</Badge>
                            ))}
                          </div>
                        </div>
                        <div>
                          <span className="font-semibold text-muted-foreground text-[11px]">Frameworks:</span>
                          <div className="flex flex-wrap gap-1 mt-1">
                            {dossier.techStackSummary.frameworks.map((f, i) => (
                              <Badge key={i} variant="secondary" className="text-[10px]">{f}</Badge>
                            ))}
                          </div>
                        </div>
                        <div>
                          <span className="font-semibold text-muted-foreground text-[11px]">Databases &amp; Caches:</span>
                          <div className="flex flex-wrap gap-1 mt-1">
                            {dossier.techStackSummary.databases.map((d, i) => (
                              <Badge key={i} variant="secondary" className="text-[10px]">{d}</Badge>
                            ))}
                          </div>
                        </div>
                        <div>
                          <span className="font-semibold text-muted-foreground text-[11px]">Infrastructure &amp; DevOps:</span>
                          <div className="flex flex-wrap gap-1 mt-1">
                            {dossier.techStackSummary.infrastructure.map((inf, i) => (
                              <Badge key={i} variant="secondary" className="text-[10px]">{inf}</Badge>
                            ))}
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  {/* Engineering Culture */}
                  <Card className="border-border/60 shadow-xs">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                        <ShieldCheck size={13} className="text-primary" /> Engineering Cadence &amp; On-Call
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="pt-0 space-y-2 text-xs">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <div className="p-2.5 rounded-lg bg-muted/30 border border-border/50">
                          <p className="text-[10px] text-muted-foreground uppercase font-semibold">Deployment</p>
                          <p className="text-xs font-medium text-foreground mt-0.5">{dossier.engineeringCulture.deploymentCadence}</p>
                        </div>
                        <div className="p-2.5 rounded-lg bg-muted/30 border border-border/50">
                          <p className="text-[10px] text-muted-foreground uppercase font-semibold">Remote Work</p>
                          <p className="text-xs font-medium text-foreground mt-0.5">{dossier.engineeringCulture.remotePolicy}</p>
                        </div>
                        <div className="p-2.5 rounded-lg bg-muted/30 border border-border/50">
                          <p className="text-[10px] text-muted-foreground uppercase font-semibold">On-Call Load</p>
                          <p className="text-xs font-medium text-foreground mt-0.5">{dossier.engineeringCulture.onCallLoad}</p>
                        </div>
                      </div>

                      <div className="pt-1">
                        <span className="text-[11px] font-semibold text-muted-foreground">Engineering Principles:</span>
                        <div className="flex flex-wrap gap-1.5 mt-1">
                          {dossier.engineeringCulture.coreValues.map((v, i) => (
                            <Badge key={i} variant="outline" className="text-[10px] py-0.5 bg-primary/5 text-primary border-primary/20">
                              {v}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </TabsContent>

                {/* TAB 3: COMPENSATION */}
                <TabsContent value="comp" className="space-y-4 pt-3">
                  <div className="flex items-center justify-between text-xs text-muted-foreground px-1">
                    <span>Levels.fyi &amp; Market Median Benchmarks</span>
                    <Link
                      href="/offers"
                      className="text-primary font-semibold hover:underline inline-flex items-center gap-1"
                    >
                      <DollarSign size={12} /> Model Counter-Offer in Offer Studio <ArrowRight size={11} />
                    </Link>
                  </div>

                  <div className="space-y-3">
                    {dossier.compensationBenchmarks.map((band, idx) => (
                      <Card key={idx} className="border-border/60 shadow-xs">
                        <CardHeader className="pb-3 border-b border-border/40 bg-muted/20">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <CardTitle className="text-sm font-bold">{band.level}</CardTitle>
                              <CardDescription className="text-xs">
                                Base: {band.baseSalaryRange} • Equity: {band.equityRange}
                              </CardDescription>
                            </div>
                            <div className="text-right">
                              <span className="text-xs text-muted-foreground">Median TC (P50)</span>
                              <p className="text-lg font-extrabold text-foreground">
                                ${band.p50MedianTotalComp.toLocaleString()}
                              </p>
                            </div>
                          </div>
                        </CardHeader>
                        <CardContent className="pt-3">
                          <div className="grid grid-cols-4 gap-2 text-center text-xs">
                            <div className="p-2 rounded bg-muted/40 border border-border/50">
                              <span className="text-[10px] text-muted-foreground uppercase font-semibold">25th %ile</span>
                              <p className="font-bold text-foreground mt-0.5">${band.p25TotalComp.toLocaleString()}</p>
                            </div>
                            <div className="p-2 rounded bg-primary/10 border border-primary/20">
                              <span className="text-[10px] text-primary uppercase font-bold">50th (Median)</span>
                              <p className="font-bold text-primary mt-0.5">${band.p50MedianTotalComp.toLocaleString()}</p>
                            </div>
                            <div className="p-2 rounded bg-muted/40 border border-border/50">
                              <span className="text-[10px] text-muted-foreground uppercase font-semibold">75th %ile</span>
                              <p className="font-bold text-foreground mt-0.5">${band.p75TotalComp.toLocaleString()}</p>
                            </div>
                            <div className="p-2 rounded bg-muted/40 border border-border/50">
                              <span className="text-[10px] text-muted-foreground uppercase font-semibold">90th %ile</span>
                              <p className="font-bold text-foreground mt-0.5">${band.p90TopDecileTotalComp.toLocaleString()}</p>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </TabsContent>

                {/* TAB 4: REVERSE QUESTIONS & SENTIMENT */}
                <TabsContent value="questions" className="space-y-4 pt-3">
                  {/* Glassdoor Sentiment Card */}
                  <Card className="border-border/60 shadow-xs">
                    <CardHeader className="pb-2">
                      <div className="flex items-center justify-between">
                        <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                          <Star size={13} className="text-amber-500 fill-amber-500" /> Employee Sentiment &amp; Culture Rating
                        </CardTitle>
                        <Badge variant="outline" className="text-[10px] text-emerald-600 border-emerald-500/30">
                          {dossier.cultureAndSentiment.recommendToFriendPercent}% Recommend to a Friend
                        </Badge>
                      </div>
                    </CardHeader>
                    <CardContent className="pt-0 space-y-3">
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-xs">
                        <div className="p-2 rounded bg-muted/30 border border-border/50">
                          <span className="text-[10px] text-muted-foreground">Overall</span>
                          <p className="text-sm font-bold text-foreground mt-0.5">{dossier.cultureAndSentiment.overallScore} / 5.0</p>
                        </div>
                        <div className="p-2 rounded bg-muted/30 border border-border/50">
                          <span className="text-[10px] text-muted-foreground">Work-Life Balance</span>
                          <p className="text-sm font-bold text-foreground mt-0.5">{dossier.cultureAndSentiment.workLifeBalanceScore} / 5.0</p>
                        </div>
                        <div className="p-2 rounded bg-muted/30 border border-border/50">
                          <span className="text-[10px] text-muted-foreground">Compensation</span>
                          <p className="text-sm font-bold text-foreground mt-0.5">{dossier.cultureAndSentiment.compensationBenefitsScore} / 5.0</p>
                        </div>
                        <div className="p-2 rounded bg-muted/30 border border-border/50">
                          <span className="text-[10px] text-muted-foreground">Senior Leadership</span>
                          <p className="text-sm font-bold text-foreground mt-0.5">{dossier.cultureAndSentiment.seniorManagementScore} / 5.0</p>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 text-xs">
                        <div className="space-y-1">
                          <span className="font-semibold text-emerald-700 dark:text-emerald-400">Pros:</span>
                          <ul className="list-disc list-inside text-muted-foreground space-y-1 text-[11px]">
                            {dossier.cultureAndSentiment.pros.map((p, i) => (
                              <li key={i}>{p}</li>
                            ))}
                          </ul>
                        </div>
                        <div className="space-y-1">
                          <span className="font-semibold text-rose-700 dark:text-rose-400">Cons:</span>
                          <ul className="list-disc list-inside text-muted-foreground space-y-1 text-[11px]">
                            {dossier.cultureAndSentiment.cons.map((c, i) => (
                              <li key={i}>{c}</li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  {/* Reverse Interview Questions */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs px-1">
                      <span className="font-bold text-foreground flex items-center gap-1.5">
                        <MessageSquare size={13} className="text-primary" />
                        Curated Questions to Ask Your Interviewer
                      </span>
                      <span className="text-muted-foreground">Signals senior engineering ownership</span>
                    </div>

                    <div className="space-y-2">
                      {dossier.recommendedReverseQuestions.map((q, idx) => (
                        <div
                          key={idx}
                          className="p-3 rounded-lg border border-border/60 bg-card flex items-start justify-between gap-3 text-xs"
                        >
                          <p className="text-foreground leading-relaxed flex-1">
                            &ldquo;{q}&rdquo;
                          </p>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleCopyQuestion(q, idx)}
                            className="h-7 px-2 text-xs shrink-0 text-muted-foreground hover:text-foreground"
                          >
                            {copiedQuestionIdx === idx ? (
                              <Check size={12} className="text-emerald-500" />
                            ) : (
                              <Copy size={12} />
                            )}
                            <span className="ml-1">{copiedQuestionIdx === idx ? "Copied" : "Copy"}</span>
                          </Button>
                        </div>
                      ))}
                    </div>
                  </div>
                </TabsContent>
              </Tabs>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <LowCreditsModal
        open={lowCreditsOpen}
        onOpenChange={setLowCreditsOpen}
        requiredCredits={1}
        currentBalance={creditBalance}
        actionName="Decode Company Intelligence Dossier"
      />
    </>
  );
}
