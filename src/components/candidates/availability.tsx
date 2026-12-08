import { Plus, Trash2, Users, Copy, Check } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatTime } from "@/lib/candidates";
import type { InterviewerAvailability } from "@/lib/scheduling";

export function InterviewerAvailabilityFields({ panel, onChange }: {
  panel: InterviewerAvailability[]; onChange: (panel: InterviewerAvailability[]) => void;
}) {
  function update(index: number, key: keyof InterviewerAvailability, value: string) {
    onChange(panel.map((person, i) => i === index ? { ...person, [key]: value } : person));
  }
  return <section className="grid gap-3 border-y py-4">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 className="flex items-center gap-2 text-sm font-semibold"><Users className="h-4 w-4" /> Interviewer availability</h3>
      <Button type="button" variant="outline" size="sm" onClick={() => onChange([...panel, { name: "", start: "", end: "" }])}><Plus /> Add interviewer</Button>
    </div>
    {panel.map((person, index) => <fieldset key={index} className="grid gap-2" aria-label={`Interviewer ${index + 1}`}>
      <legend className="mb-1 text-xs text-muted-foreground">Interviewer {index + 1}</legend>
      <div className="flex items-end gap-2">
        <div className="grid min-w-0 flex-1 gap-1.5"><Label htmlFor={`panel-name-${index}`}>Name</Label><Input id={`panel-name-${index}`} required maxLength={100} value={person.name} placeholder="Full name" onChange={(e) => update(index, "name", e.target.value.replace(/,/g, ""))} /></div>
        {panel.length > 2 && <Button type="button" variant="ghost" size="icon" aria-label={`Remove interviewer ${index + 1}`} onClick={() => onChange(panel.filter((_, i) => i !== index))}><Trash2 /></Button>}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="grid min-w-0 gap-1.5"><Label htmlFor={`panel-start-${index}`}>Available from</Label><Input id={`panel-start-${index}`} type="time" required value={person.start} onChange={(e) => update(index, "start", e.target.value)} /></div>
        <div className="grid min-w-0 gap-1.5"><Label htmlFor={`panel-end-${index}`}>Available until</Label><Input id={`panel-end-${index}`} type="time" required value={person.end} onChange={(e) => update(index, "end", e.target.value)} /></div>
      </div>
    </fieldset>)}
  </section>;
}

export function SharedTimeOptions({ slots, ready, time, duration, date, name, onSelect }: {
  slots: string[]; ready: boolean; time: string; duration: number; date: string; name: string; onSelect: (time: string) => void;
}) {
  return <section className="grid gap-3" aria-label="Shared available times">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 className="text-sm font-semibold">Available for all interviewers</h3>
      <Button type="button" variant="outline" size="sm" disabled={!slots.length} onClick={async () => {
        const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
        const text = `Hi ${name},\nOur interviewers are available for a ${duration}-minute interview on ${date} (${zone}):\n${slots.map((slot) => `• ${formatTime(slot)}`).join("\n")}\nWhich start time works for you?`;
        try { await navigator.clipboard.writeText(text); toast.success("Available times copied"); }
        catch { toast.error("Could not copy the available times"); }
      }}><Copy /> Copy options</Button>
    </div>
    {!ready ? <p className="text-sm text-muted-foreground">Availability pending for at least two distinct interviewers.</p> : !slots.length ? <p role="status" className="text-sm text-destructive">No shared times for this date and duration.</p> : <>
      <p className="text-xs text-muted-foreground">{slots.length} shared start times · {duration} minutes · {date}</p>
      <div className="grid max-h-44 grid-cols-2 gap-2 overflow-y-auto sm:grid-cols-3">
        {slots.map((slot) => <Button key={slot} type="button" variant={time === slot ? "default" : "outline"} size="sm" aria-pressed={time === slot} onClick={() => onSelect(slot)}>{time === slot && <Check />}{formatTime(slot)}</Button>)}
      </div>
    </>}
  </section>;
}