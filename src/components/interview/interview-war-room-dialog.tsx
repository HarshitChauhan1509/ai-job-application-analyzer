"use client";

import React, { useState, useEffect, useTransition } from "react";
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
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import { LowCreditsModal } from "@/components/credits/low-credits-modal";
import {
  Swords,
  Sparkles,
  Copy,
  Check,
  CheckCircle2,
  Circle,
  Loader2,
  Building2,
  Zap,
  ShieldAlert,
  HelpCircle,
  Printer,
  Trash2,
  Layers,
  Mic,
  ListChecks,
  BookOpen,
} from "lucide-react";
import {
  WarRoomRecordItem,
  WarRoomContextSignals,
  getWarRoomsAction,
  generateInterviewWarRoomAction,
  deleteInterviewWarRoomAction,
} from "@/app/actions/war-room";
import { WarRoomRoundType } from "@/lib/ai/war-room-generator";

interface InterviewWarRoomDialogProps {
  applicationId?: string;
  company: string;
  role: string;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  onBriefCreated?: () => void;
}

const ROUND_OPTIONS: { value: WarRoomRoundType; label: string }[] = [
  { value: "RECRUITER_SCREEN", label: "Recruiter Screen" },
  { value: "TECHNICAL_CODING", label: "Technical Coding / Pairing" },
  { value: "SYSTEM_DESIGN", label: "System Design & Architecture" },
  { value: "HIRING_MANAGER", label: "Hiring Manager & Behavioral" },
  { value: "EXECUTIVE", label: "Executive / Founder Loop" },
];

