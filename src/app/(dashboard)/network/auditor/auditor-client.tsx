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
  Send,
  Sparkles,
  PlusCircle,
  AlertTriangle,
  CheckCircle2,
  Copy,
  Check,
  Loader2,
  Trash2,
  Zap,
  Clock,
  ArrowLeft,
  ChevronRight,
  Users,
  Wand2,
  ShieldAlert,
  Mail,
} from "lucide-react";
import {
  OutreachAuditItem,
  NetworkContactImportOption,
  runOutreachAuditAction,
  loadPresetOutreachAuditAction,
  deleteOutreachAuditAction,
} from "@/app/actions/outreach-audit";
import {
  OUTREACH_AUDIT_PRESETS,
  OUTREACH_CHANNELS,
  OutreachChannel,
} from "@/lib/ai/outreach-auditor";

interface OutreachAuditorClientProps {
  initialAudits: OutreachAuditItem[];
  contactOptions: NetworkContactImportOption[];
  initialCreditBalance: number;
  initialContactId?: string;
}

export function OutreachAuditorClient({
  initialAudits,
  contactOptions,
  initialCreditBalance,
  initialContactId,
}: OutreachAuditorClientProps) {
  const { toast } = useToast();
  const [isPending, startTransition] = useTransition();

  const initialContact = initialContactId
    ? contactOptions.find((c) => c.id === initialContactId) || null
    : null;

  const [audits, setAudits] = useState<OutreachAuditItem[]>(initialAudits);
  const [selectedId, setSelectedId] = useState<string | null>(
    initialAudits[0]?.id || null
  );
  const [isComposeMode, setIsComposeMode] = useState<boolean>(
    initialAudits.length === 0 || Boolean(initialContact)
  );
  const [creditBalance, setCreditBalance] = useState<number>(initialCreditBalance);
  const [lowCreditsOpen, setLowCreditsOpen] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Composer State
  const [selectedContactId, setSelectedContactId] = useState<string>(
    initialContact?.id || ""
  );
  const [channelInput, setChannelInput] = useState<OutreachChannel>("LINKEDIN_DM");
  const [recipientRoleInput, setRecipientRoleInput] = useState<string>(
    initialContact?.role || "VP of Engineering"
  );
  const [companyTargetInput, setCompanyTargetInput] = useState<string>(
    initialContact?.company || ""
  );
  const [subjectLineInput, setSubjectLineInput] = useState<string>("");
  const [draftInput, setDraftInput] = useState<string>(
    initialContact?.sampleDraft || ""
  );

  const activeAudit = useMemo(
    () => audits.find((a) => a.id === selectedId) || audits[0] || null,
    [audits, selectedId]
  );

  const draftWordCount = useMemo(
    () => draftInput.trim().split(/\s+/).filter(Boolean).length,
    [draftInput]
  );

  const handleCopy = (text: string, key: string, label: string = "Copied to clipboard") => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    toast({ title: label });
    setTimeout(() => setCopiedKey(null), 1500);
  };

  const handleImportContact = (contactId: string) => {
    setSelectedContactId(contactId);
    const found = contactOptions.find((c) => c.id === contactId);
    if (!found) return;
    setRecipientRoleInput(found.role);
    setCompanyTargetInput(found.company);
    setDraftInput(found.sampleDraft);
    if (found.relationship === "RECRUITER" || found.relationship === "FOUNDER") {
      setChannelInput(found.relationship === "FOUNDER" ? "FOUNDER_NOTE" : "LINKEDIN_DM");
    } else if (found.relationship === "ALUMNI" || found.relationship === "COLLEAGUE") {
      setChannelInput("REFERRAL_ASK");
    }
    toast({
      title: `Loaded ${found.name}`,
      description: `Populated role, company (${found.company}), and message draft.`,
    });
  };

  const handleRunAudit = () => {
    if (draftInput.trim().length < 20) {
      toast({
        title: "Draft too short",
        description: "Paste at least 20 characters of your DM, cold email, or referral ask.",
        variant: "destructive",
      });
      return;
    }

    startTransition(async () => {
      const res = await runOutreachAuditAction({
        networkContactId: selectedContactId || undefined,
        channel: channelInput,
        recipientRole: recipientRoleInput,
        companyTarget: companyTargetInput,
        subjectLine: subjectLineInput,
        draftText: draftInput,
      });

      if (!res.success) {
        if (res.creditBalance !== undefined && res.creditBalance < 1) {
          setLowCreditsOpen(true);
        }
        toast({
          title: "Stress-Test Failed",
          description: res.error || "Could not analyze outreach draft.",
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
          title: `Reply Probability: ${res.audit.replyProbabilityScore}/100`,
          description: "3 upgraded message variants generated.",
        });
      }
    });
  };

  const handleLoadPreset = (presetId: string) => {
    startTransition(async () => {
      const res = await loadPresetOutreachAuditAction(presetId);
      if (res.success && res.audit) {
        setAudits((prev) => [res.audit!, ...prev]);
        setSelectedId(res.audit.id);
        setIsComposeMode(false);
        toast({
          title: "Sample Outreach Audited",
          description: `${res.audit.companyTarget || "Preset"} score: ${res.audit.replyProbabilityScore}/100`,
        });
      } else {
        toast({
          title: "Preset Failed",
          description: res.error || "Could not load sample.",
          variant: "destructive",
        });
      }
    });
  };

  const handleDelete = (id: string) => {
    startTransition(async () => {
      const res = await deleteOutreachAuditAction(id);
      if (res.success) {
        const remaining = audits.filter((a) => a.id !== id);
        setAudits(remaining);
        if (selectedId === id) {
          setSelectedId(remaining[0]?.id || null);
          if (remaining.length === 0) setIsComposeMode(true);
        }
        toast({ title: "Audit deleted" });
      }
    });
  };

  const scoreColor = (score: number) =>
    score >= 75
      ? "text-emerald-400 border-emerald-500/30 bg-emerald-500/10"
      : score >= 50
      ? "text-amber-400 border-amber-500/30 bg-amber-500/10"
      : "text-rose-400 border-rose-500/30 bg-rose-500/10";

  const severityBadge = (sev: "HIGH" | "MEDIUM" | "LOW") =>
    sev === "HIGH"
      ? "bg-rose-500/15 text-rose-400 border-rose-500/30"
      : sev === "MEDIUM"
      ? "bg-amber-500/15 text-amber-400 border-amber-500/30"
      : "bg-sky-500/15 text-sky-400 border-sky-500/30";

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16">
      <LowCreditsModal
        open={lowCreditsOpen}
        onOpenChange={setLowCreditsOpen}
        actionName="Outreach Stress-Test"
        requiredCredits={1}
        currentBalance={creditBalance}
      />

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border/60 pb-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-sky-500/10 border border-sky-500/20 flex items-center justify-center text-sky-400">
              <Send size={19} />
            </div>
            <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
              Cold Outreach &amp; Referral Stress-Tester
              <Badge
                variant="outline"
                className="text-xs bg-sky-500/10 text-sky-400 border-sky-500/25"
              >
                Phase 46
              </Badge>
            </h1>
          </div>
          <p className="text-sm text-muted-foreground">
            Strip passive filler, mobile wall-of-text friction &amp; vague CTAs before hitting Send — get 3 proof-anchored rewrites.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link href="/network">
            <Button variant="outline" size="sm" className="gap-1.5 text-xs h-9">
              <ArrowLeft size={14} />
              Network CRM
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
            className="gap-1.5 bg-sky-600 hover:bg-sky-700 text-white text-xs h-9"
          >
            <PlusCircle size={14} />
            New Stress-Test
          </Button>
        </div>
      </div>

      {/* Main Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Sidebar: Saved Audits + Presets */}
        <div className="lg:col-span-4 space-y-4">
          <Card className="border-border/80 bg-card/60">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold flex items-center justify-between">
                <span>Audited Drafts ({audits.length})</span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setIsComposeMode(true)}
                  className="h-7 px-2 text-xs text-sky-400"
                >
                  + Audit Draft
                </Button>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
              {audits.length === 0 ? (
                <p className="text-xs text-muted-foreground py-4 text-center">
                  No drafts audited yet. Paste a message or load a sample preset below.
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
                          ? "border-sky-500/50 bg-sky-500/10"
                          : "border-border/60 bg-background/40 hover:border-border"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-medium truncate">
                            {item.companyTarget || item.recipientRole}
                          </p>
                          <p className="text-[11px] text-muted-foreground truncate">
                            {OUTREACH_CHANNELS.find((c) => c.value === item.channel)?.label ||
                              item.channel}{" "}
                            • {item.recipientRole}
                          </p>
                        </div>
                        <Badge
                          variant="outline"
                          className={`text-[11px] font-mono shrink-0 ${scoreColor(
                            item.replyProbabilityScore
                          )}`}
                        >
                          {item.replyProbabilityScore}%
                        </Badge>
                      </div>
                      <div className="mt-2 flex items-center justify-between text-[11px] text-muted-foreground">
                        <span>{item.report.wordCount} words</span>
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

          {/* 0-Credit Sample Presets */}
          <Card className="border-border/80 bg-card/60">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold flex items-center gap-1.5">
                <Sparkles size={14} className="text-amber-400" />
                Instant Benchmarking Presets (0 Credits)
              </CardTitle>
              <CardDescription className="text-xs">
                Inspect real good vs. spam-trap cold messages immediately.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {Object.values(OUTREACH_AUDIT_PRESETS).map((preset) => (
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

        {/* Right Main Pane: Compose Form OR Audit Report */}
        <div className="lg:col-span-8 space-y-6">
          {isComposeMode || !activeAudit ? (
            <Card className="border-border/80 bg-card/70">
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <CardTitle className="text-lg">Stress-Test an Outreach Draft</CardTitle>
                    <CardDescription className="text-xs mt-1">
                      Paste your LinkedIn DM, founder note, cold email, or alumni referral ask — 1 AI credit per audit.
                    </CardDescription>
                  </div>
                  {activeAudit && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setIsComposeMode(false)}
                      className="text-xs"
                    >
                      View Last Report
                    </Button>
                  )}
                </div>
              </CardHeader>
              <CardContent className="space-y-5">
                {/* Import from Network CRM */}
                {contactOptions.length > 0 && (
                  <div className="p-3 rounded-lg bg-muted/40 border border-border/60 space-y-2">
                    <label className="text-xs font-medium flex items-center gap-1.5 text-muted-foreground">
                      <Users size={13} className="text-emerald-400" />
                      Quick-Import from Network CRM (Optional)
                    </label>
                    <select
                      value={selectedContactId}
                      onChange={(e) => handleImportContact(e.target.value)}
                      className="w-full h-9 rounded-md border border-input bg-background px-3 text-xs"
                    >
                      <option value="">-- Write standalone or pick a CRM contact --</option>
                      {contactOptions.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} — {c.role} @ {c.company} ({c.relationship})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {/* Channel Selector */}
                <div className="space-y-2">
                  <label className="text-xs font-medium text-muted-foreground">
                    Outreach Channel
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {OUTREACH_CHANNELS.map((ch) => (
                      <button
                        key={ch.value}
                        type="button"
                        onClick={() => setChannelInput(ch.value)}
                        className={`p-3 rounded-lg border text-left transition-all ${
                          channelInput === ch.value
                            ? "border-sky-500/60 bg-sky-500/10"
                            : "border-border/60 bg-background/40 hover:border-border"
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold">{ch.label}</span>
                          <Badge variant="outline" className="text-[10px] font-mono">
                            {ch.idealWords}
                          </Badge>
                        </div>
                        <p className="text-[11px] text-muted-foreground mt-1">
                          {ch.anchorTip}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Target Metadata */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-muted-foreground">
                      Recipient Role
                    </label>
                    <Input
                      value={recipientRoleInput}
                      onChange={(e) => setRecipientRoleInput(e.target.value)}
                      placeholder="e.g. VP of Engineering, Seed CTO, Staff SWE"
                      className="text-sm"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-muted-foreground">
                      Target Company
                    </label>
                    <Input
                      value={companyTargetInput}
                      onChange={(e) => setCompanyTargetInput(e.target.value)}
                      placeholder="e.g. Linear, Stripe, Vercel"
                      className="text-sm"
                    />
                  </div>
                </div>

                {/* Optional Subject */}
                {(channelInput === "COLD_EMAIL" ||
                  channelInput === "FOUNDER_NOTE" ||
                  channelInput === "REFERRAL_ASK") && (
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-muted-foreground">
                      Email Subject Line (Optional)
                    </label>
                    <Input
                      value={subjectLineInput}
                      onChange={(e) => setSubjectLineInput(e.target.value)}
                      placeholder="e.g. Cut p99 API latency 48% — Staff Infra @ Linear"
                      className="text-sm"
                    />
                  </div>
                )}

                {/* Draft Textarea */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-medium text-muted-foreground">
                      Message Draft
                    </label>
                    <span
                      className={`text-[11px] font-mono ${
                        draftWordCount > 125
                          ? "text-rose-400"
                          : draftWordCount > 85
                          ? "text-amber-400"
                          : "text-emerald-400"
                      }`}
                    >
                      {draftWordCount} words • ~{Math.max(4, Math.round((draftWordCount / 220) * 60))}s skim
                    </span>
                  </div>
                  <Textarea
                    rows={7}
                    value={draftInput}
                    onChange={(e) => setDraftInput(e.target.value)}
                    placeholder="Paste your cold LinkedIn DM, founder note, or referral email draft here..."
                    className="text-sm leading-relaxed"
                  />
                </div>

                <div className="flex items-center justify-between pt-2">
                  <p className="text-xs text-muted-foreground">
                    Audits for cliché openers, wall-of-text density, proof metrics &amp; CTA friction.
                  </p>
                  <Button
                    onClick={handleRunAudit}
                    disabled={isPending}
                    className="gap-2 bg-sky-600 hover:bg-sky-700 text-white"
                  >
                    {isPending ? (
                      <Loader2 size={15} className="animate-spin" />
                    ) : (
                      <Wand2 size={15} />
                    )}
                    Stress-Test Draft (1 Credit)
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
                        <Badge variant="outline" className="text-xs">
                          {OUTREACH_CHANNELS.find((c) => c.value === activeAudit.channel)?.label ||
                            activeAudit.channel}
                        </Badge>
                        {activeAudit.companyTarget && (
                          <Badge variant="secondary" className="text-xs">
                            {activeAudit.companyTarget}
                          </Badge>
                        )}
                        <span className="text-xs text-muted-foreground">
                          to {activeAudit.recipientRole}
                        </span>
                      </div>
                      <h2 className="text-lg font-bold">
                        {activeAudit.report.summaryVerdict}
                      </h2>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <div
                        className={`px-4 py-2.5 rounded-xl border text-center ${scoreColor(
                          activeAudit.replyProbabilityScore
                        )}`}
                      >
                        <div className="text-2xl font-bold font-mono">
                          {activeAudit.replyProbabilityScore}/100
                        </div>
                        <div className="text-[10px] uppercase tracking-wider font-semibold">
                          Reply Odds
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Mini KPI Strip */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-5 pt-4 border-t border-border/60">
                    <div className="p-2.5 rounded-lg bg-muted/30">
                      <p className="text-[11px] text-muted-foreground">Mobile Skim Time</p>
                      <p className="text-sm font-semibold font-mono flex items-center gap-1 mt-0.5">
                        <Clock size={13} className="text-sky-400" />
                        {activeAudit.report.estimatedReadSeconds}s ({activeAudit.report.wordCount}w)
                      </p>
                    </div>
                    <div className="p-2.5 rounded-lg bg-muted/30">
                      <p className="text-[11px] text-muted-foreground">Opening Hook Grade</p>
                      <p className="text-sm font-semibold font-mono mt-0.5">
                        {activeAudit.report.hookGrade}
                      </p>
                    </div>
                    <div className="p-2.5 rounded-lg bg-muted/30">
                      <p className="text-[11px] text-muted-foreground">Proof Strength</p>
                      <p className="text-sm font-semibold font-mono mt-0.5">
                        {activeAudit.report.proofStrengthScore}/100
                      </p>
                    </div>
                    <div className="p-2.5 rounded-lg bg-muted/30">
                      <p className="text-[11px] text-muted-foreground">CTA Friction Score</p>
                      <p className="text-sm font-semibold font-mono mt-0.5">
                        {activeAudit.report.ctaFrictionScore}/100
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Tabs defaultValue="rewrites" className="space-y-4">
                <TabsList>
                  <TabsTrigger value="rewrites">
                    3 Upgraded Rewrites ({activeAudit.report.rewrites.length})
                  </TabsTrigger>
                  <TabsTrigger value="diagnosis">
                    Friction &amp; Red Flags ({activeAudit.report.redFlags.length})
                  </TabsTrigger>
                  <TabsTrigger value="original">Original Draft</TabsTrigger>
                </TabsList>

                {/* Tab 1: Rewrites & Subject Lines */}
                <TabsContent value="rewrites" className="space-y-4">
                  {/* Subject Lines */}
                  <Card className="border-border/80 bg-card/60">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm font-semibold flex items-center gap-1.5">
                        <Mail size={14} className="text-sky-400" />
                        High-Open Subject Lines
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="grid grid-cols-1 gap-2">
                      {activeAudit.report.subjectLines.map((subj, i) => (
                        <div
                          key={i}
                          className="flex items-center justify-between gap-2 p-2.5 rounded-md bg-background/50 border border-border/60"
                        >
                          <span className="text-xs font-medium">{subj}</span>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleCopy(subj, `subj-${i}`, "Subject copied")}
                            className="h-7 px-2 text-xs gap-1"
                          >
                            {copiedKey === `subj-${i}` ? (
                              <Check size={12} className="text-emerald-400" />
                            ) : (
                              <Copy size={12} />
                            )}
                            Copy
                          </Button>
                        </div>
                      ))}
                    </CardContent>
                  </Card>

                  {/* 3 Variant Cards */}
                  <div className="grid grid-cols-1 gap-4">
                    {activeAudit.report.rewrites.map((variant) => (
                      <Card key={variant.id} className="border-border/80 bg-card/60">
                        <CardHeader className="pb-2">
                          <div className="flex items-center justify-between gap-2">
                            <div>
                              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                                {variant.label}
                                <Badge variant="outline" className="text-[10px] font-mono">
                                  {variant.wordCount} words
                                </Badge>
                              </CardTitle>
                              <CardDescription className="text-xs mt-0.5">
                                {variant.angle}
                              </CardDescription>
                            </div>
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() =>
                                handleCopy(
                                  variant.message,
                                  `rw-${variant.id}`,
                                  `${variant.label} copied!`
                                )
                              }
                              className="h-8 gap-1.5 text-xs shrink-0"
                            >
                              {copiedKey === `rw-${variant.id}` ? (
                                <Check size={13} className="text-emerald-400" />
                              ) : (
                                <Copy size={13} />
                              )}
                              Copy Rewrite
                            </Button>
                          </div>
                        </CardHeader>
                        <CardContent>
                          <div className="p-3.5 rounded-lg bg-background/70 border border-border/60 text-sm whitespace-pre-wrap leading-relaxed">
                            {variant.message}
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>

                  {/* Timing Tip */}
                  <Card className="border-sky-500/20 bg-sky-500/5">
                    <CardContent className="p-4 flex items-start gap-2.5 text-xs">
                      <Clock size={15} className="text-sky-400 shrink-0 mt-0.5" />
                      <div>
                        <span className="font-semibold text-foreground">Send &amp; Follow-Up Cadence: </span>
                        <span className="text-muted-foreground">
                          {activeAudit.report.followUpTimingTip}
                        </span>
                      </div>
                    </CardContent>
                  </Card>
                </TabsContent>

                {/* Tab 2: Diagnosis */}
                <TabsContent value="diagnosis" className="space-y-4">
                  <Card className="border-border/80 bg-card/60">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm font-semibold flex items-center gap-1.5">
                        <CheckCircle2 size={15} className="text-emerald-400" />
                        What Works Already
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-1.5">
                      {activeAudit.report.strengths.map((s, idx) => (
                        <div key={idx} className="flex items-start gap-2 text-xs">
                          <Check size={13} className="text-emerald-400 shrink-0 mt-0.5" />
                          <span>{s}</span>
                        </div>
                      ))}
                    </CardContent>
                  </Card>

                  <Card className="border-border/80 bg-card/60">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm font-semibold flex items-center gap-1.5">
                        <ShieldAlert size={15} className="text-rose-400" />
                        Detected Archive &amp; Spam Triggers
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      {activeAudit.report.redFlags.map((flag, idx) => (
                        <div
                          key={idx}
                          className="p-3 rounded-lg bg-background/50 border border-border/60 space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold flex items-center gap-1.5">
                              <AlertTriangle size={13} className="text-amber-400" />
                              {flag.signal}
                            </span>
                            <Badge
                              variant="outline"
                              className={`text-[10px] ${severityBadge(flag.severity)}`}
                            >
                              {flag.severity}
                            </Badge>
                          </div>
                          <p className="text-xs text-muted-foreground">
                            <strong>Recipient reaction:</strong> {flag.recipientThought}
                          </p>
                          <p className="text-xs text-emerald-400">
                            <strong>Fix:</strong> {flag.fix}
                          </p>
                        </div>
                      ))}
                    </CardContent>
                  </Card>
                </TabsContent>

                {/* Tab 3: Original Draft */}
                <TabsContent value="original">
                  <Card className="border-border/80 bg-card/60">
                    <CardHeader>
                      <div className="flex items-center justify-between">
                        <CardTitle className="text-sm">Original Submitted Draft</CardTitle>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setChannelInput(activeAudit.channel as OutreachChannel);
                            setRecipientRoleInput(activeAudit.recipientRole);
                            setCompanyTargetInput(activeAudit.companyTarget || "");
                            setSubjectLineInput(activeAudit.subjectLine || "");
                            setDraftInput(activeAudit.draftText);
                            setIsComposeMode(true);
                          }}
                          className="text-xs h-8"
                        >
                          Edit &amp; Re-Test
                        </Button>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      {activeAudit.subjectLine && (
                        <div className="text-xs text-muted-foreground">
                          <strong>Subject:</strong> {activeAudit.subjectLine}
                        </div>
                      )}
                      <div className="p-3.5 rounded-lg bg-background/60 border border-border/60 text-sm whitespace-pre-wrap">
                        {activeAudit.draftText}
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
