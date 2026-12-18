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
  FileWarning,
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
  Mail,
  ArrowLeft,
  ChevronRight,
  Scale,
} from "lucide-react";
import {
  OfferContractAuditItem,
  ContractOfferOption,
  runContractAuditAction,
  loadPresetContractAuditAction,
  deleteContractAuditAction,
} from "@/app/actions/contract-audit";
import {
  CONTRACT_AUDIT_PRESETS,
  EQUITY_VEHICLES,
  EquityVehicleType,
} from "@/lib/ai/contract-auditor";

interface ContractsClientProps {
  initialAudits: OfferContractAuditItem[];
  loggedOffers: ContractOfferOption[];
  initialCreditBalance: number;
}

export function ContractsClient({
  initialAudits,
  loggedOffers,
  initialCreditBalance,
}: ContractsClientProps) {
  const { toast } = useToast();
  const [isPending, startTransition] = useTransition();

  const [audits, setAudits] = useState<OfferContractAuditItem[]>(initialAudits);
  const [selectedId, setSelectedId] = useState<string | null>(
    initialAudits[0]?.id || null
  );
  const [isComposeMode, setIsComposeMode] = useState<boolean>(
    initialAudits.length === 0
  );
  const [creditBalance, setCreditBalance] = useState<number>(initialCreditBalance);
  const [lowCreditsOpen, setLowCreditsOpen] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [checkedItems, setCheckedItems] = useState<Record<string, boolean>>({});

  // Form state
  const [jobOfferId, setJobOfferId] = useState<string>("");
  const [companyInput, setCompanyInput] = useState<string>("");
  const [roleInput, setRoleInput] = useState<string>("");
  const [vehicleInput, setVehicleInput] = useState<EquityVehicleType>("ISO");
  const [termsInput, setTermsInput] = useState<string>("");

  const activeAudit = useMemo(
    () => audits.find((a) => a.id === selectedId) || audits[0] || null,
    [audits, selectedId]
  );

  const handleCopy = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    toast({ title: "Copied redline email" });
    setTimeout(() => setCopiedKey(null), 1500);
  };

  const handleOfferSelect = (offerId: string) => {
    setJobOfferId(offerId);
    const offer = loggedOffers.find((o) => o.id === offerId);
    if (offer) {
      setCompanyInput(offer.company);
      setRoleInput(offer.role);
      setVehicleInput(
        offer.equityType === "RSU"
          ? "RSU"
          : offer.equityType === "OPTIONS"
            ? "ISO"
            : "CASH_BONUS"
      );
    }
  };

  const handleFillSampleTerms = (presetId: string) => {
    const preset = CONTRACT_AUDIT_PRESETS[presetId];
    if (!preset) return;
    setCompanyInput(preset.company);
    setRoleInput(preset.role);
    setVehicleInput(preset.equityVehicle);
    setTermsInput(preset.rawTermsText);
    toast({ title: `Filled ${preset.company} sample clauses` });
  };

  const handleRunAudit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyInput.trim() || !roleInput.trim() || termsInput.trim().length < 20) {
      toast({
        title: "Need offer terms to scan",
        description: "Provide company, role, and at least 20 characters of offer/contract terms.",
        variant: "destructive",
      });
      return;
    }

    startTransition(async () => {
      const res = await runContractAuditAction({
        jobOfferId: jobOfferId || undefined,
        company: companyInput,
        role: roleInput,
        equityVehicle: vehicleInput,
        rawTermsText: termsInput,
      });

      if (!res.success) {
        if (typeof res.creditBalance === "number" && res.creditBalance < 1) {
          setCreditBalance(res.creditBalance);
          setLowCreditsOpen(true);
        } else {
          toast({
            title: "Audit failed",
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
          title: `Contract Safety Score: ${res.audit.safetyScore}/100`,
          description: res.audit.verdictLabel,
        });
      }
    });
  };

  const handleLoadPreset = (presetId: string) => {
    startTransition(async () => {
      const res = await loadPresetContractAuditAction(presetId);
      if (res.success && res.audit) {
        setAudits((prev) => [res.audit!, ...prev]);
        setSelectedId(res.audit.id);
        setIsComposeMode(false);
        toast({ title: `Loaded ${res.audit.company} sample audit` });
      }
    });
  };

  const handleDelete = (id: string) => {
    startTransition(async () => {
      const res = await deleteContractAuditAction(id);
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

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border pb-5">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge
              variant="outline"
              className="bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/30 font-semibold gap-1"
            >
              <FileWarning size={12} /> Equity &amp; Contract Trap Scanner
            </Badge>
            <Badge variant="outline" className="text-xs font-mono">
              {creditBalance} AI Credits
            </Badge>
          </div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight">
            Offer Terms, Equity &amp; Redline Auditor
          </h1>
          <p className="text-sm text-muted-foreground max-w-2xl">
            Catch 90-day option exercise handcuffs, 100% gross bonus clawbacks, and broad PIIA side-project IP capture before signing (educational analysis, not legal advice).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Link href="/offers">
            <Button variant="outline" size="sm" className="gap-1.5">
              <ArrowLeft size={14} /> Offers &amp; TC
            </Button>
          </Link>
          <Link href="/offers/compare">
            <Button variant="outline" size="sm" className="gap-1.5">
              <Scale size={14} /> Compare Offers
            </Button>
          </Link>
          <Button
            size="sm"
            onClick={() => setIsComposeMode((prev) => !prev)}
            className="gap-1.5 font-semibold"
          >
            <PlusCircle size={15} />
            <span>{isComposeMode && activeAudit ? "View Active Audit" : "Scan New Terms"}</span>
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
                <span>Saved Contract Audits</span>
                <Badge variant="secondary" className="font-mono text-xs">
                  {audits.length}
                </Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 max-h-[340px] overflow-y-auto">
              {audits.length === 0 ? (
                <p className="text-xs text-muted-foreground text-center py-5">
                  Paste your offer letter fine print or load a trap sample below.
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
                            {aud.role} • {aud.equityVehicle}
                          </div>
                        </div>
                        <Badge
                          className={`font-mono text-[10px] shrink-0 ${
                            aud.safetyScore >= 80
                              ? "bg-emerald-600 text-white"
                              : aud.safetyScore >= 65
                                ? "bg-amber-600 text-white"
                                : "bg-rose-600 text-white"
                          }`}
                        >
                          {aud.safetyScore}/100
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
                Instant Trap Contract Samples
              </CardTitle>
              <CardDescription className="text-xs">
                Inspect ISO PTEW, PIIA &amp; clawback redlines immediately (0 credits).
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {Object.values(CONTRACT_AUDIT_PRESETS).map((preset) => (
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
                  Scan Offer Clauses &amp; Draft Polite Redlines
                </CardTitle>
                <CardDescription className="text-xs">
                  Costs 1 AI credit. Paste key compensation, option grant, clawback, or PIIA snippets.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleRunAudit} className="space-y-4">
                  {loggedOffers.length > 0 && (
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-muted-foreground">
                        Link Logged Offer from /offers (Optional)
                      </label>
                      <select
                        value={jobOfferId}
                        onChange={(e) => handleOfferSelect(e.target.value)}
                        className="w-full h-9 rounded-md border border-input bg-background px-3 text-xs"
                      >
                        <option value="">-- Standalone Offer Contract Scan --</option>
                        {loggedOffers.map((jo) => (
                          <option key={jo.id} value={jo.id}>
                            {jo.company} — {jo.role} ({jo.equityType})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium">Company *</label>
                      <Input
                        value={companyInput}
                        onChange={(e) => setCompanyInput(e.target.value)}
                        placeholder="e.g. Stripe, Series A AI Startup"
                        required
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium">Role *</label>
                      <Input
                        value={roleInput}
                        onChange={(e) => setRoleInput(e.target.value)}
                        placeholder="e.g. Staff Platform Engineer"
                        required
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-medium">Primary Equity / Bonus Vehicle</label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {EQUITY_VEHICLES.map((ev) => (
                        <button
                          key={ev.value}
                          type="button"
                          onClick={() => setVehicleInput(ev.value)}
                          className={`text-left p-2.5 rounded-lg border text-xs transition-all ${
                            vehicleInput === ev.value
                              ? "border-primary bg-primary/10 text-foreground"
                              : "border-border hover:bg-muted/50 text-muted-foreground"
                          }`}
                        >
                          <div className="font-semibold text-foreground">{ev.label}</div>
                          <div className="text-[10px] mt-0.5">{ev.summary}</div>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="text-xs font-medium">
                        Paste Offer Letter / Option / PIIA Fine Print *
                      </label>
                      <div className="flex items-center gap-1.5">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-6 px-2 text-[11px]"
                          onClick={() => handleFillSampleTerms("series_a_iso_trap")}
                        >
                          Sample: ISO + PIIA
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-6 px-2 text-[11px]"
                          onClick={() => handleFillSampleTerms("public_rsu_clawback")}
                        >
                          Sample: RSU Clawback
                        </Button>
                      </div>
                    </div>
                    <Textarea
                      value={termsInput}
                      onChange={(e) => setTermsInput(e.target.value)}
                      rows={6}
                      required
                      placeholder="Paste vesting terms, post-termination exercise window (PTEW), sign-on repayment cliff, acceleration language, or PIIA invention assignment text..."
                      className="text-xs leading-relaxed font-mono"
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
                      <span>Audit Offer Clauses (1 Credit)</span>
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-5">
              {/* Executive Safety Card */}
              <Card
                className={`border-2 ${
                  activeAudit.safetyScore >= 80
                    ? "border-emerald-500/35 bg-emerald-500/[0.03]"
                    : activeAudit.safetyScore >= 65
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
                            activeAudit.safetyScore >= 80
                              ? "bg-emerald-600 text-white"
                              : activeAudit.safetyScore >= 65
                                ? "bg-amber-600 text-white"
                                : "bg-rose-600 text-white"
                          }
                        >
                          {activeAudit.verdictLabel}
                        </Badge>
                        <Badge variant="outline" className="text-[11px] font-mono">
                          {activeAudit.equityVehicle}
                        </Badge>
                      </div>
                      <CardTitle className="text-xl pt-1">
                        {activeAudit.company} — {activeAudit.role}
                      </CardTitle>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <Badge className="text-base font-mono px-3 py-1 bg-foreground text-background">
                        {activeAudit.safetyScore}/100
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
                    {activeAudit.report.executiveSummary}
                  </p>
                </CardContent>
              </Card>

              {/* 3 Tabs */}
              <Card className="border-border/90">
                <CardContent className="pt-5">
                  <Tabs defaultValue="findings">
                    <TabsList className="grid w-full grid-cols-3">
                      <TabsTrigger value="findings" className="text-xs gap-1.5">
                        <AlertTriangle size={13} /> Clause Trap Scanner
                      </TabsTrigger>
                      <TabsTrigger value="redlines" className="text-xs gap-1.5">
                        <Mail size={13} /> Recruiter Redlines
                      </TabsTrigger>
                      <TabsTrigger value="checklist" className="text-xs gap-1.5">
                        <ShieldCheck size={13} /> Tax &amp; IP Hygiene
                      </TabsTrigger>
                    </TabsList>

                    <TabsContent value="findings" className="mt-4 space-y-3">
                      {activeAudit.report.findings.map((f, idx) => (
                        <Card
                          key={idx}
                          className={
                            f.severity === "CRITICAL"
                              ? "border-rose-500/35 bg-rose-500/[0.03]"
                              : f.severity === "CAUTION"
                                ? "border-amber-500/35 bg-amber-500/[0.03]"
                                : "border-border/70"
                          }
                        >
                          <CardHeader className="pb-2 pt-3.5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <CardTitle className="text-sm font-semibold">
                                {f.title}
                              </CardTitle>
                              <Badge
                                variant={f.severity === "CRITICAL" ? "destructive" : "outline"}
                                className="text-[10px] font-mono"
                              >
                                {f.severity}
                              </Badge>
                            </div>
                          </CardHeader>
                          <CardContent className="space-y-2 text-xs">
                            <p className="text-muted-foreground leading-relaxed">
                              <strong className="text-foreground">Financial / IP Impact:</strong>{" "}
                              {f.plainEnglishImpact}
                            </p>
                            <div className="p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-foreground">
                              <strong className="text-emerald-600 dark:text-emerald-400">
                                Recommended Redline Ask:
                              </strong>{" "}
                              {f.recommendedRedline}
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                    </TabsContent>

                    <TabsContent value="redlines" className="mt-4 space-y-3">
                      {activeAudit.report.redlineScripts.map((script, idx) => {
                        const mailtoHref = `mailto:?subject=${encodeURIComponent(script.subjectLine)}&body=${encodeURIComponent(script.politeEmailBody)}`;
                        return (
                          <Card key={idx} className="border-border/80">
                            <CardHeader className="pb-2 pt-3.5">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div>
                                  <CardTitle className="text-sm">
                                    Redline Request: {script.targetClause}
                                  </CardTitle>
                                  <CardDescription className="text-xs font-mono mt-0.5">
                                    Subject: {script.subjectLine}
                                  </CardDescription>
                                </div>
                                <div className="flex items-center gap-1.5">
                                  <a href={mailtoHref}>
                                    <Button variant="outline" size="sm" className="h-7 px-2 text-xs gap-1">
                                      <Mail size={12} /> Open Mail
                                    </Button>
                                  </a>
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    onClick={() =>
                                      handleCopy(
                                        `Subject: ${script.subjectLine}\n\n${script.politeEmailBody}`,
                                        `red-${idx}`
                                      )
                                    }
                                    className="h-7 px-2 text-xs gap-1"
                                  >
                                    {copiedKey === `red-${idx}` ? (
                                      <Check size={12} className="text-emerald-500" />
                                    ) : (
                                      <Copy size={12} />
                                    )}
                                    Copy
                                  </Button>
                                </div>
                              </div>
                            </CardHeader>
                            <CardContent className="pt-0">
                              <pre className="whitespace-pre-wrap font-sans text-xs text-muted-foreground leading-relaxed bg-muted/30 p-3 rounded-lg border border-border/50">
                                {script.politeEmailBody}
                              </pre>
                            </CardContent>
                          </Card>
                        );
                      })}
                    </TabsContent>

                    <TabsContent value="checklist" className="mt-4 space-y-2.5">
                      {activeAudit.report.taxAndIpChecklist.map((item, idx) => {
                        const k = `${activeAudit.id}-${idx}`;
                        const done = Boolean(checkedItems[k]);
                        return (
                          <button
                            key={idx}
                            type="button"
                            onClick={() =>
                              setCheckedItems((prev) => ({ ...prev, [k]: !done }))
                            }
                            className={`w-full text-left p-3.5 rounded-xl border flex items-center gap-3 text-xs transition-colors ${
                              done
                                ? "border-emerald-500/30 bg-emerald-500/5"
                                : "border-border/70 bg-background hover:bg-muted/30"
                            }`}
                          >
                            <CheckCircle2
                              size={16}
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
        actionName="Audit Offer Terms & Equity Clauses"
      />
    </div>
  );
}
