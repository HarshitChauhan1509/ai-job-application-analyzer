"use client";

import React, { useState, useTransition } from "react";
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
import { useToast } from "@/hooks/use-toast";
import { LowCreditsModal } from "@/components/credits/low-credits-modal";
import {
  Sparkles,
  Radar,
  CheckCircle2,
  Circle,
  ArrowRight,
  Plus,
  Trash2,
  Loader2,
  Zap,
  Pin,
  Flame,
  ListTodo,
  Clock,
} from "lucide-react";
import {
  AutopilotSignalItem,
  PipelineTelemetrySummary,
  SignalPriority,
} from "@/lib/ai/autopilot-scanner";
import {
  CareerTaskItem,
  createCareerTaskAction,
  toggleCareerTaskAction,
  deleteCareerTaskAction,
  generateAiDailyBattlePlanAction,
} from "@/app/actions/autopilot";

interface AutopilotActionCenterProps {
  initialSignals: AutopilotSignalItem[];
  telemetry: PipelineTelemetrySummary;
  initialTasks: CareerTaskItem[];
  initialCreditBalance: number;
}

const PRIORITY_STYLES: Record<string, string> = {
  URGENT: "bg-rose-500/15 text-rose-400 border-rose-500/30",
  HIGH: "bg-amber-500/15 text-amber-400 border-amber-500/30",
  MEDIUM: "bg-blue-500/15 text-blue-400 border-blue-500/30",
  LOW: "bg-muted text-muted-foreground border-border",
};

