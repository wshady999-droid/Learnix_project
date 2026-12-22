"use client";

import { useEffect, useState, useCallback } from "react";
import { useLocale } from "@/components/i18n/locale-provider";
import { MeetingListState } from "@/components/meetings/meeting-list-state";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

type Meeting = {
  id: string;
  title: string;
  status: string;
  scheduled_start: string;
  scheduled_end: string;
};

export default function StudentCourseMeetingsPage({ params }: { params: { courseId: string } }) {
  const { t } = useLocale();
  const [status, setStatus] = useState<"loading" | "error" | "empty" | "ready">("loading");
  const [meetings, setMeetings] = useState<Meeting[]>([]);

  const load = useCallback(async (silent = false) => {
    if (!silent) setStatus("loading");
    try {
      const res = await fetch(`/api/meetings?courseId=${params.courseId}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed");
      const liveMeetings = (data.meetings || []).filter((m: Meeting) => m.status === "live");
      setMeetings(liveMeetings);
      setStatus(liveMeetings.length ? "ready" : "empty");
    } catch {
      if (!silent) setStatus("error");
    }
  }, [params.courseId]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
    const supabase = createSupabaseBrowserClient();
    const channel = supabase
      .channel(`student-course-meetings-${params.courseId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "meetings",
          filter: `course_id=eq.${params.courseId}`,
        },
        () => {
          void load(true);
        },
      )
      .subscribe();
    const poll = setInterval(() => {
      void load(true);
    }, 10_000);
    return () => {
      clearInterval(poll);
      void supabase.removeChannel(channel);
    };
  }, [load, params.courseId]);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">{t.meetings.title}</h1>
      {status === "loading" && <MeetingListState status="loading" />}
      {status === "error" && <MeetingListState status="error" onRetry={load} />}
      {status === "empty" && <MeetingListState status="empty" />}
      {status === "ready" && (
        <ul className="space-y-2">
          {meetings.map((m) => (
            <li key={m.id} className="rounded-lg border px-3 py-2 text-sm">
              {m.title} — {m.status}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
