import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { addDays, addWeeks, format, isSameDay, isToday, parseISO, startOfWeek } from "date-fns";
import { ChevronLeft, ChevronRight, Plus, Clock, CalendarDays, CalendarCheck, Users } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ScheduleSummary } from "@/components/candidates/scheduling";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { formatTime, sortChronologically, useCandidates } from "@/lib/candidates";
import {
  CandidateModals,
  LinkedinLink,
  StageBadge,
  prettyDate,
  stageClasses,
  useCandidateModals,
} from "@/components/candidates/ui";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Interview Calendar · Hireboard" },
      { name: "description", content: "Weekly calendar of candidate interviews and recruitment events." },
      { property: "og:title", content: "Interview Calendar · Hireboard" },
      { property: "og:description", content: "Weekly calendar of candidate interviews and recruitment events." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: CalendarPage,
});

function CalendarPage() {
  const candidates = useCandidates();
  const m = useCandidateModals();
  const [offset, setOffset] = useState(0);
  const [interviewer, setInterviewer] = useState("");
  const weekStart = addWeeks(startOfWeek(new Date(), { weekStartsOn: 1 }), offset);
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const weekEnd = addDays(weekStart, 6);

  const sorted = useMemo(() => sortChronologically(candidates.filter((candidate) =>
    !interviewer.trim() || candidate.schedule?.interviewers.toLowerCase().includes(interviewer.trim().toLowerCase()),
  )), [candidates, interviewer]);
  const todayStr = format(new Date(), "yyyy-MM-dd");
  const upcoming = sorted.filter((c) => c.interviewDate >= todayStr);
  const past = sorted.filter((c) => c.interviewDate < todayStr).reverse();

  const monthLabel =
    format(weekStart, "MMMM") === format(weekEnd, "MMMM")
      ? format(weekStart, "MMMM yyyy")
      : `${format(weekStart, "MMM")} – ${format(weekEnd, "MMM yyyy")}`;

  return (
    <div className="mx-auto max-w-7xl p-4 md:p-8">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-muted-foreground">Interview Calendar</p>
          <h1 className="text-2xl font-semibold tracking-tight">{monthLabel}</h1>
          <p className="text-sm text-muted-foreground">
            Week of {format(weekStart, "MMM d")} – {format(weekEnd, "MMM d")}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center rounded-md border bg-card shadow-soft">
            <Button variant="ghost" size="icon" aria-label="Previous week" onClick={() => setOffset((o) => o - 1)}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setOffset(0)}>
              Today
            </Button>
            <Button variant="ghost" size="icon" aria-label="Next week" onClick={() => setOffset((o) => o + 1)}>
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
          <Button onClick={() => m.openAdd()}>
            <Plus className="h-4 w-4" /> Add Candidate
          </Button>
        </div>
      </header>

      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div className="grid w-full max-w-sm gap-1.5">
          <Label htmlFor="interviewer-filter" className="flex items-center gap-1.5"><Users className="h-4 w-4" /> Interviewer</Label>
          <Input id="interviewer-filter" placeholder="All interviewers" value={interviewer} onChange={(e) => setInterviewer(e.target.value)} />
        </div>
        <p className="text-xs text-muted-foreground">{sorted.length} interviews{interviewer.trim() ? ` · ${interviewer.trim()}` : ""}</p>
      </div>
      <div className="overflow-x-auto rounded-xl border bg-card shadow-soft">
        <div className="grid min-w-[760px] grid-cols-7 divide-x">
          {days.map((day) => {
            const list = sorted.filter((c) => isSameDay(parseISO(c.interviewDate), day));
            const today = isToday(day);
            return (
              <div key={day.toISOString()} className="flex min-h-[260px] flex-col">
                <div className={cn("border-b px-3 py-2.5", today && "bg-muted/60")}>
                  <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    {format(day, "EEE")}
                  </div>
                  <div
                    className={cn(
                      "mt-0.5 inline-flex h-7 min-w-7 items-center justify-center rounded-full text-sm font-semibold",
                      today && "bg-primary px-2 text-primary-foreground",
                    )}
                  >
                    {format(day, "d")}
                  </div>
                </div>
                <div
                  className="group flex flex-1 flex-col gap-1.5 p-2"
                  onDoubleClick={() => m.openAdd(format(day, "yyyy-MM-dd"))}
                >
                  {list.map((c) => (
                    <button
                      key={c.id}
                      onClick={() => m.openView(c)}
                      className={cn(
                        "rounded-md border-l-[3px] px-2 py-1.5 text-left transition hover:shadow-soft hover:brightness-[0.98]",
                        stageClasses[c.stage].card,
                      )}
                    >
                      <div className="truncate text-xs font-semibold">{c.fullName}</div>
                      {c.role && <div className="truncate text-[11px] text-muted-foreground">{c.role}</div>}
                      <div className="text-[11px] text-muted-foreground">
                        {formatTime(c.interviewTime) || "All day"}
                      </div>
                      <div className="mt-0.5 truncate text-[10px] font-medium opacity-80">{c.stage}</div>
                      {c.schedule && <><div className="mt-1 truncate text-[10px]">{c.schedule.interviewers} · {c.schedule.duration} min</div><div className="text-[10px]">{c.schedule.confirmation}</div></>}
                    </button>
                  ))}
                  <button
                    onClick={() => m.openAdd(format(day, "yyyy-MM-dd"))}
                    className="mt-auto rounded-md py-1 text-xs text-muted-foreground opacity-0 transition hover:bg-muted group-hover:opacity-100"
                  >
                    + Add
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <section className="mt-10">
        <h2 className="mb-4 text-lg font-semibold tracking-tight">Upcoming Interviews &amp; Events</h2>
        {upcoming.length === 0 && (
          <div className="rounded-xl border border-dashed bg-card p-8 text-center text-sm text-muted-foreground">
            {interviewer.trim() ? "No upcoming interviews for this interviewer." : "No upcoming interviews. Add a candidate to schedule one."}
          </div>
        )}
        <div className="grid gap-2">
          {upcoming.map((c) => (
            <EventRow key={c.id} c={c} onOpen={() => m.openView(c)} onEdit={() => m.openEdit(c)} onSchedule={() => m.openSchedule(c)} />
          ))}
        </div>
        {past.length > 0 && (
          <>
            <h3 className="mb-3 mt-8 text-sm font-medium text-muted-foreground">Past interviews</h3>
            <div className="grid gap-2 opacity-75">
              {past.map((c) => (
                <EventRow key={c.id} c={c} onOpen={() => m.openView(c)} onEdit={() => m.openEdit(c)} onSchedule={() => m.openSchedule(c)} />
              ))}
            </div>
          </>
        )}
      </section>

      <CandidateModals m={m} candidates={candidates} />
    </div>
  );
}

function EventRow({
  c,
  onOpen,
  onEdit,
  onSchedule,
}: {
  c: ReturnType<typeof useCandidates>[number];
  onOpen: () => void;
  onEdit: () => void;
  onSchedule: () => void;
}) {
  return (
    <div
      onClick={onOpen}
      className="grid cursor-pointer grid-cols-1 items-center gap-3 rounded-lg border bg-card p-4 shadow-soft transition hover:border-ring md:grid-cols-[1.4fr_1.2fr_auto_2fr_auto]"
    >
      <div className="flex items-center gap-3">
        <span className={cn("h-8 w-1 rounded-full", stageClasses[c.stage].dot)} />
        <div>
          <div className="font-medium">{c.fullName}</div>
          {c.role && <div className="text-xs text-muted-foreground">{c.role}</div>}
          <LinkedinLink url={c.linkedinUrl} />
          <div className="mt-1"><ScheduleSummary candidate={c} /></div>
        </div>
      </div>
      <div className="text-sm">
        <div className="flex items-center gap-1.5">
          <CalendarDays className="h-3.5 w-3.5 text-muted-foreground" /> {prettyDate(c.interviewDate)}
        </div>
        <div className="flex items-center gap-1.5 text-muted-foreground">
          <Clock className="h-3.5 w-3.5" /> {formatTime(c.interviewTime) || "Time not set"}
        </div>
      </div>
      <StageBadge stage={c.stage} />
      <p className="line-clamp-2 text-sm text-muted-foreground">{c.notes || "—"}</p>
      <div className="flex flex-wrap gap-2">
      <Button variant="outline" size="sm" onClick={(e) => { e.stopPropagation(); onSchedule(); }}><CalendarCheck /> Schedule</Button>
      <Button
        variant="outline"
        size="sm"
        onClick={(e) => {
          e.stopPropagation();
          onEdit();
        }}
      >
        View / Edit
      </Button>
      </div>
    </div>
  );
}
