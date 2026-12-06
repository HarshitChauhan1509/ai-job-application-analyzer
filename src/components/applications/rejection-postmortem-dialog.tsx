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
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import { LowCreditsModal } from "@/components/credits/low-credits-modal";
import {
  RotateCcw,
  Sparkles,
  Send,
  Mail,
  Copy,
  Check,
  Loader2,
  Building2,
  Zap,
  CalendarClock,
  ArrowRight,
  Bookmark,
  PlusCircle,
  ChevronRight,
  Target,
  Trash2,
  MessageSquareHeart,
} from "lucide-react";
import {
  RejectionPostMortemItem,
  getRejectionPostMortemsAction,
  generateRejectionPostMortemAction,
  sendRejectionFollowupEmailAction,
  deleteRejectionPostMortemAction,
  getRejectionPresetsAction,
} from "@/app/actions/rejection";
import { RejectionStageReached } from "@/lib/ai/rejection-generator";

interface RejectionPostMortemDialogProps {
  applicationId?: string;
  company: string;
  role: string;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  onPostMortemSaved?: () => void;
}

const STAGE_OPTIONS: { value: RejectionStageReached; label: string }[] = [
  { value: "APPLICATION_SCREEN", label: "Application / ATS Resume Screen" },
  { value: "RECRUITER_SCREEN", label: "Recruiter Screen" },
  { value: "TECHNICAL_ROUND", label: "Technical Coding / System Design" },
  { value: "ONSITE_FINAL", label: "Final Onsite / Hiring Committee" },
];

