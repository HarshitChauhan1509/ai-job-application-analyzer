"use client";

import React, { useState, useTransition, useRef, useEffect } from "react";
import { useSearchParams } from "next/navigation";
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
import { useToast } from "@/hooks/use-toast";
import {
  ArrowUpDown,
  Download,
  Upload,
  FileSpreadsheet,
  Database,
  FileCheck,
  AlertCircle,
  CheckCircle2,
  Loader2,
  Copy,
  Check,
  FileText,
  HelpCircle,
  Sparkles,
  RefreshCw,
} from "lucide-react";
import {
  exportApplicationsDataAction,
  previewApplicationsCsvImportAction,
  executeApplicationsImportAction,
  downloadSampleCsvTemplateAction,
} from "@/app/actions/portability";
import { CsvPreviewResult, ImportApplicationRecord } from "@/lib/data-portability";

interface DataPortabilityDialogProps {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  trigger?: React.ReactNode;
}

export function DataPortabilityDialog({
  open: controlledOpen,
  onOpenChange: setControlledOpen,
  trigger,
}: DataPortabilityDialogProps) {
  const [internalOpen, setInternalOpen] = useState(false);
  const isControlled = controlledOpen !== undefined;
  const open = isControlled ? controlledOpen : internalOpen;
  const setOpen = (newOpen: boolean) => {
    if (isControlled && setControlledOpen) {
      setControlledOpen(newOpen);
    } else {
      setInternalOpen(newOpen);
    }
  };

  const { toast } = useToast();
  const searchParams = useSearchParams();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [activeTab, setActiveTab] = useState<string>("export");

  // Open modal and switch tab if requested via URL action parameter
  useEffect(() => {
    if (!searchParams) return;
    const action = searchParams.get("action");
    if (action === "export") {
      setActiveTab("export");
      setOpen(true);
    } else if (action === "import" || action === "migrate") {
      setActiveTab("import");
      setOpen(true);
    }
  }, [searchParams]);

  // Export states
  const [isExporting, startExportTransition] = useTransition();
  const [copiedType, setCopiedType] = useState<"csv" | "json" | null>(null);

  // Import states
  const [isReadingFile, setIsReadingFile] = useState(false);
  const [isImporting, startImportTransition] = useTransition();
  const [selectedFileName, setSelectedFileName] = useState<string | null>(null);
  const [previewResult, setPreviewResult] = useState<CsvPreviewResult | null>(null);
  const [importStrategy, setImportStrategy] = useState<"skip_duplicates" | "update_existing" | "import_all">("skip_duplicates");
  const [importSummary, setImportSummary] = useState<{
    importedCount: number;
    updatedCount: number;
    skippedCount: number;
  } | null>(null);

  // Trigger file download helper
  const triggerBrowserDownload = (content: string, filename: string, mimeType: string) => {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Handle Export CSV
  const handleExportCsv = () => {
    startExportTransition(async () => {
      const res = await exportApplicationsDataAction();
      if (!res.success || !res.csvData) {
        toast({
          title: "Export failed",
          description: res.error || "Could not export applications to CSV",
          variant: "destructive",
        });
        return;
      }

      const dateStr = new Date().toISOString().split("T")[0];
      triggerBrowserDownload(
        res.csvData,
        `careerpilot-applications-${dateStr}.csv`,
        "text/csv;charset=utf-8;"
      );

      toast({
        title: "Export complete",
        description: `Exported ${res.count ?? 0} applications to CSV (Excel ready).`,
      });
    });
  };

  // Handle Export JSON Backup
  const handleExportJson = () => {
    startExportTransition(async () => {
      const res = await exportApplicationsDataAction();
      if (!res.success || !res.jsonData) {
        toast({
          title: "Export failed",
          description: res.error || "Could not generate JSON backup",
          variant: "destructive",
        });
        return;
      }

      const dateStr = new Date().toISOString().split("T")[0];
      triggerBrowserDownload(
        res.jsonData,
        `careerpilot-career-backup-${dateStr}.json`,
        "application/json;charset=utf-8;"
      );

      toast({
        title: "Backup downloaded",
        description: "Full career data graph exported in structured JSON format.",
      });
    });
  };

  // Handle Copy to Clipboard
  const handleCopyExport = (type: "csv" | "json") => {
    startExportTransition(async () => {
      const res = await exportApplicationsDataAction();
      if (!res.success) {
        toast({ title: "Failed to load export data", variant: "destructive" });
        return;
      }

      const text = type === "csv" ? res.csvData : res.jsonData;
      if (text) {
        navigator.clipboard.writeText(text);
        setCopiedType(type);
        setTimeout(() => setCopiedType(null), 2000);
        toast({
          title: `Copied ${type.toUpperCase()} to clipboard`,
          description: `Ready to paste into your spreadsheet or code editor.`,
        });
      }
    });
  };

  // Handle Download CSV Template
  const handleDownloadTemplate = async () => {
    const res = await downloadSampleCsvTemplateAction();
    if (res.success && res.csvData) {
      triggerBrowserDownload(
        res.csvData,
        "careerpilot-import-template.csv",
        "text/csv;charset=utf-8;"
      );
      toast({
        title: "Template downloaded",
        description: "Open in Excel or Google Sheets, populate rows, and re-upload.",
      });
    }
  };

  // Handle File Selection
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setSelectedFileName(file.name);
    setIsReadingFile(true);
    setImportSummary(null);

    const reader = new FileReader();
    reader.onload = async (event) => {
      const text = event.target?.result as string;
      if (!text) {
        setIsReadingFile(false);
        return;
      }

      try {
        const previewRes = await previewApplicationsCsvImportAction(text);
        if (!previewRes.success || !previewRes.preview) {
          toast({
            title: "CSV parsing error",
            description: previewRes.error || "Could not parse CSV file structure",
            variant: "destructive",
          });
          setPreviewResult(null);
        } else {
          setPreviewResult(previewRes.preview);
        }
      } catch (err) {
        console.error(err);
        toast({
          title: "File reading error",
          description: "An unexpected error occurred while reading the file",
          variant: "destructive",
        });
      } finally {
        setIsReadingFile(false);
      }
    };

    reader.onerror = () => {
      setIsReadingFile(false);
      toast({
        title: "Error reading file",
        description: "Could not read the selected CSV file",
        variant: "destructive",
      });
    };

    reader.readAsText(file);
  };

  // Handle Execute Import
  const handleExecuteImport = () => {
    if (!previewResult || previewResult.allRecords.length === 0) return;

    startImportTransition(async () => {
      const res = await executeApplicationsImportAction(previewResult.allRecords, importStrategy);

      if (!res.success) {
        toast({
          title: "Import failed",
          description: res.error || "Failed to process applications import",
          variant: "destructive",
        });
        return;
      }

      setImportSummary({
        importedCount: res.importedCount ?? 0,
        updatedCount: res.updatedCount ?? 0,
        skippedCount: res.skippedCount ?? 0,
      });

      toast({
        title: "Import completed successfully!",
        description: `Imported ${res.importedCount ?? 0} new applications (${res.updatedCount ?? 0} updated, ${res.skippedCount ?? 0} skipped).`,
      });
    });
  };

  // Reset import state
  const handleResetImport = () => {
    setSelectedFileName(null);
    setPreviewResult(null);
    setImportSummary(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  // Stage badge color helper
  const getStageBadgeClass = (status: string) => {
    switch (status) {
      case "SAVED":
        return "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300";
      case "APPLIED":
        return "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300";
      case "SCREENING":
        return "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300";
      case "INTERVIEW":
        return "bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300";
      case "OFFER":
        return "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300";
      case "REJECTED":
        return "bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300";
      default:
        return "bg-muted text-muted-foreground";
    }
  };

  const duplicateCount = previewResult?.allRecords.filter((r) => r.isDuplicate).length || 0;

  return (
    <>
      {trigger ? (
        <div onClick={() => setOpen(true)} className="inline-block cursor-pointer">
          {trigger}
        </div>
      ) : (
        <Button
          variant="outline"
          size="sm"
          onClick={() => setOpen(true)}
          className="h-9 gap-1.5 text-xs shadow-xs border-primary/20 hover:bg-primary/5 cursor-pointer"
        >
          <ArrowUpDown size={14} className="text-primary" />
          <span>Import / Export</span>
        </Button>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto p-6">
        <DialogHeader className="pb-3 border-b border-border/50">
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <ArrowUpDown size={16} />
            </div>
            <div>
              <DialogTitle className="text-lg font-bold">
                Application Data Portability &amp; Migration
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground mt-0.5">
                Export clean spreadsheets, backup your career history, or migrate applications from Simplify, Huntr, and Teal.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="mt-2">
          <TabsList className="grid grid-cols-2 h-9 p-1 bg-muted/60">
            <TabsTrigger value="export" className="text-xs font-semibold gap-1.5">
              <Download size={13} />
              Export &amp; Backups
            </TabsTrigger>
            <TabsTrigger value="import" className="text-xs font-semibold gap-1.5">
              <Upload size={13} />
              Import CSV / Migration
            </TabsTrigger>
          </TabsList>

          {/* TAB 1: EXPORT */}
          <TabsContent value="export" className="space-y-4 pt-3">
            {/* Card 1: CSV Export */}
            <Card className="border-border/60 shadow-xs">
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="h-9 w-9 rounded-md bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                      <FileSpreadsheet size={18} />
                    </div>
                    <div>
                      <CardTitle className="text-sm font-bold flex items-center gap-2">
                        Export to CSV (Excel / Google Sheets)
                        <Badge variant="outline" className="text-[10px] text-emerald-600 border-emerald-500/30">
                          RFC 4180
                        </Badge>
                      </CardTitle>
                      <CardDescription className="text-xs mt-0.5">
                        Download your active pipeline with stage, recruiter contacts, follow-up dates, and personal notes.
                      </CardDescription>
                    </div>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-3 pt-0">
                <div className="flex flex-wrap gap-1 text-[11px] text-muted-foreground">
                  <span className="font-semibold text-foreground">Includes columns:</span>
                  <Badge variant="secondary" className="text-[10px] py-0 px-1.5 font-normal">Company</Badge>
                  <Badge variant="secondary" className="text-[10px] py-0 px-1.5 font-normal">Position</Badge>
                  <Badge variant="secondary" className="text-[10px] py-0 px-1.5 font-normal">Location</Badge>
                  <Badge variant="secondary" className="text-[10px] py-0 px-1.5 font-normal">Pipeline Stage</Badge>
                  <Badge variant="secondary" className="text-[10px] py-0 px-1.5 font-normal">Match Score</Badge>
                  <Badge variant="secondary" className="text-[10px] py-0 px-1.5 font-normal">Follow-Up Date</Badge>
                  <Badge variant="secondary" className="text-[10px] py-0 px-1.5 font-normal">Recruiter Email</Badge>
                  <Badge variant="secondary" className="text-[10px] py-0 px-1.5 font-normal">Notes</Badge>
                </div>
                <div className="flex items-center gap-2 pt-1">
                  <Button
                    size="sm"
                    onClick={handleExportCsv}
                    disabled={isExporting}
                    className="gap-1.5 text-xs h-8 bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs"
                  >
                    {isExporting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download size={13} />}
                    Download CSV
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleCopyExport("csv")}
                    disabled={isExporting}
                    className="gap-1.5 text-xs h-8 text-muted-foreground hover:text-foreground"
                  >
                    {copiedType === "csv" ? <Check size={13} className="text-emerald-500" /> : <Copy size={13} />}
                    {copiedType === "csv" ? "Copied" : "Copy Raw CSV"}
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Card 2: JSON Backup */}
            <Card className="border-border/60 shadow-xs">
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="h-9 w-9 rounded-md bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                      <Database size={18} />
                    </div>
                    <div>
                      <CardTitle className="text-sm font-bold flex items-center gap-2">
                        Complete Career Backup (JSON)
                        <Badge variant="outline" className="text-[10px] text-indigo-600 border-indigo-500/30">
                          Full Schema
                        </Badge>
                      </CardTitle>
                      <CardDescription className="text-xs mt-0.5">
                        Download your complete portfolio data, outreach sequences, compensation offers, and technical assignments.
                      </CardDescription>
                    </div>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-3 pt-0">
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Machine-readable JSON archive capturing your public portfolio profile, timeline milestones, job descriptions, and AI interview scorecards. Zero platform lock-in.
                </p>
                <div className="flex items-center gap-2 pt-1">
                  <Button
                    size="sm"
                    onClick={handleExportJson}
                    disabled={isExporting}
                    className="gap-1.5 text-xs h-8 bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs"
                  >
                    {isExporting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Database size={13} />}
                    Download Full JSON Backup
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleCopyExport("json")}
                    disabled={isExporting}
                    className="gap-1.5 text-xs h-8 text-muted-foreground hover:text-foreground"
                  >
                    {copiedType === "json" ? <Check size={13} className="text-emerald-500" /> : <Copy size={13} />}
                    {copiedType === "json" ? "Copied" : "Copy Raw JSON"}
                  </Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* TAB 2: IMPORT */}
          <TabsContent value="import" className="space-y-4 pt-3">
            {/* Template & Formats Banner */}
            <div className="rounded-lg border border-border/60 bg-muted/30 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 font-semibold text-foreground">
                  <Sparkles size={13} className="text-primary" />
                  <span>Universal Format Compatibility</span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 text-muted-foreground">
                  <span>Auto-detects:</span>
                  <Badge variant="outline" className="text-[10px] py-0 px-1.5">Simplify Jobs</Badge>
                  <Badge variant="outline" className="text-[10px] py-0 px-1.5">Huntr</Badge>
                  <Badge variant="outline" className="text-[10px] py-0 px-1.5">Teal</Badge>
                  <Badge variant="outline" className="text-[10px] py-0 px-1.5">LinkedIn</Badge>
                  <Badge variant="outline" className="text-[10px] py-0 px-1.5">Spreadsheets</Badge>
                </div>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={handleDownloadTemplate}
                className="gap-1.5 text-xs h-8 shrink-0 border-border/80"
              >
                <Download size={12} />
                <span>Sample CSV Template</span>
              </Button>
            </div>

            {/* File Input Zone */}
            {!previewResult && !importSummary && (
              <div
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-border/80 hover:border-primary/50 hover:bg-primary/5 transition-colors rounded-xl p-8 flex flex-col items-center justify-center text-center cursor-pointer space-y-3"
              >
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleFileChange}
                  accept=".csv,text/csv"
                  className="hidden"
                />
                <div className="h-12 w-12 rounded-full bg-primary/10 text-primary flex items-center justify-center">
                  {isReadingFile ? (
                    <Loader2 className="h-6 w-6 animate-spin" />
                  ) : (
                    <Upload className="h-6 w-6" />
                  )}
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-foreground">
                    {isReadingFile ? "Analyzing CSV format..." : "Click to upload or drag & drop CSV file"}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Supports exports from Simplify, Huntr, Teal, or custom Excel / Google Sheets (.csv)
                  </p>
                </div>
              </div>
            )}

            {/* Preview Section */}
            {previewResult && !importSummary && (
              <div className="space-y-4">
                {/* File info bar */}
                <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-lg border border-border/60 bg-muted/20 text-xs">
                  <div className="flex items-center gap-2">
                    <FileCheck size={16} className="text-emerald-500 shrink-0" />
                    <span className="font-semibold text-foreground truncate max-w-[200px]">
                      {selectedFileName}
                    </span>
                    <Badge variant="secondary" className="text-[10px]">
                      {previewResult.validRowsCount} valid rows
                    </Badge>
                    {previewResult.detectedSource && (
                      <Badge className="bg-primary/10 text-primary text-[10px]">
                        Format: {previewResult.detectedSource}
                      </Badge>
                    )}
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleResetImport}
                    className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground"
                  >
                    Change File
                  </Button>
                </div>

                {/* Duplicates notice & Import Strategy */}
                <div className="p-3.5 rounded-lg border border-amber-500/30 bg-amber-500/5 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                      <AlertCircle size={14} />
                      Duplicate Resolution Strategy
                    </span>
                    {duplicateCount > 0 && (
                      <Badge variant="outline" className="border-amber-500/40 text-amber-700 dark:text-amber-300 text-[10px]">
                        {duplicateCount} existing applications detected
                      </Badge>
                    )}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                    <label className="flex items-center gap-2 p-2 rounded-md border border-border/60 bg-background cursor-pointer hover:border-primary/40">
                      <input
                        type="radio"
                        name="importStrategy"
                        value="skip_duplicates"
                        checked={importStrategy === "skip_duplicates"}
                        onChange={() => setImportStrategy("skip_duplicates")}
                        className="text-primary focus:ring-primary"
                      />
                      <span className="text-[11px] font-medium leading-tight">
                        Skip existing duplicates
                      </span>
                    </label>
                    <label className="flex items-center gap-2 p-2 rounded-md border border-border/60 bg-background cursor-pointer hover:border-primary/40">
                      <input
                        type="radio"
                        name="importStrategy"
                        value="update_existing"
                        checked={importStrategy === "update_existing"}
                        onChange={() => setImportStrategy("update_existing")}
                        className="text-primary focus:ring-primary"
                      />
                      <span className="text-[11px] font-medium leading-tight">
                        Update matching stages &amp; notes
                      </span>
                    </label>
                    <label className="flex items-center gap-2 p-2 rounded-md border border-border/60 bg-background cursor-pointer hover:border-primary/40">
                      <input
                        type="radio"
                        name="importStrategy"
                        value="import_all"
                        checked={importStrategy === "import_all"}
                        onChange={() => setImportStrategy("import_all")}
                        className="text-primary focus:ring-primary"
                      />
                      <span className="text-[11px] font-medium leading-tight">
                        Import all as new
                      </span>
                    </label>
                  </div>
                </div>

                {/* Sample records preview table */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs text-muted-foreground px-1">
                    <span className="font-semibold text-foreground">
                      Previewing first {previewResult.sampleRecords.length} of {previewResult.validRowsCount} rows:
                    </span>
                    <span>Mapped to 6 standard pipeline stages</span>
                  </div>
                  <div className="border border-border/60 rounded-lg overflow-hidden">
                    <div className="overflow-x-auto max-h-[220px]">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead className="bg-muted/50 border-b border-border/60 text-muted-foreground">
                          <tr>
                            <th className="p-2 font-medium">Company</th>
                            <th className="p-2 font-medium">Position</th>
                            <th className="p-2 font-medium">Location</th>
                            <th className="p-2 font-medium">Stage</th>
                            <th className="p-2 font-medium">Status / Match</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border/40">
                          {previewResult.sampleRecords.map((r, idx) => (
                            <tr key={idx} className="hover:bg-muted/20">
                              <td className="p-2 font-semibold text-foreground">{r.company}</td>
                              <td className="p-2 text-muted-foreground">{r.position}</td>
                              <td className="p-2 text-muted-foreground">{r.location || "Remote"}</td>
                              <td className="p-2">
                                <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold ${getStageBadgeClass(r.status)}`}>
                                  {r.status}
                                </span>
                              </td>
                              <td className="p-2">
                                {r.isDuplicate ? (
                                  <span className="text-[10px] font-medium text-amber-600 dark:text-amber-400">
                                    Already in tracker
                                  </span>
                                ) : (
                                  <span className="text-[10px] font-medium text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                                    <CheckCircle2 size={11} /> Ready to import
                                  </span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>

                {/* Import Action Button */}
                <div className="flex items-center justify-between pt-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleResetImport}
                    className="text-xs h-9"
                  >
                    Cancel
                  </Button>
                  <Button
                    size="sm"
                    onClick={handleExecuteImport}
                    disabled={isImporting}
                    className="gap-2 text-xs h-9 bg-primary text-primary-foreground shadow-sm"
                  >
                    {isImporting ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        <span>Importing {previewResult.validRowsCount} Applications...</span>
                      </>
                    ) : (
                      <>
                        <Upload size={13} />
                        <span>Import {previewResult.validRowsCount} Applications</span>
                      </>
                    )}
                  </Button>
                </div>
              </div>
            )}

            {/* Post-Import Success Summary */}
            {importSummary && (
              <div className="p-5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-center space-y-3">
                <div className="h-10 w-10 rounded-full bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 mx-auto flex items-center justify-center">
                  <CheckCircle2 size={24} />
                </div>
                <div className="space-y-1">
                  <h4 className="text-base font-bold text-foreground">
                    Applications Successfully Migrated!
                  </h4>
                  <p className="text-xs text-muted-foreground max-w-md mx-auto">
                    Your pipeline has been updated. All applications, stages, and notes are live on your Kanban board.
                  </p>
                </div>
                <div className="flex items-center justify-center gap-3 pt-1">
                  <div className="px-3 py-1.5 rounded-md bg-background border border-border/60 text-xs">
                    <span className="font-bold text-emerald-600">{importSummary.importedCount}</span>
                    <span className="text-muted-foreground ml-1">New</span>
                  </div>
                  <div className="px-3 py-1.5 rounded-md bg-background border border-border/60 text-xs">
                    <span className="font-bold text-blue-600">{importSummary.updatedCount}</span>
                    <span className="text-muted-foreground ml-1">Updated</span>
                  </div>
                  <div className="px-3 py-1.5 rounded-md bg-background border border-border/60 text-xs">
                    <span className="font-bold text-amber-600">{importSummary.skippedCount}</span>
                    <span className="text-muted-foreground ml-1">Skipped</span>
                  </div>
                </div>
                <div className="pt-2 flex items-center justify-center gap-2">
                  <Button
                    size="sm"
                    onClick={() => setOpen(false)}
                    className="text-xs h-8 bg-emerald-600 hover:bg-emerald-700 text-white"
                  >
                    View in Kanban Board
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleResetImport}
                    className="text-xs h-8"
                  >
                    Import Another File
                  </Button>
                </div>
              </div>
            )}
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
    </>
  );
}
