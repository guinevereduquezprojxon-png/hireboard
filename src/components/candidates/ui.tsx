import { useEffect, useState } from "react";
import { format, parseISO } from "date-fns";
import { CalendarDays, CalendarCheck, Clock, Linkedin, Pencil, Trash2 } from "lucide-react";
import { DownloadInterview, ScheduleDialog, ScheduleSummary } from "@/components/candidates/scheduling";
import { scheduleConflicts } from "@/lib/scheduling";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import {
  STAGES,
  STAGE_KEY,
  candidateStore,
  useCandidates,
  formatTime,
  type Candidate,
  type CandidateInput,
  type Stage,
} from "@/lib/candidates";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

export const stageClasses: Record<Stage, { dot: string; chip: string; card: string }> = {
  "Interview Scheduled": {
    dot: "bg-stage-scheduled",
    chip: "bg-stage-scheduled-soft text-stage-scheduled",
    card: "bg-stage-scheduled-soft border-l-stage-scheduled text-foreground",
  },
  "Interview Finished": {
    dot: "bg-stage-finished",
    chip: "bg-stage-finished-soft text-stage-finished",
    card: "bg-stage-finished-soft border-l-stage-finished text-foreground",
  },
  "Offer Letter Sent": {
    dot: "bg-stage-sent",
    chip: "bg-stage-sent-soft text-stage-sent",
    card: "bg-stage-sent-soft border-l-stage-sent text-foreground",
  },
  "Offer Letter Submitted": {
    dot: "bg-stage-submitted",
    chip: "bg-stage-submitted-soft text-stage-submitted",
    card: "bg-stage-submitted-soft border-l-stage-submitted text-foreground",
  },
};

export function StageBadge({ stage, className }: { stage: Stage; className?: string | undefined }) {
  return (
    <span
      data-stage={STAGE_KEY[stage]}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap",
        stageClasses[stage].chip,
        className,
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full", stageClasses[stage].dot)} />
      {stage}
    </span>
  );
}

