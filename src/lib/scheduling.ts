import type { Candidate } from "@/lib/candidates";

export const CONFIRMATIONS = ["Awaiting candidate", "Confirmed", "Reschedule requested"] as const;
export type Confirmation = (typeof CONFIRMATIONS)[number];
export interface InterviewerAvailability {
  name: string;
  start: string;
  end: string;
}
export interface InterviewSchedule {
  interviewers: string;
  duration: number;
  availability: string;
  confirmation: Confirmation;
  location: string;
  interviewerAvailability?: InterviewerAvailability[];
  availabilityDate?: string;
}
export const defaultSchedule: InterviewSchedule = {
  interviewers: "", duration: 30, availability: "", confirmation: "Awaiting candidate", location: "",
};

function interviewerNames(value: string) {
  return value.split(",").map((name) => name.trim().toLowerCase()).filter(Boolean);
}

function minutes(time: string) {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return NaN;
  const [hours = 0, mins = 0] = time.split(":").map(Number);
  return hours * 60 + mins;
}

export function availabilityReady(panel: InterviewerAvailability[]) {
  const names = panel.map((person) => person.name.trim().toLowerCase());
  return panel.length >= 2 && names.every(Boolean) && new Set(names).size === names.length &&
    panel.every((person) => minutes(person.start) < minutes(person.end));
}

export function sharedTimeAvailable(panel: InterviewerAvailability[], date: string, time: string, duration: number, candidates: Candidate[], candidateId: string) {
  if (!availabilityReady(panel) || !date || !Number.isFinite(duration) || duration <= 0) return false;
  const start = minutes(time);
  if (!panel.every((person) => start >= minutes(person.start) && start + duration <= minutes(person.end))) return false;
  const proposed: Candidate = {
    id: candidateId, fullName: "", role: "", linkedinUrl: "", interviewDate: date, interviewTime: time,
    stage: "Interview Scheduled", notes: "", createdAt: "", updatedAt: "",
    schedule: { ...defaultSchedule, duration, interviewers: panel.map((person) => person.name.trim()).join(", ") },
  };
  return scheduleConflicts(proposed, candidates).length === 0;
}

export function sharedTimeSlots(panel: InterviewerAvailability[], date: string, duration: number, candidates: Candidate[], candidateId: string) {
  if (!availabilityReady(panel) || !date || !Number.isFinite(duration) || duration <= 0) return [];
  const start = Math.max(...panel.map((person) => minutes(person.start)));
  const end = Math.min(...panel.map((person) => minutes(person.end)));
  const slots: string[] = [];
  for (let value = start; value + duration <= end; value += 15) {
    const time = `${String(Math.floor(value / 60)).padStart(2, "0")}:${String(value % 60).padStart(2, "0")}`;
    if (sharedTimeAvailable(panel, date, time, duration, candidates, candidateId)) slots.push(time);
  }
  return slots;
}

export function scheduleConflicts(candidate: Candidate, candidates: Candidate[]) {
  const names = interviewerNames(candidate.schedule?.interviewers ?? "");
  if (!candidate.interviewTime || !names.length) return [];
  const start = new Date(`${candidate.interviewDate}T${candidate.interviewTime}`).getTime();
  const end = start + (candidate.schedule?.duration ?? 30) * 60000;
  return candidates.filter((other) => {
    if (other.id === candidate.id || other.stage !== "Interview Scheduled" || !other.interviewTime) return false;
    if (!interviewerNames(other.schedule?.interviewers ?? "").some((name) => names.includes(name))) return false;
    const otherStart = new Date(`${other.interviewDate}T${other.interviewTime}`).getTime();
    const otherEnd = otherStart + (other.schedule?.duration ?? 30) * 60000;
    return start < otherEnd && otherStart < end;
  });
}

export function calendarEvent(candidate: Candidate) {
  const start = new Date(`${candidate.interviewDate}T${candidate.interviewTime}`);
  if (!candidate.interviewTime || !Number.isFinite(start.getTime())) return null;
  const stamp = (date: Date) => date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const escape = (value: string) => value.replace(/\\/g, "\\\\").replace(/\r?\n/g, "\\n").replace(/[,;]/g, "\\$&");
  const schedule = candidate.schedule ?? defaultSchedule;
  const lines = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Hireboard//Interview Calendar//EN", "BEGIN:VEVENT",
    `UID:${candidate.id}@hireboard`, `DTSTAMP:${stamp(new Date())}`,
    `DTSTART:${stamp(start)}`, `DTEND:${stamp(new Date(start.getTime() + schedule.duration * 60000))}`,
    `SUMMARY:${escape(`Interview: ${candidate.fullName}${candidate.role ? ` — ${candidate.role}` : ""}`)}`,
    `DESCRIPTION:${escape(`Interviewers: ${schedule.interviewers}\nCandidate: ${schedule.confirmation}\n${candidate.notes}`)}`,
    `LOCATION:${escape(schedule.location)}`,
    `STATUS:${schedule.confirmation === "Confirmed" ? "CONFIRMED" : "TENTATIVE"}`,
    "END:VEVENT", "END:VCALENDAR",
  ];
  // RFC 5545 folds content lines at 75 UTF-8 octets.
  return lines.map((line) => {
    let folded = "";
    let width = 0;
    for (const char of line) {
      const bytes = new TextEncoder().encode(char).length;
      if (width + bytes > 75) { folded += "\r\n "; width = 1; }
      folded += char;
      width += bytes;
    }
    return folded;
  }).join("\r\n") + "\r\n";
}