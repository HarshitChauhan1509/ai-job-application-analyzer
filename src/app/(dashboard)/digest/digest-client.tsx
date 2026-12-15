"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import {
  Mail,
  Send,
  Sparkles,
  ArrowRight,
  TrendingUp,
  Clock,
  Briefcase,
  Mic,
  Award,
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Loader2,
  RefreshCw,
  Eye,
  Building2,
  Compass,
  Gauge,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { CareerDigestData } from "@/lib/digest-generator";
import { sendCareerDigestEmailAction, getCareerDigestAction } from "@/app/actions/digest";

interface DigestClientProps {
  initialDigest: CareerDigestData;
  connectedEmail: string | null;
  userEmail: string | null;
}

export function DigestClient({ initialDigest, connectedEmail, userEmail }: DigestClientProps) {
  const { toast } = useToast();
  const [digest, setDigest] = useState<CareerDigestData>(initialDigest);
  const [isPending, startTransition] = useTransition();
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Email dispatch dialog
  const [showSendDialog, setShowSendDialog] = useState(false);
  const [targetEmail, setTargetEmail] = useState(connectedEmail || userEmail || "");
  const [showEmailPreview, setShowEmailPreview] = useState(false);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      const res = await getCareerDigestAction();
      if (res.success && res.digest) {
        setDigest(res.digest);
        toast({
          title: "Digest Refreshed",
          description: "Latest application metrics and recommendations updated.",
        });
      } else {
        toast({
          variant: "destructive",
          title: "Refresh Failed",
          description: res.error || "Could not refresh digest.",
        });
      }
    } catch {
      toast({
        variant: "destructive",
        title: "Refresh Error",
        description: "An unexpected error occurred while refreshing.",
      });
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleSendDigest = () => {
    if (!targetEmail || !targetEmail.includes("@")) {
      toast({
        variant: "destructive",
        title: "Invalid Email",
        description: "Please enter a valid recipient email address.",
      });
      return;
    }

    startTransition(async () => {
      const res = await sendCareerDigestEmailAction(targetEmail);
      if (res.success) {
        setShowSendDialog(false);
        toast({
          title: "Digest Dispatched!",
          description: `Weekly career pulse sent to ${res.sentTo}${res.isSimulated ? " (Demo Simulator)" : ""}.`,
        });
      } else {
        toast({
          variant: "destructive",
          title: "Dispatch Failed",
          description: res.error || "Failed to send career digest email.",
        });
      }
    });
  };

  const totalApplications = digest.totalActiveApplications;
  const stages = digest.stageCounts;
  const interviewOrOfferCount = stages.interview + stages.offer;

  return (
    <div className="space-y-8 max-w-6xl mx-auto pb-12">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Executive Career Digest</h1>
            <Badge variant="outline" className="text-xs bg-primary/10 text-primary border-primary/20">
              Weekly Pulse
            </Badge>
          </div>
          <p className="text-muted-foreground mt-1 text-sm sm:text-base">
            Strategic breakdown of application velocity, overdue outreach bottlenecks, and high-fit startup opportunities.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <Button
            variant="outline"
            size="sm"
            onClick={handleRefresh}
            disabled={isRefreshing}
            className="gap-2"
          >
            <RefreshCw className={`h-4 w-4 ${isRefreshing ? "animate-spin" : ""}`} />
            Refresh
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowEmailPreview(true)}
            className="gap-2"
          >
            <Eye className="h-4 w-4" />
            Preview Email
          </Button>

          <Button
            size="sm"
            onClick={() => setShowSendDialog(true)}
            className="gap-2 shadow-sm"
          >
            <Send className="h-4 w-4" />
            Send to Inbox
          </Button>
          <Link href="/sprints">
            <Button
              variant="outline"
              size="sm"
              className="gap-2 border-cyan-500/30 text-cyan-600 dark:text-cyan-400 hover:bg-cyan-500/10"
            >
              <Gauge className="h-4 w-4" />
              Weekly Sprints
            </Button>
          </Link>
        </div>
      </div>

      {/* Strategic Focus Priority Banner */}
      <div className="relative overflow-hidden rounded-xl border border-primary/30 bg-gradient-to-r from-primary/10 via-primary/5 to-background p-6 shadow-sm">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="flex items-center gap-2">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/20 text-primary">
                <Sparkles className="h-3.5 w-3.5" />
              </span>
              <span className="text-xs font-semibold uppercase tracking-wider text-primary">
                Recommended Focus This Week
              </span>
            </div>
            <h2 className="text-xl font-bold tracking-tight">{digest.strategicPriority.headline}</h2>
            <p className="text-muted-foreground text-sm leading-relaxed">
              {digest.strategicPriority.description}
            </p>
          </div>
          <Link href={digest.strategicPriority.actionUrl} className="shrink-0">
            <Button className="gap-2">
              {digest.strategicPriority.actionLabel}
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </div>
      </div>

      {/* Executive Metric Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="border shadow-xs">
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center justify-between text-xs font-medium">
              Active Pipeline
              <Briefcase className="h-4 w-4 text-primary" />
            </CardDescription>
            <CardTitle className="text-2xl sm:text-3xl font-extrabold">{totalApplications}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">
              {stages.interview > 0 ? `${stages.interview} currently in interview loops` : "Applications in flight"}
            </p>
          </CardContent>
        </Card>

        <Card className="border shadow-xs">
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center justify-between text-xs font-medium">
              Interviews & Offers
              <Award className="h-4 w-4 text-emerald-500" />
            </CardDescription>
            <CardTitle className="text-2xl sm:text-3xl font-extrabold text-emerald-600 dark:text-emerald-400">
              {interviewOrOfferCount}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">
              {stages.offer > 0 ? `${stages.offer} active offer received` : "Advancing candidate velocity"}
            </p>
          </CardContent>
        </Card>

        <Card className="border shadow-xs">
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center justify-between text-xs font-medium">
              Overdue Nudges
              <Clock className={`h-4 w-4 ${digest.overdueNudges.length > 0 ? "text-amber-500" : "text-muted-foreground"}`} />
            </CardDescription>
            <CardTitle className={`text-2xl sm:text-3xl font-extrabold ${digest.overdueNudges.length > 0 ? "text-amber-600 dark:text-amber-400" : ""}`}>
              {digest.overdueNudges.length}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">
              {digest.overdueNudges.length > 0 ? "Pending outreach follow-ups" : "Zero outreach bottlenecks"}
            </p>
          </CardContent>
        </Card>

        <Card className="border shadow-xs">
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center justify-between text-xs font-medium">
              Mock Interview Score
              <Mic className="h-4 w-4 text-blue-500" />
            </CardDescription>
            <CardTitle className="text-2xl sm:text-3xl font-extrabold text-blue-600 dark:text-blue-400">
              {digest.interviewStats.averageScore ? `${digest.interviewStats.averageScore}/100` : "N/A"}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">
              {digest.interviewStats.recentSessionsCount} mock sessions conducted
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Pipeline Distribution Funnel */}
      <Card className="border shadow-xs">
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-semibold flex items-center justify-between">
            <span className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-primary" />
              Pipeline Distribution & Stage Flow
            </span>
            <Link href="/applications">
              <Button variant="ghost" size="sm" className="h-7 text-xs">
                View Kanban Board
              </Button>
            </Link>
          </CardTitle>
          <CardDescription className="text-xs">
            Real-time stage distribution across all submitted and tracked opportunities
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
            <div className="p-3 rounded-lg bg-muted/40 border border-border/60 text-center">
              <span className="text-xs text-muted-foreground block font-medium">Saved</span>
              <span className="text-xl font-bold">{stages.saved}</span>
            </div>
            <div className="p-3 rounded-lg bg-blue-500/10 border border-blue-500/20 text-center">
              <span className="text-xs text-blue-600 dark:text-blue-400 block font-medium">Applied</span>
              <span className="text-xl font-bold text-blue-700 dark:text-blue-300">{stages.applied}</span>
            </div>
            <div className="p-3 rounded-lg bg-purple-500/10 border border-purple-500/20 text-center">
              <span className="text-xs text-purple-600 dark:text-purple-400 block font-medium">Screening</span>
              <span className="text-xl font-bold text-purple-700 dark:text-purple-300">{stages.screening}</span>
            </div>
            <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/20 text-center">
              <span className="text-xs text-amber-600 dark:text-amber-400 block font-medium">Interview</span>
              <span className="text-xl font-bold text-amber-700 dark:text-amber-300">{stages.interview}</span>
            </div>
            <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-center">
              <span className="text-xs text-emerald-600 dark:text-emerald-400 block font-medium">Offer</span>
              <span className="text-xl font-bold text-emerald-700 dark:text-emerald-300">{stages.offer}</span>
            </div>
            <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/20 text-center">
              <span className="text-xs text-rose-600 dark:text-rose-400 block font-medium">Archived</span>
              <span className="text-xl font-bold text-rose-700 dark:text-rose-300">{stages.rejected}</span>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Overdue Outreach Bottlenecks */}
        <Card className="border shadow-xs flex flex-col justify-between">
          <div>
            <CardHeader>
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <AlertTriangle className={`h-4 w-4 ${digest.overdueNudges.length > 0 ? "text-amber-500" : "text-muted-foreground"}`} />
                Outreach Follow-Up Pulse
              </CardTitle>
              <CardDescription className="text-xs">
                Applications with no recruiter response past the recommended 5-day cadence
              </CardDescription>
            </CardHeader>
            <CardContent>
              {digest.overdueNudges.length === 0 ? (
                <div className="flex flex-col items-center justify-center p-6 text-center rounded-lg border border-dashed border-border/80 bg-muted/20">
                  <CheckCircle2 className="h-8 w-8 text-emerald-500 mb-2" />
                  <p className="text-sm font-semibold">Zero Follow-Up Bottlenecks</p>
                  <p className="text-xs text-muted-foreground mt-1 max-w-sm">
                    All submitted applications are either fresh or followed up. Outstanding cadence discipline!
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {digest.overdueNudges.map((nudge) => (
                    <div
                      key={nudge.id}
                      className="flex items-center justify-between p-3 rounded-lg border border-amber-500/20 bg-amber-500/5 hover:bg-amber-500/10 transition-colors"
                    >
                      <div className="min-w-0 pr-3">
                        <h4 className="text-sm font-semibold truncate">{nudge.position}</h4>
                        <p className="text-xs text-muted-foreground flex items-center gap-2 mt-0.5">
                          <span>{nudge.company}</span>
                          <span>•</span>
                          <span className="text-amber-600 dark:text-amber-400 font-medium">
                            {nudge.daysOverdue} days overdue
                          </span>
                        </p>
                      </div>
                      <Link href={`/applications/${nudge.id}`}>
                        <Button size="sm" variant="outline" className="shrink-0 text-xs gap-1 border-amber-500/30">
                          Nudge
                          <ArrowRight className="h-3 w-3" />
                        </Button>
                      </Link>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </div>
          <CardFooter className="pt-2 border-t border-border/60">
            <p className="text-xs text-muted-foreground">
              Tip: Follow-ups increase recruiter response rates by up to 2.4x when sent politely on day 5 to 7.
            </p>
          </CardFooter>
        </Card>

        {/* AI Voice Interview Readiness */}
        <Card className="border shadow-xs flex flex-col justify-between">
          <div>
            <CardHeader>
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <Mic className="h-4 w-4 text-blue-500" />
                Interview Coach Telemetry
              </CardTitle>
              <CardDescription className="text-xs">
                Real-time STAR performance evaluation from mock voice simulation sessions
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between p-4 rounded-lg bg-blue-500/5 border border-blue-500/20">
                <div className="space-y-1">
                  <span className="text-xs text-blue-600 dark:text-blue-400 font-medium uppercase tracking-wide">
                    STAR Rubric Score
                  </span>
                  <div className="text-3xl font-extrabold">
                    {digest.interviewStats.averageScore ? `${digest.interviewStats.averageScore}` : "—"}
                    <span className="text-base font-normal text-muted-foreground"> / 100</span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {digest.interviewStats.averageScore && digest.interviewStats.averageScore >= 80
                      ? "High Hire Confidence rating based on structured answers"
                      : "Recommended to practice 2 more sessions to boost confidence"}
                  </p>
                </div>
                <div className="text-right space-y-1">
                  <span className="text-xs text-muted-foreground">Sessions Completed</span>
                  <div className="text-2xl font-bold">{digest.interviewStats.recentSessionsCount}</div>
                </div>
              </div>

              {digest.interviewStats.latestRole && (
                <div className="text-xs text-muted-foreground flex items-center justify-between border-t pt-3">
                  <span>Last Role Practiced:</span>
                  <span className="font-semibold text-foreground">{digest.interviewStats.latestRole}</span>
                </div>
              )}
            </CardContent>
          </div>
          <CardFooter className="pt-2 border-t border-border/60 flex items-center justify-between">
            <Link href="/coach/questions">
              <Button variant="outline" size="sm" className="gap-2 text-xs">
                Question Bank
              </Button>
            </Link>
            <Link href="/coach">
              <Button size="sm" className="gap-2 text-xs">
                <Mic className="h-3.5 w-3.5" />
                Start Voice Session
              </Button>
            </Link>
          </CardFooter>
        </Card>
      </div>

      {/* Top Curated Opportunities for the Week */}
      <Card className="border shadow-xs">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <Compass className="h-4 w-4 text-primary" />
                Curated Startup Matches for Your Profile
              </CardTitle>
              <CardDescription className="text-xs mt-1">
                Verified high-growth startup engineering roles curated for high ATS matching
              </CardDescription>
            </div>
            <Link href="/jobs/explore">
              <Button variant="outline" size="sm" className="text-xs gap-1.5">
                Explore All Startups
                <ExternalLink className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {digest.recommendedJobs.map((job) => (
              <div
                key={job.id}
                className="p-4 rounded-xl border border-border/80 bg-card hover:border-primary/40 hover:shadow-sm transition-all flex flex-col justify-between"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5">
                      <Building2 className="h-3.5 w-3.5" />
                      {job.company}
                    </span>
                    <Badge variant="secondary" className="text-xs font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20">
                      {job.matchScore}% Match
                    </Badge>
                  </div>
                  <h3 className="font-semibold text-sm leading-snug">{job.position}</h3>
                  <p className="text-xs text-muted-foreground">{job.location}</p>
                  {job.salaryRange && (
                    <p className="text-xs font-medium text-foreground">{job.salaryRange}</p>
                  )}
                </div>
                <div className="mt-4 pt-3 border-t border-border/60">
                  <Link href="/jobs/explore" className="w-full">
                    <Button variant="ghost" size="sm" className="w-full text-xs gap-1 h-8">
                      Tailor & Pitch
                      <ArrowRight className="h-3 w-3" />
                    </Button>
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Schedule Footnote */}
      <div className="text-center text-xs text-muted-foreground py-2 border-t border-border/40">
        Generated on {digest.generatedAt}. Automatically dispatched every Monday at 8:00 AM UTC.
      </div>

      {/* Send to Inbox Dialog */}
      <Dialog open={showSendDialog} onOpenChange={setShowSendDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Mail className="h-5 w-5 text-primary" />
              Dispatch Executive Digest
            </DialogTitle>
            <DialogDescription>
              Deliver this executive briefing directly to your inbox formatted as a clean, responsive HTML email.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-muted-foreground">Recipient Email Address</label>
              <Input
                type="email"
                placeholder="name@example.com"
                value={targetEmail}
                onChange={(e) => setTargetEmail(e.target.value)}
              />
              {connectedEmail ? (
                <p className="text-xs text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5 mt-1">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Connected via Gmail ({connectedEmail})
                </p>
              ) : (
                <p className="text-xs text-muted-foreground mt-1">
                  Emails are dispatched using the Gmail API integration or developer preview simulator.
                </p>
              )}
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setShowSendDialog(false)}>
              Cancel
            </Button>
            <Button onClick={handleSendDigest} disabled={isPending} className="gap-2">
              {isPending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Dispatching...
                </>
              ) : (
                <>
                  <Send className="h-4 w-4" />
                  Dispatch Now
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* HTML Email Preview Dialog */}
      <Dialog open={showEmailPreview} onOpenChange={setShowEmailPreview}>
        <DialogContent className="sm:max-w-4xl max-h-[85vh] flex flex-col p-6">
          <DialogHeader className="pb-2 border-b">
            <DialogTitle className="flex items-center gap-2 text-base">
              <Mail className="h-4 w-4 text-primary" />
              HTML Email Template Preview
            </DialogTitle>
            <DialogDescription className="text-xs">
              Live rendering of the responsive email delivered to candidate inboxes.
            </DialogDescription>
          </DialogHeader>

          <div className="flex-1 overflow-auto rounded-lg border bg-white p-2 min-h-[480px]">
            <iframe
              srcDoc={digest.emailHtml}
              title="Career Digest Email Preview"
              className="w-full h-[540px] border-0 rounded"
              sandbox="allow-same-origin"
            />
          </div>

          <DialogFooter className="pt-3 border-t flex items-center justify-between sm:justify-between">
            <span className="text-xs text-muted-foreground">
              Clean RFC 2822 UTF-8 HTML format • Gmail, Apple Mail, Outlook compatible
            </span>
            <Button variant="outline" size="sm" onClick={() => setShowEmailPreview(false)}>
              Close Preview
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
