/* eslint-disable @typescript-eslint/no-explicit-any, @typescript-eslint/no-unused-vars */
"use client";

import React, { useState, useEffect } from "react";
import { DragDropContext, Droppable, Draggable, DropResult } from "@hello-pangea/dnd";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Building, MapPin, MoreHorizontal, Calendar, ArrowRight, Search, Send } from "lucide-react";
import Link from "next/link";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { updateApplicationStatusAction } from "@/app/actions/application";
import { formatDate } from "@/lib/format-date";
import { OutreachModal } from "@/components/dashboard/outreach-modal";
import { QuickEmailLogDialog } from "@/components/dashboard/quick-email-log-dialog";
import { MailboxSyncDialog } from "@/components/dashboard/mailbox-sync-dialog";
import { QuickJobClipDialog } from "@/components/dashboard/quick-job-clip-dialog";
import { FollowUpNudgeDialog } from "@/components/dashboard/followup-nudge-dialog";
import { ExtensionGuideDialog } from "@/components/dashboard/extension-guide-dialog";
import { DataPortabilityDialog } from "@/components/portability/data-portability-dialog";

// Mock data types
type Application = {
  id: string;
  company: string;
  position: string;
  location: string;
  match: number;
  date: string;
  status: string;
};

type Column = {
  id: string;
  title: string;
  applicationIds: string[];
};

type BoardData = {
  applications: Record<string, Application>;
  columns: Record<string, Column>;
  columnOrder: string[];
};

const DEFAULT_COLUMNS = {
  "SAVED": { id: "SAVED", title: "Saved", applicationIds: [] },
  "APPLIED": { id: "APPLIED", title: "Applied", applicationIds: [] },
  "SCREENING": { id: "SCREENING", title: "Screening", applicationIds: [] },
  "INTERVIEW": { id: "INTERVIEW", title: "Interview", applicationIds: [] },
  "OFFER": { id: "OFFER", title: "Offer", applicationIds: [] },
  "REJECTED": { id: "REJECTED", title: "Rejected", applicationIds: [] },
};
const COLUMN_ORDER = ["SAVED", "APPLIED", "SCREENING", "INTERVIEW", "OFFER", "REJECTED"];

function buildBoardData(initialApplications: Record<string, any>[]): BoardData {
  const apps: Record<string, Application> = {};
  const cols = JSON.parse(JSON.stringify(DEFAULT_COLUMNS));

  initialApplications.forEach((app) => {
    const match = app.job?.jobMatches?.[0]?.overallScore ?? (app.job?.analysis ? 75 : 0);
    apps[app.id] = {
      id: app.id,
      company: app.job?.company || "Unknown",
      position: app.job?.position || "Unknown",
      location: app.job?.location || "Remote",
      match,
      date: formatDate(app.updatedAt),
      status: app.status || "SAVED",
    };

    const status = app.status || "SAVED";
    if (cols[status]) {
      cols[status].applicationIds.push(app.id);
    }
  });

  return {
    applications: apps,
    columns: cols,
    columnOrder: COLUMN_ORDER,
  };
}