export function InterviewWarRoomDialog({
  applicationId,
  company,
  role,
  open: controlledOpen,
  onOpenChange: controlledOnOpenChange,
  onBriefCreated,
}: InterviewWarRoomDialogProps) {
  const [internalOpen, setInternalOpen] = useState(false);
  const open = controlledOpen !== undefined ? controlledOpen : internalOpen;
  const setOpen = controlledOnOpenChange || setInternalOpen;

  const { toast } = useToast();
  const [isPending, startTransition] = useTransition();

  const [warRooms, setWarRooms] = useState<WarRoomRecordItem[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [signals, setSignals] = useState<WarRoomContextSignals | null>(null);
  const [creditBalance, setCreditBalance] = useState<number>(50);
  const [lowCreditsOpen, setLowCreditsOpen] = useState(false);
  const [isLoadingInitial, setIsLoadingInitial] = useState(false);

  const [roundType, setRoundType] = useState<WarRoomRoundType>("SYSTEM_DESIGN");
  const [checkedItems, setCheckedItems] = useState<Record<string, boolean>>({});
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const activeWarRoom = warRooms.find((w) => w.id === activeId) || warRooms[0] || null;

  useEffect(() => {
    if (!open) return;

    setIsLoadingInitial(true);
    startTransition(async () => {
      try {
        const res = await getWarRoomsAction({ applicationId, company });
        if (res.success && res.warRooms) {
          setWarRooms(res.warRooms);
          setCreditBalance(res.creditBalance);
          if (res.signals) setSignals(res.signals);
          if (res.warRooms.length > 0) {
            setActiveId(res.warRooms[0].id);
          }
        }
      } catch (err) {
        console.error("Failed loading war rooms:", err);
      } finally {
        setIsLoadingInitial(false);
      }
    });
  }, [open, applicationId, company]);

  const handleGenerate = () => {
    if (creditBalance < 1) {
      setLowCreditsOpen(true);
      return;
    }

    startTransition(async () => {
      const res = await generateInterviewWarRoomAction({
        applicationId,
        company,
        role,
        roundType,
      });

      if (!res.success || !res.warRoom) {
        if (res.error?.toLowerCase().includes("insufficient")) {
          setLowCreditsOpen(true);
        } else {
          toast({
            title: "Briefing Failed",
            description: res.error || "Unable to synthesize Pre-Interview War Room.",
            variant: "destructive",
          });
        }
        return;
      }

      setWarRooms((prev) => [res.warRoom!, ...prev]);
      setActiveId(res.warRoom.id);
      if (res.creditBalance !== undefined) setCreditBalance(res.creditBalance);
      if (onBriefCreated) onBriefCreated();

      toast({
        title: "War Room Cheat Sheet Ready!",
        description: `Fused context for ${roundType.replace("_", " ")} round at ${company}.`,
      });
    });
  };

  const handleDelete = (id: string) => {
    startTransition(async () => {
      const res = await deleteInterviewWarRoomAction(id);
      if (res.success) {
        const remaining = warRooms.filter((w) => w.id !== id);
        setWarRooms(remaining);
        if (activeId === id) {
          setActiveId(remaining[0]?.id || null);
        }
        toast({
          title: "Brief Removed",
          description: "Deleted War Room sheet.",
        });
      }
    });
  };

  const handleCopy = (key: string, text: string, label: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
    toast({
      title: "Copied to Clipboard",
      description: `${label} copied.`,
    });
  };

  const toggleChecklistItem = (key: string) => {
    setCheckedItems((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto p-6 sm:p-8 bg-background border-border shadow-2xl">
          <DialogHeader className="border-b border-border/60 pb-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-400">
                  <Swords size={20} />
                </div>
                <div>
                  <DialogTitle className="text-xl font-bold flex items-center gap-2">
                    Pre-Interview War Room &amp; Cheat Sheet
                    <Badge variant="outline" className="text-xs bg-rose-500/10 text-rose-400 border-rose-500/25">
                      Phase 31
                    </Badge>
                  </DialogTitle>
                  <DialogDescription className="text-sm text-muted-foreground flex items-center gap-2 mt-0.5">
                    <Building2 size={13} />
                    <span>{company}</span>
                    <span>•</span>
                    <span>{role}</span>
                  </DialogDescription>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Badge variant="secondary" className="px-3 py-1 font-mono text-xs flex items-center gap-1.5">
                  <Zap size={13} className="text-amber-500" />
                  <span>{creditBalance} Credits</span>
                </Badge>

                {activeWarRoom && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => window.print()}
                    className="h-8 text-xs gap-1.5"
                  >
                    <Printer size={13} />
                    <span>Print 1-Pager</span>
                  </Button>
                )}
              </div>
            </div>

            {/* Context Fusion Bar */}
            {signals && (
              <div className="flex items-center gap-2 flex-wrap pt-3 text-[11px]">
                <span className="text-muted-foreground font-semibold uppercase tracking-wider flex items-center gap-1">
                  <Layers size={12} /> Fused Signals:
                </span>
                <Badge variant="outline" className={signals.resumeName ? "border-emerald-500/30 text-emerald-400 bg-emerald-500/5" : "text-muted-foreground"}>
                  {signals.resumeName ? `Resume: ${signals.resumeName}` : "Profile Summary"}
                </Badge>
                <Badge variant="outline" className={signals.hasJobDescription ? "border-emerald-500/30 text-emerald-400 bg-emerald-500/5" : "text-muted-foreground"}>
                  {signals.hasJobDescription ? "JD Requirements Fused" : "Role Defaults"}
                </Badge>
                <Badge variant="outline" className={signals.hasCompanyDossier ? "border-emerald-500/30 text-emerald-400 bg-emerald-500/5" : "text-muted-foreground"}>
                  {signals.hasCompanyDossier ? "Company Dossier Fused" : "No Cached Dossier"}
                </Badge>
                <Badge variant="outline" className={signals.priorDebriefsCount > 0 ? "border-amber-500/30 text-amber-400 bg-amber-500/5" : "text-muted-foreground"}>
                  {signals.priorDebriefsCount > 0
                    ? `${signals.priorDebriefsCount} Prior Debrief(s) Fused`
                    : "0 Prior Debriefs"}
                </Badge>
              </div>
            )}

            {/* Generator Bar */}
            <div className="mt-3 pt-3 border-t border-border/40 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
              <select
                value={roundType}
                onChange={(e) => setRoundType(e.target.value as WarRoomRoundType)}
                className="h-9 rounded-md border border-input bg-background px-3 text-xs font-medium flex-1"
              >
                {ROUND_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    Upcoming Round: {opt.label}
                  </option>
                ))}
              </select>

              <Button
                onClick={handleGenerate}
                disabled={isPending}
                size="sm"
                className="bg-rose-600 hover:bg-rose-700 text-white text-xs h-9 gap-1.5 shrink-0"
              >
                {isPending ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
                <span>Build War Room Brief (1 Credit)</span>
              </Button>
            </div>

            {/* Multiple Briefs Selector */}
            {warRooms.length > 1 && (
              <div className="flex items-center gap-2 pt-2 overflow-x-auto pb-1">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground whitespace-nowrap">
                  Saved Briefs:
                </span>
                {warRooms.map((wr) => (
                  <button
                    key={wr.id}
                    onClick={() => setActiveId(wr.id)}
                    className={`px-3 py-1 rounded-full text-xs font-medium border whitespace-nowrap ${
                      wr.id === activeWarRoom?.id
                        ? "bg-rose-500/15 text-rose-400 border-rose-500/30"
                        : "bg-muted/40 text-muted-foreground border-transparent hover:bg-muted"
                    }`}
                  >
                    {wr.roundType.replace("_", " ")}
                  </button>
                ))}
              </div>
            )}
          </DialogHeader>

          {isLoadingInitial ? (
            <div className="py-16 flex flex-col items-center justify-center gap-3">
              <Loader2 size={30} className="animate-spin text-rose-500" />
              <p className="text-xs text-muted-foreground">Assembling War Room telemetry &amp; briefs...</p>
            </div>
          ) : !activeWarRoom ? (
            <div className="py-14 text-center space-y-4 border border-dashed border-border/80 rounded-xl bg-muted/10 px-6 mt-2">
              <Swords size={30} className="mx-auto text-rose-400" />
              <div className="space-y-1 max-w-md mx-auto">
                <h3 className="font-semibold text-base">Assemble Your 1-Screen Interview Battle Brief</h3>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Select your upcoming round above and click <strong>Build War Room Brief</strong>. CareerPilot pulls your resume, JD requirements, Company Dossier, and past round feedback into one rapid pre-call cheat sheet.
                </p>
              </div>
            </div>
          ) : (
            <div className="pt-2 space-y-4">
              {/* Banner Title + Delete */}
              <div className="flex items-center justify-between gap-2 bg-muted/30 border border-border/60 rounded-xl px-4 py-3">
                <div>
                  <h3 className="text-sm font-bold text-foreground">{activeWarRoom.brief.roundTitle}</h3>
                  <p className="text-[11px] text-muted-foreground">
                    Synthesized {new Date(activeWarRoom.createdAt).toLocaleDateString()}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => handleDelete(activeWarRoom.id)}
                  className="h-8 w-8 text-muted-foreground hover:text-destructive"
                  title="Delete War Room Brief"
                >
                  <Trash2 size={14} />
                </Button>
              </div>

              <Tabs defaultValue="pitch" className="w-full">
                <TabsList className="grid grid-cols-4 w-full bg-muted/60 p-1 rounded-xl">
                  <TabsTrigger value="pitch" className="text-xs gap-1.5">
                    <Mic size={13} />
                    <span className="hidden sm:inline">Pitch &amp; Guardrails</span>
                    <span className="sm:hidden">Pitch</span>
                  </TabsTrigger>
                  <TabsTrigger value="star" className="text-xs gap-1.5">
                    <BookOpen size={13} />
                    <span className="hidden sm:inline">STAR Stories ({activeWarRoom.brief.starStories.length})</span>
                    <span className="sm:hidden">STAR</span>
                  </TabsTrigger>
                  <TabsTrigger value="reverse" className="text-xs gap-1.5">
                    <HelpCircle size={13} />
                    <span className="hidden sm:inline">Reverse Qs</span>
                    <span className="sm:hidden">Qs</span>
                  </TabsTrigger>
                  <TabsTrigger value="checklist" className="text-xs gap-1.5">
                    <ListChecks size={13} />
                    <span className="hidden sm:inline">Day-Of Check</span>
                    <span className="sm:hidden">Check</span>
                  </TabsTrigger>
                </TabsList>

                {/* TAB 1: 60s PITCH, THEMES & GUARDRAILS */}
                <TabsContent value="pitch" className="mt-4 space-y-4">
                  <Card className="border-rose-500/20 bg-rose-500/5">
                    <CardHeader className="pb-2 pt-4 flex flex-row items-center justify-between">
                      <CardTitle className="text-xs font-semibold uppercase tracking-wider text-rose-400 flex items-center gap-1.5">
                        <Mic size={14} /> 60-Second Customized Elevator Pitch
                      </CardTitle>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 text-xs gap-1"
                        onClick={() =>
                          handleCopy("pitch", activeWarRoom.brief.elevatorPitch60s, "60-second pitch")
                        }
                      >
                        {copiedKey === "pitch" ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
                        <span>{copiedKey === "pitch" ? "Copied" : "Copy"}</span>
                      </Button>
                    </CardHeader>
                    <CardContent className="text-sm leading-relaxed text-foreground/95 pt-1">
                      {activeWarRoom.brief.elevatorPitch60s}
                    </CardContent>
                  </Card>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <Card className="border-border/70 bg-card/60">
                      <CardHeader className="pb-2 pt-4">
                        <CardTitle className="text-xs font-semibold uppercase tracking-wider text-indigo-400 flex items-center gap-1.5">
                          <Sparkles size={14} /> Critical Technical Themes
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-2 text-xs pt-1">
                        {activeWarRoom.brief.criticalTechnicalThemes.map((t, i) => (
                          <div key={i} className="flex items-start gap-2">
                            <span className="text-indigo-400 font-bold">•</span>
                            <span className="text-muted-foreground leading-relaxed">{t}</span>
                          </div>
                        ))}
                      </CardContent>
                    </Card>

                    <Card className="border-amber-500/25 bg-amber-500/5">
                      <CardHeader className="pb-2 pt-4">
                        <CardTitle className="text-xs font-semibold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                          <ShieldAlert size={14} /> Blind-Spot Guardrails
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-2 text-xs pt-1">
                        {activeWarRoom.brief.blindSpotGuardrails.map((g, i) => (
                          <div key={i} className="flex items-start gap-2">
                            <span className="text-amber-400 font-bold">!</span>
                            <span className="text-muted-foreground leading-relaxed">{g}</span>
                          </div>
                        ))}
                      </CardContent>
                    </Card>
                  </div>
                </TabsContent>

                {/* TAB 2: MAPPED STAR STORIES */}
                <TabsContent value="star" className="mt-4 space-y-3">
                  {activeWarRoom.brief.starStories.map((story, idx) => (
                    <Card key={idx} className="border-border/70 bg-card/70">
                      <CardHeader className="pb-2 pt-4 flex flex-row items-start justify-between gap-2">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <Badge variant="outline" className="text-[10px] font-mono">
                              Story {idx + 1}
                            </Badge>
                            <Badge variant="secondary" className="text-[10px]">
                              {story.targetSkill}
                            </Badge>
                          </div>
                          <CardTitle className="text-sm font-bold">{story.title}</CardTitle>
                        </div>
                      </CardHeader>
                      <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs pt-2">
                        <div className="p-2.5 rounded-lg bg-muted/30 border border-border/40">
                          <span className="font-semibold text-muted-foreground uppercase text-[10px] block mb-0.5">
                            Situation &amp; Task
                          </span>
                          <p className="text-foreground/90 leading-relaxed">
                            {story.situation} {story.task}
                          </p>
                        </div>
                        <div className="p-2.5 rounded-lg bg-emerald-500/5 border border-emerald-500/20">
                          <span className="font-semibold text-emerald-400 uppercase text-[10px] block mb-0.5">
                            Action &amp; Quantified Result
                          </span>
                          <p className="text-foreground/90 leading-relaxed">
                            {story.action} <strong>{story.result}</strong>
                          </p>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </TabsContent>

                {/* TAB 3: REVERSE QUESTIONS */}
                <TabsContent value="reverse" className="mt-4 space-y-2.5">
                  {activeWarRoom.brief.reverseQuestions.map((rq, idx) => (
                    <Card key={idx} className="border-border/70 bg-card/60">
                      <CardContent className="p-4 flex items-start justify-between gap-3">
                        <div className="space-y-1">
                          <p className="text-sm font-semibold text-foreground leading-snug">
                            &ldquo;{rq.question}&rdquo;
                          </p>
                          <p className="text-xs text-muted-foreground">
                            <span className="text-indigo-400 font-medium">Signal:</span> {rq.whyAsk}
                          </p>
                        </div>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-8 px-2 text-xs shrink-0"
                          onClick={() => handleCopy(`rq-${idx}`, rq.question, "Reverse question")}
                        >
                          {copiedKey === `rq-${idx}` ? <Check size={13} className="text-emerald-400" /> : <Copy size={13} />}
                        </Button>
                      </CardContent>
                    </Card>
                  ))}
                </TabsContent>

                {/* TAB 4: DAY-OF CHECKLIST */}
                <TabsContent value="checklist" className="mt-4 space-y-2">
                  <Card className="border-border/70 bg-card/60">
                    <CardHeader className="pb-2 pt-4">
                      <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        15-Minute Pre-Call Readiness Check
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-2 pt-1">
                      {activeWarRoom.brief.dayOfChecklist.map((item, idx) => {
                        const key = `${activeWarRoom.id}-${idx}`;
                        const done = Boolean(checkedItems[key]);
                        return (
                          <button
                            key={key}
                            type="button"
                            onClick={() => toggleChecklistItem(key)}
                            className={`w-full text-left p-3 rounded-xl border transition-colors flex items-center gap-3 text-xs ${
                              done
                                ? "bg-emerald-500/10 border-emerald-500/30 text-muted-foreground line-through"
                                : "bg-background border-border/70 hover:bg-muted/30"
                            }`}
                          >
                            {done ? (
                              <CheckCircle2 size={16} className="text-emerald-500 shrink-0" />
                            ) : (
                              <Circle size={16} className="text-muted-foreground shrink-0" />
                            )}
                            <span>{item}</span>
                          </button>
                        );
                      })}
                    </CardContent>
                  </Card>
                  <Separator />
                  <p className="text-[11px] text-muted-foreground text-center">
                    Tip: Click &ldquo;Print 1-Pager&rdquo; in the top right to save as PDF or keep beside your monitor.
                  </p>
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
        actionName="Synthesize Pre-Interview War Room"
      />
    </>
  );
}
