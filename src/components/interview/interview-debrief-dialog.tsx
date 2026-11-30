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
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import { LowCreditsModal } from "@/components/credits/low-credits-modal";
import {
  MessageSquare,
  Sparkles,
  Send,
  Mail,
  Copy,
  Check,
  CheckCircle2,
  AlertCircle,
  Clock,
  HelpCircle,
  Loader2,
  TrendingUp,
  Brain,
  ShieldCheck,
  ChevronRight,
  PlusCircle,
  ExternalLink,
  Award,
  Zap,
  Building2,
  Bookmark,
} from "lucide-react";
import {
  DebriefRecordResponse,
  getApplicationDebriefsAction,
  generateInterviewDebriefAction,
  sendThankYouEmailAction,
  getDebriefPresetsAction,
} from "@/app/actions/debrief";

interface InterviewDebriefDialogProps {
  applicationId?: string;
  company: string;
  role: string;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  onDebriefSaved?: (debrief: DebriefRecordResponse) => void;
}

const COMMON_ROUNDS = [
  "Recruiter Screen & Background",
  "Technical Coding & Data Structures",
  "System Design & Scalability",
  "Behavioral & STAR Leadership",
  "Hiring Manager / Team Fit",
  "Executive & Founder Conversation",
];

export function InterviewDebriefDialog({
  applicationId,
  company,
  role,
  open: controlledOpen,
  onOpenChange: controlledOnOpenChange,
  onDebriefSaved,
}: InterviewDebriefDialogProps) {
  const [internalOpen, setInternalOpen] = useState(false);
  const open = controlledOpen !== undefined ? controlledOpen : internalOpen;
  const setOpen = controlledOnOpenChange || setInternalOpen;

  const { toast } = useToast();
  const [isPending, startTransition] = useTransition();

  // Data state
  const [debriefs, setDebriefs] = useState<DebriefRecordResponse[]>([]);
  const [activeDebriefId, setActiveDebriefId] = useState<string | null>(null);
  const [creditBalance, setCreditBalance] = useState<number>(50);
  const [hasConnectedGmail, setHasConnectedGmail] = useState<boolean>(false);
  const [lowCreditsOpen, setLowCreditsOpen] = useState(false);
  const [isInitialLoading, setIsInitialLoading] = useState(false);

  // Form state
  const [isFormMode, setIsFormMode] = useState(false);
  const [roundName, setRoundName] = useState("Technical Coding & Data Structures");
  const [interviewerName, setInterviewerName] = useState("");
  const [rawNotes, setRawNotes] = useState("");

  // Thank-you email dispatch state
  const [recipientEmail, setRecipientEmail] = useState("");
  const [emailSubject, setEmailSubject] = useState("");
  const [emailBody, setEmailBody] = useState("");
  const [includePortfolio, setIncludePortfolio] = useState(true);
  const [isSendingEmail, setIsSendingEmail] = useState(false);
  const [isCopiedEmail, setIsCopiedEmail] = useState(false);
  const [copiedQuestionId, setCopiedQuestionId] = useState<string | null>(null);

  // Active selected debrief
  const activeDebrief = debriefs.find((d) => d.id === activeDebriefId) || debriefs[0] || null;

  // Load existing debriefs when dialog opens
  useEffect(() => {
    if (!open) return;

    setIsInitialLoading(true);
    startTransition(async () => {
      try {
        const res = await getApplicationDebriefsAction({
          applicationId,
          company,
        });

        if (res.success && res.debriefs) {
          setDebriefs(res.debriefs);
          if (res.debriefs.length > 0) {
            setActiveDebriefId(res.debriefs[0].id);
            setIsFormMode(false);
          } else {
            setIsFormMode(true);
          }
          if (res.creditBalance !== undefined) setCreditBalance(res.creditBalance);
          if (res.hasConnectedGmail !== undefined) setHasConnectedGmail(res.hasConnectedGmail);
        }
      } catch (err) {
        console.error("Error loading debriefs:", err);
      } finally {
        setIsInitialLoading(false);
      }
    });
  }, [open, applicationId, company]);

  // Sync thank you email fields when active debrief changes
  useEffect(() => {
    if (activeDebrief?.thankYouEmail) {
      setEmailSubject(activeDebrief.thankYouEmail.subject);
      setEmailBody(activeDebrief.thankYouEmail.body);
    }
  }, [activeDebrief]);

  // Load verified demo preset
  const handleLoadPreset = async (presetKey: string) => {
    try {
      const res = await getDebriefPresetsAction();
      const match = res.presets.find((p) => p.key === presetKey);
      if (match) {
        setRoundName(match.roundName);
        setInterviewerName(match.interviewerName);
        setRawNotes(match.rawNotes);
        toast({
          title: `Loaded ${match.company} Preset`,
          description: `Filled notes for ${match.roundName}`,
        });
      }
    } catch {
      toast({
        title: "Preset unavailable",
        description: "Failed to load preset data.",
        variant: "destructive",
      });
    }
  };

  // Submit notes for AI debrief analysis
  const handleAnalyzeDebrief = () => {
    if (!rawNotes.trim()) {
      toast({
        title: "Notes required",
        description: "Please paste your interview notes or questions before analyzing.",
        variant: "destructive",
      });
      return;
    }

    if (creditBalance < 1) {
      setLowCreditsOpen(true);
      return;
    }

    startTransition(async () => {
      try {
        const res = await generateInterviewDebriefAction({
          applicationId,
          company,
          role,
          roundName,
          rawNotes,
          interviewerName,
        });

        if (!res.success || !res.debrief) {
          toast({
            title: "Analysis Failed",
            description: res.error || "Unable to analyze interview debrief.",
            variant: "destructive",
          });
          return;
        }

        const newDebrief = res.debrief;
        setDebriefs((prev) => [newDebrief, ...prev]);
        setActiveDebriefId(newDebrief.id);
        setIsFormMode(false);
        if (res.creditBalance !== undefined) setCreditBalance(res.creditBalance);

        if (onDebriefSaved) onDebriefSaved(newDebrief);

        toast({
          title: "Debrief Analyzed!",
          description: `Extracted ${newDebrief.questions.length} questions and generated thank-you draft.`,
        });
      } catch (err) {
        console.error("Error analyzing debrief:", err);
        toast({
          title: "Error",
          description: "An unexpected error occurred during debrief analysis.",
          variant: "destructive",
        });
      }
    });
  };

  // Send thank you email (Gmail API or Mailto fallback)
  const handleSendThankYouEmail = async () => {
    if (!activeDebrief) return;
    if (!recipientEmail || !recipientEmail.includes("@")) {
      toast({
        title: "Recipient email required",
        description: "Please enter the interviewer or recruiter's email address.",
        variant: "destructive",
      });
      return;
    }

    setIsSendingEmail(true);
    try {
      const res = await sendThankYouEmailAction({
        debriefId: activeDebrief.id,
        recipientEmail,
        subject: emailSubject,
        body: emailBody,
        includePortfolioLink: includePortfolio,
      });

      if (!res.success) {
        toast({
          title: "Dispatch failed",
          description: res.error || "Failed to dispatch thank-you email.",
          variant: "destructive",
        });
        return;
      }

      setDebriefs((prev) =>
        prev.map((d) => (d.id === activeDebrief.id ? { ...d, status: "THANK_YOU_SENT" } : d))
      );

      toast({
        title: res.sentViaGmail ? "Thank-You Sent via Gmail!" : "Email Prepared",
        description: res.sentViaGmail
          ? `Dispatched directly to ${recipientEmail} with message tracking.`
          : `Opened your mail client to send to ${recipientEmail}.`,
      });
    } catch {
      toast({
        title: "Error",
        description: "Failed to dispatch thank-you email.",
        variant: "destructive",
      });
    } finally {
      setIsSendingEmail(false);
    }
  };

  const handleCopyEmail = () => {
    const text = `Subject: ${emailSubject}\n\n${emailBody}`;
    navigator.clipboard.writeText(text);
    setIsCopiedEmail(true);
    setTimeout(() => setIsCopiedEmail(false), 2000);
    toast({
      title: "Copied to clipboard",
      description: "Thank-you subject and body copied.",
    });
  };

  const handleCopyQuestion = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedQuestionId(id);
    setTimeout(() => setCopiedQuestionId(null), 2000);
  };

  return (
    <>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto p-6 sm:p-8 bg-background border-border shadow-2xl">
          {/* Header */}
          <DialogHeader className="border-b border-border/60 pb-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-xl bg-violet-600/10 border border-violet-500/20 flex items-center justify-center text-violet-500">
                  <Brain size={22} />
                </div>
                <div>
                  <DialogTitle className="text-xl font-bold flex items-center gap-2">
                    Interview Debrief & Question Memory Vault
                    <Badge variant="outline" className="text-xs bg-violet-500/10 text-violet-400 border-violet-500/20">
                      Phase 26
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

              {/* Credits & Action Buttons */}
              <div className="flex items-center gap-2">
                <Badge variant="secondary" className="px-3 py-1 font-mono text-xs flex items-center gap-1.5">
                  <Zap size={13} className="text-amber-500" />
                  <span>{creditBalance} Credits</span>
                </Badge>

                {debriefs.length > 0 && (
                  <Button
                    variant={isFormMode ? "outline" : "default"}
                    size="sm"
                    className="gap-1.5 text-xs h-8"
                    onClick={() => setIsFormMode(!isFormMode)}
                  >
                    {isFormMode ? (
                      <>
                        <ChevronRight size={14} className="rotate-180" />
                        <span>View Saved Debriefs</span>
                      </>
                    ) : (
                      <>
                        <PlusCircle size={14} />
                        <span>Log Another Round</span>
                      </>
                    )}
                  </Button>
                )}
              </div>
            </div>

            {/* Debriefs Sub-navigation pills if multiple exist */}
            {!isFormMode && debriefs.length > 1 && (
              <div className="flex items-center gap-2 mt-4 pt-3 border-t border-border/40 overflow-x-auto pb-1">
                <span className="text-xs text-muted-foreground uppercase tracking-wider font-semibold whitespace-nowrap">
                  Rounds:
                </span>
                {debriefs.map((d) => (
                  <button
                    key={d.id}
                    onClick={() => setActiveDebriefId(d.id)}
                    className={`px-3 py-1 rounded-full text-xs font-medium transition-all whitespace-nowrap border flex items-center gap-1.5 ${
                      d.id === (activeDebrief?.id || "")
                        ? "bg-violet-600/15 text-violet-400 border-violet-500/30 shadow-sm"
                        : "bg-muted/30 text-muted-foreground border-transparent hover:bg-muted"
                    }`}
                  >
                    <span>{d.roundName}</span>
                    {d.overallScore && (
                      <span className="opacity-75 font-mono">({d.overallScore}%)</span>
                    )}
                  </button>
                ))}
              </div>
            )}
          </DialogHeader>

          {/* Loading Indicator */}
          {isInitialLoading ? (
            <div className="py-16 flex flex-col items-center justify-center gap-3">
              <Loader2 size={32} className="animate-spin text-violet-500" />
              <p className="text-sm text-muted-foreground">Loading interview memories & notes...</p>
            </div>
          ) : isFormMode ? (
            /* ========================================================= */
            /* FORM MODE: LOG NEW INTERVIEW NOTES & ANALYZE              */
            /* ========================================================= */
            <div className="py-4 space-y-5">
              <div className="bg-violet-500/5 border border-violet-500/20 rounded-xl p-4 flex items-start gap-3">
                <Sparkles size={20} className="text-violet-400 shrink-0 mt-0.5" />
                <div className="text-xs text-muted-foreground space-y-1">
                  <p className="font-semibold text-foreground text-sm">
                    High-Impact Post-Interview Debrief Engine
                  </p>
                  <p>
                    Paste your quick post-round bullet points or voice-memo transcript. CareerPilot extracts the exact
                    questions, critiques your responses against Staff rubrics, catalogs blind spots, and drafts a
                    hyper-personalized thank-you email referencing the technical debate.
                  </p>
                </div>
              </div>

              {/* Verified Fast Presets for Quick Testing */}
              <div className="flex items-center gap-2 flex-wrap text-xs">
                <span className="text-muted-foreground font-medium flex items-center gap-1">
                  <Bookmark size={13} /> Try Verified Preset:
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-7 text-xs bg-muted/40 hover:bg-muted"
                  onClick={() => handleLoadPreset("stripe")}
                >
                  Stripe (System Design & Idempotency)
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-7 text-xs bg-muted/40 hover:bg-muted"
                  onClick={() => handleLoadPreset("linear")}
                >
                  Linear (Offline-First Frontend)
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-7 text-xs bg-muted/40 hover:bg-muted"
                  onClick={() => handleLoadPreset("supabase")}
                >
                  Supabase (WAL & Connection Pooling)
                </Button>
              </div>

              {/* Round Details */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Interview Round
                  </label>
                  <input
                    type="text"
                    value={roundName}
                    onChange={(e) => setRoundName(e.target.value)}
                    list="common-rounds-list"
                    className="w-full h-10 px-3 rounded-lg border border-input bg-background text-sm focus:outline-none focus:ring-2 focus:ring-violet-500/40"
                    placeholder="e.g. System Design, Coding, Behavioral"
                  />
                  <datalist id="common-rounds-list">
                    {COMMON_ROUNDS.map((r) => (
                      <option key={r} value={r} />
                    ))}
                  </datalist>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Interviewer Name & Role (Optional)
                  </label>
                  <Input
                    value={interviewerName}
                    onChange={(e) => setInterviewerName(e.target.value)}
                    placeholder="e.g. David Chen (Principal Engineer)"
                    className="h-10"
                  />
                </div>
              </div>

              {/* Notes Textarea */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Post-Round Brain-Dump / Raw Notes
                  </label>
                  <span className="text-xs text-muted-foreground">
                    {rawNotes.length} characters
                  </span>
                </div>
                <Textarea
                  value={rawNotes}
                  onChange={(e) => setRawNotes(e.target.value)}
                  placeholder="Paste questions asked, code snippets discussed, answers you gave, topics the interviewer pushed back on, or reverse-questions you asked..."
                  rows={8}
                  className="font-mono text-xs leading-relaxed resize-y bg-background"
                />
              </div>

              {/* Footer CTA */}
              <div className="flex items-center justify-between pt-2">
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Clock size={13} />
                  <span>Cost: 1 Credit • Saves to application timeline</span>
                </div>

                <Button
                  onClick={handleAnalyzeDebrief}
                  disabled={isPending || !rawNotes.trim()}
                  className="bg-violet-600 hover:bg-violet-700 text-white gap-2 font-medium"
                >
                  {isPending ? (
                    <>
                      <Loader2 size={16} className="animate-spin" />
                      <span>Synthesizing Debrief & Retro...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles size={16} />
                      <span>Analyze Interview Debrief (1 Credit)</span>
                    </>
                  )}
                </Button>
              </div>
            </div>
          ) : activeDebrief ? (
            /* ========================================================= */
            /* VIEW MODE: DEBRIEF RETRO, QUESTION VAULT & THANK YOU      */
            /* ========================================================= */
            <div className="py-2 space-y-4">
              {/* Top Score Banner */}
              <div className="bg-gradient-to-r from-violet-950/40 via-background to-indigo-950/40 border border-violet-500/20 rounded-xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-lg font-bold">{activeDebrief.roundName}</span>
                    <Badge
                      className={
                        (activeDebrief.overallScore || 0) >= 85
                          ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/30"
                          : "bg-amber-500/15 text-amber-400 border-amber-500/30"
                      }
                    >
                      {(activeDebrief.overallScore || 0) >= 85
                        ? "Strong Hire Signal"
                        : "Leaning Hire"}
                    </Badge>
                    {activeDebrief.status === "THANK_YOU_SENT" && (
                      <Badge className="bg-blue-500/15 text-blue-400 border-blue-500/30 flex items-center gap-1">
                        <Check size={11} /> Thank-You Sent
                      </Badge>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Logged {new Date(activeDebrief.createdAt).toLocaleDateString()}
                  </p>
                </div>

                {activeDebrief.overallScore !== null && (
                  <div className="flex items-center gap-3 bg-background/80 border border-border/80 px-4 py-2 rounded-lg">
                    <Award size={24} className="text-violet-400" />
                    <div>
                      <div className="text-xs uppercase font-semibold text-muted-foreground">
                        Rubric Score
                      </div>
                      <div className="text-xl font-bold font-mono text-violet-400">
                        {activeDebrief.overallScore}
                        <span className="text-xs text-muted-foreground font-normal"> / 100</span>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Main 3-Tab Workspace */}
              <Tabs defaultValue="scorecard" className="w-full">
                <TabsList className="grid grid-cols-3 w-full bg-muted/60 p-1 rounded-xl">
                  <TabsTrigger value="scorecard" className="gap-2 text-xs font-medium">
                    <TrendingUp size={14} />
                    <span>Scorecard & Retro</span>
                  </TabsTrigger>
                  <TabsTrigger value="vault" className="gap-2 text-xs font-medium">
                    <HelpCircle size={14} />
                    <span>Question Vault ({activeDebrief.questions.length})</span>
                  </TabsTrigger>
                  <TabsTrigger value="thankyou" className="gap-2 text-xs font-medium">
                    <Mail size={14} />
                    <span>Thank-You Note</span>
                  </TabsTrigger>
                </TabsList>

                {/* TAB 1: SCORECARD & RETRO */}
                <TabsContent value="scorecard" className="mt-4 space-y-4">
                  {/* Key Strengths & Areas to Improve Grid */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <Card className="border-border bg-card/60">
                      <CardHeader className="pb-3 pt-4">
                        <CardTitle className="text-sm font-semibold flex items-center gap-2 text-emerald-400">
                          <CheckCircle2 size={16} /> Key Strengths Demonstrated
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-2 pt-0">
                        {activeDebrief.keyStrengths.map((str, idx) => (
                          <div key={idx} className="flex items-start gap-2 text-xs leading-relaxed">
                            <span className="text-emerald-400 font-bold mt-0.5">•</span>
                            <span className="text-muted-foreground">{str}</span>
                          </div>
                        ))}
                      </CardContent>
                    </Card>

                    <Card className="border-border bg-card/60">
                      <CardHeader className="pb-3 pt-4">
                        <CardTitle className="text-sm font-semibold flex items-center gap-2 text-amber-400">
                          <AlertCircle size={16} /> Blind Spots & Areas to Improve
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-2 pt-0">
                        {activeDebrief.areasToImprove.map((imp, idx) => (
                          <div key={idx} className="flex items-start gap-2 text-xs leading-relaxed">
                            <span className="text-amber-400 font-bold mt-0.5">•</span>
                            <span className="text-muted-foreground">{imp}</span>
                          </div>
                        ))}
                      </CardContent>
                    </Card>
                  </div>

                  {/* Raw Notes Toggle */}
                  <div className="border border-border/60 rounded-xl p-4 bg-muted/20 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                        <MessageSquare size={13} /> Original Brain-Dump Notes
                      </span>
                    </div>
                    <pre className="text-xs font-mono text-muted-foreground whitespace-pre-wrap leading-relaxed max-h-36 overflow-y-auto bg-background/50 p-3 rounded-lg border border-border/40">
                      {activeDebrief.rawNotes}
                    </pre>
                  </div>
                </TabsContent>

                {/* TAB 2: QUESTION MEMORY VAULT */}
                <TabsContent value="vault" className="mt-4 space-y-4">
                  <div className="flex items-center justify-between text-xs text-muted-foreground pb-1">
                    <span>Questions parsed and evaluated against Staff rubrics</span>
                    <span>{activeDebrief.questions.length} questions cataloged</span>
                  </div>

                  <div className="space-y-3">
                    {activeDebrief.questions.map((q, idx) => (
                      <Card key={q.id || idx} className="border-border bg-card/70 overflow-hidden">
                        <div className="p-4 space-y-3">
                          <div className="flex items-start justify-between gap-3">
                            <div className="space-y-1">
                              <div className="flex items-center gap-2">
                                <Badge variant="outline" className="text-[10px] font-mono uppercase bg-muted/60">
                                  {q.category}
                                </Badge>
                                <span className="text-xs font-mono text-muted-foreground">Q{idx + 1}</span>
                              </div>
                              <h4 className="text-sm font-semibold text-foreground leading-snug">
                                {q.question}
                              </h4>
                            </div>

                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-8 px-2 text-xs text-muted-foreground hover:text-foreground shrink-0"
                              onClick={() => handleCopyQuestion(q.id, q.question)}
                            >
                              {copiedQuestionId === q.id ? (
                                <Check size={13} className="text-emerald-400 mr-1" />
                              ) : (
                                <Copy size={13} className="mr-1" />
                              )}
                              <span>{copiedQuestionId === q.id ? "Copied" : "Copy"}</span>
                            </Button>
                          </div>

                          <Separator className="bg-border/40" />

                          {/* Candidate Response & Evaluation */}
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                            <div className="space-y-1 bg-muted/30 p-2.5 rounded-lg border border-border/30">
                              <span className="font-semibold text-muted-foreground uppercase text-[10px] tracking-wider">
                                Your Articulation
                              </span>
                              <p className="text-foreground/90 leading-relaxed">
                                {q.candidateResponseSummary}
                              </p>
                            </div>

                            <div className="space-y-1 bg-violet-500/5 p-2.5 rounded-lg border border-violet-500/20">
                              <span className="font-semibold text-violet-400 uppercase text-[10px] tracking-wider flex items-center gap-1">
                                <ShieldCheck size={12} /> Staff Rubric Critique
                              </span>
                              <p className="text-muted-foreground leading-relaxed">
                                {q.evaluation}
                              </p>
                            </div>
                          </div>

                          {/* Model Answer Tip */}
                          {q.modelAnswerTip && (
                            <div className="bg-emerald-500/5 border border-emerald-500/20 p-2.5 rounded-lg text-xs flex items-start gap-2">
                              <Sparkles size={14} className="text-emerald-400 shrink-0 mt-0.5" />
                              <div>
                                <span className="font-semibold text-emerald-400 mr-1.5">Top 1% Polish:</span>
                                <span className="text-muted-foreground leading-relaxed">{q.modelAnswerTip}</span>
                              </div>
                            </div>
                          )}
                        </div>
                      </Card>
                    ))}
                  </div>
                </TabsContent>

                {/* TAB 3: 1-CLICK THANK-YOU DISPATCH */}
                <TabsContent value="thankyou" className="mt-4 space-y-4">
                  <div className="bg-indigo-500/5 border border-indigo-500/20 rounded-xl p-4 flex items-start gap-3">
                    <Mail size={18} className="text-indigo-400 shrink-0 mt-0.5" />
                    <div className="text-xs text-muted-foreground space-y-1">
                      <p className="font-semibold text-foreground text-sm">
                        Hyper-Personalized Post-Interview Note
                      </p>
                      <p>
                        Generated from your actual technical debate. Sending a tailored thank-you within 24 hours of
                        your round dramatically increases hiring committee alignment and proves high-agency follow-through.
                      </p>
                    </div>
                  </div>

                  {/* Recipient & Options */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        Recipient Email Address
                      </label>
                      <Input
                        type="email"
                        value={recipientEmail}
                        onChange={(e) => setRecipientEmail(e.target.value)}
                        placeholder="interviewer@company.com or recruiter@company.com"
                        className="h-10 text-xs"
                      />
                    </div>

                    <div className="space-y-1.5 flex flex-col justify-end pb-1">
                      <label className="flex items-center gap-2 cursor-pointer text-xs text-muted-foreground select-none">
                        <input
                          type="checkbox"
                          checked={includePortfolio}
                          onChange={(e) => setIncludePortfolio(e.target.checked)}
                          className="rounded border-input text-violet-600 focus:ring-violet-500 h-4 w-4"
                        />
                        <span>Append Proof-of-Work & Public Portfolio link</span>
                      </label>
                      <span className="text-[11px] text-muted-foreground pl-6">
                        Includes link to your public CareerPilot showcase (/p/username)
                      </span>
                    </div>
                  </div>

                  {/* Subject Line */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Email Subject
                    </label>
                    <Input
                      value={emailSubject}
                      onChange={(e) => setEmailSubject(e.target.value)}
                      className="h-10 text-xs font-medium"
                    />
                  </div>

                  {/* Body Textarea */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        Email Body
                      </label>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-6 text-xs text-muted-foreground hover:text-foreground gap-1"
                        onClick={handleCopyEmail}
                      >
                        {isCopiedEmail ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
                        <span>{isCopiedEmail ? "Copied" : "Copy Body"}</span>
                      </Button>
                    </div>
                    <Textarea
                      value={emailBody}
                      onChange={(e) => setEmailBody(e.target.value)}
                      rows={8}
                      className="font-mono text-xs leading-relaxed resize-y bg-background"
                    />
                  </div>

                  {/* Dispatch Controls */}
                  <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      {hasConnectedGmail ? (
                        <span className="flex items-center gap-1.5 text-emerald-400 font-medium">
                          <CheckCircle2 size={14} /> Gmail Connected (1-Click Direct Dispatch)
                        </span>
                      ) : (
                        <span className="flex items-center gap-1.5">
                          <ExternalLink size={14} /> Mail client or copy to clipboard
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2 w-full sm:w-auto">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={handleCopyEmail}
                        className="text-xs gap-1.5 flex-1 sm:flex-none"
                      >
                        <Copy size={14} />
                        <span>Copy All</span>
                      </Button>

                      <Button
                        onClick={handleSendThankYouEmail}
                        disabled={isSendingEmail || !recipientEmail}
                        className="bg-indigo-600 hover:bg-indigo-700 text-white gap-2 text-xs flex-1 sm:flex-none font-medium"
                      >
                        {isSendingEmail ? (
                          <>
                            <Loader2 size={14} className="animate-spin" />
                            <span>Dispatching...</span>
                          </>
                        ) : (
                          <>
                            <Send size={14} />
                            <span>{hasConnectedGmail ? "Send via Connected Gmail" : "Send Thank-You"}</span>
                          </>
                        )}
                      </Button>
                    </div>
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
        actionName="Generate Interview Debrief & Thank-You"
      />
    </>
  );
}
