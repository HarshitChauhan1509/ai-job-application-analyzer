"use client";

import React, { useState, useMemo, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { LowCreditsModal } from "@/components/credits/low-credits-modal";
import {
  Radar,
  Sparkles,
  PlusCircle,
  ExternalLink,
  Copy,
  Check,
  Loader2,
  Trash2,
  Search,
  Zap,
  Users,
  Briefcase,
  Compass,
  MessageSquareQuote,
  Rocket,
  ChevronRight,
  Target,
  BellRing,
  CheckSquare,
} from "lucide-react";
import {
  TargetCompanyItem,
  addTargetCompanyAction,
  seedDreamCompaniesAction,
  updateTargetCompanyWindowAction,
  promoteRadarToApplicationAction,
  deleteTargetCompanyAction,
  getRadarOverviewAction,
} from "@/app/actions/radar";
import {
  TARGET_TIERS,
  WINDOW_STATUSES,
  TargetCompanyTier,
  TargetWindowStatus,
} from "@/lib/ai/radar-generator";

interface RadarClientProps {
  initialCompanies: TargetCompanyItem[];
  initialCreditBalance: number;
}

export function RadarClient({
  initialCompanies,
  initialCreditBalance,
}: RadarClientProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [isPending, startTransition] = useTransition();

  const [companies, setCompanies] = useState<TargetCompanyItem[]>(initialCompanies);
  const [selectedId, setSelectedId] = useState<string | null>(
    initialCompanies[0]?.id || null
  );
  const [isComposeMode, setIsComposeMode] = useState<boolean>(
    initialCompanies.length === 0
  );
  const [creditBalance, setCreditBalance] = useState<number>(initialCreditBalance);
  const [lowCreditsOpen, setLowCreditsOpen] = useState(false);

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [tierFilter, setTierFilter] = useState<string>("ALL");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Compose Inputs
  const [companyInput, setCompanyInput] = useState("");
  const [roleInput, setRoleInput] = useState("");
  const [careersUrlInput, setCareersUrlInput] = useState("");
  const [tierInput, setTierInput] = useState<TargetCompanyTier>("TIER_1_DREAM");
  const [windowInput, setWindowInput] = useState<TargetWindowStatus>("WARM_INTRO_NEEDED");
  const [notesInput, setNotesInput] = useState("");

  const filteredCompanies = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return companies.filter((c) => {
      if (tierFilter !== "ALL" && c.tier !== tierFilter) return false;
      if (!q) return true;
      return (
        c.company.toLowerCase().includes(q) ||
        c.targetRole.toLowerCase().includes(q) ||
        (c.notes || "").toLowerCase().includes(q)
      );
    });
  }, [companies, searchQuery, tierFilter]);

  const activeCompany = useMemo(
    () => companies.find((c) => c.id === selectedId) || companies[0] || null,
    [companies, selectedId]
  );

  const summaryStats = useMemo(() => {
    return {
      total: companies.length,
      tier1: companies.filter((c) => c.tier === "TIER_1_DREAM").length,
      warmTotal: companies.reduce((sum, c) => sum + c.signals.warmContactsCount, 0),
      inPipeline: companies.filter((c) => c.signals.activeAppsCount > 0).length,
    };
  }, [companies]);

  const handleCopy = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    toast({ title: "Copied outreach note" });
    setTimeout(() => setCopiedKey(null), 1600);
  };

  const handleAddTarget = (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyInput.trim() || !roleInput.trim()) {
      toast({
        title: "Missing company or role",
        description: "Provide both company name and target role.",
        variant: "destructive",
      });
      return;
    }

    startTransition(async () => {
      const res = await addTargetCompanyAction({
        company: companyInput,
        targetRole: roleInput,
        careersUrl: careersUrlInput,
        tier: tierInput,
        windowStatus: windowInput,
        notes: notesInput,
      });

      if (!res.success) {
        if (typeof res.creditBalance === "number" && res.creditBalance < 1) {
          setCreditBalance(res.creditBalance);
          setLowCreditsOpen(true);
        } else {
          toast({
            title: "Failed to add target company",
            description: res.error || "Please try again.",
            variant: "destructive",
          });
        }
        return;
      }

      if (typeof res.creditBalance === "number") {
        setCreditBalance(res.creditBalance);
      }

      if (res.companyItem) {
        setCompanies((prev) => [res.companyItem!, ...prev]);
        setSelectedId(res.companyItem.id);
        setIsComposeMode(false);
        setCompanyInput("");
        setRoleInput("");
        setCareersUrlInput("");
        setNotesInput("");
        toast({
          title: `Added ${res.companyItem.company} to Radar`,
          description: "Synced cross-module signals & backchannel wedge.",
        });
      }
    });
  };

  const handleSeedDream4 = () => {
    startTransition(async () => {
      const res = await seedDreamCompaniesAction();
      if (res.success) {
        const overview = await getRadarOverviewAction();
        if (overview.success && overview.companies) {
          setCompanies(overview.companies);
          if (overview.companies[0]) {
            setSelectedId(overview.companies[0].id);
            setIsComposeMode(false);
          }
        }
        toast({
          title:
            res.addedCount && res.addedCount > 0
              ? `Added ${res.addedCount} Dream Companies to Radar`
              : "Dream Companies already on your Radar",
        });
      }
    });
  };

  const handleWindowChange = (id: string, nextStatus: TargetWindowStatus) => {
    startTransition(async () => {
      const res = await updateTargetCompanyWindowAction(id, nextStatus);
      if (res.success) {
        setCompanies((prev) =>
          prev.map((c) => (c.id === id ? { ...c, windowStatus: nextStatus } : c))
        );
        toast({ title: "Updated hiring window status" });
      }
    });
  };

  const handlePromoteToPipeline = (id: string) => {
    startTransition(async () => {
      const res = await promoteRadarToApplicationAction(id);
      if (res.success && res.applicationId) {
        toast({
          title: "Promoted to Kanban Pipeline!",
          description: "Opening the new application workspace...",
        });
        router.push(`/applications/${res.applicationId}`);
      } else {
        toast({
          title: "Could not promote company",
          description: res.error || "Please try again.",
          variant: "destructive",
        });
      }
    });
  };

  const handleDelete = (id: string) => {
    startTransition(async () => {
      const res = await deleteTargetCompanyAction(id);
      if (res.success) {
        const remaining = companies.filter((c) => c.id !== id);
        setCompanies(remaining);
        if (selectedId === id) {
          setSelectedId(remaining[0]?.id || null);
          if (remaining.length === 0) setIsComposeMode(true);
        }
        toast({ title: "Removed company from Radar" });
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
              className="bg-violet-500/10 text-violet-600 dark:text-violet-400 border-violet-500/30 font-semibold gap-1"
            >
              <Radar size={12} /> Proactive Search Command
            </Badge>
            <Badge variant="outline" className="text-xs font-mono">
              {creditBalance} AI Credits
            </Badge>
          </div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight">
            Target Company Radar &amp; Dream-Role Watchlist
          </h1>
          <p className="text-sm text-muted-foreground max-w-2xl">
            Curate your top dream companies, aggregate live referral &amp; dossier signals across CareerPilot, and map warm backchannel entry wedges before requisitions close.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button
            variant="outline"
            size="sm"
            disabled={isPending}
            onClick={handleSeedDream4}
            className="gap-1.5 text-xs"
          >
            <Zap size={14} className="text-amber-500" />
            <span>Seed Top 4 Dream Cos (Free)</span>
          </Button>
          <Button
            size="sm"
            onClick={() => setIsComposeMode((prev) => !prev)}
            className="gap-1.5 font-semibold"
          >
            <PlusCircle size={15} />
            <span>
              {isComposeMode && activeCompany ? "View Active Target" : "Track New Company"}
            </span>
          </Button>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: "Watched Targets", value: summaryStats.total },
          { label: "Tier-1 Dream Orgs", value: summaryStats.tier1 },
          { label: "Warm Contacts Synced", value: summaryStats.warmTotal },
          { label: "Active In Pipeline", value: summaryStats.inPipeline },
        ].map((kpi) => (
          <Card key={kpi.label} className="border-border/70">
            <CardContent className="p-4 flex items-center justify-between">
              <span className="text-xs text-muted-foreground font-medium">{kpi.label}</span>
              <span className="text-xl font-bold font-mono">{kpi.value}</span>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Main Split Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Watchlist */}
        <div className="lg:col-span-4 space-y-4">
          <Card className="border-border/80">
            <CardHeader className="pb-3 space-y-2.5">
              <CardTitle className="text-base flex items-center justify-between">
                <span>Company Watchlist</span>
                <Badge variant="secondary" className="font-mono text-xs">
                  {filteredCompanies.length}
                </Badge>
              </CardTitle>
              <div className="relative">
                <Search
                  size={14}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter company or target role..."
                  className="pl-8 h-9 text-xs"
                />
              </div>
              <div className="flex flex-wrap gap-1">
                <button
                  type="button"
                  onClick={() => setTierFilter("ALL")}
                  className={`text-[10px] px-2 py-1 rounded border font-medium ${
                    tierFilter === "ALL"
                      ? "bg-primary text-primary-foreground border-primary"
                      : "border-border text-muted-foreground hover:bg-muted"
                  }`}
                >
                  All Tiers
                </button>
                {TARGET_TIERS.map((t) => (
                  <button
                    key={t.value}
                    type="button"
                    onClick={() => setTierFilter(t.value)}
                    className={`text-[10px] px-2 py-1 rounded border font-medium ${
                      tierFilter === t.value
                        ? "bg-primary text-primary-foreground border-primary"
                        : "border-border text-muted-foreground hover:bg-muted"
                    }`}
                  >
                    {t.badge}
                  </button>
                ))}
              </div>
            </CardHeader>

            <CardContent className="space-y-2 max-h-[450px] overflow-y-auto">
              {filteredCompanies.length === 0 ? (
                <p className="text-xs text-muted-foreground text-center py-6">
                  Watchlist empty. Seed the Top 4 Dream Companies above or track a custom target!
                </p>
              ) : (
                filteredCompanies.map((item) => {
                  const active = !isComposeMode && activeCompany?.id === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setSelectedId(item.id);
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
                          <div className="font-semibold text-sm truncate">{item.company}</div>
                          <div className="text-xs text-muted-foreground truncate">
                            {item.targetRole}
                          </div>
                        </div>
                        <Badge variant="outline" className="text-[10px] shrink-0">
                          {item.tier.replace(/_/g, " ").split(" ")[0]} {item.tier.split("_")[1]}
                        </Badge>
                      </div>

                      <div className="mt-2 flex flex-wrap items-center justify-between gap-1 text-[10px] text-muted-foreground">
                        <div className="flex items-center gap-2">
                          <span>Apps: {item.signals.activeAppsCount}</span>
                          <span>• Warm: {item.signals.warmContactsCount}</span>
                        </div>
                        <span className="flex items-center gap-0.5 text-primary font-medium">
                          {item.windowStatus.replace(/_/g, " ")} <ChevronRight size={11} />
                        </span>
                      </div>
                    </button>
                  );
                })
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right Workspace */}
        <div className="lg:col-span-8">
          {isComposeMode || !activeCompany ? (
            <Card className="border-border/90 shadow-xs">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Sparkles size={18} className="text-primary" />
                  Add Dream Company &amp; Map Backchannel Entry
                </CardTitle>
                <CardDescription className="text-xs">
                  Costs 1 AI credit. Incorporates your Profile headline, published Case Studies, and warm Network contacts.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleAddTarget} className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium">Company Name *</label>
                      <Input
                        value={companyInput}
                        onChange={(e) => setCompanyInput(e.target.value)}
                        placeholder="e.g. Figma, Cloudflare, OpenAI"
                        required
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium">Target Role *</label>
                      <Input
                        value={roleInput}
                        onChange={(e) => setRoleInput(e.target.value)}
                        placeholder="e.g. Staff Systems Engineer"
                        required
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium">Priority Tier</label>
                      <select
                        value={tierInput}
                        onChange={(e) => setTierInput(e.target.value as TargetCompanyTier)}
                        className="w-full h-9 rounded-md border border-input bg-background px-3 text-xs"
                      >
                        {TARGET_TIERS.map((t) => (
                          <option key={t.value} value={t.value}>
                            {t.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium">Hiring Window</label>
                      <select
                        value={windowInput}
                        onChange={(e) => setWindowInput(e.target.value as TargetWindowStatus)}
                        className="w-full h-9 rounded-md border border-input bg-background px-3 text-xs"
                      >
                        {WINDOW_STATUSES.map((w) => (
                          <option key={w.value} value={w.value}>
                            {w.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium">Careers Page URL (Optional)</label>
                      <Input
                        value={careersUrlInput}
                        onChange={(e) => setCareersUrlInput(e.target.value)}
                        placeholder="https://company.com/careers"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-medium">
                      Why This Org / Team Intelligence Notes (Optional)
                    </label>
                    <Textarea
                      value={notesInput}
                      onChange={(e) => setNotesInput(e.target.value)}
                      rows={3}
                      placeholder="Specific product squad, recent engineering blog post, or mutual alumni..."
                      className="text-xs"
                    />
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2">
                    {activeCompany && (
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
                      <span>Build Entry Strategy (1 Credit)</span>
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-5">
              {/* Target Company Command Card */}
              <Card className="border-border/90 shadow-xs">
                <CardHeader className="pb-4 border-b border-border/60">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge className="bg-violet-600 text-white hover:bg-violet-600 text-[11px]">
                          {activeCompany.tier.replace(/_/g, " ")}
                        </Badge>
                        {activeCompany.careersUrl && (
                          <a
                            href={activeCompany.careersUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs text-primary hover:underline flex items-center gap-1 font-medium"
                          >
                            Careers Page <ExternalLink size={11} />
                          </a>
                        )}
                      </div>
                      <CardTitle className="text-2xl pt-1">{activeCompany.company}</CardTitle>
                      <CardDescription className="text-xs font-medium text-foreground/80">
                        Target Role: {activeCompany.targetRole}
                      </CardDescription>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <select
                        value={activeCompany.windowStatus}
                        onChange={(e) =>
                          handleWindowChange(
                            activeCompany.id,
                            e.target.value as TargetWindowStatus
                          )
                        }
                        className="h-8 rounded-md border border-input bg-background px-2.5 text-xs"
                      >
                        {WINDOW_STATUSES.map((w) => (
                          <option key={w.value} value={w.value}>
                            {w.label}
                          </option>
                        ))}
                      </select>

                      <Button
                        size="sm"
                        disabled={isPending}
                        onClick={() => handlePromoteToPipeline(activeCompany.id)}
                        className="gap-1.5 text-xs bg-emerald-600 hover:bg-emerald-700 text-white"
                      >
                        <Rocket size={13} /> Promote to Pipeline
                      </Button>

                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={isPending}
                        onClick={() => handleDelete(activeCompany.id)}
                        className="text-destructive hover:bg-destructive/10"
                      >
                        <Trash2 size={14} />
                      </Button>
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="pt-4 space-y-5">
                  {/* Live Cross-Module Signal Matrix */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                    <Link
                      href="/applications"
                      className="p-2.5 rounded-lg border border-border/70 bg-muted/20 hover:border-primary/40 transition-colors"
                    >
                      <div className="flex items-center gap-1.5 text-muted-foreground">
                        <Briefcase size={12} /> Pipeline Apps
                      </div>
                      <div className="font-bold text-sm mt-1">
                        {activeCompany.signals.activeAppsCount}
                        {activeCompany.signals.highestStage
                          ? ` (${activeCompany.signals.highestStage})`
                          : ""}
                      </div>
                    </Link>

                    <Link
                      href={`/network?company=${encodeURIComponent(activeCompany.company)}`}
                      className="p-2.5 rounded-lg border border-border/70 bg-muted/20 hover:border-primary/40 transition-colors"
                    >
                      <div className="flex items-center gap-1.5 text-muted-foreground">
                        <Users size={12} /> Warm Contacts
                      </div>
                      <div className="font-bold text-sm mt-1">
                        {activeCompany.signals.warmContactsCount} Synced
                      </div>
                    </Link>

                    <div className="p-2.5 rounded-lg border border-border/70 bg-muted/20">
                      <div className="flex items-center gap-1.5 text-muted-foreground">
                        <Compass size={12} /> Intel Dossier
                      </div>
                      <div className="font-bold text-sm mt-1">
                        {activeCompany.signals.hasDossier ? "Cached Ready" : "Not Cached"}
                      </div>
                    </div>

                    <Link
                      href={`/coach/pitches?company=${encodeURIComponent(activeCompany.company)}&role=${encodeURIComponent(activeCompany.targetRole)}`}
                      className="p-2.5 rounded-lg border border-border/70 bg-muted/20 hover:border-primary/40 transition-colors"
                    >
                      <div className="flex items-center gap-1.5 text-muted-foreground">
                        <MessageSquareQuote size={12} /> Screen Pitch
                      </div>
                      <div className="font-bold text-sm mt-1 text-primary">
                        {activeCompany.signals.hasScreenPitch ? "Kit Ready" : "Draft Pitch →"}
                      </div>
                    </Link>
                  </div>

                  {/* Backchannel Entry Wedge */}
                  <div className="p-4 rounded-xl border border-violet-500/25 bg-violet-500/5 space-y-2">
                    <div className="flex items-center gap-2 text-xs font-semibold text-violet-600 dark:text-violet-400">
                      <Target size={14} /> Primary Wedge: {activeCompany.strategy.entryWedgeTitle}
                    </div>
                    <p className="text-sm text-foreground leading-relaxed">
                      {activeCompany.strategy.entryWedgeSummary}
                    </p>
                    <p className="text-xs text-muted-foreground leading-relaxed pt-1">
                      <strong className="text-foreground">Positioning Angle:</strong>{" "}
                      {activeCompany.strategy.whyFitAngle}
                    </p>
                  </div>

                  {/* Signals & Action Checklist */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                    <div className="p-4 rounded-xl border border-border/70 space-y-2">
                      <h4 className="font-semibold text-foreground flex items-center gap-1.5">
                        <BellRing size={13} className="text-amber-500" /> Hiring Signals to Watch
                      </h4>
                      <ul className="space-y-1.5 text-muted-foreground">
                        {activeCompany.strategy.hiringSignalsToWatch.map((sig, i) => (
                          <li key={i}>• {sig}</li>
                        ))}
                      </ul>
                    </div>

                    <div className="p-4 rounded-xl border border-border/70 space-y-2">
                      <h4 className="font-semibold text-foreground flex items-center gap-1.5">
                        <CheckSquare size={13} className="text-emerald-500" /> Pre-Application Moves
                      </h4>
                      <ul className="space-y-1.5 text-muted-foreground">
                        {activeCompany.strategy.actionChecklist.map((step, i) => (
                          <li key={i}>
                            {i + 1}. {step}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  {/* Direct Outreach Note */}
                  <div className="p-4 rounded-xl border border-border bg-muted/20 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-foreground">
                        Backchannel / Hiring Lead Direct Note
                      </span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          handleCopy(activeCompany.strategy.directOutreachNote, "outreach")
                        }
                        className="h-7 px-2 text-xs gap-1"
                      >
                        {copiedKey === "outreach" ? (
                          <Check size={12} className="text-emerald-500" />
                        ) : (
                          <Copy size={12} />
                        )}
                        Copy Note
                      </Button>
                    </div>
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      {activeCompany.strategy.directOutreachNote}
                    </p>
                  </div>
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
        actionName="Synthesize Target Company Entry Strategy"
      />
    </div>
  );
}
