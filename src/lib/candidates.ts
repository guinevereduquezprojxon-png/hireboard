import { useSyncExternalStore } from "react";
import { addDays, format, startOfWeek } from "date-fns";
import type { InterviewSchedule } from "@/lib/scheduling";

export const STAGES = [
  "Interview Scheduled",
  "Interview Finished",
  "Offer Letter Sent",
  "Offer Letter Submitted",
] as const;
export type Stage = (typeof STAGES)[number];

export const STAGE_KEY: Record<Stage, "scheduled" | "finished" | "sent" | "submitted"> = {
  "Interview Scheduled": "scheduled",
  "Interview Finished": "finished",
  "Offer Letter Sent": "sent",
  "Offer Letter Submitted": "submitted",
};

export interface Candidate {
  id: string;
  fullName: string;
  role: string;
  linkedinUrl: string;
  interviewDate: string; // yyyy-MM-dd
  interviewTime: string; // HH:mm or ""
  stage: Stage;
  notes: string;
  schedule?: InterviewSchedule;
  createdAt: string;
  updatedAt: string;
}

export type CandidateInput = Omit<Candidate, "id" | "createdAt" | "updatedAt">;

const STORAGE_KEY = "recruit.candidates.v1";
const EMPTY: Candidate[] = [];
let state: Candidate[] = EMPTY;
let loaded = false;
const listeners = new Set<() => void>();

function seed(): Candidate[] {
  const mon = startOfWeek(new Date(), { weekStartsOn: 1 });
  const d = (n: number) => format(addDays(mon, n), "yyyy-MM-dd");
  const now = new Date().toISOString();
  const rows: CandidateInput[] = [
    { fullName: "Maya Thompson", role: "Backend Engineer", linkedinUrl: "https://linkedin.com/in/mayathompson", interviewDate: d(0), interviewTime: "10:00", stage: "Interview Finished", notes: "Strong system design skills." },
    { fullName: "Daniel Okafor", role: "Frontend Engineer", linkedinUrl: "https://linkedin.com/in/danielokafor", interviewDate: d(2), interviewTime: "14:30", stage: "Interview Scheduled", notes: "Frontend role, 2nd round." },
    { fullName: "Sofia Martins", role: "Data Analyst", linkedinUrl: "", interviewDate: d(3), interviewTime: "", stage: "Offer Letter Sent", notes: "Awaiting response by Friday." },
    { fullName: "Liam Chen", role: "Product Designer", linkedinUrl: "https://linkedin.com/in/liamchen", interviewDate: d(4), interviewTime: "09:15", stage: "Interview Scheduled", notes: "Product designer portfolio review." },
    { fullName: "Aisha Rahman", role: "Engineering Manager", linkedinUrl: "https://linkedin.com/in/aisharahman", interviewDate: d(8), interviewTime: "11:00", stage: "Offer Letter Submitted", notes: "Signed. Start date TBD." },
  ];
  return rows.map((r) => ({ ...r, id: crypto.randomUUID(), createdAt: now, updatedAt: now }));
}

function ensureLoaded() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    state = raw ? (JSON.parse(raw) as Candidate[]).map((c) => ({ ...c, role: c.role ?? "" })) : seed();
    if (!raw) persist();
  } catch {
    state = [];
  }
}

function persist() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function set(next: Candidate[]) {
  state = next;
  persist();
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useCandidates(): Candidate[] {
  return useSyncExternalStore(
    subscribe,
    () => {
      ensureLoaded();
      return state;
    },
    () => EMPTY,
  );
}

export const candidateStore = {
  add(input: CandidateInput) {
    ensureLoaded();
    const now = new Date().toISOString();
    const c: Candidate = { ...input, id: crypto.randomUUID(), createdAt: now, updatedAt: now };
    set([...state, c]);
    return c;
  },
  update(id: string, patch: Partial<CandidateInput>) {
    ensureLoaded();
    set(state.map((c) => {
      if (c.id !== id) return c;
      const changedTime = (patch.interviewDate !== undefined && patch.interviewDate !== c.interviewDate) ||
        (patch.interviewTime !== undefined && patch.interviewTime !== c.interviewTime);
      return { ...c, ...patch,
        ...(changedTime && c.schedule && !patch.schedule ? { schedule: { ...c.schedule, confirmation: "Awaiting candidate" as const } } : {}),
        updatedAt: new Date().toISOString(),
      };
    }));
  },
  remove(id: string) {
    ensureLoaded();
    set(state.filter((c) => c.id !== id));
  },
};

export function sortChronologically(list: Candidate[]) {
  return [...list].sort((a, b) =>
    `${a.interviewDate} ${a.interviewTime || "99:99"}`.localeCompare(
      `${b.interviewDate} ${b.interviewTime || "99:99"}`,
    ),
  );
}

export function formatTime(t: string) {
  if (!t) return "";
  const [h = 0, m = 0] = t.split(":").map(Number);
  const ampm = h >= 12 ? "PM" : "AM";
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${ampm}`;
}
