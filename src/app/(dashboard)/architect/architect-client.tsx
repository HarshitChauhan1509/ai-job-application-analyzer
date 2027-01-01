"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import {
  Cpu,
  Layers,
  Sparkles,
  Copy,
  Check,
  Code2,
  Database,
  FileCode,
  ShieldAlert,
  Award,
  BookOpen,
  ArrowRight,
  ExternalLink,
  Loader2,
  Trash2,
  Plus,
  RefreshCw,
  Terminal,
  CheckCircle2,
  AlertTriangle,
  FileText,
  Boxes,
  Calculator,
  FileCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { LowCreditsModal } from "@/components/credits/low-credits-modal";
import {
  generateTechnicalStrategyAction,
  deleteTechnicalAssignmentAction,
} from "@/app/actions/architect";
import {
  ArchitectStrategyResult,
  ARCHITECT_PRESETS,
  AssignmentPreset,
} from "@/lib/ai/architect-generator";

interface ArchitectClientProps {
  initialAssignments: any[];
  initialCreditBalance: number;
  initialCompany?: string;
  initialRole?: string;
  initialPrompt?: string;
}

export function ArchitectClient({
  initialAssignments,
  initialCreditBalance,
  initialCompany,
  initialRole,
  initialPrompt,
}: ArchitectClientProps) {
  const { toast } = useToast();
  const [assignments, setAssignments] = useState<any[]>(initialAssignments);
  const [creditBalance, setCreditBalance] = useState<number>(initialCreditBalance);

  // Active assignment state - if arriving with a company prefilled, focus the new form
  const [selectedAssignmentId, setSelectedAssignmentId] = useState<string | null>(
    initialCompany ? null : (initialAssignments[0]?.id || null)
  );

  const activeAssignment = assignments.find((a) => a.id === selectedAssignmentId);
  const [activeStrategy, setActiveStrategy] = useState<ArchitectStrategyResult | null>(() => {
    if (initialCompany) return null;
    if (initialAssignments[0]?.strategy) {
      try {
        return JSON.parse(initialAssignments[0].strategy);
      } catch {}
    }
    return null;
  });

  // Form input state
  const [title, setTitle] = useState(
    initialCompany ? `${initialCompany} Technical Take-Home` : ""
  );
  const [company, setCompany] = useState(initialCompany || "");
  const [role, setRole] = useState(initialRole || "Senior Software Engineer");
  const [techStack, setTechStack] = useState("TypeScript, Next.js, Node.js, PostgreSQL, Redis");
  const [prompt, setPrompt] = useState(initialPrompt || "");

  const [isGenerating, startGenerateTransition] = useTransition();
  const [isDeleting, startDeleteTransition] = useTransition();
  const [lowCreditsOpen, setLowCreditsOpen] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const handleCopy = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    toast({
      title: "Copied to Clipboard",
      description: "Ready to paste into your codebase or presentation.",
    });
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const handleLoadPreset = (preset: AssignmentPreset) => {
    setTitle(preset.title);
    setCompany(preset.company);
    setRole(preset.role);
    setTechStack(preset.techStack);
    setPrompt(preset.prompt);
    toast({
      title: `Loaded ${preset.company} Preset! ⚡`,
      description: `Loaded "${preset.title}". Click Generate to synthesize the architectural blueprint.`,
    });
  };

  const handleGenerate = () => {
    if (!title.trim() || !prompt.trim()) {
      toast({
        variant: "destructive",
        title: "Missing Required Fields",
        description: "Please provide a problem title and assignment prompt.",
      });
      return;
    }

    startGenerateTransition(async () => {
      const res = await generateTechnicalStrategyAction({
        title,
        company: company || "Target Company",
        role,
        techStack,
        prompt,
      });

      if (res.success && res.strategy && res.assignment) {
        setActiveStrategy(res.strategy);
        setSelectedAssignmentId(res.assignment.id);
        setAssignments((prev) => [res.assignment, ...prev.filter((a) => a.id !== res.assignment.id)]);
        if (res.remainingCredits !== undefined) {
          setCreditBalance(res.remainingCredits);
        }
        toast({
          title: "Architecture Blueprint Synthesized! 🚀",
          description: "System topology, data models, API contracts, and README generated.",
        });
      } else if (res.lowCredits) {
        setLowCreditsOpen(true);
      } else {
        toast({
          variant: "destructive",
          title: "Generation Failed",
          description: res.error || "Failed to generate architecture strategy.",
        });
      }
    });
  };

  const handleSelectAssignment = (item: any) => {
    setSelectedAssignmentId(item.id);
    if (item.strategy) {
      try {
        setActiveStrategy(JSON.parse(item.strategy));
      } catch {
        setActiveStrategy(null);
      }
    }
  };

  const handleDelete = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    startDeleteTransition(async () => {
      const res = await deleteTechnicalAssignmentAction(id);
      if (res.success) {
        setAssignments((prev) => prev.filter((a) => a.id !== id));
        if (selectedAssignmentId === id) {
          setSelectedAssignmentId(null);
          setActiveStrategy(null);
        }
        toast({
          title: "Assignment Removed",
          description: "Technical assignment breakdown deleted.",
        });
      }
    });
  };

  return (
    <div className="space-y-8 max-w-7xl mx-auto pb-16">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">AI System Architect & Take-Home Studio</h1>
            <Badge variant="outline" className="text-xs bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border-indigo-500/20">
              Staff-Level
            </Badge>
          </div>
          <p className="text-muted-foreground mt-1 text-sm sm:text-base">
            Deconstruct engineering take-homes and system design interview prompts into production-grade topologies, data models, and submission READMEs.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Badge variant="secondary" className="text-xs font-mono py-1.5 px-3">
            Balance: <strong className="ml-1 text-foreground">{creditBalance}</strong> credits
          </Badge>
          <Link href="/architect/estimator">
            <Button variant="outline" size="sm" className="gap-2 text-xs border-indigo-500/30 hover:border-indigo-500/60">
              <Calculator className="h-4 w-4 text-indigo-400" />
              Capacity Estimator
            </Button>
          </Link>
          <Link href="/architect/rfc-critic">
            <Button variant="outline" size="sm" className="gap-2 text-xs border-indigo-500/30 hover:border-indigo-500/60">
              <FileCheck className="h-4 w-4 text-indigo-400" />
              Staff RFC Critic
            </Button>
          </Link>
          <Link href="/coach/questions">
            <Button variant="outline" size="sm" className="gap-2 text-xs">
              <BookOpen className="h-4 w-4" />
              Question Bank
            </Button>
          </Link>
        </div>
      </div>

      {/* Preset Pill Row */}
      <div className="space-y-2">
        <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
          <Sparkles className="h-3.5 w-3.5 text-primary" />
          Load Real Company Take-Home Presets:
        </span>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {ARCHITECT_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => handleLoadPreset(preset)}
              className="p-3 rounded-xl border border-border/70 hover:border-primary/50 bg-card hover:bg-muted/30 transition-all text-left flex flex-col justify-between group shadow-2xs"
            >
              <div>
                <div className="flex items-center justify-between gap-1 mb-1">
                  <span className="text-xs font-bold text-foreground group-hover:text-primary transition-colors">
                    {preset.company}
                  </span>
                  <Badge variant="outline" className="text-[10px] py-0 px-1.5">
                    {preset.difficulty}
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground line-clamp-1 font-medium">{preset.title}</p>
              </div>
              <span className="text-[10px] text-primary/80 mt-2 font-mono flex items-center gap-1">
                Load Prompt <ArrowRight className="h-2.5 w-2.5" />
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Main Grid: Input Form vs Output Studio */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Column: Form & History (4 cols) */}
        <div className="lg:col-span-4 space-y-6">
          {/* Ingestion Card */}
          <Card className="border shadow-xs">
            <CardHeader className="pb-3 border-b">
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <Boxes className="h-4 w-4 text-primary" />
                Assignment Input
              </CardTitle>
              <CardDescription className="text-xs">
                Paste your take-home project prompt or system design scenario.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3.5 pt-4">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-muted-foreground">Problem Title *</label>
                <Input
                  placeholder="e.g. Distributed Webhook Engine"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="text-xs sm:text-sm font-medium"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-muted-foreground">Target Company</label>
                  <Input
                    placeholder="e.g. Stripe, Linear"
                    value={company}
                    onChange={(e) => setCompany(e.target.value)}
                    className="text-xs sm:text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-muted-foreground">Target Role</label>
                  <Input
                    placeholder="e.g. Backend Lead"
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                    className="text-xs sm:text-sm"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-muted-foreground">Tech Stack Preference</label>
                <Input
                  placeholder="e.g. TypeScript, Node.js, PostgreSQL, Redis"
                  value={techStack}
                  onChange={(e) => setTechStack(e.target.value)}
                  className="text-xs sm:text-sm font-mono"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-muted-foreground">Assignment Prompt / Requirements *</label>
                <Textarea
                  placeholder="Paste prompt, API requirements, constraints, or SLA targets here..."
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  rows={6}
                  className="text-xs leading-relaxed font-mono"
                />
              </div>

              <Button
                onClick={handleGenerate}
                disabled={isGenerating || !title || !prompt}
                className="w-full gap-2 text-xs shadow-sm"
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Deconstructing System Architecture...
                  </>
                ) : (
                  <>
                    <Cpu className="h-4 w-4" />
                    Synthesize Blueprint (2 Credits)
                  </>
                )}
              </Button>
            </CardContent>
          </Card>

          {/* Saved Breakdowns List */}
          {assignments.length > 0 && (
            <Card className="border shadow-xs">
              <CardHeader className="pb-3 border-b">
                <CardTitle className="text-sm font-semibold flex items-center justify-between">
                  <span>Saved Architectures ({assignments.length})</span>
                  <Badge variant="outline" className="text-[10px]">History</Badge>
                </CardTitle>
              </CardHeader>
              <CardContent className="p-2 space-y-1.5 max-h-80 overflow-auto">
                {assignments.map((item) => {
                  const isSelected = selectedAssignmentId === item.id;
                  return (
                    <div
                      key={item.id}
                      onClick={() => handleSelectAssignment(item)}
                      className={`p-2.5 rounded-lg border text-left cursor-pointer transition-all flex items-center justify-between group ${
                        isSelected
                          ? "border-primary bg-primary/10 ring-1 ring-primary/30"
                          : "border-border/60 hover:border-primary/40 bg-card hover:bg-muted/30"
                      }`}
                    >
                      <div className="min-w-0 pr-2">
                        <h5 className="text-xs font-bold truncate">{item.title}</h5>
                        <p className="text-[11px] text-muted-foreground flex items-center gap-1.5 mt-0.5">
                          <span className="text-foreground font-medium">{item.company}</span>
                          <span>•</span>
                          <span>{new Date(item.createdAt).toLocaleDateString()}</span>
                        </p>
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={(e) => handleDelete(item.id, e)}
                        className="h-6 w-6 text-muted-foreground hover:text-destructive shrink-0 opacity-0 group-hover:opacity-100 transition-opacity"
                        title="Delete assignment"
                      >
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          )}
        </div>

        {/* Right Column: Output Blueprint Tabs (8 cols) */}
        <div className="lg:col-span-8 space-y-6">
          {!activeStrategy ? (
            <Card className="border border-dashed p-12 text-center bg-muted/20">
              <Cpu className="h-10 w-10 text-primary mx-auto mb-3 opacity-60" />
              <h3 className="font-bold text-base">No Technical Strategy Active</h3>
              <p className="text-xs text-muted-foreground mt-1 max-w-md mx-auto leading-relaxed">
                Load one of the curated presets above (e.g. Stripe Webhook Engine or Linear Real-Time Sync) or paste your take-home prompt to generate a production-ready architectural blueprint.
              </p>
            </Card>
          ) : (
            <div className="space-y-6">
              {/* Executive Summary Card */}
              <div className="rounded-xl border border-indigo-500/30 bg-gradient-to-r from-indigo-500/10 via-background to-background p-5 shadow-xs">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-2">
                  <div className="flex items-center gap-2">
                    <Badge variant="secondary" className="text-xs font-bold bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border-indigo-500/20">
                      {activeStrategy.company}
                    </Badge>
                    <span className="text-xs text-muted-foreground">•</span>
                    <span className="text-xs font-medium text-foreground">{activeStrategy.role}</span>
                  </div>
                  <span className="text-xs font-mono text-muted-foreground">
                    Stack: {activeStrategy.techStack}
                  </span>
                </div>
                <h2 className="text-lg font-bold tracking-tight">{activeStrategy.title}</h2>
                <p className="text-xs sm:text-sm text-muted-foreground mt-1.5 leading-relaxed">
                  {activeStrategy.executiveSummary}
                </p>
              </div>

              {/* 4-Tab Blueprint Hub */}
              <Tabs defaultValue="architecture" className="w-full">
                <TabsList className="grid grid-cols-2 md:grid-cols-4 w-full">
                  <TabsTrigger value="architecture" className="text-xs">
                    Topology & Trade-Offs
                  </TabsTrigger>
                  <TabsTrigger value="data-api" className="text-xs">
                    Data Model & APIs
                  </TabsTrigger>
                  <TabsTrigger value="scale" className="text-xs">
                    Scale & Edge Cases
                  </TabsTrigger>
                  <TabsTrigger value="readme" className="text-xs">
                    Submission README
                  </TabsTrigger>
                </TabsList>

                {/* Tab 1: Architecture & Topology */}
                <TabsContent value="architecture" className="space-y-4 pt-4">
                  <Card className="border shadow-xs">
                    <CardHeader className="pb-3 border-b flex flex-row items-center justify-between">
                      <div>
                        <CardTitle className="text-sm font-semibold flex items-center gap-2">
                          <Layers className="h-4 w-4 text-primary" />
                          System Architecture Diagram (Mermaid)
                        </CardTitle>
                        <CardDescription className="text-xs">
                          Component topology and async message execution pipeline.
                        </CardDescription>
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleCopy(activeStrategy.architecture.mermaidDiagram, "mermaid")}
                        className="h-8 text-xs gap-1.5"
                      >
                        {copiedKey === "mermaid" ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                        Copy Diagram
                      </Button>
                    </CardHeader>
                    <CardContent className="pt-4 space-y-4">
                      <div className="p-3.5 rounded-lg bg-muted/40 border font-mono text-xs overflow-auto max-h-64 leading-relaxed whitespace-pre">
                        {activeStrategy.architecture.mermaidDiagram}
                      </div>
                      <p className="text-xs text-muted-foreground leading-relaxed">
                        {activeStrategy.architecture.overview}
                      </p>
                    </CardContent>
                  </Card>

                  {/* Key Architectural Decisions */}
                  <div className="space-y-3">
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Key Architectural Decisions & Justifications
                    </h4>
                    <div className="grid grid-cols-1 gap-3">
                      {activeStrategy.architecture.keyDecisions.map((dec, idx) => (
                        <Card key={idx} className="border shadow-2xs">
                          <CardHeader className="py-2.5 px-4 bg-muted/20 border-b">
                            <CardTitle className="text-xs font-bold text-foreground flex items-center gap-2">
                              <span className="flex h-5 w-5 rounded-full bg-primary/10 text-primary items-center justify-center text-[10px]">
                                {idx + 1}
                              </span>
                              {dec.decision}
                            </CardTitle>
                          </CardHeader>
                          <CardContent className="p-4 space-y-2 text-xs">
                            <div>
                              <strong className="text-foreground">Why This Is Optimal:</strong>{" "}
                              <span className="text-muted-foreground">{dec.justification}</span>
                            </div>
                            <div className="pt-1.5 border-t border-border/50 text-amber-700 dark:text-amber-400">
                              <strong>Alternative Rejected:</strong> {dec.alternativeRejected}
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  </div>
                </TabsContent>

                {/* Tab 2: Data Model & API Contracts */}
                <TabsContent value="data-api" className="space-y-4 pt-4">
                  {/* Schema Card */}
                  <Card className="border shadow-xs">
                    <CardHeader className="pb-3 border-b flex flex-row items-center justify-between">
                      <div>
                        <CardTitle className="text-sm font-semibold flex items-center gap-2">
                          <Database className="h-4 w-4 text-primary" />
                          Database Schema Definition (PostgreSQL / DDL)
                        </CardTitle>
                        <CardDescription className="text-xs">
                          {activeStrategy.dataModel.explanation}
                        </CardDescription>
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleCopy(activeStrategy.dataModel.schemaCode, "schema")}
                        className="h-8 text-xs gap-1.5"
                      >
                        {copiedKey === "schema" ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                        Copy Schema
                      </Button>
                    </CardHeader>
                    <CardContent className="pt-4">
                      <pre className="p-4 rounded-lg bg-zinc-950 text-zinc-100 dark:bg-muted/40 dark:text-foreground font-mono text-xs overflow-auto max-h-72 leading-relaxed">
                        {activeStrategy.dataModel.schemaCode}
                      </pre>
                    </CardContent>
                  </Card>

                  {/* API Contracts */}
                  <div className="space-y-3">
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Core API Contract Specifications
                    </h4>
                    <div className="space-y-3">
                      {activeStrategy.apiContracts.map((api, idx) => (
                        <Card key={idx} className="border shadow-2xs">
                          <CardHeader className="py-2.5 px-4 bg-muted/20 border-b flex flex-row items-center justify-between">
                            <div className="flex items-center gap-2">
                              <Badge
                                variant="outline"
                                className={
                                  api.method === "POST"
                                    ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/20 font-mono text-[11px]"
                                    : api.method === "GET"
                                    ? "bg-blue-500/10 text-blue-600 border-blue-500/20 font-mono text-[11px]"
                                    : "bg-amber-500/10 text-amber-600 border-amber-500/20 font-mono text-[11px]"
                                }
                              >
                                {api.method}
                              </Badge>
                              <span className="font-mono text-xs font-bold text-foreground">{api.endpoint}</span>
                            </div>
                            <span className="text-[11px] text-muted-foreground">{api.description}</span>
                          </CardHeader>
                          <CardContent className="p-4 space-y-3 text-xs">
                            {api.idempotencyStrategy && (
                              <div className="p-2 rounded bg-primary/5 border border-primary/20 text-[11px] text-primary">
                                <strong>Idempotency:</strong> {api.idempotencyStrategy}
                              </div>
                            )}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              {api.requestPayload && (
                                <div className="space-y-1">
                                  <span className="text-[10px] font-mono uppercase text-muted-foreground">Request Payload:</span>
                                  <pre className="p-2.5 rounded bg-muted/40 font-mono text-[11px] overflow-auto max-h-36">
                                    {api.requestPayload}
                                  </pre>
                                </div>
                              )}
                              <div className="space-y-1">
                                <span className="text-[10px] font-mono uppercase text-muted-foreground">Response Payload:</span>
                                <pre className="p-2.5 rounded bg-muted/40 font-mono text-[11px] overflow-auto max-h-36">
                                  {api.responsePayload}
                                </pre>
                              </div>
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  </div>
                </TabsContent>

                {/* Tab 3: Scale & Edge Cases */}
                <TabsContent value="scale" className="space-y-4 pt-4">
                  {/* Edge Cases */}
                  <div className="space-y-3">
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Critical Scale & Failure Modes Checklist
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {activeStrategy.scaleAndEdgeCases.map((edge, idx) => (
                        <Card key={idx} className="border shadow-2xs flex flex-col justify-between">
                          <CardHeader className="py-2.5 px-4 bg-muted/20 border-b">
                            <CardTitle className="text-xs font-bold text-foreground flex items-center gap-1.5">
                              <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
                              {edge.category}
                            </CardTitle>
                          </CardHeader>
                          <CardContent className="p-4 space-y-2 text-xs">
                            <div>
                              <strong className="text-foreground">Inherent Risk:</strong>{" "}
                              <span className="text-muted-foreground">{edge.risk}</span>
                            </div>
                            <div className="pt-2 border-t border-border/50 text-emerald-700 dark:text-emerald-400">
                              <strong>Mitigation Strategy:</strong> {edge.mitigation}
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  </div>

                  {/* Hiring Rubric */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                    <Card className="border border-emerald-500/20 bg-emerald-500/5">
                      <CardHeader className="pb-2">
                        <CardTitle className="text-xs font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          What Staff Engineers Look For
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="text-xs space-y-1.5">
                        {activeStrategy.evaluationRubric.whatStaffEngineersLookFor.map((item, i) => (
                          <div key={i} className="flex items-start gap-1.5 text-muted-foreground">
                            <span>•</span>
                            <span>{item}</span>
                          </div>
                        ))}
                      </CardContent>
                    </Card>

                    <Card className="border border-rose-500/20 bg-rose-500/5">
                      <CardHeader className="pb-2">
                        <CardTitle className="text-xs font-bold text-rose-700 dark:text-rose-400 flex items-center gap-1.5">
                          <ShieldAlert className="h-3.5 w-3.5" />
                          Disqualifying Pitfalls & Red Flags
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="text-xs space-y-1.5">
                        {activeStrategy.evaluationRubric.commonPitfalls.map((item, i) => (
                          <div key={i} className="flex items-start gap-1.5 text-muted-foreground">
                            <span>•</span>
                            <span>{item}</span>
                          </div>
                        ))}
                      </CardContent>
                    </Card>
                  </div>
                </TabsContent>

                {/* Tab 4: Submission README Generator */}
                <TabsContent value="readme" className="space-y-4 pt-4">
                  <Card className="border shadow-xs">
                    <CardHeader className="pb-3 border-b flex flex-row items-center justify-between">
                      <div>
                        <CardTitle className="text-sm font-semibold flex items-center gap-2">
                          <FileCode className="h-4 w-4 text-primary" />
                          Repository README.md Generator
                        </CardTitle>
                        <CardDescription className="text-xs">
                          Copy-ready comprehensive documentation for your GitHub take-home repository root.
                        </CardDescription>
                      </div>
                      <Button
                        size="sm"
                        onClick={() => handleCopy(activeStrategy.submissionReadme, "readme")}
                        className="gap-1.5 text-xs h-8"
                      >
                        {copiedKey === "readme" ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                        Copy README.md
                      </Button>
                    </CardHeader>
                    <CardContent className="pt-4">
                      <pre className="p-4 rounded-lg bg-zinc-950 text-zinc-100 dark:bg-muted/30 dark:text-foreground font-mono text-xs overflow-auto max-h-[500px] leading-relaxed whitespace-pre-wrap">
                        {activeStrategy.submissionReadme}
                      </pre>
                    </CardContent>
                    <CardFooter className="pt-3 border-t text-xs text-muted-foreground">
                      Place in the root of your GitHub repository (`README.md`). A clean, well-reasoned architecture README elevates candidate pass rates by 2.5x.
                    </CardFooter>
                  </Card>
                </TabsContent>
              </Tabs>
            </div>
          )}
        </div>
      </div>

      {/* Low Credits Modal */}
      <LowCreditsModal
        open={lowCreditsOpen}
        onOpenChange={setLowCreditsOpen}
        actionName="AI Technical Architecture Breakdown"
        requiredCredits={2}
        currentBalance={creditBalance}
      />
    </div>
  );
}
