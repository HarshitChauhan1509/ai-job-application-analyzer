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
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import { LowCreditsModal } from "@/components/credits/low-credits-modal";
import {
  FileText,
  Sparkles,
  Copy,
  Check,
  Save,
  Trash2,
  Loader2,
  Building2,
  Zap,
  PlusCircle,
  Bookmark,
  CheckCircle2,
  AlertTriangle,
  PenTool,
  Layers,
} from "lucide-react";
import {
  ApplicationEssayItem,
  getApplicationEssaysAction,
  generateApplicationEssayAction,
  generateStarterEssayPackAction,
  updateApplicationEssayAction,
  deleteApplicationEssayAction,
  getEssayPresetsAction,
} from "@/app/actions/essays";
import { EssayCategory, EssayTone } from "@/lib/ai/essay-generator";

interface ApplicationEssaysDialogProps {
  applicationId?: string;
  company: string;
  role: string;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  onEssaySaved?: () => void;
}

const CATEGORY_OPTIONS: { value: EssayCategory; label: string }[] = [
  { value: "COVER_LETTER", label: "Executive Cover Letter" },
  { value: "WHY_COMPANY", label: "Why This Company?" },
  { value: "PROUDEST_PROJECT", label: "Proudest Technical System / Project" },
  { value: "LEADERSHIP_CONFLICT", label: "Technical Disagreement / Ownership" },
  { value: "CUSTOM", label: "Custom ATS Form Question" },
];

const TONE_OPTIONS: { value: EssayTone; label: string; desc: string }[] = [
  { value: "TECHNICAL_BUILDER", label: "Technical Builder", desc: "Concrete systems & metrics" },
  { value: "CONCISE_STARTUP", label: "Concise Startup", desc: "Punchy, high-agency" },
  { value: "EXECUTIVE_FORMAL", label: "Executive Formal", desc: "Strategic leadership voice" },
];

