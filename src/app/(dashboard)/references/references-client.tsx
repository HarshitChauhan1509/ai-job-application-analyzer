"use client";

import React, { useState, useMemo, useTransition, useEffect } from "react";
import Link from "next/link";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import { LowCreditsModal } from "@/components/credits/low-credits-modal";
import {
  ShieldCheck,
  UserPlus,
  Sparkles,
  Send,
  Mail,
  Phone,
  Copy,
  Check,
  CheckCircle2,
  Building2,
  Briefcase,
  Trash2,
  Loader2,
  Zap,
  FileText,
  HelpCircle,
  ExternalLink,
  Search,
  Award,
  Link2,
} from "lucide-react";
import {
  ReferenceContactItem,
  ReferenceApplicationOption,
  createReferenceContactAction,
  generateReferencePrepAction,
  updateReferenceContactAction,
  sendReferenceEmailAction,
  deleteReferenceContactAction,
  seedDemoReferencesAction,
  getReferencesOverviewAction,
} from "@/app/actions/references";
import { RefereeRelationship } from "@/lib/ai/reference-generator";

interface ReferencesClientProps {
  initialReferences: ReferenceContactItem[];
  applications: ReferenceApplicationOption[];
  initialCreditBalance: number;
  hasConnectedGmail: boolean;
  initialCompany?: string;
  initialApplicationId?: string;
}

