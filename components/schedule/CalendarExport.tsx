"use client";

import { useState } from "react";
import { CalendarPlus } from "lucide-react";
import Button from "@/components/ui/Button";
import { supabaseBrowser } from "@/lib/supabase";
import { toICS, type CalEvent } from "@/lib/ics";
import { istDay } from "@/lib/study-log";

/**
 * Downloads a calendar file with every exam date (from Subjects) and every
 * open task with a due date, as all-day events. Google Calendar, Apple
 * Calendar and Outlook all import it. Nothing leaves the device but the file.
 */
export default function CalendarExport() {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function download() {
    setBusy(true);
    setMsg(null);
    try {
      const sb = supabaseBrowser();
      const {
        data: { user },
      } = await sb.auth.getUser();
      if (!user) return setMsg("Log in to add your dates to a calendar.");
      const today = istDay(new Date());
      const [subs, tasks] = await Promise.all([
        sb.from("subjects").select("id, name, exam_date").eq("user_id", user.id),
        sb.from("tasks").select("id, title, due_date, status").eq("user_id", user.id).neq("status", "done"),
      ]);
      const events: CalEvent[] = [
        ...(subs.data ?? [])
          .filter((s) => s.exam_date && String(s.exam_date).slice(0, 10) >= today)
          .map((s) => ({ uid: `exam-${s.id}`, title: `${s.name} exam`, date: String(s.exam_date).slice(0, 10), description: "Exam date from StudyRavenAI" })),
        ...(tasks.data ?? [])
          .filter((t) => t.due_date && istDay(t.due_date as string) >= today)
          .map((t) => ({ uid: `task-${t.id}`, title: `Due: ${t.title}`, date: istDay(t.due_date as string), description: "Deadline from StudyRavenAI" })),
      ];
      if (!events.length) return setMsg("No upcoming exam dates or deadlines yet. Add them in Subjects first.");
      const blob = new Blob([toICS(events)], { type: "text/calendar;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "studyravenai-exams-and-deadlines.ics";
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      const exams = events.filter((e) => e.uid.startsWith("exam-")).length;
      setMsg(`Downloaded ${exams} exam date${exams === 1 ? "" : "s"} and ${events.length - exams} deadline${events.length - exams === 1 ? "" : "s"}. Open the file to add them to your calendar.`);
    } catch {
      setMsg("Couldn't make the calendar file. Try again in a moment.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <Button onClick={download} variant="secondary" loading={busy}>
        <CalendarPlus className="h-4 w-4" aria-hidden /> Add to calendar
      </Button>
      {msg && (
        <p aria-live="polite" className="mt-2 text-sm text-graytext" data-testid="calendar-msg">
          {msg}
        </p>
      )}
    </div>
  );
}
