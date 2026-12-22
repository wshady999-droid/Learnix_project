/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import { useCallback, useEffect, useState } from "react";
import { useLocale } from "@/components/i18n/locale-provider";
import { MeetingListState } from "@/components/meetings/meeting-list-state";
import { StudentMeetingsEmptyState } from "@/components/meetings/student-meetings-empty-state";
import { Button } from "@/components/ui/button";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import Link from "next/link";

type Meeting = {
  id: string;
  title: string;
  status: string;
  course_id: string;
  teacher_id: string;
  scheduled_start: string;
  scheduled_end: string;
};

export default function StudentMeetingsPage() {
  const { t } = useLocale();
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const load = useCallback(async (silent = false) => {
    if (!silent) {
      setLoading(true);
      setError(false);
    }
    try {
      const res = await fetch("/api/meetings");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed");
      setMeetings(data.meetings || []);
    } catch {
      if (!silent) setError(true);
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    const supabase = createSupabaseBrowserClient();
    const channel = supabase
      .channel("student-meetings-live")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "meetings" },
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
  }, [load]);

  const live = meetings.filter(
    (m) => m.status === "live" && new Date(m.scheduled_end).getTime() > Date.now(),
  );

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">{t.meetings.title}</h1>
      {loading && <MeetingListState status="loading" />}
      {error && <MeetingListState status="error" onRetry={load} />}
      {!loading && !error && live.length === 0 && <StudentMeetingsEmptyState />}
      {!loading && !error && live.length > 0 && (
        <ul className="space-y-2">
          {live.map((m) => (
            <li
              key={m.id}
              className="flex items-center justify-between rounded-lg border px-3 py-2 text-sm"
            >
              <span>
                {m.title} — {m.course_id} — {new Date(m.scheduled_start).toLocaleString()}
              </span>
              <Link href={`/student/meetings/${m.id}`}>
                <Button size="sm">Join Meeting</Button>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