const REFERENCE_STATUSES = [
  { value: "READY", label: "Ready to Ask", badgeClass: "bg-slate-500/15 text-slate-400 border-slate-500/30" },
  { value: "ASKED_PERMISSION", label: "Consent Asked", badgeClass: "bg-blue-500/15 text-blue-400 border-blue-500/30" },
  { value: "CONFIRMED", label: "Confirmed", badgeClass: "bg-indigo-500/15 text-indigo-400 border-indigo-500/30" },
  { value: "BRIEF_SENT", label: "Brief Sent", badgeClass: "bg-amber-500/15 text-amber-400 border-amber-500/30" },
  { value: "COMPLETED", label: "Completed", badgeClass: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30" },
];

const RELATIONSHIP_OPTIONS: { value: RefereeRelationship; label: string }[] = [
  { value: "FORMER_MANAGER", label: "Former Direct Manager" },
  { value: "TECH_LEAD", label: "Staff / Principal Tech Lead" },
  { value: "PEER_ENGINEER", label: "Senior Peer Engineer" },
  { value: "CLIENT_FOUNDER", label: "Founder / CTO / Exec" },
  { value: "DIRECT_REPORT", label: "Former Direct Report" },
];

function getStatusMeta(status: string) {
  return REFERENCE_STATUSES.find((s) => s.value === status) || REFERENCE_STATUSES[0];
}

function getRelLabel(rel: string) {
  return RELATIONSHIP_OPTIONS.find((r) => r.value === rel)?.label || rel;
}

export function ReferencesClient({
  initialReferences,
  applications,
  initialCreditBalance,
  hasConnectedGmail,
  initialCompany,
  initialApplicationId,
}: ReferencesClientProps) {
  const { toast } = useToast();
  const [isPending, startTransition] = useTransition();

  const [references, setReferences] = useState<ReferenceContactItem[]>(initialReferences);
  const [selectedId, setSelectedId] = useState<string | null>(initialReferences[0]?.id || null);
  const [creditBalance, setCreditBalance] = useState<number>(initialCreditBalance);
  const [lowCreditsOpen, setLowCreditsOpen] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");

  // Add modal
  const [addOpen, setAddOpen] = useState(Boolean(initialApplicationId && initialReferences.length === 0));
  const [newName, setNewName] = useState("");
  const [newRole, setNewRole] = useState("");
  const [newCompany, setNewCompany] = useState("");
  const [newRelationship, setNewRelationship] = useState<RefereeRelationship>("FORMER_MANAGER");
  const [newWorkedAt, setNewWorkedAt] = useState("");
  const [newYears, setNewYears] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newLinkedin, setNewLinkedin] = useState("");
  const [newAppId, setNewAppId] = useState<string>(initialApplicationId || "");
  const [newProjects, setNewProjects] = useState("");
  const [newSuperpowers, setNewSuperpowers] = useState("");

  // Active synthesis / email editors
  const [targetCompanyInput, setTargetCompanyInput] = useState(initialCompany || "");
  const [targetRoleInput, setTargetRoleInput] = useState("");
  const [permSubject, setPermSubject] = useState("");
  const [permBody, setPermBody] = useState("");
  const [briefSubject, setBriefSubject] = useState("");
  const [briefBody, setBriefBody] = useState("");
  const [thankYouBody, setThankYouBody] = useState("");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [isSendingEmail, setIsSendingEmail] = useState(false);

  const selectedRef = useMemo(
    () => references.find((r) => r.id === selectedId) || references[0] || null,
    [references, selectedId]
  );

  useEffect(() => {
    if (selectedRef?.prepAssets) {
      setPermSubject(selectedRef.prepAssets.permissionEmailSubject);
      setPermBody(selectedRef.prepAssets.permissionEmailBody);
      setBriefSubject(selectedRef.prepAssets.prepBriefSubject);
      setBriefBody(selectedRef.prepAssets.prepBriefBody);
      setThankYouBody(selectedRef.prepAssets.thankYouNote);
    } else {
      setPermSubject("");
      setPermBody("");
      setBriefSubject("");
      setBriefBody("");
      setThankYouBody("");
    }
    if (selectedRef?.applicationCompany) {
      setTargetCompanyInput(selectedRef.applicationCompany);
      setTargetRoleInput(selectedRef.applicationRole || "");
    }
  }, [selectedRef?.id, selectedRef?.prepAssets, selectedRef?.applicationCompany, selectedRef?.applicationRole]);

  const filteredRefs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return references.filter((r) => {
      if (statusFilter !== "ALL" && r.status !== statusFilter) return false;
      if (!q) return true;
      return (
        r.name.toLowerCase().includes(q) ||
        r.company.toLowerCase().includes(q) ||
        r.role.toLowerCase().includes(q) ||
        (r.applicationCompany || "").toLowerCase().includes(q)
      );
    });
  }, [references, searchQuery, statusFilter]);

  const stats = useMemo(() => {
    return {
      total: references.length,
      confirmed: references.filter((r) => r.status === "CONFIRMED").length,
      briefSent: references.filter((r) => r.status === "BRIEF_SENT").length,
      completed: references.filter((r) => r.status === "COMPLETED").length,
    };
  }, [references]);

  const handleCopy = (key: string, text: string, label: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
    toast({
      title: "Copied to Clipboard",
      description: `${label} ready to paste.`,
    });
  };

  const handleCreateReferee = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newRole.trim() || !newCompany.trim()) {
      toast({
        title: "Missing Fields",
        description: "Referee name, role, and company are required.",
        variant: "destructive",
      });
      return;
    }

    startTransition(async () => {
      const res = await createReferenceContactAction({
        name: newName,
        role: newRole,
        company: newCompany,
        relationship: newRelationship,
        workedTogetherAt: newWorkedAt,
        workedTogetherYears: newYears,
        email: newEmail,
        phone: newPhone,
        linkedinUrl: newLinkedin,
        applicationId: newAppId || undefined,
        projectsShared: newProjects,
        superpowers: newSuperpowers,
      });

      if (!res.success || !res.reference) {
        toast({
          title: "Save Failed",
          description: res.error || "Unable to save reference contact.",
          variant: "destructive",
        });
        return;
      }

      setReferences((prev) => [res.reference!, ...prev]);
      setSelectedId(res.reference.id);
      setAddOpen(false);
      setNewName("");
      setNewRole("");
      setNewCompany("");
      setNewWorkedAt("");
      setNewYears("");
      setNewEmail("");
      setNewPhone("");
      setNewLinkedin("");
      setNewProjects("");
      setNewSuperpowers("");
      toast({
        title: "Referee Added",
        description: `${res.reference.name} added to your Reference Vault.`,
      });
    });
  };

  const handleSeedSamples = () => {
    startTransition(async () => {
      const res = await seedDemoReferencesAction();
      if (!res.success) {
        toast({
          title: "Seed Failed",
          description: res.error || "Failed to load sample referees.",
          variant: "destructive",
        });
        return;
      }

      const refreshed = await getReferencesOverviewAction();
      if (refreshed.success && refreshed.references) {
        setReferences(refreshed.references);
        if (refreshed.references.length > 0 && !selectedId) {
          setSelectedId(refreshed.references[0].id);
        }
      }

      toast({
        title: res.addedCount ? `Loaded ${res.addedCount} Sample Referees` : "Samples Already Present",
        description: "Explore calibrated manager & CTO prep briefs right away.",
      });
    });
  };

  const handleGeneratePrepKit = () => {
    if (!selectedRef) return;
    if (creditBalance < 1) {
      setLowCreditsOpen(true);
      return;
    }

    startTransition(async () => {
      const res = await generateReferencePrepAction({
        referenceId: selectedRef.id,
        targetCompany: targetCompanyInput || undefined,
        targetRole: targetRoleInput || undefined,
      });

      if (!res.success || !res.assets) {
        if (res.error?.toLowerCase().includes("insufficient")) {
          setLowCreditsOpen(true);
        } else {
          toast({
            title: "Synthesis Failed",
            description: res.error || "Could not generate referee prep brief.",
            variant: "destructive",
          });
        }
        return;
      }

      setReferences((prev) =>
        prev.map((r) => (r.id === selectedRef.id ? { ...r, prepAssets: res.assets! } : r))
      );
      if (res.creditBalance !== undefined) setCreditBalance(res.creditBalance);

      toast({
        title: "Referee Prep Kit Ready!",
        description: "Generated consent email, 1-page cheat sheet, and predicted questions.",
      });
    });
  };

  const handleStatusChange = (nextStatus: string) => {
    if (!selectedRef) return;
    startTransition(async () => {
      const res = await updateReferenceContactAction({
        referenceId: selectedRef.id,
        status: nextStatus,
      });

      if (!res.success) {
        toast({
          title: "Update Failed",
          description: res.error || "Could not update status.",
          variant: "destructive",
        });
        return;
      }

      setReferences((prev) =>
        prev.map((r) => (r.id === selectedRef.id ? { ...r, status: nextStatus } : r))
      );

      toast({
        title: nextStatus === "COMPLETED" ? "Reference Check Completed!" : "Status Updated",
        description: `Moved ${selectedRef.name} to ${getStatusMeta(nextStatus).label}.`,
      });
    });
  };

  const handleDispatchEmail = async (
    emailType: "PERMISSION_ASK" | "PREP_BRIEF" | "THANK_YOU",
    subject: string,
    body: string
  ) => {
    if (!selectedRef) return;
    if (!selectedRef.email) {
      toast({
        title: "No Email Saved",
        description: "Copy the draft or add an email address to dispatch via Gmail.",
        variant: "destructive",
      });
      return;
    }

    setIsSendingEmail(true);
    try {
      const res = await sendReferenceEmailAction({
        referenceId: selectedRef.id,
        emailType,
        subject,
        body,
      });

      if (!res.success) {
        toast({
          title: "Dispatch Failed",
          description: res.error || "Failed to send email.",
          variant: "destructive",
        });
        return;
      }

      setReferences((prev) =>
        prev.map((r) =>
          r.id === selectedRef.id
            ? {
                ...r,
                status: res.nextStatus || r.status,
                lastContactedAt: new Date().toISOString(),
              }
            : r
        )
      );

      toast({
        title: res.sentViaGmail ? "Dispatched via Gmail!" : "Stage Advanced",
        description: res.sentViaGmail
          ? `Sent directly to ${selectedRef.email}.`
          : "Updated referee status. Copy message text to send in your email client.",
      });
    } finally {
      setIsSendingEmail(false);
    }
  };

  const handleDeleteReferee = (refId: string) => {
    startTransition(async () => {
      const res = await deleteReferenceContactAction(refId);
      if (res.success) {
        const remaining = references.filter((r) => r.id !== refId);
        setReferences(remaining);
        if (selectedId === refId) {
          setSelectedId(remaining[0]?.id || null);
        }
        toast({
          title: "Referee Removed",
          description: "Deleted from Reference Vault.",
        });
      }
    });
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border/60 pb-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-teal-500/10 border border-teal-500/20 flex items-center justify-center text-teal-400">
              <ShieldCheck size={20} />
            </div>
            <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
              Reference Check Manager &amp; Prep Vault
              <Badge variant="outline" className="text-xs bg-teal-500/10 text-teal-400 border-teal-500/25">
                Phase 30
              </Badge>
            </h1>
          </div>
          <p className="text-sm text-muted-foreground">
            Ace late-stage reference checks &amp; backchannels: manage consent, send 1-page Referee Prep Briefs, and align on growth-area framing.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Badge variant="secondary" className="px-3 py-1.5 font-mono text-xs flex items-center gap-1.5">
            <Zap size={13} className="text-amber-500" />
            <span>{creditBalance} Credits</span>
          </Badge>

          <Button
            variant="outline"
            size="sm"
            onClick={handleSeedSamples}
            disabled={isPending}
            className="gap-1.5 text-xs h-9"
          >
            <Sparkles size={14} className="text-teal-400" />
            Load Sample Referees
          </Button>

          <Button
            size="sm"
            onClick={() => setAddOpen(true)}
            className="gap-1.5 bg-teal-600 hover:bg-teal-700 text-white text-xs h-9"
          >
            <UserPlus size={14} />
            Add Referee
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="bg-card/60 border-border/80">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Saved Referees</p>
              <p className="text-2xl font-bold mt-1">{stats.total}</p>
            </div>
            <div className="h-10 w-10 rounded-lg bg-teal-500/10 text-teal-400 flex items-center justify-center">
              <ShieldCheck size={18} />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card/60 border-border/80">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Confirmed Ready</p>
              <p className="text-2xl font-bold mt-1 text-indigo-400">{stats.confirmed}</p>
            </div>
            <div className="h-10 w-10 rounded-lg bg-indigo-500/10 text-indigo-400 flex items-center justify-center">
              <CheckCircle2 size={18} />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card/60 border-border/80">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Briefs Dispatched</p>
              <p className="text-2xl font-bold mt-1 text-amber-400">{stats.briefSent}</p>
            </div>
            <div className="h-10 w-10 rounded-lg bg-amber-500/10 text-amber-400 flex items-center justify-center">
              <FileText size={18} />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card/60 border-border/80">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Checks Completed</p>
              <p className="text-2xl font-bold mt-1 text-emerald-400">{stats.completed}</p>
            </div>
            <div className="h-10 w-10 rounded-lg bg-emerald-500/10 text-emerald-400 flex items-center justify-center">
              <Award size={18} />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Split Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN: Referee Roster */}
        <div className="lg:col-span-5 space-y-4">
          <Card className="border-border/80">
            <CardHeader className="pb-3 space-y-3">
              <div className="relative">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search referee name, company, or role..."
                  className="pl-8 h-9 text-xs"
                />
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                <button
                  onClick={() => setStatusFilter("ALL")}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-medium whitespace-nowrap ${
                    statusFilter === "ALL"
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted/60 text-muted-foreground hover:bg-muted"
                  }`}
                >
                  All ({references.length})
                </button>
                {REFERENCE_STATUSES.map((st) => (
                  <button
                    key={st.value}
                    onClick={() => setStatusFilter(st.value)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-medium whitespace-nowrap ${
                      statusFilter === st.value
                        ? "bg-primary text-primary-foreground"
                        : "bg-muted/60 text-muted-foreground hover:bg-muted"
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            </CardHeader>

            <CardContent className="space-y-2.5 pt-0 max-h-[640px] overflow-y-auto">
              {filteredRefs.length === 0 ? (
                <div className="text-center py-10 space-y-3 border border-dashed border-border/80 rounded-xl bg-muted/10 px-4">
                  <ShieldCheck size={28} className="mx-auto text-muted-foreground/60" />
                  <div className="space-y-1">
                    <p className="text-sm font-medium">No Referees Added Yet</p>
                    <p className="text-xs text-muted-foreground">
                      Save 2–3 managers or tech leads, or load sample referees to preview calibrated prep briefs.
                    </p>
                  </div>
                  <div className="flex items-center justify-center gap-2 pt-1">
                    <Button size="sm" variant="outline" className="text-xs h-8" onClick={handleSeedSamples}>
                      Load Samples
                    </Button>
                    <Button size="sm" className="text-xs h-8 bg-teal-600 hover:bg-teal-700 text-white" onClick={() => setAddOpen(true)}>
                      Add Referee
                    </Button>
                  </div>
                </div>
              ) : (
                filteredRefs.map((refItem) => {
                  const isSelected = refItem.id === selectedRef?.id;
                  const meta = getStatusMeta(refItem.status);

                  return (
                    <div
                      key={refItem.id}
                      onClick={() => setSelectedId(refItem.id)}
                      className={`p-3.5 rounded-xl border transition-all cursor-pointer space-y-2 ${
                        isSelected
                          ? "border-teal-500/50 bg-teal-500/5 shadow-sm"
                          : "border-border/60 bg-card/40 hover:bg-muted/40"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="font-semibold text-sm truncate">{refItem.name}</h3>
                          <p className="text-xs text-muted-foreground truncate">
                            {refItem.role} • <span className="text-foreground font-medium">{refItem.company}</span>
                          </p>
                        </div>

                        <Badge variant="outline" className={`text-[10px] shrink-0 ${meta.badgeClass}`}>
                          {meta.label}
                        </Badge>
                      </div>

                      <div className="flex items-center justify-between text-[11px] text-muted-foreground pt-1">
                        <span className="px-2 py-0.5 rounded bg-muted/60 font-medium">
                          {getRelLabel(refItem.relationship)}
                        </span>

                        {refItem.prepAssets && (
                          <span className="text-teal-400 flex items-center gap-1 font-medium">
                            <CheckCircle2 size={11} /> Prep Brief Ready
                          </span>
                        )}
                      </div>

                      {refItem.workedTogetherAt && (
                        <div className="text-[11px] text-muted-foreground truncate">
                          Worked together @ {refItem.workedTogetherAt}
                          {refItem.workedTogetherYears ? ` (${refItem.workedTogetherYears})` : ""}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>
        </div>

        {/* RIGHT COLUMN: Prep Brief & Calibration Studio */}
        <div className="lg:col-span-7">
          {!selectedRef ? (
            <Card className="border-dashed border-border/80 bg-muted/10">
              <CardContent className="py-20 text-center space-y-4">
                <div className="h-14 w-14 rounded-2xl bg-teal-500/10 border border-teal-500/20 flex items-center justify-center text-teal-400 mx-auto">
                  <ShieldCheck size={26} />
                </div>
                <div className="max-w-md mx-auto space-y-1.5">
                  <h2 className="text-lg font-semibold">Prepare Your Reference Bench Early</h2>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Great references aren&apos;t improvised when an offer hangs in the balance. Request consent cleanly, equip your managers with a 1-page Prep Brief of quantified metrics, and align on growth framing.
                  </p>
                </div>
                <div className="flex items-center justify-center gap-3 pt-2">
                  <Button variant="outline" size="sm" onClick={handleSeedSamples} disabled={isPending}>
                    Load Sample Referees
                  </Button>
                  <Button size="sm" className="bg-teal-600 hover:bg-teal-700 text-white" onClick={() => setAddOpen(true)}>
                    <UserPlus size={14} className="mr-1.5" /> Add Referee
                  </Button>
                </div>
              </CardContent>
            </Card>
          ) : (
            <Card className="border-border/80 shadow-md">
              <CardHeader className="border-b border-border/60 pb-4 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="text-xl font-bold">{selectedRef.name}</h2>
                      <Badge variant="secondary" className="text-xs">
                        {getRelLabel(selectedRef.relationship)}
                      </Badge>
                    </div>
                    <p className="text-sm text-muted-foreground flex items-center gap-1.5 flex-wrap">
                      <Building2 size={14} className="text-teal-400" />
                      <span className="font-medium text-foreground">{selectedRef.company}</span>
                      <span>•</span>
                      <span>{selectedRef.role}</span>
                    </p>
                    <div className="flex items-center gap-3 pt-1 flex-wrap text-xs">
                      {selectedRef.email && (
                        <span className="text-muted-foreground flex items-center gap-1">
                          <Mail size={12} /> {selectedRef.email}
                        </span>
                      )}
                      {selectedRef.phone && (
                        <span className="text-muted-foreground flex items-center gap-1">
                          <Phone size={12} /> {selectedRef.phone}
                        </span>
                      )}
                      {selectedRef.linkedinUrl && (
                        <a
                          href={selectedRef.linkedinUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-blue-400 hover:underline flex items-center gap-1"
                        >
                          <Link2 size={12} /> LinkedIn <ExternalLink size={11} />
                        </a>
                      )}
                      {selectedRef.applicationId && (
                        <Link
                          href={`/applications/${selectedRef.applicationId}`}
                          className="text-indigo-400 hover:underline flex items-center gap-1"
                        >
                          <Briefcase size={12} /> Linked: {selectedRef.applicationCompany}
                        </Link>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <select
                      value={selectedRef.status}
                      onChange={(e) => handleStatusChange(e.target.value)}
                      disabled={isPending}
                      className="h-9 rounded-md border border-input bg-background px-3 text-xs font-medium"
                    >
                      {REFERENCE_STATUSES.map((s) => (
                        <option key={s.value} value={s.value}>
                          {s.label}
                        </option>
                      ))}
                    </select>

                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => handleDeleteReferee(selectedRef.id)}
                      className="h-9 w-9 text-muted-foreground hover:text-destructive"
                      title="Delete referee"
                    >
                      <Trash2 size={15} />
                    </Button>
                  </div>
                </div>

                {/* Target Role Context & Synthesize Action */}
                <div className="bg-muted/30 border border-border/50 rounded-xl p-3 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                  <div className="sm:col-span-4 space-y-1">
                    <label className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground block">
                      Target Company
                    </label>
                    <Input
                      value={targetCompanyInput}
                      onChange={(e) => setTargetCompanyInput(e.target.value)}
                      placeholder="e.g. Stripe"
                      className="h-8 text-xs bg-background"
                    />
                  </div>
                  <div className="sm:col-span-4 space-y-1">
                    <label className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground block">
                      Target Role
                    </label>
                    <Input
                      value={targetRoleInput}
                      onChange={(e) => setTargetRoleInput(e.target.value)}
                      placeholder="e.g. Staff Engineer"
                      className="h-8 text-xs bg-background"
                    />
                  </div>
                  <div className="sm:col-span-4">
                    <Button
                      onClick={handleGeneratePrepKit}
                      disabled={isPending}
                      size="sm"
                      className="w-full h-8 bg-teal-600 hover:bg-teal-700 text-white text-xs gap-1.5"
                    >
                      {isPending ? <Loader2 size={13} className="animate-spin" /> : <Sparkles size={13} />}
                      <span>{selectedRef.prepAssets ? "Regenerate Prep Kit" : "Build Prep Kit"} (1 Credit)</span>
                    </Button>
                  </div>
                </div>
              </CardHeader>

              <CardContent className="pt-5">
                {!selectedRef.prepAssets ? (
                  <div className="py-12 text-center space-y-4 border border-dashed border-border/80 rounded-xl bg-muted/10 px-6">
                    <Sparkles size={28} className="mx-auto text-teal-400" />
                    <div className="space-y-1 max-w-md mx-auto">
                      <h3 className="font-semibold text-base">Generate Calibration &amp; Prep Collateral</h3>
                      <p className="text-xs text-muted-foreground leading-relaxed">
                        Draft a polite consent ask, a scannable 1-page Prep Brief reminding{" "}
                        <strong>{selectedRef.name}</strong> of your exact shared metrics, predicted recruiter questions, and an honest growth-area framing.
                      </p>
                    </div>
                    <Button
                      onClick={handleGeneratePrepKit}
                      disabled={isPending}
                      className="bg-teal-600 hover:bg-teal-700 text-white gap-2 text-xs"
                    >
                      {isPending ? <Loader2 size={15} className="animate-spin" /> : <Sparkles size={15} />}
                      Build Referee Prep Kit (1 Credit)
                    </Button>
                  </div>
                ) : (
                  <Tabs defaultValue="brief" className="w-full">
                    <TabsList className="grid grid-cols-4 w-full bg-muted/60 p-1 rounded-xl">
                      <TabsTrigger value="brief" className="text-xs gap-1.5">
                        <FileText size={13} />
                        <span className="hidden sm:inline">1-Page Brief</span>
                        <span className="sm:hidden">Brief</span>
                      </TabsTrigger>
                      <TabsTrigger value="permission" className="text-xs gap-1.5">
                        <Mail size={13} />
                        <span className="hidden sm:inline">Permission Ask</span>
                        <span className="sm:hidden">Consent</span>
                      </TabsTrigger>
                      <TabsTrigger value="questions" className="text-xs gap-1.5">
                        <HelpCircle size={13} />
                        <span className="hidden sm:inline">Predicted Qs</span>
                        <span className="sm:hidden">Qs</span>
                      </TabsTrigger>
                      <TabsTrigger value="thanks" className="text-xs gap-1.5">
                        <Award size={13} />
                        <span className="hidden sm:inline">Thank-You</span>
                        <span className="sm:hidden">Thanks</span>
                      </TabsTrigger>
                    </TabsList>

                    {/* TAB 1: 1-PAGE REFEREE PREP BRIEF */}
                    <TabsContent value="brief" className="mt-4 space-y-4">
                      <div className="space-y-1.5">
                        <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                          Prep Brief Subject
                        </label>
                        <Input
                          value={briefSubject}
                          onChange={(e) => setBriefSubject(e.target.value)}
                          className="h-9 text-xs font-medium"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                            1-Page Cheat Sheet (Metrics, Projects &amp; Growth Alignment)
                          </label>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 text-xs gap-1 text-muted-foreground"
                            onClick={() => handleCopy("brief", `Subject: ${briefSubject}\n\n${briefBody}`, "1-Page Prep Brief")}
                          >
                            {copiedKey === "brief" ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
                            <span>{copiedKey === "brief" ? "Copied" : "Copy Brief"}</span>
                          </Button>
                        </div>
                        <Textarea
                          value={briefBody}
                          onChange={(e) => setBriefBody(e.target.value)}
                          rows={12}
                          className="font-mono text-xs leading-relaxed bg-background"
                        />
                      </div>

                      <div className="flex justify-end gap-2">
                        <Button
                          size="sm"
                          onClick={() => handleDispatchEmail("PREP_BRIEF", briefSubject, briefBody)}
                          disabled={isSendingEmail || !selectedRef.email}
                          className="bg-teal-600 hover:bg-teal-700 text-white text-xs gap-1.5"
                        >
                          {isSendingEmail ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
                          <span>{hasConnectedGmail ? "Send Prep Brief via Gmail" : "Mark Brief Sent"}</span>
                        </Button>
                      </div>
                    </TabsContent>

                    {/* TAB 2: PERMISSION ASK EMAIL */}
                    <TabsContent value="permission" className="mt-4 space-y-4">
                      <div className="space-y-1.5">
                        <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                          Consent Email Subject
                        </label>
                        <Input
                          value={permSubject}
                          onChange={(e) => setPermSubject(e.target.value)}
                          className="h-9 text-xs font-medium"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                            Consent &amp; Availability Message
                          </label>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 text-xs gap-1 text-muted-foreground"
                            onClick={() => handleCopy("perm", `Subject: ${permSubject}\n\n${permBody}`, "Consent email")}
                          >
                            {copiedKey === "perm" ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
                            <span>{copiedKey === "perm" ? "Copied" : "Copy Email"}</span>
                          </Button>
                        </div>
                        <Textarea
                          value={permBody}
                          onChange={(e) => setPermBody(e.target.value)}
                          rows={9}
                          className="font-mono text-xs leading-relaxed bg-background"
                        />
                      </div>

                      <div className="flex justify-end gap-2">
                        <Button
                          size="sm"
                          onClick={() => handleDispatchEmail("PERMISSION_ASK", permSubject, permBody)}
                          disabled={isSendingEmail || !selectedRef.email}
                          className="bg-blue-600 hover:bg-blue-700 text-white text-xs gap-1.5"
                        >
                          {isSendingEmail ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
                          <span>{hasConnectedGmail ? "Send Consent Ask via Gmail" : "Log Consent Asked"}</span>
                        </Button>
                      </div>
                    </TabsContent>

                    {/* TAB 3: PREDICTED CALL QUESTIONS & BACKCHANNEL TIPS */}
                    <TabsContent value="questions" className="mt-4 space-y-4">
                      <div className="space-y-3">
                        {selectedRef.prepAssets.predictedQuestions.map((pq, idx) => (
                          <Card key={idx} className="border-border/70 bg-card/60">
                            <CardHeader className="pb-2 pt-3.5">
                              <CardTitle className="text-sm font-semibold leading-snug flex items-start gap-2">
                                <Badge variant="outline" className="font-mono text-[10px] shrink-0 mt-0.5">
                                  Q{idx + 1}
                                </Badge>
                                <span>{pq.question}</span>
                              </CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-2 text-xs pt-0">
                              <div className="bg-muted/30 p-2.5 rounded-lg border border-border/40">
                                <span className="font-semibold text-muted-foreground uppercase text-[10px] block mb-0.5">
                                  What the Recruiter / HM Tests
                                </span>
                                <p className="text-foreground/90 leading-relaxed">{pq.whatEvaluatorTests}</p>
                              </div>
                              <div className="bg-teal-500/5 p-2.5 rounded-lg border border-teal-500/20">
                                <span className="font-semibold text-teal-400 uppercase text-[10px] block mb-0.5">
                                  Alignment Guidance
                                </span>
                                <p className="text-muted-foreground leading-relaxed">{pq.calibrationNote}</p>
                              </div>
                            </CardContent>
                          </Card>
                        ))}
                      </div>

                      <Separator />

                      <div className="bg-muted/20 border border-border/50 rounded-xl p-3.5 space-y-2">
                        <span className="text-xs font-semibold uppercase tracking-wider text-teal-400 flex items-center gap-1.5">
                          <ShieldCheck size={14} /> Backchannel &amp; Timing Rules
                        </span>
                        {selectedRef.prepAssets.backchannelTips.map((tip, i) => (
                          <div key={i} className="text-xs text-muted-foreground flex items-start gap-2">
                            <span className="text-teal-400 font-bold">•</span>
                            <span className="leading-relaxed">{tip}</span>
                          </div>
                        ))}
                      </div>
                    </TabsContent>

                    {/* TAB 4: THANK YOU NOTE */}
                    <TabsContent value="thanks" className="mt-4 space-y-4">
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                            Post-Call Appreciation Message
                          </label>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 text-xs gap-1 text-muted-foreground"
                            onClick={() => handleCopy("thanks", thankYouBody, "Thank-you note")}
                          >
                            {copiedKey === "thanks" ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
                            <span>{copiedKey === "thanks" ? "Copied" : "Copy Note"}</span>
                          </Button>
                        </div>
                        <Textarea
                          value={thankYouBody}
                          onChange={(e) => setThankYouBody(e.target.value)}
                          rows={6}
                          className="font-mono text-xs leading-relaxed bg-background"
                        />
                      </div>

                      <div className="flex justify-end">
                        <Button
                          size="sm"
                          onClick={() =>
                            handleDispatchEmail(
                              "THANK_YOU",
                              `Thank you for serving as a reference!`,
                              thankYouBody
                            )
                          }
                          disabled={isSendingEmail || !selectedRef.email}
                          className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs gap-1.5"
                        >
                          {isSendingEmail ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
                          <span>{hasConnectedGmail ? "Send Thank-You via Gmail" : "Copy / Log Thank-You"}</span>
                        </Button>
                      </div>
                    </TabsContent>
                  </Tabs>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      {/* ADD REFEREE DIALOG */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto bg-background border-border">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <UserPlus size={18} className="text-teal-400" /> Add Reference Contact
            </DialogTitle>
            <DialogDescription className="text-xs">
              Save a former manager, tech lead, or peer engineer and record shared project wins.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreateReferee} className="space-y-3.5 pt-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-semibold">Referee Name *</label>
                <Input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="e.g. Rachel Hoffman" required className="h-9 text-xs" />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold">Current Company *</label>
                <Input value={newCompany} onChange={(e) => setNewCompany(e.target.value)} placeholder="e.g. CloudScale Labs" required className="h-9 text-xs" />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-semibold">Current Role *</label>
                <Input value={newRole} onChange={(e) => setNewRole(e.target.value)} placeholder="e.g. VP Engineering" required className="h-9 text-xs" />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold">Relationship</label>
                <select
                  value={newRelationship}
                  onChange={(e) => setNewRelationship(e.target.value as RefereeRelationship)}
                  className="w-full h-9 rounded-md border border-input bg-background px-2.5 text-xs"
                >
                  {RELATIONSHIP_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-semibold">Worked Together At</label>
                <Input value={newWorkedAt} onChange={(e) => setNewWorkedAt(e.target.value)} placeholder="e.g. Acme Corp" className="h-9 text-xs" />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold">Duration / Years</label>
                <Input value={newYears} onChange={(e) => setNewYears(e.target.value)} placeholder="e.g. 2022–2024 (2 yrs)" className="h-9 text-xs" />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-semibold">Email</label>
                <Input type="email" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} placeholder="rachel@company.com" className="h-9 text-xs" />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold">Phone (Optional)</label>
                <Input value={newPhone} onChange={(e) => setNewPhone(e.target.value)} placeholder="+1 (415) 555-0100" className="h-9 text-xs" />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-semibold">LinkedIn URL</label>
                <Input value={newLinkedin} onChange={(e) => setNewLinkedin(e.target.value)} placeholder="https://linkedin.com/in/..." className="h-9 text-xs" />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold">Link Application (Optional)</label>
                <select
                  value={newAppId}
                  onChange={(e) => setNewAppId(e.target.value)}
                  className="w-full h-9 rounded-md border border-input bg-background px-2.5 text-xs"
                >
                  <option value="">-- General Vault --</option>
                  {applications.map((app) => (
                    <option key={app.id} value={app.id}>
                      {app.company} — {app.position}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold">Shared Projects &amp; Quantified Wins</label>
              <Textarea
                value={newProjects}
                onChange={(e) => setNewProjects(e.target.value)}
                rows={2}
                placeholder="e.g. Zero-downtime Postgres shard migration, reduced p99 API latency 55%..."
                className="text-xs"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold">Candidate Superpowers Observed</label>
              <Input
                value={newSuperpowers}
                onChange={(e) => setNewSuperpowers(e.target.value)}
                placeholder="e.g. Incident command calm, pragmatic design docs, mentoring juniors"
                className="h-9 text-xs"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setAddOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" size="sm" disabled={isPending} className="bg-teal-600 hover:bg-teal-700 text-white">
                {isPending ? <Loader2 size={14} className="animate-spin mr-1.5" /> : null}
                Save Referee
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <LowCreditsModal
        open={lowCreditsOpen}
        onOpenChange={setLowCreditsOpen}
        requiredCredits={1}
        currentBalance={creditBalance}
        actionName="Build Referee Prep Brief Kit"
      />
    </div>
  );
}
