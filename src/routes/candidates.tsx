import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { CalendarDays, MoreHorizontal, Pencil, Plus, Trash2, Eye, ArrowRight } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { ScheduleSummary } from "@/components/candidates/scheduling";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  STAGES,
  candidateStore,
  formatTime,
  sortChronologically,
  useCandidates,
  type Candidate,
  type Stage,
} from "@/lib/candidates";
import {
  CandidateModals,
  DeleteConfirm,
  LinkedinLink,
  StageBadge,
  prettyDate,
  stageClasses,
  useCandidateModals,
} from "@/components/candidates/ui";

export const Route = createFileRoute("/candidates")({
  head: () => ({
    meta: [
      { title: "Candidate Tracking · Hireboard" },
      { name: "description", content: "Track candidates across every stage of the hiring pipeline." },
      { property: "og:title", content: "Candidate Tracking · Hireboard" },
      { property: "og:description", content: "Track candidates across every stage of the hiring pipeline." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: TrackingPage,
});

function TrackingPage() {
  const candidates = useCandidates();
  const m = useCandidateModals();
  const [toDelete, setToDelete] = useState<Candidate | null>(null);
  const [dragOver, setDragOver] = useState<Stage | null>(null);

  const move = (id: string, stage: Stage) => {
    const c = candidates.find((x) => x.id === id);
    if (!c || c.stage === stage) return;
    candidateStore.update(id, { stage });
    toast.success(`${c.fullName} moved to ${stage}`);
  };

  return (
    <div className="mx-auto max-w-7xl p-4 md:p-8">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-muted-foreground">Candidate Tracking</p>
          <h1 className="text-2xl font-semibold tracking-tight">Hiring pipeline</h1>
          <p className="text-sm text-muted-foreground">{candidates.length} candidates</p>
        </div>
        <Button onClick={() => m.openAdd()}>
          <Plus className="h-4 w-4" /> Add Candidate
        </Button>
      </header>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {STAGES.map((stage) => {
          const list = sortChronologically(candidates.filter((c) => c.stage === stage));
          return (
            <div
              key={stage}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(stage);
              }}
              onDragLeave={() => setDragOver(null)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(null);
                move(e.dataTransfer.getData("text/plain"), stage);
              }}
              className={cn(
                "flex min-h-[320px] flex-col rounded-xl border bg-muted/40 p-3 transition",
                dragOver === stage && "border-ring bg-muted",
              )}
            >
              <div className="mb-3 flex items-center justify-between px-1">
                <div className="flex items-center gap-2 text-sm font-semibold">
                  <span className={cn("h-2 w-2 rounded-full", stageClasses[stage].dot)} />
                  {stage}
                </div>
                <span className="rounded-full bg-card px-2 text-xs text-muted-foreground">{list.length}</span>
              </div>
              <div className="flex flex-col gap-2">
                {list.map((c) => (
                  <div
                    key={c.id}
                    draggable
                    onDragStart={(e) => e.dataTransfer.setData("text/plain", c.id)}
                    onClick={() => m.openView(c)}
                    className="cursor-pointer rounded-lg border bg-card p-3 shadow-soft transition hover:border-ring"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-medium leading-tight">{c.fullName}</div>
                        {c.role && <div className="mt-0.5 text-xs text-muted-foreground">{c.role}</div>}
                      </div>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                          <Button variant="ghost" size="icon" className="-mr-1 -mt-1 h-7 w-7" aria-label="Actions">
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
                          <DropdownMenuItem onClick={() => m.openView(c)}>
                            <Eye className="h-4 w-4" /> Open profile
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => m.openEdit(c)}>
                            <Pencil className="h-4 w-4" /> Edit
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => m.openSchedule(c)}>
                            <CalendarDays className="h-4 w-4" /> Coordinate schedule
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuLabel className="text-xs text-muted-foreground">Move to</DropdownMenuLabel>
                          {STAGES.filter((s) => s !== c.stage).map((s) => (
                            <DropdownMenuItem key={s} onClick={() => move(c.id, s)}>
                              <ArrowRight className="h-4 w-4" /> {s}
                            </DropdownMenuItem>
                          ))}
                          <DropdownMenuSeparator />
                          <DropdownMenuItem className="text-destructive" onClick={() => setToDelete(c)}>
                            <Trash2 className="h-4 w-4" /> Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                    <div className="mt-1.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                      <CalendarDays className="h-3.5 w-3.5" />
                      {prettyDate(c.interviewDate, "MMM d, yyyy")}
                      {c.interviewTime && ` · ${formatTime(c.interviewTime)}`}
                    </div>
                    {c.notes && <p className="mt-2 line-clamp-2 text-xs text-muted-foreground">{c.notes}</p>}
                    <div className="mt-2"><ScheduleSummary candidate={c} /></div>
                    <div className="mt-3 flex items-center justify-between gap-2">
                      <StageBadge stage={c.stage} className="text-[10px]" />
                      <LinkedinLink url={c.linkedinUrl} />
                    </div>
                  </div>
                ))}
                {list.length === 0 && (
                  <div className="rounded-lg border border-dashed p-4 text-center text-xs text-muted-foreground">
                    Drop candidates here
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <CandidateModals m={m} candidates={candidates} />
      <DeleteConfirm open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)} candidate={toDelete} />
    </div>
  );
}