export function RejectionPostMortemDialog({
  applicationId,
  company,
  role,
  open: controlledOpen,
  onOpenChange: controlledOnOpenChange,
  onPostMortemSaved,
}: RejectionPostMortemDialogProps) {
  const [internalOpen, setInternalOpen] = useState(false);
  const open = controlledOpen !== undefined ? controlledOpen : internalOpen;
  const setOpen = controlledOnOpenChange || setInternalOpen;

  const { toast } = useToast();
  const [isPending, startTransition] = useTransition();

  const [postMortems, setPostMortems] = useState<RejectionPostMortemItem[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [isFormMode, setIsFormMode] = useState(false);
  const [creditBalance, setCreditBalance] = useState<number>(50);
  const [hasConnectedGmail, setHasConnectedGmail] = useState<boolean>(false);
  const [lowCreditsOpen, setLowCreditsOpen] = useState(false);
  const [isLoadingInitial, setIsLoadingInitial] = useState(false);

  // Form inputs
  const [stageReached, setStageReached] = useState<RejectionStageReached>("TECHNICAL_ROUND");
  const [rejectionEmailText, setRejectionEmailText] = useState("");
  const [suspectedReason, setSuspectedReason] = useState("");

  // Email dispatch editors
  const [recipientEmail, setRecipientEmail] = useState("");
  const [fbSubject, setFbSubject] = useState("");
  const [fbBody, setFbBody] = useState("");
  const [kwSubject, setKwSubject] = useState("");
  const [kwBody, setKwBody] = useState("");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [isSendingEmail, setIsSendingEmail] = useState(false);

  const activeItem = postMortems.find((p) => p.id === activeId) || postMortems[0] || null;

  useEffect(() => {
    if (!open) return;

    setIsLoadingInitial(true);
    startTransition(async () => {
      try {
        const res = await getRejectionPostMortemsAction({ applicationId, company });
        if (res.success && res.postMortems) {
          setPostMortems(res.postMortems);
          setCreditBalance(res.creditBalance);
          setHasConnectedGmail(res.hasConnectedGmail);
          if (res.postMortems.length > 0) {
            setActiveId(res.postMortems[0].id);
            setIsFormMode(false);
          } else {
            setIsFormMode(true);
          }
        }
      } catch (err) {
        console.error("Failed loading rejection post-mortems:", err);
      } finally {
        setIsLoadingInitial(false);
      }
    });
  }, [open, applicationId, company]);

  useEffect(() => {
    if (activeItem?.analysis) {
      setFbSubject(activeItem.analysis.feedbackRequestEmail.subject);
      setFbBody(activeItem.analysis.feedbackRequestEmail.body);
      setKwSubject(activeItem.analysis.keepWarmNote.subject);
      setKwBody(activeItem.analysis.keepWarmNote.body);
    }
  }, [activeItem?.id, activeItem?.analysis]);

  const handleLoadPreset = async (key: string) => {
    try {
      const res = await getRejectionPresetsAction();
      const match = res.presets.find((p) => p.key === key);
      if (match) {
        setStageReached(match.stageReached);
        setRejectionEmailText(match.rejectionEmailText);
        setSuspectedReason(match.suspectedReason);
        toast({
          title: `Loaded ${match.company} Preset`,
          description: `Pre-filled notes for ${match.stageReached.replace("_", " ")} stage.`,
        });
      }
    } catch {
      toast({
        title: "Preset Unavailable",
        description: "Failed to load preset scenario.",
        variant: "destructive",
      });
    }
  };

  const handleAnalyze = () => {
    if (creditBalance < 1) {
      setLowCreditsOpen(true);
      return;
    }

    startTransition(async () => {
      const res = await generateRejectionPostMortemAction({
        applicationId,
        company,
        role,
        stageReached,
        rejectionEmailText,
        suspectedReason,
      });

      if (!res.success || !res.postMortem) {
        if (res.error?.toLowerCase().includes("insufficient")) {
          setLowCreditsOpen(true);
        } else {
          toast({
            title: "Analysis Failed",
            description: res.error || "Could not analyze rejection post-mortem.",
            variant: "destructive",
          });
        }
        return;
      }

      setPostMortems((prev) => [res.postMortem!, ...prev]);
      setActiveId(res.postMortem.id);
      setIsFormMode(false);
      if (res.creditBalance !== undefined) setCreditBalance(res.creditBalance);
      if (onPostMortemSaved) onPostMortemSaved();

      toast({
        title: "Post-Mortem & Recovery Kit Ready",
        description: `Tracked ${res.postMortem.analysis.cooldownMonths}-month cooldown and drafted feedback ask.`,
      });
    });
  };

  const handleDispatch = async (
    emailType: "FEEDBACK_ASK" | "KEEP_WARM",
    subject: string,
    body: string
  ) => {
    if (!activeItem) return;
    if (!recipientEmail || !recipientEmail.includes("@")) {
      toast({
        title: "Recipient Email Required",
        description: "Enter the recruiter or hiring manager's email address first.",
        variant: "destructive",
      });
      return;
    }

    setIsSendingEmail(true);
    try {
      const res = await sendRejectionFollowupEmailAction({
        postMortemId: activeItem.id,
        recipientEmail,
        emailType,
        subject,
        body,
      });

      if (!res.success) {
        toast({
          title: "Dispatch Failed",
          description: res.error || "Unable to send email.",
          variant: "destructive",
        });
        return;
      }

      setPostMortems((prev) =>
        prev.map((p) =>
          p.id === activeItem.id ? { ...p, status: res.nextStatus || p.status } : p
        )
      );

      toast({
        title: res.sentViaGmail ? "Sent via Gmail!" : "Status Logged",
        description: res.sentViaGmail
          ? `Delivered politely to ${recipientEmail}.`
          : "Logged outreach status. Copy the text to send via your mail client.",
      });
    } finally {
      setIsSendingEmail(false);
    }
  };

  const handleDelete = (id: string) => {
    startTransition(async () => {
      const res = await deleteRejectionPostMortemAction(id);
      if (res.success) {
        const remaining = postMortems.filter((p) => p.id !== id);
        setPostMortems(remaining);
        if (activeId === id) setActiveId(remaining[0]?.id || null);
        if (remaining.length === 0) setIsFormMode(true);
        toast({ title: "Post-Mortem Removed" });
      }
    });
  };

  const handleCopy = (key: string, text: string, label: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
    toast({ title: "Copied", description: `${label} copied to clipboard.` });
  };

  return (
    <>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto p-6 sm:p-8 bg-background border-border shadow-2xl">
          <DialogHeader className="border-b border-border/60 pb-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
                  <RotateCcw size={20} />
                </div>
                <div>
                  <DialogTitle className="text-xl font-bold flex items-center gap-2">
                    Rejection Post-Mortem &amp; Keep-Warm Engine
                    <Badge variant="outline" className="text-xs bg-amber-500/10 text-amber-400 border-amber-500/25">
                      Phase 32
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

                {postMortems.length > 0 && (
                  <Button
                    variant={isFormMode ? "outline" : "default"}
                    size="sm"
                    onClick={() => setIsFormMode(!isFormMode)}
                    className="h-8 text-xs gap-1.5"
                  >
                    {isFormMode ? (
                      <>
                        <ChevronRight size={14} className="rotate-180" />
                        <span>View Analysis</span>
                      </>
                    ) : (
                      <>
                        <PlusCircle size={14} />
                        <span>New Post-Mortem</span>
                      </>
                    )}
                  </Button>
                )}
              </div>
            </div>
          </DialogHeader>

          {isLoadingInitial ? (
            <div className="py-16 flex flex-col items-center justify-center gap-3">
              <Loader2 size={30} className="animate-spin text-amber-500" />
              <p className="text-xs text-muted-foreground">Loading post-mortem &amp; cooldown telemetry...</p>
            </div>
          ) : isFormMode ? (
            <div className="py-4 space-y-5">
              <div className="bg-amber-500/5 border border-amber-500/20 rounded-xl p-4 flex items-start gap-3">
                <Target size={18} className="text-amber-400 shrink-0 mt-0.5" />
                <div className="text-xs text-muted-foreground space-y-1">
                  <p className="font-semibold text-foreground text-sm">
                    Convert Outcomes Into Calibration &amp; Future Re-Entry Leverage
                  </p>
                  <p>
                    CareerPilot fuses your Resume Match score and prior Interview Debrief blind spots to diagnose likely drop-off triggers, logs a 3–6 month cooldown date, and writes polite feedback asks + keep-warm notes.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 flex-wrap text-xs">
                <span className="text-muted-foreground font-medium flex items-center gap-1">
                  <Bookmark size={13} /> Verified Scenarios:
                </span>
                <Button variant="outline" size="sm" className="h-7 text-xs bg-muted/40" onClick={() => handleLoadPreset("onsite")}>
                  Final Onsite Runner-Up
                </Button>
                <Button variant="outline" size="sm" className="h-7 text-xs bg-muted/40" onClick={() => handleLoadPreset("technical")}>
                  Technical Screen Miss
                </Button>
                <Button variant="outline" size="sm" className="h-7 text-xs bg-muted/40" onClick={() => handleLoadPreset("screen")}>
                  Resume / ATS Drop
                </Button>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Furthest Stage Reached
                </label>
                <select
                  value={stageReached}
                  onChange={(e) => setStageReached(e.target.value as RejectionStageReached)}
                  className="w-full h-10 rounded-md border border-input bg-background px-3 text-xs font-medium"
                >
                  {STAGE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Rejection Email Received (Optional)
                </label>
                <Textarea
                  value={rejectionEmailText}
                  onChange={(e) => setRejectionEmailText(e.target.value)}
                  rows={3}
                  placeholder="Paste the recruiter update or email response here..."
                  className="text-xs"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Your Gut Check / Suspected Bottleneck (Optional)
                </label>
                <Textarea
                  value={suspectedReason}
                  onChange={(e) => setSuspectedReason(e.target.value)}
                  rows={3}
                  placeholder="e.g. Felt slightly rushed on ledger reconciliation, or applied cold without referral..."
                  className="text-xs"
                />
              </div>

              <div className="flex items-center justify-between pt-2">
                <span className="text-xs text-muted-foreground">
                  Cost: 1 Credit • Sets status &amp; tracks cooldown date
                </span>
                <Button
                  onClick={handleAnalyze}
                  disabled={isPending}
                  className="bg-amber-600 hover:bg-amber-700 text-white gap-2 text-xs font-medium"
                >
                  {isPending ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
                  <span>Run Post-Mortem &amp; Recovery Kit (1 Credit)</span>
                </Button>
              </div>
            </div>
          ) : activeItem ? (
            <div className="py-2 space-y-4">
              {/* Top Diagnosis & Cooldown Banner */}
              <div className="bg-gradient-to-r from-amber-950/30 via-card to-background border border-amber-500/25 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Badge variant="outline" className="text-[10px] font-mono bg-amber-500/10 text-amber-400 border-amber-500/30">
                      {activeItem.analysis.signalType.replace(/_/g, " ")}
                    </Badge>
                    <Badge variant="secondary" className="text-[10px]">
                      Stage: {activeItem.stageReached.replace(/_/g, " ")}
                    </Badge>
                  </div>
                  <h3 className="text-base font-bold">{activeItem.analysis.headlineDiagnosis}</h3>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {activeItem.reapplyEligibleAt && (
                    <div className="px-3 py-1.5 rounded-lg border border-border bg-background/80 text-xs flex items-center gap-1.5">
                      <CalendarClock size={14} className="text-amber-400" />
                      <div>
                        <span className="text-[10px] uppercase text-muted-foreground block">Reapply Window</span>
                        <span className="font-mono font-semibold">
                          {new Date(activeItem.reapplyEligibleAt).toLocaleDateString()}
                        </span>
                      </div>
                    </div>
                  )}
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => handleDelete(activeItem.id)}
                    className="h-8 w-8 text-muted-foreground hover:text-destructive"
                    title="Delete Post-Mortem"
                  >
                    <Trash2 size={14} />
                  </Button>
                </div>
              </div>

              <Tabs defaultValue="diagnosis" className="w-full">
                <TabsList className="grid grid-cols-3 w-full bg-muted/60 p-1 rounded-xl">
                  <TabsTrigger value="diagnosis" className="text-xs gap-1.5">
                    <Target size={13} />
                    <span>Diagnosis &amp; Pivots</span>
                  </TabsTrigger>
                  <TabsTrigger value="feedback" className="text-xs gap-1.5">
                    <Mail size={13} />
                    <span>Feedback Ask</span>
                  </TabsTrigger>
                  <TabsTrigger value="keepwarm" className="text-xs gap-1.5">
                    <MessageSquareHeart size={13} />
                    <span>Keep-Warm Note</span>
                  </TabsTrigger>
                </TabsList>

                {/* TAB 1: DIAGNOSIS & REMEDIATION PIVOTS */}
                <TabsContent value="diagnosis" className="mt-4 space-y-4">
                  <Card className="border-border/70 bg-card/60">
                    <CardHeader className="pb-2 pt-4">
                      <CardTitle className="text-xs font-semibold uppercase tracking-wider text-amber-400">
                        Root-Cause Hypothesis
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="text-sm text-muted-foreground leading-relaxed pt-1">
                      {activeItem.analysis.rootCauseHypothesis}
                    </CardContent>
                  </Card>

                  <div className="space-y-2.5">
                    <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Concrete Pivots Before Next Loop
                    </span>
                    <div className="space-y-2">
                      {activeItem.analysis.actionableRemediations.map((rem, idx) => (
                        <Card key={idx} className="border-border/70 bg-card/60">
                          <CardContent className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div className="space-y-0.5">
                              <span className="text-xs font-bold text-foreground">{rem.area}</span>
                              <p className="text-xs text-muted-foreground leading-relaxed">{rem.action}</p>
                            </div>
                            <Link href={rem.suggestedToolPath} className="shrink-0">
                              <Button size="sm" variant="outline" className="h-8 text-xs gap-1">
                                <span>Launch Tool</span>
                                <ArrowRight size={12} />
                              </Button>
                            </Link>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  </div>
                </TabsContent>

                {/* TAB 2: CALIBRATION FEEDBACK REQUEST */}
                <TabsContent value="feedback" className="mt-4 space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Recruiter / Hiring Manager Email
                    </label>
                    <Input
                      type="email"
                      value={recipientEmail}
                      onChange={(e) => setRecipientEmail(e.target.value)}
                      placeholder="recruiter@company.com"
                      className="h-9 text-xs"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Email Subject
                    </label>
                    <Input
                      value={fbSubject}
                      onChange={(e) => setFbSubject(e.target.value)}
                      className="h-9 text-xs font-medium"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        Gracious 1-Sentence Calibration Ask
                      </label>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 text-xs gap-1"
                        onClick={() => handleCopy("fb", `Subject: ${fbSubject}\n\n${fbBody}`, "Feedback ask email")}
                      >
                        {copiedKey === "fb" ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
                        <span>{copiedKey === "fb" ? "Copied" : "Copy"}</span>
                      </Button>
                    </div>
                    <Textarea
                      value={fbBody}
                      onChange={(e) => setFbBody(e.target.value)}
                      rows={8}
                      className="font-mono text-xs leading-relaxed bg-background"
                    />
                  </div>

                  <div className="flex justify-end">
                    <Button
                      size="sm"
                      onClick={() => handleDispatch("FEEDBACK_ASK", fbSubject, fbBody)}
                      disabled={isSendingEmail || !recipientEmail}
                      className="bg-amber-600 hover:bg-amber-700 text-white text-xs gap-1.5"
                    >
                      {isSendingEmail ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
                      <span>{hasConnectedGmail ? "Send Feedback Ask via Gmail" : "Log Feedback Ask"}</span>
                    </Button>
                  </div>
                </TabsContent>

                {/* TAB 3: 6-MONTH KEEP-WARM */}
                <TabsContent value="keepwarm" className="mt-4 space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Recruiter / Hiring Manager Email
                    </label>
                    <Input
                      type="email"
                      value={recipientEmail}
                      onChange={(e) => setRecipientEmail(e.target.value)}
                      placeholder="hiring-lead@company.com"
                      className="h-9 text-xs"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Keep-Warm Subject
                    </label>
                    <Input
                      value={kwSubject}
                      onChange={(e) => setKwSubject(e.target.value)}
                      className="h-9 text-xs font-medium"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        Post-Cooldown Re-Engagement Draft
                      </label>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 text-xs gap-1"
                        onClick={() => handleCopy("kw", `Subject: ${kwSubject}\n\n${kwBody}`, "Keep-warm note")}
                      >
                        {copiedKey === "kw" ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
                        <span>{copiedKey === "kw" ? "Copied" : "Copy"}</span>
                      </Button>
                    </div>
                    <Textarea
                      value={kwBody}
                      onChange={(e) => setKwBody(e.target.value)}
                      rows={8}
                      className="font-mono text-xs leading-relaxed bg-background"
                    />
                  </div>

                  <Separator />

                  <div className="flex justify-end">
                    <Button
                      size="sm"
                      onClick={() => handleDispatch("KEEP_WARM", kwSubject, kwBody)}
                      disabled={isSendingEmail || !recipientEmail}
                      className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs gap-1.5"
                    >
                      {isSendingEmail ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
                      <span>{hasConnectedGmail ? "Send Keep-Warm Note via Gmail" : "Mark Keep-Warm Active"}</span>
                    </Button>
                  </div>
                </TabsContent>
              </Tabs>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>

      <LowCreditsModal
        open={lowCreditsOpen}
        onOpenChange={setLowCreditsOpen}
        requiredCredits={1}
        currentBalance={creditBalance}
        actionName="Run Rejection Post-Mortem"
      />
    </>
  );
}
