"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import { cn } from "@/lib/utils";
import {
  Briefcase,
  LayoutDashboard,
  FileText,
  Bookmark,
  KanbanSquare,
  BarChart3,
  MessageSquare,
  Sparkles,
  Settings,
  LogOut,
  Sun,
  Moon,
  Laptop,
  User,
  Flame,
  CreditCard,
  BookOpen,
  DollarSign,
  Newspaper,
  Share2,
  Cpu,
  Milestone,
  Users,
  ShieldCheck,
  Rocket,
  BookMarked,
  Users2,
  FileCode2,
  Terminal,
  MessageSquareQuote,
  Scale,
  Radar,
  Gauge,
  Award,
  SearchCheck,
  FileWarning,
  Eye,
  Send,
  Calculator,
  DoorOpen,
  ScrollText,
  GitPullRequest,
  FolderGit2,
  ScanSearch,
  Siren,
  PenTool,
  Gavel,
  PieChart,
  Trophy,
  FileCheck,
  ShieldAlert,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { logoutUserAction } from "@/app/actions/auth";

const navItems = [
  { name: "Overview", href: "/dashboard", icon: LayoutDashboard },
  { name: "Explore Startups", href: "/jobs/explore", icon: Flame },
  { name: "Company Radar", href: "/radar", icon: Radar },
  { name: "Resumes", href: "/resumes", icon: FileText },
  { name: "6s Eye-Scan Audit", href: "/resumes/audit", icon: Eye },
  { name: "Jobs", href: "/jobs", icon: Bookmark },
  { name: "JD Signal Decoder", href: "/jobs/decoder", icon: ScanSearch },
  { name: "Applications", href: "/applications", icon: KanbanSquare },
  { name: "Network & Referrals", href: "/network", icon: Users },
  { name: "Outreach Auditor", href: "/network/auditor", icon: Send },
  { name: "References", href: "/references", icon: ShieldCheck },
  { name: "Offers & TC", href: "/offers", icon: DollarSign },
  { name: "Compare Offers", href: "/offers/compare", icon: Scale },
  { name: "Contract Redlines", href: "/offers/contracts", icon: FileWarning },
  { name: "Equity & 409A", href: "/offers/equity", icon: PieChart },
  { name: "Transition Kit", href: "/offers/transition", icon: DoorOpen },
  { name: "30-60-90 Plan", href: "/onboarding", icon: Rocket },
  { name: "Analytics", href: "/analytics", icon: BarChart3 },
  { name: "Career Digest", href: "/digest", icon: Newspaper },
  { name: "Search Sprints", href: "/sprints", icon: Gauge },
  { name: "AI Coach", href: "/coach", icon: MessageSquare },
  { name: "Question Bank", href: "/coach/questions", icon: BookOpen },
  { name: "STAR Story Bank", href: "/coach/stories", icon: BookMarked },
  { name: "Interview Loops", href: "/coach/loop", icon: Users2 },
  { name: "Tech Screen Drills", href: "/coach/drills", icon: Terminal },
  { name: "PR Review Arena", href: "/coach/reviews", icon: GitPullRequest },
  { name: "SEV-1 Post-Mortems", href: "/coach/postmortem", icon: Siren },
  { name: "Hiring Committee", href: "/coach/hiring-committee", icon: Gavel },
  { name: "Screen Pitches", href: "/coach/pitches", icon: MessageSquareQuote },
  { name: "Narrative Shield", href: "/coach/narrative-shield", icon: ShieldAlert },
  { name: "Reverse Diligence", href: "/coach/diligence", icon: SearchCheck },
  { name: "System Architect", href: "/architect", icon: Cpu },
  { name: "Capacity Estimator", href: "/architect/estimator", icon: Calculator },
  { name: "Staff RFC Critic", href: "/architect/rfc-critic", icon: FileCheck },
  { name: "Case Studies", href: "/studies", icon: FileCode2 },
  { name: "Career Roadmap", href: "/trajectory", icon: Milestone },
  { name: "Leveling Audit", href: "/leveling", icon: Award },
  { name: "Resume Improver", href: "/improve", icon: Sparkles },
  { name: "Brand & LinkedIn", href: "/brand", icon: Share2 },
  { name: "Work-With-Me README", href: "/brand/manual", icon: ScrollText },
  { name: "Tech Content Studio", href: "/brand/content", icon: PenTool },
  { name: "Profile", href: "/profile", icon: User },
  { name: "GitHub Proof Audit", href: "/profile/github-audit", icon: FolderGit2 },
  { name: "Brag Doc Vault", href: "/profile/brag-doc", icon: Trophy },
  { name: "Billing & Credits", href: "/dashboard/billing", icon: CreditCard },
];

export function Sidebar({ className }: { className?: string } = {}) {
  const pathname = usePathname();
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  return (
    <aside className={cn("flex w-64 flex-col border-r border-border bg-card px-4 py-6", className)}>
      <div className="flex items-center gap-2 px-2 mb-8 group">
        <div className="bg-primary text-primary-foreground p-1.5 rounded-md group-hover:scale-105 transition-transform">
          <Briefcase size={20} />
        </div>
        <span className="font-semibold text-xl tracking-tight">CareerPilot</span>
      </div>

      <nav className="flex-1 space-y-1">
        {navItems.map((item) => {
          const isActive = pathname === item.href || (item.href !== "/dashboard" && pathname.startsWith(`${item.href}/`));
          return (
            <Link
              key={item.name}
              href={item.href}
              className={cn(
                "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                isActive
                  ? "bg-primary/10 text-primary"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              )}
            >
              <item.icon size={18} className={cn(isActive ? "text-primary" : "text-muted-foreground")} />
              {item.name}
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto pt-4 space-y-3 border-t border-border">
        {/* Theme Segmented Switcher */}
        <div className="px-1" suppressHydrationWarning>
          <div className="flex items-center justify-between mb-1.5 px-1">
            <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Theme</span>
          </div>
          <div className="grid grid-cols-3 gap-1 bg-muted/50 p-1 rounded-lg border border-border/50" suppressHydrationWarning>
            <button
              type="button"
              onClick={() => setTheme("light")}
              className={cn(
                "flex items-center justify-center gap-1.5 py-1.5 text-xs font-medium rounded-md transition-all cursor-pointer",
                mounted && theme === "light"
                  ? "bg-card text-foreground shadow-xs border border-border/50"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted/80"
              )}
              title="Light theme"
            >
              <Sun size={13} className={mounted && theme === "light" ? "text-amber-500" : ""} />
              <span>Light</span>
            </button>
            <button
              type="button"
              onClick={() => setTheme("dark")}
              className={cn(
                "flex items-center justify-center gap-1.5 py-1.5 text-xs font-medium rounded-md transition-all cursor-pointer",
                mounted && theme === "dark"
                  ? "bg-card text-foreground shadow-xs border border-border/50"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted/80"
              )}
              title="Dark theme"
            >
              <Moon size={13} className={mounted && theme === "dark" ? "text-primary" : ""} />
              <span>Dark</span>
            </button>
            <button
              type="button"
              onClick={() => setTheme("system")}
              className={cn(
                "flex items-center justify-center gap-1.5 py-1.5 text-xs font-medium rounded-md transition-all cursor-pointer",
                mounted && theme === "system"
                  ? "bg-card text-foreground shadow-xs border border-border/50"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted/80"
              )}
              title="System theme"
            >
              <Laptop size={13} />
              <span>Auto</span>
            </button>
          </div>
        </div>

        <form action={logoutUserAction}>
          <Button
            type="submit"
            variant="ghost"
            className="w-full justify-start gap-3 px-3 py-2 text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
          >
            <LogOut size={18} />
            Sign out
          </Button>
        </form>
      </div>
    </aside>
  );
}
