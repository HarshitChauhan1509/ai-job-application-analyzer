"use client";

import React, { useState, useMemo, useTransition, useEffect } from "react";
import Link from "next/link";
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
  Users,
  UserPlus,
  Sparkles,
  Send,
  Mail,
  Copy,
  Check,
  CheckCircle2,
  Coffee,
  Star,
  Flame,
  Building2,
  Search,
  ExternalLink,
  Trash2,
  Loader2,
  Zap,
  MessageSquare,
  FileText,
  Briefcase,
  Award,
  Link2,
} from "lucide-react";
import {
  NetworkContactItem,
  NetworkApplicationOption,
  createNetworkContactAction,
  generateReferralAssetsAction,
  updateNetworkContactAction,
  sendReferralEmailAction,
  deleteNetworkContactAction,
  seedDemoNetworkContactsAction,
  getNetworkOverviewAction,
} from "@/app/actions/network";
import { RelationshipType } from "@/lib/ai/referral-generator";

interface NetworkClientProps {
  initialContacts: NetworkContactItem[];
  applications: NetworkApplicationOption[];
  initialCreditBalance: number;
  hasConnectedGmail: boolean;
  portfolioUrl: string | null;
  initialCompanyFilter?: string;
  initialApplicationId?: string;
}

const CONTACT_STATUSES = [
  { value: "IDENTIFIED", label: "Identified", badgeClass: "bg-slate-500/15 text-slate-400 border-slate-500/30" },
  { value: "OUTREACH_SENT", label: "Reached Out", badgeClass: "bg-blue-500/15 text-blue-400 border-blue-500/30" },
  { value: "COFFEE_CHAT", label: "Coffee Chat", badgeClass: "bg-amber-500/15 text-amber-400 border-amber-500/30" },
  { value: "REFERRED", label: "Referred", badgeClass: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30" },
  { value: "INACTIVE", label: "Inactive", badgeClass: "bg-muted text-muted-foreground border-border" },
];

const RELATIONSHIP_OPTIONS: { value: RelationshipType; label: string }[] = [
  { value: "COLLEAGUE", label: "Former Colleague" },
  { value: "ALUMNI", label: "School / Company Alumni" },
  { value: "OPEN_SOURCE", label: "Open-Source / GitHub Peer" },
  { value: "MUTUAL", label: "Mutual Connection" },
  { value: "RECRUITER", label: "Technical Recruiter" },
  { value: "FOUNDER", label: "Founder / Exec Lead" },
];

function getStatusMeta(status: string) {
  return CONTACT_STATUSES.find((s) => s.value === status) || CONTACT_STATUSES[0];
}

function getRelationshipLabel(rel: string) {
  return RELATIONSHIP_OPTIONS.find((r) => r.value === rel)?.label || rel;
}

export function NetworkClient({
  initialContacts,
  applications,
  initialCreditBalance,
  hasConnectedGmail,
  portfolioUrl,
  initialCompanyFilter,
  initialApplicationId,
}: NetworkClientProps) {
  const { toast } = useToast();
  const [isPending, startTransition] = useTransition();

  const [contacts, setContacts] = useState<NetworkContactItem[]>(initialContacts);
  const [selectedId, setSelectedId] = useState<string | null>(initialContacts[0]?.id || null);
  const [creditBalance, setCreditBalance] = useState<number>(initialCreditBalance);
  const [lowCreditsOpen, setLowCreditsOpen] = useState(false);

  // Filters
  const [searchQuery, setSearchQuery] = useState(initialCompanyFilter || "");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");

  // Add Contact Dialog State
  const [addOpen, setAddOpen] = useState(Boolean(initialApplicationId));
  const [newName, setNewName] = useState("");
  const [newRole, setNewRole] = useState("");
  const [newCompany, setNewCompany] = useState(initialCompanyFilter || "");
  const [newEmail, setNewEmail] = useState("");
  const [newLinkedin, setNewLinkedin] = useState("");
  const [newRelationship, setNewRelationship] = useState<RelationshipType>("COLLEAGUE");
  const [newWarmth, setNewWarmth] = useState<number>(4);
  const [newAppId, setNewAppId] = useState<string>(initialApplicationId || "");
  const [newNotes, setNewNotes] = useState("");

  // Active email editing state
  const [emailSubject, setEmailSubject] = useState("");
  const [emailBody, setEmailBody] = useState("");
  const [includeBlurbInSend, setIncludeBlurbInSend] = useState(true);
  const [customSynthesisContext, setCustomSynthesisContext] = useState("");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [isSendingEmail, setIsSendingEmail] = useState(false);

  const selectedContact = useMemo(
    () => contacts.find((c) => c.id === selectedId) || contacts[0] || null,
    [contacts, selectedId]
  );

  useEffect(() => {
    if (selectedContact?.generatedAssets) {
      setEmailSubject(selectedContact.generatedAssets.referralEmailSubject);
      setEmailBody(selectedContact.generatedAssets.referralEmailBody);
    } else {
      setEmailSubject("");
      setEmailBody("");
    }
    setCustomSynthesisContext(selectedContact?.notes || "");
  }, [selectedContact?.id, selectedContact?.generatedAssets]);

  const filteredContacts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return contacts.filter((c) => {
      if (statusFilter !== "ALL" && c.status !== statusFilter) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.company.toLowerCase().includes(q) ||
        c.role.toLowerCase().includes(q) ||
        (c.applicationRole || "").toLowerCase().includes(q)
      );
    });
  }, [contacts, searchQuery, statusFilter]);

  // Metrics
  const stats = useMemo(() => {
    return {
      total: contacts.length,
      reachedOut: contacts.filter((c) => c.status === "OUTREACH_SENT").length,
      coffeeChats: contacts.filter((c) => c.status === "COFFEE_CHAT").length,
      referred: contacts.filter((c) => c.status === "REFERRED").length,
    };
  }, [contacts]);

  const handleCopyText = (key: string, text: string, label: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
    toast({
      title: "Copied to Clipboard",
      description: `${label} ready to paste.`,
    });
  };

  const handleCreateContact = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newRole.trim() || !newCompany.trim()) {
      toast({
        title: "Missing Fields",
        description: "Name, role, and company are required.",
        variant: "destructive",
      });
      return;
    }

    startTransition(async () => {
      const res = await createNetworkContactAction({
        name: newName,
        role: newRole,
        company: newCompany,
        email: newEmail,
        linkedinUrl: newLinkedin,
        relationship: newRelationship,
        warmthScore: newWarmth,
        applicationId: newAppId || undefined,
        notes: newNotes,
      });

      if (!res.success || !res.contact) {
        toast({
          title: "Failed to Add Contact",
          description: res.error || "Could not create contact.",
          variant: "destructive",
        });
        return;
      }

      setContacts((prev) => [res.contact!, ...prev]);
      setSelectedId(res.contact.id);
      setAddOpen(false);
      setNewName("");
      setNewRole("");
      setNewEmail("");
      setNewLinkedin("");
      setNewNotes("");
      toast({
        title: "Contact Added",
        description: `${res.contact.name} (${res.contact.company}) saved to your warm CRM.`,
      });
    });
  };

  const handleSeedDemoContacts = () => {
    startTransition(async () => {
      const res = await seedDemoNetworkContactsAction();
      if (!res.success) {
        toast({
          title: "Seed Failed",
          description: res.error || "Unable to seed sample contacts.",
          variant: "destructive",
        });
        return;
      }

      const refreshed = await getNetworkOverviewAction();
      if (refreshed.success && refreshed.contacts) {
        setContacts(refreshed.contacts);
        if (refreshed.contacts.length > 0 && !selectedId) {
          setSelectedId(refreshed.contacts[0].id);
        }
      }

      toast({
        title: res.addedCount ? `Added ${res.addedCount} Sample Warm Contacts` : "Samples Already Present",
        description: "Explore Stripe, Linear, and Vercel referral blueprints right away.",
      });
    });
  };

  const handleGenerateAssets = () => {
    if (!selectedContact) return;
    if (creditBalance < 1) {
      setLowCreditsOpen(true);
      return;
    }

    startTransition(async () => {
      const res = await generateReferralAssetsAction(
        selectedContact.id,
        customSynthesisContext
      );

      if (!res.success || !res.assets) {
        if (res.error?.toLowerCase().includes("insufficient")) {
          setLowCreditsOpen(true);
        } else {
          toast({
            title: "Synthesis Failed",
            description: res.error || "Unable to generate referral outreach collateral.",
            variant: "destructive",
          });
        }
        return;
      }

      setContacts((prev) =>
        prev.map((c) =>
          c.id === selectedContact.id ? { ...c, generatedAssets: res.assets! } : c
        )
      );
      if (res.creditBalance !== undefined) setCreditBalance(res.creditBalance);

      toast({
        title: "Referral Pack Synthesized!",
        description: `Generated cold-warm pitch, forwardable blurb, LinkedIn note & coffee agenda.`,
      });
    });
  };

  const handleStatusChange = (nextStatus: string) => {
    if (!selectedContact) return;
    startTransition(async () => {
      const res = await updateNetworkContactAction({
        contactId: selectedContact.id,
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

      setContacts((prev) =>
        prev.map((c) => (c.id === selectedContact.id ? { ...c, status: nextStatus } : c))
      );

      toast({
        title: nextStatus === "REFERRED" ? "Referral Milestone Secured!" : "Contact Stage Updated",
        description:
          nextStatus === "REFERRED" && selectedContact.applicationId
            ? "Logged referral milestone directly onto your linked application timeline."
            : `Moved ${selectedContact.name} to ${getStatusMeta(nextStatus).label}.`,
      });
    });
  };

  const handleWarmthChange = (score: number) => {
    if (!selectedContact) return;
    startTransition(async () => {
      const res = await updateNetworkContactAction({
        contactId: selectedContact.id,
        warmthScore: score,
      });
      if (res.success) {
        setContacts((prev) =>
          prev.map((c) => (c.id === selectedContact.id ? { ...c, warmthScore: score } : c))
        );
      }
    });
  };

  const handleSendReferralEmail = async () => {
    if (!selectedContact) return;
    if (!selectedContact.email) {
      toast({
        title: "No Email Saved",
        description: "Copy the message below or add an email address to dispatch via Gmail.",
        variant: "destructive",
      });
      return;
    }

    setIsSendingEmail(true);
    try {
      const res = await sendReferralEmailAction({
        contactId: selectedContact.id,
        subject: emailSubject,
        body: emailBody,
        includeForwardableBlurb: includeBlurbInSend,
      });

      if (!res.success) {
        toast({
          title: "Dispatch Failed",
          description: res.error || "Failed to send outreach.",
          variant: "destructive",
        });
        return;
      }

      setContacts((prev) =>
        prev.map((c) =>
          c.id === selectedContact.id
            ? {
                ...c,
                status: c.status === "IDENTIFIED" ? "OUTREACH_SENT" : c.status,
                lastContactedAt: new Date().toISOString(),
              }
            : c
        )
      );

      toast({
        title: res.sentViaGmail ? "Referral Note Sent via Gmail!" : "Outreach Logged",
        description: res.sentViaGmail
          ? `Delivered directly to ${selectedContact.email}.`
          : "Updated contact stage to Reached Out. Copy text to send via your mail client.",
      });
    } finally {
      setIsSendingEmail(false);
    }
  };

  const handleDeleteContact = (contactId: string) => {
    startTransition(async () => {
      const res = await deleteNetworkContactAction(contactId);
      if (res.success) {
        const remaining = contacts.filter((c) => c.id !== contactId);
        setContacts(remaining);
        if (selectedId === contactId) {
          setSelectedId(remaining[0]?.id || null);
        }
        toast({
          title: "Contact Removed",
          description: "Deleted from warm referral CRM.",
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
            <div className="h-9 w-9 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-500">
              <Users size={20} />
            </div>
            <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
              Warm Networking &amp; Referral CRM
              <Badge variant="outline" className="text-xs bg-emerald-500/10 text-emerald-400 border-emerald-500/25">
                Phase 27
              </Badge>
            </h1>
          </div>
          <p className="text-sm text-muted-foreground">
            Bypass cold ATS black holes—manage alumni, ex-colleagues, and OSS peers with forwardable referral blurbs &amp; 15-min coffee chat agendas.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Badge variant="secondary" className="px-3 py-1.5 font-mono text-xs flex items-center gap-1.5">
            <Zap size={13} className="text-amber-500" />
            <span>{creditBalance} Credits</span>
          </Badge>

          <Link href="/network/auditor">
            <Button variant="outline" size="sm" className="gap-1.5 text-xs h-9 border-sky-500/30 hover:border-sky-500/60">
              <Send size={14} className="text-sky-400" />
              Stress-Test Drafts
            </Button>
          </Link>

          <Button
            variant="outline"
            size="sm"
            onClick={handleSeedDemoContacts}
            disabled={isPending}
            className="gap-1.5 text-xs h-9"
          >
            <Sparkles size={14} className="text-emerald-400" />
            Load Sample Warm Contacts
          </Button>

          <Button
            size="sm"
            onClick={() => setAddOpen(true)}
            className="gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs h-9"
          >
            <UserPlus size={14} />
            Add Warm Contact
          </Button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="bg-card/60 border-border/80">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Warm Network</p>
              <p className="text-2xl font-bold mt-1">{stats.total}</p>
            </div>
            <div className="h-10 w-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
              <Users size={18} />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card/60 border-border/80">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Outreach Sent</p>
              <p className="text-2xl font-bold mt-1 text-blue-400">{stats.reachedOut}</p>
            </div>
            <div className="h-10 w-10 rounded-lg bg-blue-500/10 text-blue-400 flex items-center justify-center">
              <Send size={18} />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card/60 border-border/80">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Coffee Chats</p>
              <p className="text-2xl font-bold mt-1 text-amber-400">{stats.coffeeChats}</p>
            </div>
            <div className="h-10 w-10 rounded-lg bg-amber-500/10 text-amber-400 flex items-center justify-center">
              <Coffee size={18} />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card/60 border-border/80">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Referrals Secured</p>
              <p className="text-2xl font-bold mt-1 text-emerald-400">{stats.referred}</p>
            </div>
            <div className="h-10 w-10 rounded-lg bg-emerald-500/10 text-emerald-400 flex items-center justify-center">
              <Award size={18} />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN: Filter & Contact Roster */}
        <div className="lg:col-span-5 space-y-4">
          <Card className="border-border/80">
            <CardHeader className="pb-3 space-y-3">
              <div className="relative">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search contact, company, or role..."
                  className="pl-8 h-9 text-xs"
                />
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                <button
                  onClick={() => setStatusFilter("ALL")}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-medium transition-colors whitespace-nowrap ${
                    statusFilter === "ALL"
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted/60 text-muted-foreground hover:bg-muted"
                  }`}
                >
                  All ({contacts.length})
                </button>
                {CONTACT_STATUSES.slice(0, 4).map((st) => (
                  <button
                    key={st.value}
                    onClick={() => setStatusFilter(st.value)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-medium transition-colors whitespace-nowrap ${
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

            <CardContent className="space-y-2.5 pt-0 max-h-[650px] overflow-y-auto">
              {filteredContacts.length === 0 ? (
                <div className="text-center py-10 space-y-3 border border-dashed border-border/80 rounded-xl bg-muted/10 px-4">
                  <Users size={28} className="mx-auto text-muted-foreground/60" />
                  <div className="space-y-1">
                    <p className="text-sm font-medium">No contacts found</p>
                    <p className="text-xs text-muted-foreground">
                      Add an internal champion or load sample Stripe, Linear, and Vercel contacts.
                    </p>
                  </div>
                  <div className="flex items-center justify-center gap-2 pt-1">
                    <Button size="sm" variant="outline" className="text-xs h-8" onClick={handleSeedDemoContacts}>
                      Load Samples
                    </Button>
                    <Button size="sm" className="text-xs h-8 bg-emerald-600 hover:bg-emerald-700 text-white" onClick={() => setAddOpen(true)}>
                      Add Contact
                    </Button>
                  </div>
                </div>
              ) : (
                filteredContacts.map((contact) => {
                  const isSelected = contact.id === selectedContact?.id;
                  const statusMeta = getStatusMeta(contact.status);

                  return (
                    <div
                      key={contact.id}
                      onClick={() => setSelectedId(contact.id)}
                      className={`p-3.5 rounded-xl border transition-all cursor-pointer space-y-2 ${
                        isSelected
                          ? "border-emerald-500/50 bg-emerald-500/5 shadow-sm"
                          : "border-border/60 bg-card/40 hover:bg-muted/40"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="font-semibold text-sm truncate flex items-center gap-1.5">
                            {contact.name}
                            {contact.warmthScore >= 4 && (
                              <Flame size={13} className="text-amber-500 shrink-0" />
                            )}
                          </h3>
                          <p className="text-xs text-muted-foreground truncate">
                            {contact.role} • <span className="text-foreground font-medium">{contact.company}</span>
                          </p>
                        </div>

                        <Badge variant="outline" className={`text-[10px] shrink-0 ${statusMeta.badgeClass}`}>
                          {statusMeta.label}
                        </Badge>
                      </div>

                      <div className="flex items-center justify-between text-[11px] text-muted-foreground pt-1">
                        <div className="flex items-center gap-2">
                          <span className="px-2 py-0.5 rounded bg-muted/60 font-medium">
                            {getRelationshipLabel(contact.relationship)}
                          </span>
                          <span className="flex items-center gap-0.5 text-amber-400">
                            {Array.from({ length: 5 }).map((_, i) => (
                              <Star
                                key={i}
                                size={10}
                                className={i < contact.warmthScore ? "fill-amber-400 text-amber-400" : "text-muted-foreground/30"}
                              />
                            ))}
                          </span>
                        </div>

                        {contact.generatedAssets && (
                          <span className="text-emerald-400 flex items-center gap-1 font-medium">
                            <CheckCircle2 size={11} /> Kit Ready
                          </span>
                        )}
                      </div>

                      {contact.applicationRole && (
                        <div className="pt-1 flex items-center gap-1.5 text-[11px] text-indigo-400 truncate">
                          <Briefcase size={11} className="shrink-0" />
                          <span className="truncate">Linked: {contact.applicationRole}</span>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>
        </div>

        {/* RIGHT COLUMN: Referral Studio & Collateral Workspace */}
        <div className="lg:col-span-7">
          {!selectedContact ? (
            <Card className="border-dashed border-border/80 bg-muted/10">
              <CardContent className="py-20 text-center space-y-4">
                <div className="h-14 w-14 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-500 mx-auto">
                  <Sparkles size={26} />
                </div>
                <div className="max-w-md mx-auto space-y-1.5">
                  <h2 className="text-lg font-semibold">Select or Add a Warm Connection</h2>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Build your internal advocate pipeline. CareerPilot generates relationship-calibrated referral emails, third-person forwardable blurbs, LinkedIn notes, and 15-minute coffee chat agendas.
                  </p>
                </div>
                <div className="flex items-center justify-center gap-3 pt-2">
                  <Button variant="outline" size="sm" onClick={handleSeedDemoContacts} disabled={isPending}>
                    Load Sample Warm Contacts
                  </Button>
                  <Button
                    size="sm"
                    className="bg-emerald-600 hover:bg-emerald-700 text-white"
                    onClick={() => setAddOpen(true)}
                  >
                    <UserPlus size={14} className="mr-1.5" /> Add Contact
                  </Button>
                </div>
              </CardContent>
            </Card>
          ) : (
            <Card className="border-border/80 shadow-md">
              {/* Contact Header */}
              <CardHeader className="border-b border-border/60 pb-4 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="text-xl font-bold">{selectedContact.name}</h2>
                      <Badge variant="secondary" className="text-xs">
                        {getRelationshipLabel(selectedContact.relationship)}
                      </Badge>
                    </div>
                    <p className="text-sm text-muted-foreground flex items-center gap-1.5 flex-wrap">
                      <Building2 size={14} className="text-emerald-400" />
                      <span className="font-medium text-foreground">{selectedContact.company}</span>
                      <span>•</span>
                      <span>{selectedContact.role}</span>
                    </p>
                    <div className="flex items-center gap-3 pt-1 flex-wrap text-xs">
                      {selectedContact.email && (
                        <span className="text-muted-foreground flex items-center gap-1">
                          <Mail size={12} /> {selectedContact.email}
                        </span>
                      )}
                      {selectedContact.linkedinUrl && (
                        <a
                          href={selectedContact.linkedinUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-blue-400 hover:underline flex items-center gap-1"
                        >
                          <Link2 size={12} /> LinkedIn Profile <ExternalLink size={11} />
                        </a>
                      )}
                      {selectedContact.applicationId && (
                        <Link
                          href={`/applications/${selectedContact.applicationId}`}
                          className="text-indigo-400 hover:underline flex items-center gap-1"
                        >
                          <Briefcase size={12} /> View Linked Application
                        </Link>
                      )}
                    </div>
                  </div>

                  {/* Delete + Stage Dropdown */}
                  <div className="flex items-center gap-2 shrink-0">
                    <select
                      value={selectedContact.status}
                      onChange={(e) => handleStatusChange(e.target.value)}
                      disabled={isPending}
                      className="h-9 rounded-md border border-input bg-background px-3 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                    >
                      {CONTACT_STATUSES.map((s) => (
                        <option key={s.value} value={s.value}>
                          Stage: {s.label}
                        </option>
                      ))}
                    </select>

                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => handleDeleteContact(selectedContact.id)}
                      className="h-9 w-9 text-muted-foreground hover:text-destructive"
                      title="Delete contact"
                    >
                      <Trash2 size={15} />
                    </Button>
                  </div>
                </div>

                {/* Warmth Rating & Context Box */}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-3 pt-1">
                  <div className="md:col-span-4 bg-muted/30 border border-border/50 rounded-lg p-3 flex flex-col justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Relationship Warmth
                    </span>
                    <div className="flex items-center gap-1.5 mt-1.5">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          onClick={() => handleWarmthChange(star)}
                          className="p-0.5 hover:scale-110 transition-transform"
                          title={`Set warmth ${star}/5`}
                        >
                          <Star
                            size={16}
                            className={
                              star <= selectedContact.warmthScore
                                ? "fill-amber-400 text-amber-400"
                                : "text-muted-foreground/30"
                            }
                          />
                        </button>
                      ))}
                      <span className="text-xs font-mono text-muted-foreground ml-1">
                        ({selectedContact.warmthScore}/5)
                      </span>
                    </div>
                  </div>

                  <div className="md:col-span-8 bg-muted/30 border border-border/50 rounded-lg p-3 flex items-center justify-between gap-3">
                    <div className="min-w-0 flex-1 space-y-1">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground block">
                        Shared Context / Hook for AI Pitch
                      </span>
                      <Input
                        value={customSynthesisContext}
                        onChange={(e) => setCustomSynthesisContext(e.target.value)}
                        placeholder="e.g. Worked together at Acme, met at React Conf, alumni class '20..."
                        className="h-8 text-xs bg-background"
                      />
                    </div>
                    <Button
                      onClick={handleGenerateAssets}
                      disabled={isPending}
                      size="sm"
                      className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs h-9 shrink-0 gap-1.5 self-end"
                    >
                      {isPending ? (
                        <>
                          <Loader2 size={14} className="animate-spin" />
                          <span>Synthesizing...</span>
                        </>
                      ) : (
                        <>
                          <Sparkles size={14} />
                          <span>
                            {selectedContact.generatedAssets ? "Regenerate Kit" : "Synthesize Kit"} (1 Credit)
                          </span>
                        </>
                      )}
                    </Button>
                  </div>
                </div>
              </CardHeader>

              <CardContent className="pt-5">
                {!selectedContact.generatedAssets ? (
                  <div className="py-12 text-center space-y-4 border border-dashed border-border/80 rounded-xl bg-muted/10 px-6">
                    <Sparkles size={28} className="mx-auto text-emerald-400" />
                    <div className="space-y-1 max-w-md mx-auto">
                      <h3 className="font-semibold text-base">
                        Generate Tailored Referral Collateral
                      </h3>
                      <p className="text-xs text-muted-foreground leading-relaxed">
                        Synthesize a calibrated outreach email, a 3-line forwardable blurb with your proof-of-work portfolio, a 300-character LinkedIn note, and a 15-minute coffee chat agenda for{" "}
                        <strong>{selectedContact.name}</strong>.
                      </p>
                    </div>
                    <Button
                      onClick={handleGenerateAssets}
                      disabled={isPending}
                      className="bg-emerald-600 hover:bg-emerald-700 text-white gap-2 text-xs"
                    >
                      {isPending ? (
                        <Loader2 size={15} className="animate-spin" />
                      ) : (
                        <Sparkles size={15} />
                      )}
                      Synthesize Referral Pack (1 Credit)
                    </Button>
                  </div>
                ) : (
                  <Tabs defaultValue="email" className="w-full">
                    <TabsList className="grid grid-cols-4 w-full bg-muted/60 p-1 rounded-xl">
                      <TabsTrigger value="email" className="text-xs gap-1.5">
                        <Mail size={13} />
                        <span className="hidden sm:inline">Referral Email</span>
                        <span className="sm:hidden">Email</span>
                      </TabsTrigger>
                      <TabsTrigger value="blurb" className="text-xs gap-1.5">
                        <FileText size={13} />
                        <span className="hidden sm:inline">Forwardable Blurb</span>
                        <span className="sm:hidden">Blurb</span>
                      </TabsTrigger>
                      <TabsTrigger value="linkedin" className="text-xs gap-1.5">
                        <MessageSquare size={13} />
                        <span className="hidden sm:inline">LinkedIn Note</span>
                        <span className="sm:hidden">LinkedIn</span>
                      </TabsTrigger>
                      <TabsTrigger value="coffee" className="text-xs gap-1.5">
                        <Coffee size={13} />
                        <span className="hidden sm:inline">Coffee Agenda</span>
                        <span className="sm:hidden">Agenda</span>
                      </TabsTrigger>
                    </TabsList>

                    {/* TAB 1: REFERRAL EMAIL & GMAIL DISPATCH */}
                    <TabsContent value="email" className="mt-4 space-y-4">
                      <div className="space-y-1.5">
                        <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                          Email Subject
                        </label>
                        <Input
                          value={emailSubject}
                          onChange={(e) => setEmailSubject(e.target.value)}
                          className="h-9 text-xs font-medium"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                            Message Body
                          </label>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 text-xs gap-1 text-muted-foreground"
                            onClick={() =>
                              handleCopyText(
                                "email",
                                `Subject: ${emailSubject}\n\n${emailBody}`,
                                "Referral email"
                              )
                            }
                          >
                            {copiedKey === "email" ? (
                              <Check size={12} className="text-emerald-400" />
                            ) : (
                              <Copy size={12} />
                            )}
                            <span>{copiedKey === "email" ? "Copied" : "Copy Email"}</span>
                          </Button>
                        </div>
                        <Textarea
                          value={emailBody}
                          onChange={(e) => setEmailBody(e.target.value)}
                          rows={9}
                          className="font-mono text-xs leading-relaxed bg-background"
                        />
                      </div>

                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                        <label className="flex items-center gap-2 text-xs text-muted-foreground cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={includeBlurbInSend}
                            onChange={(e) => setIncludeBlurbInSend(e.target.checked)}
                            className="rounded border-input h-4 w-4 text-emerald-600"
                          />
                          <span>Append Forwardable Summary automatically on send</span>
                        </label>

                        <div className="flex items-center gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            className="text-xs gap-1.5"
                            onClick={() =>
                              handleCopyText(
                                "nudge",
                                selectedContact.generatedAssets!.followUpNudge,
                                "5-Day Follow-Up Nudge"
                              )
                            }
                          >
                            <Copy size={13} />
                            Copy 5-Day Nudge
                          </Button>

                          <Button
                            size="sm"
                            onClick={handleSendReferralEmail}
                            disabled={isSendingEmail || !selectedContact.email}
                            className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs gap-1.5"
                          >
                            {isSendingEmail ? (
                              <Loader2 size={14} className="animate-spin" />
                            ) : (
                              <Send size={14} />
                            )}
                            <span>
                              {hasConnectedGmail ? "Send via Gmail" : "Log Outreach Sent"}
                            </span>
                          </Button>
                        </div>
                      </div>
                    </TabsContent>

                    {/* TAB 2: FORWARDABLE THIRD-PERSON BLURB */}
                    <TabsContent value="blurb" className="mt-4 space-y-4">
                      <div className="bg-emerald-500/5 border border-emerald-500/20 rounded-xl p-4 space-y-2">
                        <div className="flex items-center justify-between">
                          <h4 className="text-sm font-semibold text-emerald-400 flex items-center gap-1.5">
                            <Sparkles size={15} /> Zero-Friction Forwardable Blurb
                          </h4>
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-7 text-xs gap-1 border-emerald-500/30"
                            onClick={() =>
                              handleCopyText(
                                "blurb",
                                selectedContact.generatedAssets!.forwardableBlurb,
                                "Forwardable blurb"
                              )
                            }
                          >
                            {copiedKey === "blurb" ? (
                              <Check size={12} className="text-emerald-400" />
                            ) : (
                              <Copy size={12} />
                            )}
                            <span>{copiedKey === "blurb" ? "Copied" : "Copy Blurb"}</span>
                          </Button>
                        </div>
                        <p className="text-xs text-muted-foreground">
                          Referrers are busy. Give them a crisp, third-person summary with metrics and your portfolio link so they can copy-paste straight into Greenhouse, Lever, or Ashby in 10 seconds.
                        </p>
                      </div>

                      <div className="p-4 rounded-xl border border-border bg-muted/30 text-sm leading-relaxed">
                        {selectedContact.generatedAssets.forwardableBlurb}
                      </div>

                      {portfolioUrl && (
                        <div className="flex items-center justify-between text-xs text-muted-foreground bg-muted/20 px-3 py-2 rounded-lg border border-border/50">
                          <span>Active Proof-of-Work Link: <code className="text-foreground">{portfolioUrl}</code></span>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-6 text-xs"
                            onClick={() => handleCopyText("portfolio", portfolioUrl, "Portfolio URL")}
                          >
                            Copy URL
                          </Button>
                        </div>
                      )}
                    </TabsContent>

                    {/* TAB 3: LINKEDIN 300-CHAR CONNECTION NOTE */}
                    <TabsContent value="linkedin" className="mt-4 space-y-4">
                      <div className="bg-blue-500/5 border border-blue-500/20 rounded-xl p-4 flex items-center justify-between gap-3">
                        <div className="space-y-1">
                          <h4 className="text-sm font-semibold text-blue-400">
                            LinkedIn Connection Request (Under 300-Char Limit)
                          </h4>
                          <p className="text-xs text-muted-foreground">
                            Length:{" "}
                            <span className="font-mono font-semibold text-foreground">
                              {selectedContact.generatedAssets.linkedinConnectionNote.length} / 300 chars
                            </span>
                          </p>
                        </div>

                        <Button
                          variant="outline"
                          size="sm"
                          className="h-8 text-xs gap-1.5 border-blue-500/30 text-blue-400"
                          onClick={() =>
                            handleCopyText(
                              "linkedin",
                              selectedContact.generatedAssets!.linkedinConnectionNote,
                              "LinkedIn connection note"
                            )
                          }
                        >
                          {copiedKey === "linkedin" ? (
                            <Check size={13} className="text-emerald-400" />
                          ) : (
                            <Copy size={13} />
                          )}
                          <span>{copiedKey === "linkedin" ? "Copied" : "Copy Note"}</span>
                        </Button>
                      </div>

                      <div className="p-4 rounded-xl border border-border bg-background font-mono text-xs leading-relaxed">
                        {selectedContact.generatedAssets.linkedinConnectionNote}
                      </div>

                      <Separator />

                      <div className="space-y-2">
                        <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                          5-Day Polite Follow-Up Bump
                        </span>
                        <div className="p-3.5 rounded-xl border border-border/60 bg-muted/20 text-xs leading-relaxed flex items-start justify-between gap-3">
                          <span>{selectedContact.generatedAssets.followUpNudge}</span>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 shrink-0 text-xs"
                            onClick={() =>
                              handleCopyText(
                                "followup",
                                selectedContact.generatedAssets!.followUpNudge,
                                "Follow-up bump"
                              )
                            }
                          >
                            Copy
                          </Button>
                        </div>
                      </div>
                    </TabsContent>

                    {/* TAB 4: 15-MIN COFFEE CHAT AGENDA */}
                    <TabsContent value="coffee" className="mt-4 space-y-4">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <Card className="border-border/60 bg-muted/20">
                          <CardHeader className="pb-2 pt-4">
                            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                              <Coffee size={14} /> 15-Min Call Flow
                            </CardTitle>
                          </CardHeader>
                          <CardContent className="space-y-3 text-xs">
                            <div>
                              <span className="font-semibold text-foreground block">1. Warm Opener (2m)</span>
                              <p className="text-muted-foreground mt-0.5 leading-relaxed">
                                {selectedContact.generatedAssets.coffeeChatAgenda.opener}
                              </p>
                            </div>
                            <Separator className="bg-border/50" />
                            <div>
                              <span className="font-semibold text-foreground block">3. Tactful Closing Ask (2m)</span>
                              <p className="text-muted-foreground mt-0.5 leading-relaxed">
                                {selectedContact.generatedAssets.coffeeChatAgenda.closingAsk}
                              </p>
                            </div>
                          </CardContent>
                        </Card>

                        <Card className="border-border/60 bg-muted/20">
                          <CardHeader className="pb-2 pt-4">
                            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
                              <Sparkles size={14} /> Relationship Tactics
                            </CardTitle>
                          </CardHeader>
                          <CardContent className="space-y-2 text-xs">
                            {selectedContact.generatedAssets.warmthStrategyTips.map((tip, idx) => (
                              <div key={idx} className="flex items-start gap-2">
                                <span className="text-emerald-400 font-bold">•</span>
                                <span className="text-muted-foreground leading-relaxed">{tip}</span>
                              </div>
                            ))}
                          </CardContent>
                        </Card>
                      </div>

                      <div className="space-y-2.5">
                        <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                          2. High-Signal Questions to Ask (10m)
                        </span>
                        <div className="space-y-2">
                          {selectedContact.generatedAssets.coffeeChatAgenda.keyQuestions.map((q, i) => (
                            <div
                              key={i}
                              className="p-3 rounded-xl border border-border/70 bg-card flex items-start justify-between gap-3 text-xs"
                            >
                              <div className="flex items-start gap-2.5">
                                <Badge variant="outline" className="font-mono text-[10px] shrink-0">
                                  Q{i + 1}
                                </Badge>
                                <span className="leading-relaxed text-foreground">{q}</span>
                              </div>
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-7 px-2 text-xs shrink-0"
                                onClick={() => handleCopyText(`q-${i}`, q, `Question ${i + 1}`)}
                              >
                                {copiedKey === `q-${i}` ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
                              </Button>
                            </div>
                          ))}
                        </div>
                      </div>
                    </TabsContent>
                  </Tabs>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      {/* ADD CONTACT DIALOG */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="max-w-lg bg-background border-border">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <UserPlus size={18} className="text-emerald-500" /> Add Warm Contact or Referrer
            </DialogTitle>
            <DialogDescription className="text-xs">
              Save an internal engineer, alumni, or recruiter and link them to an active application.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreateContact} className="space-y-4 pt-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-semibold">Full Name *</label>
                <Input
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g. Sarah Jenkins"
                  required
                  className="h-9 text-xs"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold">Company *</label>
                <Input
                  value={newCompany}
                  onChange={(e) => setNewCompany(e.target.value)}
                  placeholder="e.g. Stripe"
                  required
                  className="h-9 text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-semibold">Contact Role / Title *</label>
                <Input
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value)}
                  placeholder="e.g. Staff Engineer"
                  required
                  className="h-9 text-xs"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold">Relationship Tie</label>
                <select
                  value={newRelationship}
                  onChange={(e) => setNewRelationship(e.target.value as RelationshipType)}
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
                <label className="text-xs font-semibold">Email (Optional)</label>
                <Input
                  type="email"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="sarah@company.com"
                  className="h-9 text-xs"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold">LinkedIn URL (Optional)</label>
                <Input
                  value={newLinkedin}
                  onChange={(e) => setNewLinkedin(e.target.value)}
                  placeholder="https://linkedin.com/in/..."
                  className="h-9 text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-semibold">Link to Application (Optional)</label>
                <select
                  value={newAppId}
                  onChange={(e) => setNewAppId(e.target.value)}
                  className="w-full h-9 rounded-md border border-input bg-background px-2.5 text-xs"
                >
                  <option value="">-- No linked application --</option>
                  {applications.map((app) => (
                    <option key={app.id} value={app.id}>
                      {app.company} — {app.position}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold">Warmth Rating ({newWarmth}/5)</label>
                <div className="flex items-center gap-1.5 h-9 px-2 border border-input rounded-md">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setNewWarmth(s)}
                      className="p-0.5"
                    >
                      <Star
                        size={16}
                        className={s <= newWarmth ? "fill-amber-400 text-amber-400" : "text-muted-foreground/30"}
                      />
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold">Shared Context / Notes</label>
              <Textarea
                value={newNotes}
                onChange={(e) => setNewNotes(e.target.value)}
                rows={3}
                placeholder="How do you know them? Shared ex-company, alumni club, GitHub PR, or mutual friend..."
                className="text-xs"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setAddOpen(false)}>
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={isPending}
                className="bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                {isPending ? <Loader2 size={14} className="animate-spin mr-1.5" /> : null}
                Save Contact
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
        actionName="Synthesize Referral Outreach Kit"
      />
    </div>
  );
}
