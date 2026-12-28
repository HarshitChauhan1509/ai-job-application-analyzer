"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import {
  Sparkles,
  Copy,
  Check,
  Share2,
  ExternalLink,
  Loader2,
  RefreshCw,
  Zap,
  Globe,
  Award,
  BookOpen,
  ArrowRight,
  TrendingUp,
  CheckCircle2,
  ShieldCheck,
  FolderGit2,
  Star,
  Layers,
  Search,
  ScrollText,
  PenTool,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { LowCreditsModal } from "@/components/credits/low-credits-modal";
import {
  BrandPageData,
  generatePersonalBrandAction,
  applyBrandToProfileAction,
} from "@/app/actions/brand";
import { PersonalBrandStrategy, BrandHeadlineOption } from "@/lib/ai/brand-generator";

function LinkedinIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z" />
      <rect x="2" y="9" width="4" height="12" />
      <circle cx="4" cy="2" r="2" />
    </svg>
  );
}

interface BrandClientProps {
  initialData: BrandPageData;
  initialStrategy?: PersonalBrandStrategy | null;
}

export function BrandClient({ initialData, initialStrategy }: BrandClientProps) {
  const { toast } = useToast();
  const [data, setData] = useState<BrandPageData>(initialData);
  const [strategy, setStrategy] = useState<PersonalBrandStrategy | null>(initialStrategy || null);
  const [targetRole, setTargetRole] = useState(initialData.targetRole || "Senior Fullstack Engineer");

  const [activeHeadline, setActiveHeadline] = useState(data.currentHeadline || "");
  const [activeBio, setActiveBio] = useState(data.currentBio || "");

  const [isGenerating, startGenerateTransition] = useTransition();
  const [isApplying, startApplyTransition] = useTransition();
  const [lowCreditsOpen, setLowCreditsOpen] = useState(false);
  const [copiedKeys, setCopiedKeys] = useState<Record<string, boolean>>({});

  const handleCopy = (key: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKeys((prev) => ({ ...prev, [key]: true }));
    toast({
      title: "Copied to Clipboard",
      description: "Ready to paste into your LinkedIn profile.",
    });
    setTimeout(() => {
      setCopiedKeys((prev) => ({ ...prev, [key]: false }));
    }, 2000);
  };

  const handleGenerate = () => {
    startGenerateTransition(async () => {
      const res = await generatePersonalBrandAction({ targetRole });
      if (res.success && res.strategy) {
        setStrategy(res.strategy);
        if (res.remainingCredits !== undefined) {
          setData((prev) => ({ ...prev, creditBalance: res.remainingCredits! }));
        }
        toast({
          title: "Brand Strategy Generated!",
          description: "Optimized headlines, About narrative, and recruiter keywords are ready.",
        });
      } else if (res.lowCredits) {
        setLowCreditsOpen(true);
      } else {
        toast({
          variant: "destructive",
          title: "Generation Failed",
          description: res.error || "Could not generate personal brand strategy.",
        });
      }
    });
  };

  const handleApplyHeadline = (headline: string) => {
    startApplyTransition(async () => {
      const res = await applyBrandToProfileAction({ headline });
      if (res.success) {
        setActiveHeadline(headline);
        setData((prev) => ({ ...prev, currentHeadline: headline }));
        toast({
          title: "Headline Synchronized!",
          description: "Updated your CareerPilot profile and public portfolio.",
        });
      } else {
        toast({
          variant: "destructive",
          title: "Update Failed",
          description: res.error || "Failed to update profile headline.",
        });
      }
    });
  };

  const handleApplyBio = (bio: string) => {
    startApplyTransition(async () => {
      const res = await applyBrandToProfileAction({ bio });
      if (res.success) {
        setActiveBio(bio);
        setData((prev) => ({ ...prev, currentBio: bio }));
        toast({
          title: "Bio Synchronized!",
          description: "Updated your CareerPilot profile and public portfolio.",
        });
      } else {
        toast({
          variant: "destructive",
          title: "Update Failed",
          description: res.error || "Failed to update profile bio.",
        });
      }
    });
  };

  return (
    <div className="space-y-8 max-w-6xl mx-auto pb-12">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">AI LinkedIn & Personal Brand Studio</h1>
            <Badge variant="outline" className="text-xs bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20">
              Inbound Magnet
            </Badge>
          </div>
          <p className="text-muted-foreground mt-1 text-sm sm:text-base">
            Optimize your LinkedIn headline, About section, and featured proof-of-work to rank higher in recruiter search filters.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <Link href="/brand/manual">
            <Button variant="outline" size="sm" className="gap-2 border-blue-500/30 hover:border-blue-500/60">
              <ScrollText className="h-4 w-4 text-blue-500" />
              Work-With-Me Manual
            </Button>
          </Link>
          <Link href="/brand/content">
            <Button variant="outline" size="sm" className="gap-2 border-sky-500/30 hover:border-sky-500/60">
              <PenTool className="h-4 w-4 text-sky-500" />
              Tech Content Studio
            </Button>
          </Link>
          <Link href="/profile">
            <Button variant="outline" size="sm" className="gap-2">
              <Share2 className="h-4 w-4" />
              My Public Portfolio
            </Button>
          </Link>
          <a
            href={data.linkedin ? (data.linkedin.startsWith("http") ? data.linkedin : `https://${data.linkedin}`) : "https://linkedin.com"}
            target="_blank"
            rel="noopener noreferrer"
          >
            <Button variant="outline" size="sm" className="gap-2">
              <LinkedinIcon className="h-4 w-4 text-blue-600" />
              Open LinkedIn
              <ExternalLink className="h-3 w-3" />
            </Button>
          </a>
        </div>
      </div>

      {/* Target Role & Generator Bar */}
      <Card className="border border-primary/20 bg-gradient-to-r from-primary/5 via-background to-background shadow-xs">
        <CardContent className="p-4 sm:p-6">
          <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
            <div className="flex-1 space-y-1">
              <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                <Search className="h-3.5 w-3.5 text-primary" />
                Target Engineering Role / Positioning
              </label>
              <div className="flex items-center gap-2">
                <Input
                  value={targetRole}
                  onChange={(e) => setTargetRole(e.target.value)}
                  placeholder="e.g. Senior Fullstack Engineer, Founding Backend Lead"
                  className="max-w-md bg-background"
                />
                <span className="text-xs text-muted-foreground hidden sm:inline">
                  Balance: <strong className="text-foreground">{data.creditBalance}</strong> credits
                </span>
              </div>
            </div>

            <Button
              onClick={handleGenerate}
              disabled={isGenerating}
              className="gap-2 shadow-sm shrink-0 self-end md:self-center"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Synthesizing Brand Strategy...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4 text-amber-300" />
                  Generate Brand Package (2 Credits)
                </>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Simulated Live LinkedIn Profile Banner Preview */}
      <Card className="border overflow-hidden shadow-sm">
        {/* Banner */}
        <div className="h-28 sm:h-36 bg-gradient-to-r from-blue-700 via-indigo-600 to-sky-700 relative">
          <div className="absolute right-4 top-4 flex items-center gap-2 bg-black/30 backdrop-blur-xs px-2.5 py-1 rounded-full text-[11px] font-medium text-white">
            <LinkedinIcon className="h-3.5 w-3.5" />
            Live Search Card Simulation
          </div>
        </div>

        <CardContent className="pt-0 relative px-6 pb-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-end justify-between gap-4 -mt-12 sm:-mt-16 mb-4">
            <div className="flex items-end gap-4">
              <Avatar className="h-24 w-24 sm:h-28 sm:w-28 rounded-full border-4 border-background shadow-md">
                <AvatarFallback className="bg-primary text-primary-foreground text-2xl font-bold">
                  {data.candidateName.slice(0, 2).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <h2 className="text-xl sm:text-2xl font-bold">{data.candidateName}</h2>
                  <Badge variant="secondary" className="text-[10px] bg-emerald-500/10 text-emerald-600 border-emerald-500/20">
                    Open to Work
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground">
                  {data.username ? `careerpilot.app/p/${data.username}` : data.email}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <span>500+ connections</span>
              <span>•</span>
              <span className="text-blue-600 dark:text-blue-400 font-medium">Contact info</span>
            </div>
          </div>

          {/* Active Live Headline on Card */}
          <div className="p-3 rounded-lg bg-muted/40 border border-border/70 space-y-1">
            <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block">
              Active LinkedIn & Portfolio Headline:
            </span>
            <p className="text-sm font-medium leading-snug">
              {activeHeadline || (
                <span className="text-muted-foreground italic">
                  No headline set yet. Select an AI strategy below to apply with 1 click.
                </span>
              )}
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Main Tabs Hub */}
      <Tabs defaultValue="headlines" className="w-full">
        <TabsList className="grid grid-cols-2 md:grid-cols-4 w-full">
          <TabsTrigger value="headlines" className="text-xs sm:text-sm">
            Headlines (3 Angles)
          </TabsTrigger>
          <TabsTrigger value="about" className="text-xs sm:text-sm">
            About Section
          </TabsTrigger>
          <TabsTrigger value="keywords" className="text-xs sm:text-sm">
            Recruiter SEO (RecFilter)
          </TabsTrigger>
          <TabsTrigger value="featured" className="text-xs sm:text-sm">
            Featured Projects
          </TabsTrigger>
        </TabsList>

        {/* Tab 1: Headlines */}
        <TabsContent value="headlines" className="space-y-4 pt-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-semibold">Strategic LinkedIn Headline Variations</h3>
              <p className="text-xs text-muted-foreground">
                Tailored for the 220-character LinkedIn headline limit. Recruiters see this in every search result.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4">
            {(strategy?.headlines || []).length === 0 ? (
              <Card className="border border-dashed p-8 text-center bg-muted/20">
                <Sparkles className="h-8 w-8 text-primary mx-auto mb-2 opacity-70" />
                <h4 className="font-semibold text-sm">No Strategy Generated Yet</h4>
                <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto">
                  Click &ldquo;Generate Brand Package&rdquo; above to synthesize 3 targeted headline strategies for your profile.
                </p>
              </Card>
            ) : (
              strategy!.headlines.map((item, idx) => (
                <Card
                  key={item.id}
                  className={`border transition-all hover:border-primary/40 ${
                    activeHeadline === item.headline ? "ring-2 ring-primary/40 bg-primary/5" : ""
                  }`}
                >
                  <CardHeader className="pb-2">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Badge
                          variant="outline"
                          className={
                            item.id === "metric"
                              ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/20"
                              : item.id === "depth"
                              ? "bg-purple-500/10 text-purple-600 border-purple-500/20"
                              : "bg-blue-500/10 text-blue-600 border-blue-500/20"
                          }
                        >
                          Angle {idx + 1}: {item.strategyName}
                        </Badge>
                        <span className="text-[11px] text-muted-foreground font-mono">
                          {item.headline.length}/220 chars
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleCopy(`hl-${item.id}`, item.headline)}
                          className="h-8 text-xs gap-1.5"
                        >
                          {copiedKeys[`hl-${item.id}`] ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-emerald-500" />
                              Copied
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" />
                              Copy
                            </>
                          )}
                        </Button>
                        <Button
                          size="sm"
                          variant={activeHeadline === item.headline ? "secondary" : "default"}
                          disabled={isApplying || activeHeadline === item.headline}
                          onClick={() => handleApplyHeadline(item.headline)}
                          className="h-8 text-xs gap-1.5"
                        >
                          {activeHeadline === item.headline ? (
                            <>
                              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                              Active Headline
                            </>
                          ) : (
                            <>
                              <Share2 className="h-3.5 w-3.5" />
                              Apply to Profile
                            </>
                          )}
                        </Button>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="p-3 rounded-lg bg-card border font-medium text-sm leading-relaxed select-all">
                      {item.headline}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-muted-foreground pt-1 border-t border-border/50">
                      <div>
                        <strong className="text-foreground">Target Audience:</strong> {item.targetAudience}
                      </div>
                      <div>
                        <strong className="text-foreground">Strategic Signal:</strong> {item.strengths}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        </TabsContent>

        {/* Tab 2: About Section */}
        <TabsContent value="about" className="space-y-4 pt-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-semibold">LinkedIn &ldquo;About&rdquo; Narrative (Hook-Story-Offer)</h3>
              <p className="text-xs text-muted-foreground">
                Structured to captivate recruiters in the first 3 lines before the &ldquo;see more&rdquo; fold.
              </p>
            </div>
            {strategy?.aboutSection && (
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleCopy("about-full", strategy.aboutSection.fullText)}
                  className="gap-1.5 text-xs h-8"
                >
                  {copiedKeys["about-full"] ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                  Copy Full About
                </Button>
                <Button
                  size="sm"
                  disabled={isApplying}
                  onClick={() => handleApplyBio(strategy.aboutSection.fullText)}
                  className="gap-1.5 text-xs h-8"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Apply as Profile Bio
                </Button>
              </div>
            )}
          </div>

          {!strategy?.aboutSection ? (
            <Card className="border border-dashed p-8 text-center bg-muted/20">
              <Sparkles className="h-8 w-8 text-primary mx-auto mb-2 opacity-70" />
              <h4 className="font-semibold text-sm">No Narrative Generated Yet</h4>
              <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto">
                Generate the brand package above to synthesize a complete 4-stage narrative.
              </p>
            </Card>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Structured Breakdown */}
              <div className="space-y-3">
                <Card className="border">
                  <CardHeader className="py-2.5 px-4 bg-muted/30 border-b">
                    <CardTitle className="text-xs font-semibold uppercase tracking-wider text-primary flex items-center justify-between">
                      <span>1. The Hook (Above the &ldquo;See More&rdquo; Fold)</span>
                      <Button
                        variant="ghost"
                        size="xs"
                        onClick={() => handleCopy("hook", strategy.aboutSection.hookParagraph)}
                        className="h-6 text-[11px]"
                      >
                        Copy
                      </Button>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="p-4 text-xs sm:text-sm leading-relaxed">
                    {strategy.aboutSection.hookParagraph}
                  </CardContent>
                </Card>

                <Card className="border">
                  <CardHeader className="py-2.5 px-4 bg-muted/30 border-b">
                    <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center justify-between">
                      <span>2. Career Trajectory & Philosophy</span>
                      <Button
                        variant="ghost"
                        size="xs"
                        onClick={() => handleCopy("story", strategy.aboutSection.storyParagraph)}
                        className="h-6 text-[11px]"
                      >
                        Copy
                      </Button>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="p-4 text-xs sm:text-sm leading-relaxed">
                    {strategy.aboutSection.storyParagraph}
                  </CardContent>
                </Card>

                <Card className="border">
                  <CardHeader className="py-2.5 px-4 bg-muted/30 border-b">
                    <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center justify-between">
                      <span>3. Quantified Proof Points & Projects</span>
                      <Button
                        variant="ghost"
                        size="xs"
                        onClick={() => handleCopy("proof", strategy.aboutSection.proofPointsParagraph)}
                        className="h-6 text-[11px]"
                      >
                        Copy
                      </Button>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="p-4 text-xs sm:text-sm leading-relaxed whitespace-pre-line">
                    {strategy.aboutSection.proofPointsParagraph}
                  </CardContent>
                </Card>

                <Card className="border">
                  <CardHeader className="py-2.5 px-4 bg-muted/30 border-b">
                    <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center justify-between">
                      <span>4. Target Opportunity & Offer</span>
                      <Button
                        variant="ghost"
                        size="xs"
                        onClick={() => handleCopy("offer", strategy.aboutSection.offerParagraph)}
                        className="h-6 text-[11px]"
                      >
                        Copy
                      </Button>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="p-4 text-xs sm:text-sm leading-relaxed">
                    {strategy.aboutSection.offerParagraph}
                  </CardContent>
                </Card>
              </div>

              {/* Live Preview Full Editor */}
              <Card className="border flex flex-col justify-between">
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-sm font-semibold">Full Narrative Preview</CardTitle>
                    <span className="text-xs text-muted-foreground font-mono">
                      {strategy.aboutSection.characterCount} / 2,600 chars
                    </span>
                  </div>
                  <CardDescription className="text-xs">
                    Live copy-ready format with line breaks and formatting
                  </CardDescription>
                </CardHeader>
                <CardContent className="flex-1">
                  <Textarea
                    readOnly
                    value={strategy.aboutSection.fullText}
                    className="h-96 text-xs sm:text-sm font-sans leading-relaxed resize-none bg-muted/20"
                  />
                </CardContent>
                <CardFooter className="pt-2 border-t flex items-center justify-between">
                  <span className="text-[11px] text-muted-foreground">
                    Tip: LinkedIn displays up to 2,600 characters in the About summary.
                  </span>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleCopy("about-full-bottom", strategy.aboutSection.fullText)}
                    className="text-xs gap-1.5 h-8"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    Copy Narrative
                  </Button>
                </CardFooter>
              </Card>
            </div>
          )}
        </TabsContent>

        {/* Tab 3: Recruiter SEO Keywords */}
        <TabsContent value="keywords" className="space-y-4 pt-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-semibold">LinkedIn SEO & Recruiter Search Keywords (RecFilter)</h3>
              <p className="text-xs text-muted-foreground">
                High-frequency search terms technical recruiters and sourcers use in boolean search strings.
              </p>
            </div>
            {strategy?.seoKeywords && strategy.seoKeywords.length > 0 && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleCopy("keywords-csv", strategy.seoKeywords.join(", "))}
                className="gap-1.5 text-xs h-8 self-start sm:self-auto"
              >
                {copiedKeys["keywords-csv"] ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                Copy as CSV List
              </Button>
            )}
          </div>

          <Card className="border">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium">Extracted High-Intent Search Tags</CardTitle>
              <CardDescription className="text-xs">
                Incorporate these into your LinkedIn Skills section, experience bullets, and headline.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-2">
                {(strategy?.seoKeywords || data.extractedSkills).map((kw) => (
                  <Badge
                    key={kw}
                    variant="secondary"
                    className="text-xs py-1 px-3 bg-muted/80 hover:bg-muted border border-border/80 flex items-center gap-1.5 transition-colors"
                  >
                    <CheckCircle2 className="h-3 w-3 text-emerald-500" />
                    {kw}
                  </Badge>
                ))}
              </div>
            </CardContent>
            <CardFooter className="pt-3 border-t bg-muted/10 text-xs text-muted-foreground">
              Having 10+ matching skills on your LinkedIn profile increases recruiter search appearances by up to 4.2x.
            </CardFooter>
          </Card>
        </TabsContent>

        {/* Tab 4: Featured Projects */}
        <TabsContent value="featured" className="space-y-4 pt-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-semibold">Featured Projects & Proof-of-Work Cards</h3>
              <p className="text-xs text-muted-foreground">
                Formatted specifically for LinkedIn&apos;s &ldquo;Featured&rdquo; section to showcase code repositories and live applications.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {(strategy?.featuredProjectCards || []).map((card, idx) => (
              <Card key={idx} className="border flex flex-col justify-between hover:border-primary/40 transition-colors">
                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <FolderGit2 className="h-4 w-4 text-primary" />
                        <CardTitle className="text-sm font-bold">{card.title}</CardTitle>
                      </div>
                      <Badge variant="outline" className="text-[10px] bg-emerald-500/10 text-emerald-600 border-emerald-500/20">
                        {card.metricsOrOutcome}
                      </Badge>
                    </div>
                    <Button
                      variant="ghost"
                      size="xs"
                      onClick={() => handleCopy(`proj-${idx}`, `${card.title}\n${card.description}\n${card.metricsOrOutcome}`)}
                      className="h-7 text-xs gap-1"
                    >
                      <Copy className="h-3 w-3" />
                      Copy
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3 pt-2">
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    {card.description}
                  </p>
                  <div className="flex flex-wrap gap-1.5 pt-2 border-t border-border/50">
                    {card.tags.map((t) => (
                      <span key={t} className="text-[10px] px-2 py-0.5 rounded bg-muted text-muted-foreground font-mono">
                        {t}
                      </span>
                    ))}
                  </div>
                </CardContent>
                {card.url && (
                  <CardFooter className="pt-2 border-t text-xs">
                    <a
                      href={card.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-primary hover:underline flex items-center gap-1 font-medium"
                    >
                      View Repository
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </CardFooter>
                )}
              </Card>
            ))}
          </div>
        </TabsContent>
      </Tabs>

      {/* Low Credits Upgrade Dialog */}
      <LowCreditsModal
        open={lowCreditsOpen}
        onOpenChange={setLowCreditsOpen}
        actionName="AI LinkedIn Brand Strategy"
        requiredCredits={2}
        currentBalance={data.creditBalance}
      />
    </div>
  );
}
