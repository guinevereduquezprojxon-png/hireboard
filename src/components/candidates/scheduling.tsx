import { useState } from "react";
import { CalendarCheck, Download, Users, AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import { candidateStore, formatTime, type Candidate } from "@/lib/candidates";
import { calendarEvent, CONFIRMATIONS, defaultSchedule, scheduleConflicts, type InterviewSchedule } from "@/lib/scheduling";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export function ScheduleSummary({ candidate }: { candidate: Candidate }) {
  if (!candidate.schedule) return null;
  return (
    <div className="grid gap-1 text-xs text-muted-foreground">
      <span className="inline-flex items-center gap-1.5"><Users className="h-3.5 w-3.5 shrink-0" />
        <span className="break-words">{candidate.schedule.interviewers || "No interviewer assigned"} · {candidate.schedule.duration} min</span>
      </span>
      <span className={candidate.schedule.confirmation === "Confirmed" ? "text-stage-submitted" : "text-stage-finished"}>
        {candidate.schedule.confirmation}
      </span>
    </div>
  );
}

export function DownloadInterview({ candidate }: { candidate: Candidate }) {
  return <Button variant="outline" size="sm" disabled={!candidate.interviewTime} onClick={() => {
    const event = calendarEvent(candidate);
    if (!event) return;
    const url = URL.createObjectURL(new Blob([event], { type: "text/calendar;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `interview-${candidate.fullName.replace(/[^a-z0-9]+/gi, "-")}.ics`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }}><Download /> Calendar file</Button>;
}

export function ScheduleDialog({ candidate, candidates, onClose }: {
  candidate: Candidate; candidates: Candidate[]; onClose: () => void;
}) {
  const [date, setDate] = useState(candidate.interviewDate);
  const [time, setTime] = useState(candidate.interviewTime);
  const [schedule, setSchedule] = useState<InterviewSchedule>(candidate.schedule ?? { ...defaultSchedule });
  const [error, setError] = useState("");
  const proposed = { ...candidate, interviewDate: date, interviewTime: time, schedule };
  const conflicts = scheduleConflicts(proposed, candidates);
  function change<K extends keyof InterviewSchedule>(key: K, value: InterviewSchedule[K]) {
    setSchedule((previous) => ({ ...previous, [key]: value,
      ...((key === "duration" || key === "interviewers") ? { confirmation: "Awaiting candidate" as const } : {}),
    }));
  }
  function resetConfirmation() { setSchedule((previous) => ({ ...previous, confirmation: "Awaiting candidate" })); }
  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Coordinate interview</DialogTitle>
          <DialogDescription>{candidate.fullName}{candidate.role ? ` · ${candidate.role}` : ""}</DialogDescription>
        </DialogHeader>
        <form className="grid gap-4" onSubmit={(event) => {
          event.preventDefault();
          if (!date || !time || !schedule.interviewers.trim()) { setError("Enter a date, time, and at least one interviewer."); return; }
          if (conflicts.length) { setError("Choose another time or interviewer to resolve the overlap."); return; }
          candidateStore.update(candidate.id, { interviewDate: date, interviewTime: time, schedule: { ...schedule, interviewers: schedule.interviewers.trim() } });
          toast.success("Interview schedule updated", { description: candidate.fullName });
          onClose();
        }}>
          <div className="grid gap-1.5">
            <Label htmlFor="schedule-interviewers">Interviewers (comma-separated)</Label>
            <Input id="schedule-interviewers" required maxLength={300} value={schedule.interviewers} onChange={(e) => change("interviewers", e.target.value)} placeholder="Alex Rivera, Jamie Lee" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5"><Label htmlFor="schedule-date">Proposed date</Label><Input id="schedule-date" type="date" required value={date} onChange={(e) => { setDate(e.target.value); resetConfirmation(); }} /></div>
            <div className="grid gap-1.5"><Label htmlFor="schedule-time">Proposed time</Label><Input id="schedule-time" type="time" required value={time} onChange={(e) => { setTime(e.target.value); resetConfirmation(); }} /></div>
          </div>
          <p className="text-xs text-muted-foreground">Time zone: {Intl.DateTimeFormat().resolvedOptions().timeZone}</p>
          <div className="grid gap-1.5">
            <Label htmlFor="schedule-duration">Duration</Label>
            <Select value={String(schedule.duration)} onValueChange={(value) => change("duration", Number(value))}>
              <SelectTrigger id="schedule-duration"><SelectValue /></SelectTrigger>
              <SelectContent>{[15, 30, 45, 60, 90, 120].map((duration) => <SelectItem key={duration} value={String(duration)}>{duration} minutes</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="grid gap-1.5"><Label htmlFor="schedule-availability">Candidate availability</Label><Textarea id="schedule-availability" maxLength={2000} rows={2} value={schedule.availability} onChange={(e) => change("availability", e.target.value)} placeholder="Tuesday 10 AM–12 PM, Thursday after 2 PM (America/Los_Angeles)" /></div>
          <div className="grid gap-1.5"><Label htmlFor="schedule-location">Meeting link or location</Label><Input id="schedule-location" maxLength={500} value={schedule.location} onChange={(e) => change("location", e.target.value)} placeholder="Video meeting URL or office location" /></div>
          <div className="grid gap-1.5">
            <Label htmlFor="schedule-confirmation">Candidate confirmation</Label>
            <Select value={schedule.confirmation} onValueChange={(value) => {
              const confirmation = CONFIRMATIONS.find((item) => item === value);
              if (confirmation) change("confirmation", confirmation);
            }}><SelectTrigger id="schedule-confirmation"><SelectValue /></SelectTrigger><SelectContent>{CONFIRMATIONS.map((confirmation) => <SelectItem key={confirmation} value={confirmation}>{confirmation}</SelectItem>)}</SelectContent></Select>
          </div>
          {conflicts.length > 0 && <div role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"><p className="flex items-center gap-2 font-medium"><AlertTriangle className="h-4 w-4" /> Interviewer already booked</p>{conflicts.map((other) => <p key={other.id} className="mt-1">{other.fullName} · {formatTime(other.interviewTime)} · {other.schedule?.duration ?? 30} min</p>)}</div>}
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <DialogFooter><Button type="button" variant="outline" onClick={onClose}>Cancel</Button><Button type="submit" disabled={conflicts.length > 0}><CalendarCheck /> Save schedule</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}