function countWordsClient(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

export function ApplicationEssaysDialog({
  applicationId,
  company,
  role,
  open: controlledOpen,
  onOpenChange: controlledOnOpenChange,
  onEssaySaved,
}: ApplicationEssaysDialogProps) {
  const [internalOpen, setInternalOpen] = useState(false);
  const open = controlledOpen !== undefined ? controlledOpen : internalOpen;
  const setOpen = controlledOnOpenChange || setInternalOpen;

  const { toast } = useToast();
  const [isPending, startTransition] = useTransition();

  const [essays, setEssays] = useState<ApplicationEssayItem[]>([]);
  const [activeEssayId, setActiveEssayId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<string>("compose");
  const [creditBalance, setCreditBalance] = useState<number>(50);
  const [requiredCredits, setRequiredCredits] = useState<number>(1);
  const [lowCreditsOpen, setLowCreditsOpen] = useState(false);
  const [isLoadingInitial, setIsLoadingInitial] = useState(false);

  // Compose state
  const [category, setCategory] = useState<EssayCategory>("WHY_COMPANY");
  const [tone, setTone] = useState<EssayTone>("TECHNICAL_BUILDER");
  const [wordLimit, setWordLimit] = useState<string>("180");
  const [questionPrompt, setQuestionPrompt] = useState<string>(
    `Why do you want to work at ${company}, and what excites you about this ${role} role?`
  );

  // Edit state for active saved essay
  const [editedAnswer, setEditedAnswer] = useState<string>("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  const activeEssay = essays.find((e) => e.id === activeEssayId) || essays[0] || null;

  useEffect(() => {
    if (!open) return;

    setIsLoadingInitial(true);
    startTransition(async () => {
      try {
        const res = await getApplicationEssaysAction({
          applicationId,
          company,
        });

        if (res.success && res.essays) {
          setEssays(res.essays);
          setCreditBalance(res.creditBalance);
          if (res.essays.length > 0) {
            setActiveEssayId(res.essays[0].id);
            setActiveTab("vault");
          } else {
            setActiveTab("compose");
          }
        }
      } catch (err) {
        console.error("Failed loading application essays:", err);
      } finally {
        setIsLoadingInitial(false);
      }
    });
  }, [open, applicationId, company]);

  useEffect(() => {
    if (activeEssay) {
      setEditedAnswer(activeEssay.answer);
    } else {
      setEditedAnswer("");
    }
  }, [activeEssay?.id, activeEssay?.answer]);

  const handleCategoryChange = (nextCat: EssayCategory) => {
    setCategory(nextCat);
    if (nextCat === "COVER_LETTER") {
      setQuestionPrompt(`Executive Cover Letter for ${role} at ${company}`);
      setWordLimit("260");
    } else if (nextCat === "WHY_COMPANY") {
      setQuestionPrompt(`Why do you want to work at ${company}, and what technical challenges draw you to this ${role} role?`);
      setWordLimit("180");
    } else if (nextCat === "PROUDEST_PROJECT") {
      setQuestionPrompt("Describe the most impressive technical system or product you have built and its measurable impact.");
      setWordLimit("200");
    } else if (nextCat === "LEADERSHIP_CONFLICT") {
      setQuestionPrompt("Tell us about a time you resolved an engineering disagreement or drove ownership on an ambiguous project.");
      setWordLimit("180");
    } else {
      setQuestionPrompt("");
      setWordLimit("150");
    }
  };

  const handleLoadPreset = async (presetKey: string) => {
    try {
      const res = await getEssayPresetsAction();
      const match = res.presets.find((p) => p.key === presetKey);
      if (match) {
        setCategory(match.category);
        setTone(match.tone);
        setWordLimit(String(match.wordLimit));
        setQuestionPrompt(match.question);
        toast({
          title: `Loaded ${match.company} Prompt Preset`,
          description: `Ready to draft with ${match.wordLimit}-word target.`,
        });
      }
    } catch {
      toast({
        title: "Preset Unavailable",
        description: "Could not load prompt preset.",
        variant: "destructive",
      });
    }
  };

  const handleGenerateSingle = () => {
    if (!questionPrompt.trim()) {
      toast({
        title: "Prompt Required",
        description: "Paste or enter the application form question first.",
        variant: "destructive",
      });
      return;
    }

    if (creditBalance < 1) {
      setRequiredCredits(1);
      setLowCreditsOpen(true);
      return;
    }

    const parsedLimit = wordLimit.trim() ? parseInt(wordLimit, 10) : null;

    startTransition(async () => {
      const res = await generateApplicationEssayAction({
        applicationId,
        company,
        role,
        question: questionPrompt,
        category,
        tone,
        wordLimit: parsedLimit && !Number.isNaN(parsedLimit) ? parsedLimit : null,
      });

      if (!res.success || !res.essay) {
        if (res.error?.toLowerCase().includes("insufficient")) {
          setRequiredCredits(1);
          setLowCreditsOpen(true);
        } else {
          toast({
            title: "Draft Failed",
            description: res.error || "Unable to draft answer.",
            variant: "destructive",
          });
        }
        return;
      }

      setEssays((prev) => [res.essay!, ...prev]);
      setActiveEssayId(res.essay.id);
      setActiveTab("vault");
      if (res.creditBalance !== undefined) setCreditBalance(res.creditBalance);
      if (onEssaySaved) onEssaySaved();

      toast({
        title: "Draft Ready!",
        description: `Generated ${res.essay.wordCount}-word tailored response.`,
      });
    });
  };

  const handleGenerateStarterPack = () => {
    if (creditBalance < 2) {
      setRequiredCredits(2);
      setLowCreditsOpen(true);
      return;
    }

    startTransition(async () => {
      const res = await generateStarterEssayPackAction({
        applicationId,
        company,
        role,
        tone,
      });

      if (!res.success || !res.essays) {
        if (res.error?.toLowerCase().includes("insufficient")) {
          setRequiredCredits(2);
          setLowCreditsOpen(true);
        } else {
          toast({
            title: "Pack Generation Failed",
            description: res.error || "Unable to synthesize 3-in-1 starter pack.",
            variant: "destructive",
          });
        }
        return;
      }

      setEssays((prev) => [...res.essays!, ...prev]);
      setActiveEssayId(res.essays[0]?.id || null);
      setActiveTab("vault");
      if (res.creditBalance !== undefined) setCreditBalance(res.creditBalance);
      if (onEssaySaved) onEssaySaved();

      toast({
        title: "3-in-1 Application Pack Synthesized!",
        description: "Created Executive Cover Letter, Why Us, and Proudest System drafts.",
      });
    });
  };

  const handleSaveEditedAnswer = async () => {
    if (!activeEssay) return;
    setIsSavingEdit(true);
    try {
      const res = await updateApplicationEssayAction(activeEssay.id, editedAnswer);
      if (!res.success) {
        toast({
          title: "Save Failed",
          description: res.error || "Could not save edits.",
          variant: "destructive",
        });
        return;
      }

      setEssays((prev) =>
        prev.map((e) =>
          e.id === activeEssay.id
            ? { ...e, answer: editedAnswer, wordCount: res.wordCount ?? countWordsClient(editedAnswer) }
            : e
        )
      );
      toast({
        title: "Edits Saved",
        description: "Updated application answer saved to PostgreSQL.",
      });
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handleDeleteEssay = (essayId: string) => {
    startTransition(async () => {
      const res = await deleteApplicationEssayAction(essayId);
      if (res.success) {
        const remaining = essays.filter((e) => e.id !== essayId);
        setEssays(remaining);
        if (activeEssayId === essayId) {
          setActiveEssayId(remaining[0]?.id || null);
        }
        if (remaining.length === 0) setActiveTab("compose");
        toast({
          title: "Draft Deleted",
          description: "Removed application essay draft.",
        });
      }
    });
  };

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
    toast({
      title: "Copied to Clipboard",
      description: "Ready to paste directly into Greenhouse, Lever, or Ashby.",
    });
  };

  const editedWordCount = countWordsClient(editedAnswer);
  const isOverWordLimit = Boolean(activeEssay?.wordLimit && editedWordCount > activeEssay.wordLimit);

  return (
    <>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto p-6 sm:p-8 bg-background border-border shadow-2xl">
          <DialogHeader className="border-b border-border/60 pb-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-500">
                  <PenTool size={20} />
                </div>
                <div>
                  <DialogTitle className="text-xl font-bold flex items-center gap-2">
                    Cover Letter &amp; ATS Form Auto-Filler
                    <Badge variant="outline" className="text-xs bg-amber-500/10 text-amber-400 border-amber-500/25">
                      Phase 28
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

              <Badge variant="secondary" className="px-3 py-1 font-mono text-xs flex items-center gap-1.5 self-start sm:self-auto">
                <Zap size={13} className="text-amber-500" />
                <span>{creditBalance} Credits</span>
              </Badge>
            </div>
          </DialogHeader>

          {isLoadingInitial ? (
            <div className="py-16 flex flex-col items-center justify-center gap-3">
              <Loader2 size={30} className="animate-spin text-amber-500" />
              <p className="text-xs text-muted-foreground">Loading drafted cover letters &amp; ATS answers...</p>
            </div>
          ) : (
            <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full pt-2">
              <TabsList className="grid grid-cols-2 w-full bg-muted/60 p-1 rounded-xl">
                <TabsTrigger value="compose" className="text-xs font-medium gap-1.5">
                  <PlusCircle size={14} />
                  <span>Draft Answer / 3-in-1 Pack</span>
                </TabsTrigger>
                <TabsTrigger value="vault" className="text-xs font-medium gap-1.5">
                  <FileText size={14} />
                  <span>Saved Answers Vault ({essays.length})</span>
                </TabsTrigger>
              </TabsList>

              {/* TAB 1: COMPOSE / STARTER PACK */}
              <TabsContent value="compose" className="mt-4 space-y-5">
                {/* 1-Click 3-in-1 Startup Starter Pack */}
                <Card className="border-amber-500/25 bg-gradient-to-r from-amber-500/10 via-background to-orange-500/5">
                  <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <h4 className="text-sm font-bold flex items-center gap-1.5 text-amber-400">
                        <Layers size={15} /> 1-Click 3-in-1 Startup Application Pack
                      </h4>
                      <p className="text-xs text-muted-foreground leading-relaxed">
                        Simultaneously draft your <strong>Executive Cover Letter</strong>, <strong>&ldquo;Why {company}?&rdquo;</strong>, and <strong>Proudest Technical System</strong> grounded in your resume &amp; JD.
                      </p>
                    </div>
                    <Button
                      onClick={handleGenerateStarterPack}
                      disabled={isPending}
                      size="sm"
                      className="bg-amber-600 hover:bg-amber-700 text-white shrink-0 gap-1.5 text-xs h-9"
                    >
                      {isPending ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
                      <span>Generate All 3 (2 Credits)</span>
                    </Button>
                  </CardContent>
                </Card>

                {/* Prompt Presets */}
                <div className="flex items-center gap-2 flex-wrap text-xs">
                  <span className="text-muted-foreground font-medium flex items-center gap-1">
                    <Bookmark size={13} /> Verified Prompts:
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-7 text-xs bg-muted/40"
                    onClick={() => handleLoadPreset("stripe-why")}
                  >
                    Why Stripe? (180w)
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-7 text-xs bg-muted/40"
                    onClick={() => handleLoadPreset("linear-project")}
                  >
                    Linear: Proudest System (200w)
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-7 text-xs bg-muted/40"
                    onClick={() => handleLoadPreset("anthropic-cover")}
                  >
                    Anthropic Cover Letter
                  </Button>
                </div>

                {/* Form Controls */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Question Type
                    </label>
                    <select
                      value={category}
                      onChange={(e) => handleCategoryChange(e.target.value as EssayCategory)}
                      className="w-full h-9 rounded-md border border-input bg-background px-2.5 text-xs"
                    >
                      {CATEGORY_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Voice &amp; Tone
                    </label>
                    <select
                      value={tone}
                      onChange={(e) => setTone(e.target.value as EssayTone)}
                      className="w-full h-9 rounded-md border border-input bg-background px-2.5 text-xs"
                    >
                      {TONE_OPTIONS.map((t) => (
                        <option key={t.value} value={t.value}>
                          {t.label} — {t.desc}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Strict Word Limit (Optional)
                    </label>
                    <Input
                      type="number"
                      min={40}
                      max={600}
                      value={wordLimit}
                      onChange={(e) => setWordLimit(e.target.value)}
                      placeholder="e.g. 150"
                      className="h-9 text-xs font-mono"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Application Question / Prompt (Greenhouse, Lever, Ashby, YC)
                  </label>
                  <Textarea
                    value={questionPrompt}
                    onChange={(e) => setQuestionPrompt(e.target.value)}
                    rows={3}
                    placeholder="Paste exact form question e.g. 'What excites you about our product and what would you build in your first 90 days?'"
                    className="text-xs leading-relaxed"
                  />
                </div>

                <div className="flex items-center justify-between pt-1">
                  <span className="text-xs text-muted-foreground">
                    Automatically grounds response in your resume &amp; GitHub proof-of-work.
                  </span>
                  <Button
                    onClick={handleGenerateSingle}
                    disabled={isPending || !questionPrompt.trim()}
                    className="bg-primary text-primary-foreground gap-1.5 text-xs"
                  >
                    {isPending ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
                    <span>Draft Tailored Answer (1 Credit)</span>
                  </Button>
                </div>
              </TabsContent>

              {/* TAB 2: SAVED ANSWERS VAULT */}
              <TabsContent value="vault" className="mt-4 space-y-4">
                {essays.length === 0 ? (
                  <div className="py-14 text-center space-y-3 border border-dashed border-border rounded-xl bg-muted/10">
                    <FileText size={28} className="mx-auto text-muted-foreground/60" />
                    <div className="space-y-1">
                      <p className="text-sm font-medium">No Drafts Saved Yet</p>
                      <p className="text-xs text-muted-foreground">
                        Switch to the Compose tab to generate a 3-in-1 Starter Pack or paste any ATS form question.
                      </p>
                    </div>
                    <Button size="sm" variant="outline" onClick={() => setActiveTab("compose")}>
                      Go to Compose
                    </Button>
                  </div>
                ) : (
                  <>
                    {/* Selector Pills */}
                    <div className="flex items-center gap-2 overflow-x-auto pb-1">
                      {essays.map((e) => (
                        <button
                          key={e.id}
                          onClick={() => setActiveEssayId(e.id)}
                          className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors whitespace-nowrap flex items-center gap-1.5 ${
                            e.id === activeEssay?.id
                              ? "bg-amber-500/15 text-amber-400 border-amber-500/30"
                              : "bg-muted/40 text-muted-foreground border-transparent hover:bg-muted"
                          }`}
                        >
                          <span>{e.category.replace("_", " ")}</span>
                          <span className="opacity-70 font-mono">({e.wordCount}w)</span>
                        </button>
                      ))}
                    </div>

                    {activeEssay && (
                      <Card className="border-border/80 bg-card/60">
                        <CardHeader className="pb-3 border-b border-border/50 space-y-2">
                          <div className="flex items-start justify-between gap-3">
                            <div className="space-y-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <Badge variant="outline" className="text-[10px] uppercase font-mono">
                                  {activeEssay.category.replace("_", " ")}
                                </Badge>
                                <Badge variant="secondary" className="text-[10px]">
                                  {activeEssay.tone.replace("_", " ")}
                                </Badge>
                              </div>
                              <CardTitle className="text-sm font-semibold leading-snug">
                                {activeEssay.question}
                              </CardTitle>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-8 text-xs gap-1"
                                onClick={() => handleCopy(activeEssay.id, editedAnswer)}
                              >
                                {copiedId === activeEssay.id ? (
                                  <Check size={13} className="text-emerald-400" />
                                ) : (
                                  <Copy size={13} />
                                )}
                                <span>{copiedId === activeEssay.id ? "Copied" : "Copy"}</span>
                              </Button>
                              <Button
                                size="icon"
                                variant="ghost"
                                className="h-8 w-8 text-muted-foreground hover:text-destructive"
                                onClick={() => handleDeleteEssay(activeEssay.id)}
                                title="Delete draft"
                              >
                                <Trash2 size={14} />
                              </Button>
                            </div>
                          </div>
                        </CardHeader>

                        <CardContent className="pt-4 space-y-4">
                          <div className="space-y-2">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-semibold uppercase tracking-wider text-muted-foreground">
                                Editable Response
                              </span>
                              <div className="flex items-center gap-2 font-mono">
                                <span
                                  className={
                                    isOverWordLimit
                                      ? "text-destructive font-bold flex items-center gap-1"
                                      : "text-emerald-400 flex items-center gap-1"
                                  }
                                >
                                  {isOverWordLimit ? <AlertTriangle size={12} /> : <CheckCircle2 size={12} />}
                                  {editedWordCount}
                                  {activeEssay.wordLimit ? ` / ${activeEssay.wordLimit} words` : " words"}
                                </span>
                                <span className="text-muted-foreground">
                                  • {editedAnswer.length} chars
                                </span>
                              </div>
                            </div>

                            <Textarea
                              value={editedAnswer}
                              onChange={(e) => setEditedAnswer(e.target.value)}
                              rows={9}
                              className="text-xs leading-relaxed font-sans bg-background"
                            />

                            <div className="flex justify-end">
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={handleSaveEditedAnswer}
                                disabled={isSavingEdit || editedAnswer === activeEssay.answer}
                                className="h-8 text-xs gap-1.5"
                              >
                                {isSavingEdit ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />}
                                <span>Save Edits</span>
                              </Button>
                            </div>
                          </div>

                          {activeEssay.talkingPoints.length > 0 && (
                            <>
                              <Separator />
                              <div className="bg-muted/20 border border-border/50 rounded-xl p-3.5 space-y-2">
                                <span className="text-[11px] font-semibold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                                  <Sparkles size={13} /> Why This Scores Highly
                                </span>
                                <div className="space-y-1.5">
                                  {activeEssay.talkingPoints.map((pt, i) => (
                                    <div key={i} className="text-xs text-muted-foreground flex items-start gap-2">
                                      <span className="text-amber-400 font-bold">•</span>
                                      <span>{pt}</span>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            </>
                          )}
                        </CardContent>
                      </Card>
                    )}
                  </>
                )}
              </TabsContent>
            </Tabs>
          )}
        </DialogContent>
      </Dialog>

      <LowCreditsModal
        open={lowCreditsOpen}
        onOpenChange={setLowCreditsOpen}
        requiredCredits={requiredCredits}
        currentBalance={creditBalance}
        actionName="Draft Cover Letter & ATS Essay"
      />
    </>
  );
}