export function AutopilotActionCenter({
  initialSignals,
  telemetry,
  initialTasks,
  initialCreditBalance,
}: AutopilotActionCenterProps) {
  const { toast } = useToast();
  const [isPending, startTransition] = useTransition();

  const [signals] = useState<AutopilotSignalItem[]>(initialSignals);
  const [tasks, setTasks] = useState<CareerTaskItem[]>(initialTasks);
  const [creditBalance, setCreditBalance] = useState<number>(initialCreditBalance);
  const [lowCreditsOpen, setLowCreditsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<string>(
    initialSignals.length > 0 ? "signals" : "queue"
  );

  // Daily Battle Plan Executive Brief state
  const [battlePlan, setBattlePlan] = useState<{
    focusTheme: string;
    executiveBrief: string;
  } | null>(null);

  // Quick-add custom task state
  const [newTaskTitle, setNewTaskTitle] = useState("");
  const [newTaskPriority, setNewTaskPriority] = useState<SignalPriority>("HIGH");

  const openTasksCount = tasks.filter((t) => !t.isCompleted).length;
  const completedTasksCount = tasks.filter((t) => t.isCompleted).length;
  const urgentCount = signals.filter((s) => s.priority === "URGENT").length;

  const handleGenerateBattlePlan = () => {
    if (creditBalance < 1) {
      setLowCreditsOpen(true);
      return;
    }

    startTransition(async () => {
      const res = await generateAiDailyBattlePlanAction();
      if (!res.success) {
        if (res.error?.toLowerCase().includes("insufficient")) {
          setLowCreditsOpen(true);
        } else {
          toast({
            title: "Battle Plan Failed",
            description: res.error || "Unable to synthesize today's action plan.",
            variant: "destructive",
          });
        }
        return;
      }

      if (res.focusTheme && res.executiveBrief) {
        setBattlePlan({
          focusTheme: res.focusTheme,
          executiveBrief: res.executiveBrief,
        });
      }

      if (res.createdTasks && res.createdTasks.length > 0) {
        setTasks((prev) => [...res.createdTasks!, ...prev]);
      }

      if (res.creditBalance !== undefined) {
        setCreditBalance(res.creditBalance);
      }

      setActiveTab("queue");
      toast({
        title: "Daily Battle Plan Ready!",
        description:
          res.createdTasks && res.createdTasks.length > 0
            ? `Added ${res.createdTasks.length} prioritized tasks to your Execution Queue.`
            : "Your strategic briefing is ready above your queue.",
      });
    });
  };

  const handlePinSignalToQueue = (signal: AutopilotSignalItem) => {
    const alreadyExists = tasks.some(
      (t) => !t.isCompleted && t.title.toLowerCase().trim() === signal.title.toLowerCase().trim()
    );
    if (alreadyExists) {
      toast({
        title: "Already in Queue",
        description: "This action item is already pinned in your open execution queue.",
      });
      setActiveTab("queue");
      return;
    }

    startTransition(async () => {
      const res = await createCareerTaskAction({
        title: signal.title,
        description: signal.description,
        priority: signal.priority,
        category: signal.category,
        actionUrl: signal.actionUrl,
        applicationId: signal.applicationId,
        source: "SYSTEM",
      });

      if (res.success && res.task) {
        setTasks((prev) => [res.task!, ...prev]);
        toast({
          title: "Pinned to Execution Queue",
          description: signal.title,
        });
      }
    });
  };

  const handleAddCustomTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;

    startTransition(async () => {
      const res = await createCareerTaskAction({
        title: newTaskTitle,
        priority: newTaskPriority,
        category: "CUSTOM",
        source: "MANUAL",
      });

      if (!res.success || !res.task) {
        toast({
          title: "Failed to Add Task",
          description: res.error || "Could not create task.",
          variant: "destructive",
        });
        return;
      }

      setTasks((prev) => [res.task!, ...prev]);
      setNewTaskTitle("");
      toast({
        title: "Task Added",
        description: "Saved to your Execution Queue.",
      });
    });
  };

  const handleToggleTask = (task: CareerTaskItem) => {
    const nextState = !task.isCompleted;
    setTasks((prev) =>
      prev.map((t) =>
        t.id === task.id
          ? {
              ...t,
              isCompleted: nextState,
              completedAt: nextState ? new Date().toISOString() : null,
            }
          : t
      )
    );

    startTransition(async () => {
      const res = await toggleCareerTaskAction(task.id, nextState);
      if (!res.success) {
        // revert on error
        setTasks((prev) =>
          prev.map((t) => (t.id === task.id ? { ...t, isCompleted: task.isCompleted } : t))
        );
      }
    });
  };

  const handleDeleteTask = (taskId: string) => {
    const backup = tasks;
    setTasks((prev) => prev.filter((t) => t.id !== taskId));

    startTransition(async () => {
      const res = await deleteCareerTaskAction(taskId);
      if (!res.success) {
        setTasks(backup);
      }
    });
  };

  return (
    <>
      <Card className="border-indigo-500/25 bg-gradient-to-br from-indigo-950/10 via-card to-background shadow-sm">
        <CardHeader className="border-b border-border/60 pb-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2.5 flex-wrap">
                <div className="h-8 w-8 rounded-lg bg-indigo-500/15 border border-indigo-500/25 flex items-center justify-center text-indigo-400">
                  <Radar size={18} />
                </div>
                <CardTitle className="text-lg font-bold flex items-center gap-2">
                  Daily Autopilot &amp; Action Command Center
                  <Badge variant="outline" className="text-[10px] bg-indigo-500/10 text-indigo-400 border-indigo-500/25">
                    Phase 29
                  </Badge>
                </CardTitle>
              </div>
              <CardDescription className="text-xs">
                Real-time signals across follow-ups, pending thank-yous, warm referrals, and offer deadlines—prioritized for highest leverage.
              </CardDescription>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {urgentCount > 0 && (
                <Badge className="bg-rose-500/15 text-rose-400 border border-rose-500/30 text-xs gap-1">
                  <Flame size={12} /> {urgentCount} Urgent
                </Badge>
              )}
              <Badge variant="secondary" className="font-mono text-xs gap-1">
                <Zap size={12} className="text-amber-500" /> {creditBalance} Credits
              </Badge>
              <Button
                size="sm"
                onClick={handleGenerateBattlePlan}
                disabled={isPending}
                className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs gap-1.5 h-8 shadow-xs"
              >
                {isPending ? (
                  <Loader2 size={13} className="animate-spin" />
                ) : (
                  <Sparkles size={13} />
                )}
                <span>AI Daily Battle Plan (1 Credit)</span>
              </Button>
            </div>
          </div>

          {/* Synthesized Executive Battle Plan Callout */}
          {battlePlan && (
            <div className="mt-4 rounded-xl border border-indigo-500/30 bg-indigo-500/10 p-3.5 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-indigo-300 flex items-center gap-1.5 uppercase tracking-wider">
                  <Sparkles size={13} /> Today&apos;s Focus: {battlePlan.focusTheme}
                </span>
                <Badge variant="outline" className="text-[10px] border-indigo-400/30 text-indigo-300">
                  Executive Brief
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">
                {battlePlan.executiveBrief}
              </p>
            </div>
          )}
        </CardHeader>

        <CardContent className="pt-4">
          <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <TabsList className="grid grid-cols-2 w-full sm:w-auto bg-muted/60 p-1 rounded-lg">
                <TabsTrigger value="signals" className="text-xs gap-1.5 px-4">
                  <Radar size={13} />
                  <span>Live Signals ({signals.length})</span>
                </TabsTrigger>
                <TabsTrigger value="queue" className="text-xs gap-1.5 px-4">
                  <ListTodo size={13} />
                  <span>Execution Queue ({openTasksCount})</span>
                </TabsTrigger>
              </TabsList>

              <div className="flex items-center gap-3 text-[11px] text-muted-foreground">
                <span className="flex items-center gap-1">
                  <Clock size={12} /> {telemetry.overdueFollowUps} Follow-ups due
                </span>
                <span>•</span>
                <span className="text-emerald-400 font-medium">
                  {completedTasksCount} Completed
                </span>
              </div>
            </div>

            {/* TAB 1: LIVE PIPELINE SIGNALS */}
            <TabsContent value="signals" className="mt-0 space-y-2.5">
              {signals.length === 0 ? (
                <div className="py-8 text-center border border-dashed border-border/80 rounded-xl bg-muted/10 space-y-2 px-4">
                  <CheckCircle2 size={24} className="mx-auto text-emerald-500" />
                  <p className="text-sm font-medium">Zero Urgent Bottlenecks Detected</p>
                  <p className="text-xs text-muted-foreground max-w-md mx-auto">
                    Your thank-you notes, follow-up nudges, and active interviews are all caught up. Generate an AI Daily Battle Plan or add custom tasks in your Execution Queue!
                  </p>
                </div>
              ) : (
                <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
                  {signals.map((sig) => (
                    <div
                      key={sig.id}
                      className="p-3 rounded-xl border border-border/70 bg-card/60 hover:bg-muted/30 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <Badge
                            variant="outline"
                            className={`text-[10px] font-semibold ${PRIORITY_STYLES[sig.priority]}`}
                          >
                            {sig.priority}
                          </Badge>
                          <Badge variant="secondary" className="text-[10px]">
                            {sig.badgeText}
                          </Badge>
                          <span className="text-xs font-semibold text-foreground truncate">
                            {sig.title}
                          </span>
                        </div>
                        <p className="text-xs text-muted-foreground leading-relaxed line-clamp-2">
                          {sig.description}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handlePinSignalToQueue(sig)}
                          disabled={isPending}
                          className="h-8 px-2.5 text-xs text-muted-foreground hover:text-foreground gap-1"
                          title="Pin to Execution Queue"
                        >
                          <Pin size={13} />
                          <span className="hidden md:inline">Pin</span>
                        </Button>
                        <Link href={sig.actionUrl}>
                          <Button size="sm" variant="outline" className="h-8 text-xs gap-1">
                            <span>{sig.actionLabel}</span>
                            <ArrowRight size={12} />
                          </Button>
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </TabsContent>

            {/* TAB 2: PERSISTENT EXECUTION QUEUE */}
            <TabsContent value="queue" className="mt-0 space-y-3">
              {/* Quick Add Custom Task Bar */}
              <form onSubmit={handleAddCustomTask} className="flex flex-col sm:flex-row gap-2">
                <Input
                  value={newTaskTitle}
                  onChange={(e) => setNewTaskTitle(e.target.value)}
                  placeholder="Add action item (e.g. Review Stripe RFC doc, ping recruiter by 3pm)..."
                  className="h-9 text-xs flex-1 bg-background"
                />
                <div className="flex items-center gap-2">
                  <select
                    value={newTaskPriority}
                    onChange={(e) => setNewTaskPriority(e.target.value as SignalPriority)}
                    className="h-9 rounded-md border border-input bg-background px-2.5 text-xs"
                  >
                    <option value="URGENT">Urgent</option>
                    <option value="HIGH">High</option>
                    <option value="MEDIUM">Medium</option>
                    <option value="LOW">Low</option>
                  </select>
                  <Button
                    type="submit"
                    size="sm"
                    disabled={isPending || !newTaskTitle.trim()}
                    className="h-9 px-3 text-xs gap-1"
                  >
                    <Plus size={14} /> Add Task
                  </Button>
                </div>
              </form>

              {tasks.length === 0 ? (
                <div className="py-8 text-center border border-dashed border-border/80 rounded-xl bg-muted/10 space-y-2 px-4">
                  <ListTodo size={24} className="mx-auto text-muted-foreground/60" />
                  <p className="text-sm font-medium">Execution Queue is Empty</p>
                  <p className="text-xs text-muted-foreground">
                    Click <strong>AI Daily Battle Plan (1 Credit)</strong> above or pin any Live Signal to track your daily moves.
                  </p>
                </div>
              ) : (
                <div className="space-y-2 max-h-[320px] overflow-y-auto pr-1">
                  {tasks.map((task) => (
                    <div
                      key={task.id}
                      className={`p-3 rounded-xl border transition-all flex items-start justify-between gap-3 ${
                        task.isCompleted
                          ? "border-border/40 bg-muted/20 opacity-65"
                          : "border-border/80 bg-card/70 hover:bg-muted/30"
                      }`}
                    >
                      <div className="flex items-start gap-3 min-w-0 flex-1">
                        <button
                          type="button"
                          onClick={() => handleToggleTask(task)}
                          className="mt-0.5 text-muted-foreground hover:text-emerald-400 transition-colors shrink-0"
                          aria-label={task.isCompleted ? "Mark incomplete" : "Mark complete"}
                        >
                          {task.isCompleted ? (
                            <CheckCircle2 size={18} className="text-emerald-500" />
                          ) : (
                            <Circle size={18} />
                          )}
                        </button>

                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <Badge
                              variant="outline"
                              className={`text-[10px] ${PRIORITY_STYLES[task.priority] || PRIORITY_STYLES.MEDIUM}`}
                            >
                              {task.priority}
                            </Badge>
                            {task.source === "AI_PLAN" && (
                              <Badge variant="secondary" className="text-[10px] text-indigo-400">
                                AI Plan
                              </Badge>
                            )}
                            <span
                              className={`text-xs font-semibold ${
                                task.isCompleted ? "line-through text-muted-foreground" : "text-foreground"
                              }`}
                            >
                              {task.title}
                            </span>
                          </div>
                          {task.description && (
                            <p className="text-xs text-muted-foreground leading-relaxed">
                              {task.description}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {task.actionUrl && (
                          <Link href={task.actionUrl}>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-7 px-2 text-xs text-primary hover:bg-primary/10"
                              title="Go to workspace"
                            >
                              <ArrowRight size={13} />
                            </Button>
                          </Link>
                        )}
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDeleteTask(task.id)}
                          className="h-7 w-7 text-muted-foreground hover:text-destructive"
                          title="Delete task"
                        >
                          <Trash2 size={13} />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      <LowCreditsModal
        open={lowCreditsOpen}
        onOpenChange={setLowCreditsOpen}
        requiredCredits={1}
        currentBalance={creditBalance}
        actionName="Synthesize AI Daily Battle Plan"
      />
    </>
  );
}
