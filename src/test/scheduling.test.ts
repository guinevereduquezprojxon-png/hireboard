import { describe, expect, it } from "vitest";
import type { Candidate } from "@/lib/candidates";
import { candidateStore } from "@/lib/candidates";
import { calendarEvent, defaultSchedule, scheduleConflicts } from "@/lib/scheduling";

const candidate: Candidate = {
  id: "one", fullName: "Test Candidate", role: "Engineer", linkedinUrl: "", interviewDate: "2026-12-09",
  interviewTime: "10:00", stage: "Interview Scheduled", notes: "", createdAt: "", updatedAt: "",
  schedule: { ...defaultSchedule, interviewers: "Alex Rivera", duration: 60 },
};
describe("Interview scheduling", () => {
  it("detects overlapping interviews for the same interviewer", () => {
    const other = { ...candidate, id: "two", interviewTime: "10:30", schedule: { ...defaultSchedule, interviewers: "Jamie Lee, alex rivera" } };
    expect(scheduleConflicts(candidate, [candidate, other]).map((item) => item.id)).toEqual(["two"]);
  });
  it("allows back-to-back interviews", () => {
    expect(scheduleConflicts(candidate, [{ ...candidate, id: "two", interviewTime: "11:00" }])).toEqual([]);
  });
  it("allows different interviewers at the same time", () => {
    expect(scheduleConflicts(candidate, [{ ...candidate, id: "two", schedule: { ...defaultSchedule, interviewers: "Jamie Lee" } }])).toEqual([]);
  });
  it("does not conflict with a completed interview", () => {
    expect(scheduleConflicts(candidate, [{ ...candidate, id: "two", stage: "Interview Finished" }])).toEqual([]);
  });
  it("exports the selected duration and confirmation", () => {
    const event = calendarEvent({ ...candidate, schedule: { ...defaultSchedule, duration: 60, confirmation: "Confirmed" } });
    const stamp = (date: Date) => date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
    expect(event).toContain(`DTSTART:${stamp(new Date("2026-12-09T10:00"))}`);
    expect(event).toContain(`DTEND:${stamp(new Date("2026-12-09T11:00"))}`);
    expect(event).toContain("STATUS:CONFIRMED");
  });
  it("does not export an interview without a time", () => {
    expect(calendarEvent({ ...candidate, interviewTime: "" })).toBeNull();
  });
  it("resets candidate confirmation when editing the interview time outside scheduling", () => {
    const saved = candidateStore.add({ ...candidate, schedule: { ...defaultSchedule, confirmation: "Confirmed" } });
    candidateStore.update(saved.id, { interviewTime: "12:00" });
    const records = JSON.parse(localStorage.getItem("recruit.candidates.v1") ?? "[]") as Candidate[];
    expect(records.find((record) => record.id === saved.id)?.schedule?.confirmation).toBe("Awaiting candidate");
  });
});