export function KanbanBoard({ initialApplications = [] }: { initialApplications?: Record<string, any>[] }) {
  const [searchQuery, setSearchQuery] = useState("");
  const [outreachApp, setOutreachApp] = useState<Application | null>(null);
  const [data, setData] = useState<BoardData>(() => buildBoardData(initialApplications));
  
  const [isMounted, setIsMounted] = useState(false);

  // Sync board state when server revalidates initialApplications (e.g., after Gmail sync or Quick Log)
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setData(buildBoardData(initialApplications));
  }, [initialApplications]);

  // Fix hydration issues with react-beautiful-dnd
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setIsMounted(true);
  }, []);

  const onDragEnd = async (result: DropResult) => {
    const { destination, source, draggableId } = result;

    if (!destination) return;

    if (
      destination.droppableId === source.droppableId &&
      destination.index === source.index
    ) {
      return;
    }

    const startColumn = data.columns[source.droppableId];
    const finishColumn = data.columns[destination.droppableId];

    // Moving within the same column
    if (startColumn === finishColumn) {
      const newApplicationIds = Array.from(startColumn.applicationIds);
      newApplicationIds.splice(source.index, 1);
      newApplicationIds.splice(destination.index, 0, draggableId);

      const newColumn = {
        ...startColumn,
        applicationIds: newApplicationIds,
      };

      setData({
        ...data,
        columns: {
          ...data.columns,
          [newColumn.id]: newColumn,
        },
      });
      return;
    }

    // Moving from one column to another
    const startApplicationIds = Array.from(startColumn.applicationIds);
    startApplicationIds.splice(source.index, 1);
    const newStart = {
      ...startColumn,
      applicationIds: startApplicationIds,
    };

    const finishApplicationIds = Array.from(finishColumn.applicationIds);
    finishApplicationIds.splice(destination.index, 0, draggableId);
    const newFinish = {
      ...finishColumn,
      applicationIds: finishApplicationIds,
    };

    // Optimistic UI update
    setData({
      ...data,
      columns: {
        ...data.columns,
        [newStart.id]: newStart,
        [newFinish.id]: newFinish,
      },
    });

    // In a real app, we'd trigger the server action here
    try {
      // await updateApplicationStatusAction(draggableId, finishColumn.id);
      console.log(`Updated application ${draggableId} to status ${finishColumn.id}`);
    } catch (error) {
      console.error("Failed to update status", error);
      // Revert state if failed
    }
  };

  if (!isMounted) {
    return <div className="h-[600px] w-full flex items-center justify-center text-muted-foreground">Loading board...</div>;
  }

  return (
    <div className="space-y-4">
      {/* Kanban Toolbar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2 w-full sm:max-w-md">
          <div className="relative w-full">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter pipeline by company or position..."
              className="pl-9 h-9 text-xs bg-card"
            />
          </div>
          {searchQuery && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setSearchQuery("")}
              className="text-xs h-9 px-2 text-muted-foreground"
            >
              Clear
            </Button>
          )}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <DataPortabilityDialog />
          <ExtensionGuideDialog />
          <FollowUpNudgeDialog />
          <QuickJobClipDialog />
          <MailboxSyncDialog />
          <QuickEmailLogDialog />
        </div>
      </div>

      <DragDropContext onDragEnd={onDragEnd}>
        <div className="flex gap-6 h-[calc(100vh-15rem)] min-w-full overflow-x-auto pb-4">
          {data.columnOrder.map((columnId) => {
            const column = data.columns[columnId];
            const applications = column.applicationIds
              .map((appId) => data.applications[appId])
              .filter((app) => {
                if (!app) return false;
                if (!searchQuery.trim()) return true;
                const q = searchQuery.toLowerCase().trim();
                return (
                  app.company.toLowerCase().includes(q) ||
                  app.position.toLowerCase().includes(q) ||
                  app.location.toLowerCase().includes(q)
                );
              });

          return (
            <div key={column.id} className="flex flex-col w-80 shrink-0">
              <div className="flex items-center justify-between mb-4 px-1">
                <h3 className="font-semibold text-sm uppercase tracking-wider text-muted-foreground">{column.title}</h3>
                <Badge variant="secondary" className="bg-muted text-muted-foreground font-medium rounded-full">{applications.length}</Badge>
              </div>

              <Droppable droppableId={column.id}>
                {(provided, snapshot) => (
                  <div
                    {...provided.droppableProps}
                    ref={provided.innerRef}
                    className={`flex-1 rounded-xl p-2 transition-colors ${
                      snapshot.isDraggingOver ? "bg-muted/50 border border-dashed border-primary/30" : "bg-muted/10 border border-transparent"
                    }`}
                  >
                    <div className="space-y-3 min-h-[150px]">
                      {applications.map((app, index) => (
                        <Draggable key={app.id} draggableId={app.id} index={index}>
                          {(provided, snapshot) => (
                            <div
                              ref={provided.innerRef}
                              {...provided.draggableProps}
                              {...provided.dragHandleProps}
                              style={{
                                ...provided.draggableProps.style,
                              }}
                            >
                              <Card className={`group border-border/50 shadow-sm hover:shadow-md transition-shadow cursor-grab active:cursor-grabbing ${snapshot.isDragging ? 'rotate-2 shadow-lg ring-1 ring-primary/20' : ''}`}>
                                <CardContent className="p-4 flex flex-col gap-3">
                                  <div className="flex justify-between items-start">
                                    <div className="flex items-center gap-2 max-w-[80%]">
                                      <div className="w-8 h-8 rounded shrink-0 bg-background border flex items-center justify-center font-bold text-xs">
                                        {app.company.charAt(0)}
                                      </div>
                                      <div className="truncate">
                                        <p className="font-semibold text-sm truncate" title={app.position}>{app.position}</p>
                                        <p className="text-xs text-muted-foreground truncate" title={app.company}>{app.company}</p>
                                      </div>
                                    </div>
                                    <div className="flex flex-col items-end">
                                      <span className="text-[10px] uppercase font-bold text-muted-foreground mb-0.5">Match</span>
                                      <span className={`text-xs font-bold ${app.match >= 90 ? 'text-green-600' : app.match >= 80 ? 'text-primary' : app.match > 0 ? 'text-amber-600' : 'text-muted-foreground'}`}>
                                        {app.match > 0 ? `${app.match}%` : "—"}
                                      </span>
                                    </div>
                                  </div>

                                  <div className="flex items-center justify-between mt-2 pt-3 border-t border-border/50">
                                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground" suppressHydrationWarning>
                                      <Calendar size={12} />
                                      {app.date}
                                    </div>
                                    <div className="flex items-center gap-1.5">
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          e.preventDefault();
                                          setOutreachApp(app);
                                        }}
                                        className="opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1 text-[11px] font-medium text-muted-foreground hover:text-primary px-1.5 py-0.5 rounded hover:bg-muted"
                                        title="Generate founder/recruiter cold pitch"
                                      >
                                        <Send size={11} /> Pitch
                                      </button>
                                      <Link href={`/applications/${app.id}`}>
                                        <div className="opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1 text-xs text-primary font-medium">
                                          Details <ArrowRight size={12} />
                                        </div>
                                      </Link>
                                    </div>
                                  </div>
                                </CardContent>
                              </Card>
                            </div>
                          )}
                        </Draggable>
                      ))}
                      {provided.placeholder}
                    </div>
                  </div>
                )}
              </Droppable>
            </div>
          );
        })}
      </div>
    </DragDropContext>

    {outreachApp && (
      <OutreachModal
        open={Boolean(outreachApp)}
        onOpenChange={(open) => !open && setOutreachApp(null)}
        applicationId={outreachApp.id}
        companyName={outreachApp.company}
        roleTitle={outreachApp.position}
      />
    )}
    </div>
  );
}
