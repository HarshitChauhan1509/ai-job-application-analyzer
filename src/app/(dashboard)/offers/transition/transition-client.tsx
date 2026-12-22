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
  DoorOpen,
  Sparkles,
  PlusCircle,
  Copy,
  Check,
  CheckCircle2,
  Loader2,
  Trash2,
  Zap,
  ArrowLeft,
  ChevronRight,
  ShieldAlert,
  Mail,
  Briefcase,
  Handshake,
  ClipboardCheck,
  MessageSquare,
} from "lucide-react";
import {
  TransitionKitItem,
  TransitionOfferOption,
  generateTransitionKitAction,
  loadPresetTransitionKitAction,
  toggleTransitionChecklistTaskAction,
  deleteTransitionKitAction,
} from "@/app/actions/transition";
import {
  EXIT_POSTURES,
  ExitPosture,
  TRANSITION_KIT_PRESETS,
} from "@/lib/ai/transition-generator";

interface TransitionClientProps {
  initialKits: TransitionKitItem[];
  loggedOffers: TransitionOfferOption[];
  initialCreditBalance: number;
  initialOfferId?: string;
}

export function TransitionClient({
  initialKits,
  loggedOffers,
  initialCreditBalance,
  initialOfferId,
}: TransitionClientProps) {
  const { toast } = useToast();
  const [isPending, startTransition] = useTransition();

  const initialOffer = initialOfferId
    ? loggedOffers.find((o) => o.id === initialOfferId) || null
    : loggedOffers[0] || null;

  const [kits, setKits] = useState<TransitionKitItem[]>(initialKits);
  const [selectedId, setSelectedId] = useState<string | null>(
    initialKits[0]?.id || null
  );
  const [isComposeMode, setIsComposeMode] = useState<boolean>(
    initialKits.length === 0 || Boolean(initialOfferId)
  );
  const [creditBalance, setCreditBalance] = useState<number>(initialCreditBalance);
  const [lowCreditsOpen, setLowCreditsOpen] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Composer inputs
  const [selectedOfferId, setSelectedOfferId] = useState<string>(
    initialOffer?.id || ""
  );
  const [acceptedCompany, setAcceptedCompany] = useState<string>(
    initialOffer?.company || ""
  );
  const [acceptedRole, setAcceptedRole] = useState<string>(
    initialOffer?.role || ""
  );
  const [currentCompany, setCurrentCompany] = useState<string>("");
  const [runnerUpCompanies, setRunnerUpCompanies] = useState<string>("");
  const [noticeDays, setNoticeDays] = useState<number>(14);
  const [exitPosture, setExitPosture] = useState<ExitPosture>("COUNTER_OFFER_DEFENSE");
  const [startDateTarget, setStartDateTarget] = useState<string>("");
  const [contextNotes, setContextNotes] = useState<string>("");

  const activeKit = useMemo(
    () => kits.find((k) => k.id === selectedId) || kits[0] || null,
    [kits, selectedId]
  );

  const handleSelectLoggedOffer = (offerId: string) => {
    setSelectedOfferId(offerId);
    const found = loggedOffers.find((o) => o.id === offerId);
    if (!found) return;
    setAcceptedCompany(found.company);
    setAcceptedRole(found.role);
    const others = loggedOffers
      .filter((o) => o.id !== offerId)
      .map((o) => o.company)
      .slice(0, 3)
      .join(", ");
    if (others && !runnerUpCompanies) {
      setRunnerUpCompanies(others);
    }
    toast({
      title: `Linked ${found.company} offer`,
      description: others
        ? `Auto-populated competing runner-ups: ${others}`
        : `Populated role (${found.role})`,
    });
  };

  const handleCopy = (text: string, key: string, label: string = "Copied to clipboard") => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    toast({ title: label });
    setTimeout(() => setCopiedKey(null), 1500);
  };

  const handleGenerate = () => {
    if (acceptedCompany.trim().length < 2 || acceptedRole.trim().length < 2) {
      toast({
        title: "Missing accepted offer details",
        description: "Provide your accepted company and role title.",
        variant: "destructive",
      });
      return;
    }

    startTransition(async () => {
      const res = await generateTransitionKitAction({
        jobOfferId: selectedOfferId || undefined,
        acceptedCompany,
        acceptedRole,
        currentCompany,
        runnerUpCompanies,
        noticeDays: Number(noticeDays) || 14,
        exitPosture,
        startDateTarget,
        contextNotes,
      });

      if (!res.success) {
        if (res.creditBalance !== undefined && res.creditBalance < 1) {
          setLowCreditsOpen(true);
        }
        toast({
          title: "Generation Failed",
          description: res.error || "Could not create transition playbook.",
          variant: "destructive",
        });
        return;
      }

      if (res.kit) {
        setKits((prev) => [res.kit!, ...prev]);
        setSelectedId(res.kit.id);
        setIsComposeMode(false);
        if (res.creditBalance !== undefined) setCreditBalance(res.creditBalance);
        toast({
          title: "Transition Playbook Built",
          description: `${res.kit.acceptedCompany} acceptance, resignation & counter-offer scripts ready.`,
        });
      }
    });
  };

  const handleLoadPreset = (presetId: string) => {
    startTransition(async () => {
      const res = await loadPresetTransitionKitAction(presetId);
      if (res.success && res.kit) {
        setKits((prev) => [res.kit!, ...prev]);
        setSelectedId(res.kit.id);
        setIsComposeMode(false);
        toast({
          title: "Transition Benchmark Loaded",
          description: `${res.kit.acceptedCompany} playbook ready.`,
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

  const handleToggleChecklistTask = (kitId: string, taskId: string) => {
    startTransition(async () => {
      const res = await toggleTransitionChecklistTaskAction({ kitId, taskId });
      if (res.success && res.completedTasks) {
        setKits((prev) =>
          prev.map((k) =>
            k.id === kitId ? { ...k, completedTasks: res.completedTasks! } : k
          )
        );
      }
    });
  };

  const handleDelete = (id: string) => {
    startTransition(async () => {
      const res = await deleteTransitionKitAction(id);
      if (res.success) {
        const remaining = kits.filter((k) => k.id !== id);
        setKits(remaining);
        if (selectedId === id) {
          setSelectedId(remaining[0]?.id || null);
          if (remaining.length === 0) setIsComposeMode(true);
        }
        toast({ title: "Transition kit deleted" });
      }
    });
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16">
      <LowCreditsModal
        open={lowCreditsOpen}
        onOpenChange={setLowCreditsOpen}
        actionName="Offer Transition & Resignation Kit"
        requiredCredits={1}
        currentBalance={creditBalance}
      />

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border/60 pb-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
              <DoorOpen size={19} />
            </div>
            <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
              Offer Acceptance &amp; Resignation Transition Kit
              <Badge
                variant="outline"
                className="text-xs bg-emerald-500/10 text-emerald-400 border-emerald-500/25"
              >
                Phase 48
              </Badge>
            </h1>
          </div>
          <p className="text-sm text-muted-foreground">
            Lock in written offers, deflect current-employer counter-offers, decline runner-ups with zero burned bridges &amp; track your exit handoff.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link href="/offers">
            <Button variant="outline" size="sm" className="gap-1.5 text-xs h-9">
              <ArrowLeft size={14} />
              Offers &amp; TC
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
            className="gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs h-9"
          >
            <PlusCircle size={14} />
            New Transition Kit
          </Button>
        </div>
      </div>

      {/* Main Split Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Sidebar */}
        <div className="lg:col-span-4 space-y-4">
          <Card className="border-border/80 bg-card/60">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold flex items-center justify-between">
                <span>Saved Playbooks ({kits.length})</span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setIsComposeMode(true)}
                  className="h-7 px-2 text-xs text-emerald-400"
                >
                  + New
                </Button>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
              {kits.length === 0 ? (
                <p className="text-xs text-muted-foreground py-4 text-center">
                  No transition playbooks created yet. Link an offer or load a sample preset below.
                </p>
              ) : (
                kits.map((item) => {
                  const isSelected = !isComposeMode && activeKit?.id === item.id;
                  const totalTasks = item.kit.handoverChecklist.length;
                  const doneTasks = item.completedTasks.length;
                  return (
                    <div
                      key={item.id}
                      onClick={() => {
                        setSelectedId(item.id);
                        setIsComposeMode(false);
                      }}
                      className={`group p-3 rounded-lg border cursor-pointer transition-all ${
                        isSelected
                          ? "border-emerald-500/50 bg-emerald-500/10"
                          : "border-border/60 bg-background/40 hover:border-border"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-medium truncate">
                            {item.acceptedCompany}
                          </p>
                          <p className="text-[11px] text-muted-foreground truncate">
                            {item.acceptedRole}
                            {item.currentCompany ? ` (from ${item.currentCompany})` : ""}
                          </p>
                        </div>
                        <Badge
                          variant="outline"
                          className="text-[10px] font-mono shrink-0 bg-emerald-500/10 text-emerald-400 border-emerald-500/25"
                        >
                          {doneTasks}/{totalTasks}
                        </Badge>
                      </div>
                      <div className="mt-2 flex items-center justify-between text-[11px] text-muted-foreground">
                        <span>{item.noticeDays}-day notice</span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDelete(item.id);
                          }}
                          className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-destructive transition-opacity"
                          title="Delete playbook"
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
                Instant Exit Benchmarks (0 Credits)
              </CardTitle>
              <CardDescription className="text-xs">
                Inspect full counter-offer defense &amp; alumni exit playbooks right away.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {Object.values(TRANSITION_KIT_PRESETS).map((preset) => (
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

        {/* Right Main Workspace */}
        <div className="lg:col-span-8 space-y-6">
          {isComposeMode || !activeKit ? (
            <Card className="border-border/80 bg-card/70">
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <CardTitle className="text-lg">
                      Build Your Acceptance &amp; Exit Transition Kit
                    </CardTitle>
                    <CardDescription className="text-xs mt-1">
                      Generates offer acceptance lock-in email, 1:1 resignation script, counter-offer rebuttals, runner-up declines &amp; handover tracker (1 Credit).
                    </CardDescription>
                  </div>
                  {activeKit && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setIsComposeMode(false)}
                      className="text-xs"
                    >
                      View Last Playbook
                    </Button>
                  )}
                </div>
              </CardHeader>
              <CardContent className="space-y-5">
                {/* Import from Logged Offers */}
                {loggedOffers.length > 0 && (
                  <div className="p-3 rounded-lg bg-muted/40 border border-border/60 space-y-2">
                    <label className="text-xs font-medium flex items-center gap-1.5 text-muted-foreground">
                      <Briefcase size={13} className="text-emerald-400" />
                      Link Accepted Offer from /offers (Auto-detects competing runner-ups)
                    </label>
                    <select
                      value={selectedOfferId}
                      onChange={(e) => handleSelectLoggedOffer(e.target.value)}
                      className="w-full h-9 rounded-md border border-input bg-background px-3 text-xs"
                    >
                      <option value="">-- Enter offer details manually --</option>
                      {loggedOffers.map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.company} — {o.role} ({o.status})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-muted-foreground">
                      Accepted Company
                    </label>
                    <Input
                      value={acceptedCompany}
                      onChange={(e) => setAcceptedCompany(e.target.value)}
                      placeholder="e.g. Stripe"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-muted-foreground">
                      Accepted Role Title
                    </label>
                    <Input
                      value={acceptedRole}
                      onChange={(e) => setAcceptedRole(e.target.value)}
                      placeholder="e.g. Staff Backend Engineer"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-muted-foreground">
                      Current Employer (Resigning From)
                    </label>
                    <Input
                      value={currentCompany}
                      onChange={(e) => setCurrentCompany(e.target.value)}
                      placeholder="e.g. Acme Cloud"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-muted-foreground">
                      Notice Period (Days)
                    </label>
                    <Input
                      type="number"
                      value={noticeDays}
                      onChange={(e) => setNoticeDays(Number(e.target.value))}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-muted-foreground">
                      Target Start Date
                    </label>
                    <Input
                      value={startDateTarget}
                      onChange={(e) => setStartDateTarget(e.target.value)}
                      placeholder="e.g. 3 weeks out / Jan 12"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-muted-foreground">
                    Competing Runner-Up Teams to Decline Politely (comma-separated)
                  </label>
                  <Input
                    value={runnerUpCompanies}
                    onChange={(e) => setRunnerUpCompanies(e.target.value)}
                    placeholder="e.g. Linear, Datadog, Vercel"
                  />
                </div>

                {/* Exit Posture Cards */}
                <div className="space-y-2">
                  <label className="text-xs font-medium text-muted-foreground">
                    Exit &amp; Resignation Posture
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {EXIT_POSTURES.map((posture) => (
                      <button
                        key={posture.value}
                        type="button"
                        onClick={() => setExitPosture(posture.value)}
                        className={`p-3 rounded-lg border text-left transition-all ${
                          exitPosture === posture.value
                            ? "border-emerald-500/60 bg-emerald-500/10"
                            : "border-border/60 bg-background/40 hover:border-border"
                        }`}
                      >
                        <div className="text-xs font-semibold">{posture.label}</div>
                        <div className="text-[11px] text-muted-foreground mt-0.5">
                          {posture.cue}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-muted-foreground">
                    Optional Context Notes (projects in flight, equity unvested, manager dynamics)
                  </label>
                  <Textarea
                    rows={3}
                    value={contextNotes}
                    onChange={(e) => setContextNotes(e.target.value)}
                    placeholder="e.g. Leading critical database migration; manager likely to match compensation..."
                  />
                </div>

                <div className="flex items-center justify-between pt-2">
                  <p className="text-xs text-muted-foreground">
                    Generates 5 coordinated scripts + persistent handover tracker.
                  </p>
                  <Button
                    onClick={handleGenerate}
                    disabled={isPending}
                    className="gap-2 bg-emerald-600 hover:bg-emerald-700 text-white"
                  >
                    {isPending ? (
                      <Loader2 size={15} className="animate-spin" />
                    ) : (
                      <Handshake size={15} />
                    )}
                    Build Transition Kit (1 Credit)
                  </Button>
                </div>
              </CardContent>
            </Card>
          ) : (
            <>
              {/* Active Summary Banner */}
              <Card className="border-border/80 bg-card/70">
                <CardContent className="p-5">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge
                          variant="outline"
                          className="text-xs bg-emerald-500/10 text-emerald-400 border-emerald-500/25"
                        >
                          Accepting: {activeKit.acceptedCompany}
                        </Badge>
                        {activeKit.currentCompany && (
                          <Badge variant="secondary" className="text-xs">
                            Exiting: {activeKit.currentCompany}
                          </Badge>
                        )}
                        <Badge variant="outline" className="text-xs font-mono">
                          {activeKit.noticeDays}d Notice
                        </Badge>
                      </div>
                      <h2 className="text-lg font-bold">{activeKit.acceptedRole}</h2>
                      <p className="text-xs text-muted-foreground">
                        {activeKit.kit.executiveSummary}
                      </p>
                    </div>

                    <div className="px-4 py-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-400 text-center shrink-0">
                      <div className="text-xl font-bold font-mono">
                        {activeKit.completedTasks.length}/
                        {activeKit.kit.handoverChecklist.length}
                      </div>
                      <div className="text-[10px] uppercase tracking-wider font-semibold">
                        Exit Tasks Done
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Tabs defaultValue="accept-resign" className="space-y-4">
                <TabsList className="flex-wrap h-auto">
                  <TabsTrigger value="accept-resign">Accept &amp; Resign</TabsTrigger>
                  <TabsTrigger value="counter-shield">
                    Counter-Offer Shield ({activeKit.kit.counterOfferDefense.length})
                  </TabsTrigger>
                  <TabsTrigger value="runner-ups">
                    Runner-Up Declines ({activeKit.kit.runnerUpDeclines.length})
                  </TabsTrigger>
                  <TabsTrigger value="checklist">Handover Checklist</TabsTrigger>
                </TabsList>

                {/* Tab 1: Accept + 1:1 Call + Formal Notice */}
                <TabsContent value="accept-resign" className="space-y-4">
                  {/* Offer Acceptance Lock-in */}
                  <Card className="border-border/80 bg-card/60">
                    <CardHeader className="pb-2">
                      <div className="flex items-center justify-between gap-2">
                        <CardTitle className="text-sm font-semibold flex items-center gap-1.5">
                          <Mail size={14} className="text-emerald-400" />
                          1. Offer Acceptance &amp; Start-Date Lock-In Email
                        </CardTitle>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() =>
                            handleCopy(
                              `Subject: ${activeKit.kit.acceptanceEmailSubject}\n\n${activeKit.kit.acceptanceEmailBody}`,
                              "accept-email",
                              "Acceptance email copied!"
                            )
                          }
                          className="h-7 gap-1 text-xs"
                        >
                          {copiedKey === "accept-email" ? (
                            <Check size={12} className="text-emerald-400" />
                          ) : (
                            <Copy size={12} />
                          )}
                          Copy Email
                        </Button>
                      </div>
                      <CardDescription className="text-xs font-mono">
                        Subject: {activeKit.kit.acceptanceEmailSubject}
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="p-3.5 rounded-lg bg-background/70 border border-border/60 text-xs whitespace-pre-wrap leading-relaxed">
                        {activeKit.kit.acceptanceEmailBody}
                      </div>
                    </CardContent>
                  </Card>

                  {/* Manager Live 1:1 Script */}
                  <Card className="border-border/80 bg-card/60">
                    <CardHeader className="pb-2">
                      <div className="flex items-center justify-between gap-2">
                        <CardTitle className="text-sm font-semibold flex items-center gap-1.5">
                          <MessageSquare size={14} className="text-sky-400" />
                          2. Live 1:1 Manager Resignation Script
                        </CardTitle>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() =>
                            handleCopy(
                              activeKit.kit.managerCallScript,
                              "mgr-script",
                              "Manager 1:1 script copied!"
                            )
                          }
                          className="h-7 gap-1 text-xs"
                        >
                          {copiedKey === "mgr-script" ? (
                            <Check size={12} className="text-emerald-400" />
                          ) : (
                            <Copy size={12} />
                          )}
                          Copy Script
                        </Button>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="p-3.5 rounded-lg bg-background/70 border border-border/60 text-xs whitespace-pre-wrap leading-relaxed">
                        {activeKit.kit.managerCallScript}
                      </div>
                    </CardContent>
                  </Card>

                  {/* Formal HR Notice Letter */}
                  <Card className="border-border/80 bg-card/60">
                    <CardHeader className="pb-2">
                      <div className="flex items-center justify-between gap-2">
                        <CardTitle className="text-sm font-semibold flex items-center gap-1.5">
                          <CheckCircle2 size={14} className="text-amber-400" />
                          3. Formal HR Notice Email (Send After 1:1)
                        </CardTitle>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() =>
                            handleCopy(
                              `Subject: ${activeKit.kit.formalResignationSubject}\n\n${activeKit.kit.formalResignationBody}`,
                              "hr-notice",
                              "Formal notice letter copied!"
                            )
                          }
                          className="h-7 gap-1 text-xs"
                        >
                          {copiedKey === "hr-notice" ? (
                            <Check size={12} className="text-emerald-400" />
                          ) : (
                            <Copy size={12} />
                          )}
                          Copy Letter
                        </Button>
                      </div>
                      <CardDescription className="text-xs font-mono">
                        Subject: {activeKit.kit.formalResignationSubject}
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="p-3.5 rounded-lg bg-background/70 border border-border/60 text-xs whitespace-pre-wrap leading-relaxed">
                        {activeKit.kit.formalResignationBody}
                      </div>
                    </CardContent>
                  </Card>
                </TabsContent>

                {/* Tab 2: Counter-Offer Defense Matrix */}
                <TabsContent value="counter-shield" className="space-y-4">
                  {activeKit.kit.counterOfferDefense.map((item, i) => (
                    <Card key={i} className="border-border/80 bg-card/60">
                      <CardHeader className="pb-2">
                        <div className="flex items-center justify-between gap-2">
                          <CardTitle className="text-sm font-semibold flex items-center gap-1.5 text-amber-400">
                            <ShieldAlert size={15} />
                            {item.managerPitch}
                          </CardTitle>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() =>
                              handleCopy(
                                item.politeFirmScript,
                                `shield-${i}`,
                                "Counter-offer rebuttal copied!"
                              )
                            }
                            className="h-7 px-2 text-xs gap-1 shrink-0"
                          >
                            {copiedKey === `shield-${i}` ? (
                              <Check size={12} className="text-emerald-400" />
                            ) : (
                              <Copy size={12} />
                            )}
                            Copy Reply
                          </Button>
                        </div>
                      </CardHeader>
                      <CardContent className="space-y-2.5 text-xs">
                        <div className="p-2.5 rounded-md bg-rose-500/10 border border-rose-500/20 text-rose-300">
                          <strong>Why it&apos;s a trap:</strong> {item.hiddenTrap}
                        </div>
                        <div className="p-3 rounded-md bg-background/70 border border-border/60 leading-relaxed">
                          <strong className="text-emerald-400">Your calm script: </strong>
                          {item.politeFirmScript}
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </TabsContent>

                {/* Tab 3: Runner-Up Graceful Declines */}
                <TabsContent value="runner-ups" className="space-y-4">
                  {activeKit.kit.runnerUpDeclines.map((decl, i) => (
                    <Card key={i} className="border-border/80 bg-card/60">
                      <CardHeader className="pb-2">
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <CardTitle className="text-sm font-semibold">
                              Declining: {decl.company}
                            </CardTitle>
                            <CardDescription className="text-xs font-mono mt-0.5">
                              Subject: {decl.subject}
                            </CardDescription>
                          </div>
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() =>
                              handleCopy(
                                `Subject: ${decl.subject}\n\n${decl.body}`,
                                `decline-${i}`,
                                `${decl.company} decline email copied!`
                              )
                            }
                            className="h-8 gap-1.5 text-xs shrink-0"
                          >
                            {copiedKey === `decline-${i}` ? (
                              <Check size={13} className="text-emerald-400" />
                            ) : (
                              <Copy size={13} />
                            )}
                            Copy Email
                          </Button>
                        </div>
                      </CardHeader>
                      <CardContent>
                        <div className="p-3.5 rounded-lg bg-background/70 border border-border/60 text-xs whitespace-pre-wrap leading-relaxed">
                          {decl.body}
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </TabsContent>

                {/* Tab 4: Interactive Handover Checklist */}
                <TabsContent value="checklist" className="space-y-3">
                  <Card className="border-border/80 bg-card/60">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm font-semibold flex items-center gap-1.5">
                        <ClipboardCheck size={15} className="text-emerald-400" />
                        Zero-Regret Transition &amp; Offboarding Checklist
                      </CardTitle>
                      <CardDescription className="text-xs">
                        Click tasks to save handover progress as you prepare for Day 1 at{" "}
                        {activeKit.acceptedCompany}.
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-2.5">
                      {activeKit.kit.handoverChecklist.map((task) => {
                        const isDone = activeKit.completedTasks.includes(task.id);
                        return (
                          <button
                            key={task.id}
                            type="button"
                            onClick={() =>
                              handleToggleChecklistTask(activeKit.id, task.id)
                            }
                            className={`w-full text-left p-3.5 rounded-lg border transition-all flex items-start gap-3 ${
                              isDone
                                ? "border-emerald-500/40 bg-emerald-500/10"
                                : "border-border/60 bg-background/50 hover:border-border"
                            }`}
                          >
                            <div
                              className={`mt-0.5 h-4 w-4 rounded border flex items-center justify-center shrink-0 ${
                                isDone
                                  ? "bg-emerald-500 border-emerald-500 text-white"
                                  : "border-muted-foreground/50"
                              }`}
                            >
                              {isDone && <Check size={11} />}
                            </div>
                            <div className="space-y-1 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <Badge variant="outline" className="text-[10px] font-mono">
                                  {task.dayWindow}
                                </Badge>
                                <span
                                  className={`text-xs font-medium ${
                                    isDone ? "line-through text-muted-foreground" : ""
                                  }`}
                                >
                                  {task.task}
                                </span>
                              </div>
                              <p className="text-[11px] text-muted-foreground">
                                {task.whyItMatters}
                              </p>
                            </div>
                          </button>
                        );
                      })}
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
