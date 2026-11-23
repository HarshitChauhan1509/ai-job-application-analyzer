"use client";

import { useState, useTransition, useEffect } from "react";
import {
  Mail,
  Send,
  Sparkles,
  Calendar,
  Clock,
  CheckCircle2,
  ChevronRight,
  Loader2,
  Copy,
  Check,
  Edit,
  ArrowRight,
  ShieldCheck,
  RefreshCw,
  Layers,
  Flame,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import {
  getOutreachSequenceAction,
  generateOutreachSequenceAction,
  sendSequenceStepAction,
  updateSequenceStepDraftAction,
  OutreachSequenceData,
  OutreachSequenceStep,
} from "@/app/actions/sequence";

interface SequenceDialogProps {
  applicationId: string;
  companyName: string;
  position: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSequenceUpdated?: () => void;
}

export function SequenceDialog({
  applicationId,
  companyName,
  position,
  open,
  onOpenChange,
  onSequenceUpdated,
}: SequenceDialogProps) {
  const { toast } = useToast();
  const [isPending, startTransition] = useTransition();
  const [isLoadingInitial, setIsLoadingInitial] = useState(false);

  const [sequence, setSequence] = useState<OutreachSequenceData | null>(null);
  const [recipientEmail, setRecipientEmail] = useState("");
  const [recipientName, setRecipientName] = useState("");
  const [recipientRole, setRecipientRole] = useState("Founder / Engineering Lead");
  const [connectedEmail, setConnectedEmail] = useState<string | null>(null);

  const [selectedStepNumber, setSelectedStepNumber] = useState<number>(1);
  const [editingStep, setEditingStep] = useState<boolean>(false);
  const [editSubject, setEditSubject] = useState("");
  const [editBody, setEditBody] = useState("");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    if (open && applicationId) {
      loadSequence();
    }
  }, [open, applicationId]);

  const loadSequence = async () => {
    setIsLoadingInitial(true);
    try {
      const res = await getOutreachSequenceAction(applicationId);
      if (res.success) {
        if (res.sequence) {
          setSequence(res.sequence);
          setRecipientEmail(res.sequence.recipientEmail || "");
          setRecipientName(res.sequence.recipientName || "");
          setSelectedStepNumber(res.sequence.currentStep || 1);
        } else {
          setRecipientEmail(res.recipientEmail || "");
          setRecipientName(res.recipientName || "");
        }
        setConnectedEmail(res.connectedEmail || null);
      }
    } catch (err) {
      console.error("Failed to load sequence:", err);
    } finally {
      setIsLoadingInitial(false);
    }
  };

  const activeStep = sequence?.steps.find((s) => s.stepNumber === selectedStepNumber);

  useEffect(() => {
    if (activeStep) {
      setEditSubject(activeStep.subject);
      setEditBody(activeStep.body);
      setEditingStep(false);
    }
  }, [activeStep]);

  const handleGenerateSequence = () => {
    if (!recipientEmail || !recipientEmail.includes("@")) {
      toast({
        variant: "destructive",
        title: "Recipient Email Required",
        description: "Please enter the hiring lead or founder's email address.",
      });
      return;
    }

    startTransition(async () => {
      const res = await generateOutreachSequenceAction({
        applicationId,
        recipientEmail,
        recipientName,
        recipientRole,
      });

      if (res.success && res.sequence) {
        setSequence(res.sequence);
        setSelectedStepNumber(1);
        toast({
          title: "3-Step Sequence Generated! 🚀",
          description: "Staged 3 personalized touchpoints (Day 0, Day 4, and Day 9).",
        });
        onSequenceUpdated?.();
      } else {
        toast({
          variant: "destructive",
          title: "Generation Failed",
          description: res.error || "Could not generate sequence.",
        });
      }
    });
  };

  const handleSaveStepDraft = async () => {
    if (!activeStep) return;
    const res = await updateSequenceStepDraftAction({
      applicationId,
      stepNumber: activeStep.stepNumber,
      subject: editSubject,
      body: editBody,
    });

    if (res.success) {
      setEditingStep(false);
      setSequence((prev) => {
        if (!prev) return null;
        return {
          ...prev,
          steps: prev.steps.map((s) =>
            s.stepNumber === activeStep.stepNumber
              ? { ...s, subject: editSubject, body: editBody }
              : s
          ),
        };
      });
      toast({
        title: "Draft Saved",
        description: `Updated Step ${activeStep.stepNumber} template.`,
      });
    }
  };

  const handleDispatchStep = () => {
    if (!activeStep) return;

    startTransition(async () => {
      const res = await sendSequenceStepAction({
        applicationId,
        stepNumber: activeStep.stepNumber,
        customSubject: editSubject,
        customBody: editBody,
      });

      if (res.success) {
        toast({
          title: `Step ${activeStep.stepNumber} Dispatched! ✉️`,
          description: `Delivered to ${res.sentTo}${res.isSimulated ? " (Demo Simulator)" : ""}. ${
            res.nextStepDueAt ? `Next step scheduled in 4–5 days.` : "Sequence completed!"
          }`,
        });
        await loadSequence();
        onSequenceUpdated?.();
      } else {
        toast({
          variant: "destructive",
          title: "Dispatch Failed",
          description: res.error || "Failed to dispatch email.",
        });
      }
    });
  };

  const handleCopy = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    toast({
      title: "Copied to Clipboard",
      description: "Pitch draft ready for manual outreach or review.",
    });
    setTimeout(() => setCopiedKey(null), 2000);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl max-h-[90vh] flex flex-col p-6">
        <DialogHeader className="pb-3 border-b">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Layers className="h-4 w-4" />
              </span>
              <div>
                <DialogTitle className="text-base sm:text-lg font-bold">
                  3-Step Outbound Sequence — {companyName}
                </DialogTitle>
                <DialogDescription className="text-xs">
                  Automated cold email sequence for {position} with proven multi-touch cadence (Day 0 ➔ Day 4 ➔ Day 9).
                </DialogDescription>
              </div>
            </div>
            {connectedEmail ? (
              <Badge variant="outline" className="text-[11px] bg-emerald-500/10 text-emerald-600 border-emerald-500/20 hidden sm:flex items-center gap-1">
                <CheckCircle2 className="h-3 w-3" />
                Gmail: {connectedEmail}
              </Badge>
            ) : (
              <Badge variant="outline" className="text-[11px] text-muted-foreground hidden sm:flex items-center gap-1">
                <ShieldCheck className="h-3 w-3" />
                Dev Simulator Mode
              </Badge>
            )}
          </div>
        </DialogHeader>

        {isLoadingInitial ? (
          <div className="py-16 text-center space-y-2">
            <Loader2 className="h-6 w-6 animate-spin mx-auto text-primary" />
            <p className="text-xs text-muted-foreground">Loading sequence telemetry...</p>
          </div>
        ) : !sequence ? (
          /* Generate Sequence Setup View */
          <div className="py-6 space-y-5">
            <div className="p-4 rounded-xl border border-primary/20 bg-primary/5 space-y-2">
              <h4 className="text-sm font-semibold flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-primary" />
                Why Multi-Step Sequences 3x Recruiter Response Rates
              </h4>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Most startup founders and engineering managers are inundated with email. Single cold pitches get a ~15% reply rate. Adding an insightful technical follow-up (Day 4) and a graceful closing-the-loop email (Day 9) surges response velocity to over 48%.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-muted-foreground">Recipient Email Address *</label>
                <Input
                  type="email"
                  placeholder="e.g. founder@startup.com or zach@linear.app"
                  value={recipientEmail}
                  onChange={(e) => setRecipientEmail(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-muted-foreground">Recipient Name (Optional)</label>
                <Input
                  placeholder="e.g. Karri Saarinen or Zach"
                  value={recipientName}
                  onChange={(e) => setRecipientName(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-muted-foreground">Recipient Role / Positioning</label>
              <Input
                placeholder="e.g. Founder & CEO, Head of Engineering, CTO"
                value={recipientRole}
                onChange={(e) => setRecipientRole(e.target.value)}
              />
            </div>

            <div className="pt-2">
              <Button
                onClick={handleGenerateSequence}
                disabled={isPending || !recipientEmail}
                className="w-full gap-2 shadow-sm"
              >
                {isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Generating 3-Touchpoint Campaign...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    Generate 3-Step Sequence (Day 0, Day 4, Day 9)
                  </>
                )}
              </Button>
            </div>
          </div>
        ) : (
          /* Active Sequence View */
          <div className="flex-1 overflow-auto space-y-5 py-2">
            {/* Step Progress Timeline Pills */}
            <div className="grid grid-cols-3 gap-2">
              {sequence.steps.map((step) => {
                const isSelected = selectedStepNumber === step.stepNumber;
                const isSent = step.status === "SENT";
                return (
                  <button
                    key={step.stepNumber}
                    type="button"
                    onClick={() => setSelectedStepNumber(step.stepNumber)}
                    className={`p-3 rounded-lg border text-left transition-all relative ${
                      isSelected
                        ? "border-primary bg-primary/5 ring-1 ring-primary/30"
                        : "border-border/80 hover:border-primary/40 bg-card"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 mb-1">
                      <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                        Touch {step.stepNumber} (Day {step.dayOffset})
                      </span>
                      {isSent ? (
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                      ) : (
                        <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                      )}
                    </div>
                    <h5 className="text-xs font-bold truncate">{step.stepName}</h5>
                    <div className="mt-1">
                      {isSent ? (
                        <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium">
                          Sent
                        </span>
                      ) : (
                        <span className="text-[10px] text-muted-foreground">
                          {step.stepNumber === 1 ? "Ready to Send" : `Scheduled Day +${step.dayOffset}`}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Active Step Workspace Card */}
            {activeStep && (
              <Card className="border shadow-xs">
                <CardHeader className="pb-3 border-b bg-muted/20">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <Badge
                          variant="outline"
                          className={
                            activeStep.status === "SENT"
                              ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/20"
                              : "bg-blue-500/10 text-blue-600 border-blue-500/20"
                          }
                        >
                          Step {activeStep.stepNumber}: {activeStep.stepName}
                        </Badge>
                        <span className="text-xs text-muted-foreground">
                          {activeStep.status === "SENT" && activeStep.sentAt
                            ? `Dispatched on ${new Date(activeStep.sentAt).toLocaleDateString()}`
                            : `Recommended: Day ${activeStep.dayOffset}`}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground mt-1">
                        {activeStep.purpose}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleCopy(`${editSubject}\n\n${editBody}`, `step-${activeStep.stepNumber}`)}
                        className="h-8 text-xs gap-1"
                      >
                        {copiedKey === `step-${activeStep.stepNumber}` ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-emerald-500" />
                            Copied
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            Copy
                          </>
                        )}
                      </Button>

                      {activeStep.status !== "SENT" && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setEditingStep(!editingStep)}
                          className="h-8 text-xs gap-1"
                        >
                          <Edit className="h-3.5 w-3.5" />
                          {editingStep ? "Cancel Edit" : "Edit Draft"}
                        </Button>
                      )}
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="space-y-4 pt-4">
                  {/* Subject Line */}
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                      Subject
                    </label>
                    {editingStep ? (
                      <Input
                        value={editSubject}
                        onChange={(e) => setEditSubject(e.target.value)}
                        className="text-xs sm:text-sm font-medium"
                      />
                    ) : (
                      <div className="p-2.5 rounded-md bg-muted/30 border text-xs sm:text-sm font-medium">
                        {editSubject}
                      </div>
                    )}
                  </div>

                  {/* Email Body */}
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                      Message Body
                    </label>
                    {editingStep ? (
                      <Textarea
                        value={editBody}
                        onChange={(e) => setEditBody(e.target.value)}
                        rows={8}
                        className="text-xs sm:text-sm font-mono leading-relaxed"
                      />
                    ) : (
                      <div className="p-3 rounded-md bg-muted/20 border text-xs sm:text-sm leading-relaxed whitespace-pre-line font-sans">
                        {editBody}
                      </div>
                    )}
                  </div>

                  {/* Talking points / Highlights */}
                  {activeStep.talkingPoints && activeStep.talkingPoints.length > 0 && (
                    <div className="pt-2 border-t border-border/60">
                      <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block mb-1">
                        Key Selling Points in This Touchpoint:
                      </span>
                      <ul className="list-disc pl-4 text-xs text-muted-foreground space-y-0.5">
                        {activeStep.talkingPoints.map((pt, i) => (
                          <li key={i}>{pt}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </CardContent>

                <CardFooter className="pt-3 border-t bg-muted/10 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                  <div className="text-xs text-muted-foreground">
                    Recipient: <strong className="text-foreground">{sequence.recipientEmail}</strong>
                  </div>

                  <div className="flex items-center gap-2">
                    {editingStep ? (
                      <Button size="sm" onClick={handleSaveStepDraft} className="gap-1.5 text-xs">
                        <Check className="h-3.5 w-3.5" />
                        Save Changes
                      </Button>
                    ) : activeStep.status === "SENT" ? (
                      <Badge variant="outline" className="text-xs bg-emerald-500/10 text-emerald-600 border-emerald-500/20 py-1.5 px-3">
                        <CheckCircle2 className="h-3.5 w-3.5 mr-1" />
                        Step {activeStep.stepNumber} Completed
                      </Badge>
                    ) : (
                      <Button
                        size="sm"
                        onClick={handleDispatchStep}
                        disabled={isPending}
                        className="gap-2 text-xs shadow-sm"
                      >
                        {isPending ? (
                          <>
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            Dispatching via Gmail...
                          </>
                        ) : (
                          <>
                            <Send className="h-3.5 w-3.5" />
                            Dispatch Step {activeStep.stepNumber} Now
                          </>
                        )}
                      </Button>
                    )}
                  </div>
                </CardFooter>
              </Card>
            )}
          </div>
        )}

        <DialogFooter className="pt-3 border-t flex flex-col sm:flex-row items-center justify-between gap-2">
          {sequence && (
            <Button
              variant="ghost"
              size="sm"
              onClick={handleGenerateSequence}
              disabled={isPending}
              className="text-xs text-muted-foreground hover:text-foreground gap-1.5"
            >
              <RefreshCw className="h-3 w-3" />
              Regenerate All 3 Steps
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