export function StageSelect({
  value,
  onChange,
  id,
}: {
  value: Stage;
  onChange: (s: Stage) => void;
  id?: string;
}) {
  return (
    <Select value={value} onValueChange={(v) => onChange(v as Stage)}>
      <SelectTrigger id={id} className="w-full">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {STAGES.map((s) => (
          <SelectItem key={s} value={s}>
            <span className="flex items-center gap-2">
              <span className={cn("h-2 w-2 rounded-full", stageClasses[s].dot)} />
              {s}
            </span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function prettyDate(d: string, fmt = "EEE, MMM d, yyyy") {
  try {
    return format(parseISO(d), fmt);
  } catch {
    return d;
  }
}

const blank = (date?: string): CandidateInput => ({
  fullName: "",
  role: "",
  linkedinUrl: "",
  interviewDate: date ?? format(new Date(), "yyyy-MM-dd"),
  interviewTime: "",
  stage: "Interview Scheduled",
  notes: "",
});

export function CandidateFormDialog({
  open,
  onOpenChange,
  candidate,
  defaultDate,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  candidate?: Candidate | null | undefined;
  defaultDate?: string | undefined;
}) {
  const [form, setForm] = useState<CandidateInput>(blank());
  const candidates = useCandidates();
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setForm(
      candidate
        ? {
            fullName: candidate.fullName,
            role: candidate.role ?? "",
            linkedinUrl: candidate.linkedinUrl,
            interviewDate: candidate.interviewDate,
            interviewTime: candidate.interviewTime,
            stage: candidate.stage,
            notes: candidate.notes,
          }
        : blank(defaultDate),
    );
  }, [open, candidate, defaultDate]);

  const upd = <K extends keyof CandidateInput>(k: K, v: CandidateInput[K]) =>
    setForm((f) => ({ ...f, [k]: v }));

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const errs: Record<string, string> = {};
    const name = form.fullName.trim();
    if (!name) errs["fullName"] = "Full name is required.";
    else if (name.length > 100) errs["fullName"] = "Keep the name under 100 characters.";
    if (!form.interviewDate) errs["interviewDate"] = "Interview date is required.";
    const url = form.linkedinUrl.trim();
    if (url) {
      try {
        const u = new URL(url.startsWith("http") ? url : `https://${url}`);
        if (!u.hostname.includes("linkedin.")) errs["linkedinUrl"] = "Enter a LinkedIn URL.";
      } catch {
        errs["linkedinUrl"] = "Enter a valid URL.";
      }
    }
    if (form.role.length > 100) errs["role"] = "Keep the role under 100 characters.";
    if (form.notes.length > 2000) errs["notes"] = "Notes must be under 2000 characters.";
    if (candidate && scheduleConflicts({ ...candidate, ...form }, candidates).length) {
      errs["interviewTime"] = "An assigned interviewer is already booked at this time.";
    }
    setErrors(errs);
    if (Object.keys(errs).length) return;

    const data: CandidateInput = {
      ...form,
      fullName: name,
      role: form.role.trim(),
      linkedinUrl: url && !url.startsWith("http") ? `https://${url}` : url,
    };
    if (candidate) {
      candidateStore.update(candidate.id, data);
      toast.success("Candidate updated", { description: name });
    } else {
      candidateStore.add(data);
      toast.success("Candidate added", { description: `${name} · ${prettyDate(data.interviewDate)}` });
    }
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{candidate ? "Edit candidate" : "Add candidate"}</DialogTitle>
          <DialogDescription>
            Changes sync to the calendar and pipeline instantly.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="grid gap-4" noValidate>
          <Field label="Full Name" required error={errors["fullName"]} id="fullName">
            <Input id="fullName" value={form.fullName} onChange={(e) => upd("fullName", e.target.value)} placeholder="Jane Doe" />
          </Field>
          <Field label="Role" error={errors["role"]} id="role">
            <Input id="role" value={form.role} onChange={(e) => upd("role", e.target.value)} placeholder="e.g. Senior Frontend Engineer" />
          </Field>
          <Field label="LinkedIn Profile URL" error={errors["linkedinUrl"]} id="linkedin">
            <Input id="linkedin" value={form.linkedinUrl} onChange={(e) => upd("linkedinUrl", e.target.value)} placeholder="https://linkedin.com/in/…" />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Interview Date" required error={errors["interviewDate"]} id="date">
              <Input id="date" type="date" value={form.interviewDate} onChange={(e) => upd("interviewDate", e.target.value)} />
            </Field>
            <Field label="Interview Time" id="time" error={errors["interviewTime"]}>
              <Input id="time" type="time" value={form.interviewTime} onChange={(e) => upd("interviewTime", e.target.value)} />
            </Field>
          </div>
          <Field label="Recruitment Stage" id="stage">
            <StageSelect id="stage" value={form.stage} onChange={(s) => upd("stage", s)} />
          </Field>
          <Field label="Notes" error={errors["notes"]} id="notes">
            <Textarea id="notes" rows={4} value={form.notes} onChange={(e) => upd("notes", e.target.value)} placeholder="Anything worth remembering…" />
          </Field>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit">Save Candidate</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Field({
  label,
  required,
  error,
  id,
  children,
}: {
  label: string;
  required?: boolean | undefined;
  error?: string | undefined;
  id: string;
  children: React.ReactNode;
}) {
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>
        {label}
        {required && <span className="text-destructive">*</span>}
      </Label>
      {children}
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}

export function LinkedinLink({ url }: { url: string }) {
  if (!url) return <span className="text-xs text-muted-foreground">No LinkedIn</span>;
  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      onClick={(e) => e.stopPropagation()}
      className="inline-flex items-center gap-1 text-xs font-medium text-stage-scheduled hover:underline"
    >
      <Linkedin className="h-3.5 w-3.5" /> LinkedIn
    </a>
  );
}

export function CandidateDetailDialog({
  candidate,
  onOpenChange,
  onEdit,
  onSchedule,
}: {
  candidate: Candidate | null;
  onOpenChange: (o: boolean) => void;
  onEdit: (c: Candidate) => void;
  onSchedule: (c: Candidate) => void;
}) {
  const [confirm, setConfirm] = useState(false);
  if (!candidate) return null;
  return (
    <>
      <Dialog open={!!candidate} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-xl">{candidate.fullName}</DialogTitle>
            {candidate.role && <p className="text-sm text-muted-foreground">{candidate.role}</p>}
            <DialogDescription asChild>
              <div>
                <StageBadge stage={candidate.stage} />
              </div>
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 text-sm">
            <div className="flex items-center gap-2 text-muted-foreground">
              <CalendarDays className="h-4 w-4" />
              <span className="text-foreground">{prettyDate(candidate.interviewDate)}</span>
            </div>
            <div className="flex items-center gap-2 text-muted-foreground">
              <Clock className="h-4 w-4" />
              <span className="text-foreground">{formatTime(candidate.interviewTime) || "Time not set"}</span>
            </div>
            <LinkedinLink url={candidate.linkedinUrl} />
            <ScheduleSummary candidate={candidate} />
            {candidate.schedule?.availability && <div><Label className="mb-1 block text-xs text-muted-foreground">Candidate availability</Label><p className="whitespace-pre-wrap break-words">{candidate.schedule.availability}</p></div>}
            {candidate.schedule?.location && <div><Label className="mb-1 block text-xs text-muted-foreground">Meeting link or location</Label><p className="break-words">{candidate.schedule.location}</p></div>}
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" onClick={() => onSchedule(candidate)}><CalendarCheck /> Coordinate schedule</Button>
              <DownloadInterview candidate={candidate} />
            </div>
            <div>
              <Label className="mb-1.5 block text-xs text-muted-foreground">Stage</Label>
              <StageSelect
                value={candidate.stage}
                onChange={(s) => {
                  candidateStore.update(candidate.id, { stage: s });
                  toast.success(`Moved to ${s}`);
                }}
              />
            </div>
            <div>
              <Label className="mb-1.5 block text-xs text-muted-foreground">Notes</Label>
              <p className="whitespace-pre-wrap rounded-md border bg-muted/40 p-3 text-sm">
                {candidate.notes || <span className="text-muted-foreground">No notes</span>}
              </p>
            </div>
            <p className="text-xs text-muted-foreground">
              Created {prettyDate(candidate.createdAt, "MMM d, yyyy")} · Updated{" "}
              {prettyDate(candidate.updatedAt, "MMM d, yyyy h:mm a")}
            </p>
          </div>
          <DialogFooter className="gap-2 sm:justify-between">
            <Button variant="ghost" className="text-destructive hover:text-destructive" onClick={() => setConfirm(true)}>
              <Trash2 className="h-4 w-4" /> Delete
            </Button>
            <Button onClick={() => onEdit(candidate)}>
              <Pencil className="h-4 w-4" /> Edit
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <DeleteConfirm
        open={confirm}
        onOpenChange={setConfirm}
        candidate={candidate}
        onDeleted={() => onOpenChange(false)}
      />
    </>
  );
}

export function DeleteConfirm({
  open,
  onOpenChange,
  candidate,
  onDeleted,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  candidate: Candidate | null;
  onDeleted?: (() => void) | undefined;
}) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete {candidate?.fullName}?</AlertDialogTitle>
          <AlertDialogDescription>
            This removes the candidate from the pipeline and calendar.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={() => {
              if (!candidate) return;
              candidateStore.remove(candidate.id);
              toast.success("Candidate deleted");
              onDeleted?.();
            }}
          >
            Delete
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/** Shared modal state for pages: view → edit flow. */
export function useCandidateModals() {
  const [viewing, setViewingId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Candidate | null>(null);
  const [defaultDate, setDefaultDate] = useState<string | undefined>();
  const [schedulingId, setSchedulingId] = useState<string | null>(null);
  return {
    schedulingId,
    closeSchedule: () => setSchedulingId(null),
    openSchedule: (c: Candidate) => { setViewingId(null); setSchedulingId(c.id); },
    viewingId: viewing,
    openView: (c: Candidate) => setViewingId(c.id),
    closeView: () => setViewingId(null),
    openAdd: (date?: string) => {
      setEditing(null);
      setDefaultDate(date);
      setFormOpen(true);
    },
    openEdit: (c: Candidate) => {
      setViewingId(null);
      setEditing(c);
      setFormOpen(true);
    },
    formOpen,
    setFormOpen,
    editing,
    defaultDate,
  };
}

export function CandidateModals({
  m,
  candidates,
}: {
  m: ReturnType<typeof useCandidateModals>;
  candidates: Candidate[];
}) {
  const viewing = candidates.find((c) => c.id === m.viewingId) ?? null;
  const scheduling = candidates.find((c) => c.id === m.schedulingId);
  return (
    <>
      <CandidateDetailDialog candidate={viewing} onOpenChange={(o) => !o && m.closeView()} onEdit={m.openEdit} onSchedule={m.openSchedule} />
      {scheduling && <ScheduleDialog key={scheduling.id} candidate={scheduling} candidates={candidates} onClose={m.closeSchedule} />}
      <CandidateFormDialog
        open={m.formOpen}
        onOpenChange={m.setFormOpen}
        candidate={m.editing}
        defaultDate={m.defaultDate}
      />
    </>
  );
}
