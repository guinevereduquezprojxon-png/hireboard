import type { Candidate } from "@/lib/candidates";

export const CONFIRMATIONS = ["Awaiting candidate", "Confirmed", "Reschedule requested"] as const;
export type Confirmation = (typeof CONFIRMATIONS)[number];
export interface InterviewSchedule {
  interviewers: string;
  duration: number;
  availability: string;
  confirmation: Confirmation;
  location: string;
}
export const defaultSchedule: InterviewSchedule = {
  interviewers: "", duration: 30, availability: "", confirmation: "Awaiting candidate", location: "",
};

function interviewerNames(value: string) {
  return value.split(",").map((name) => name.trim().toLowerCase()).filter(Boolean);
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