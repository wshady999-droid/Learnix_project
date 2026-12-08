"use client";

import { useEffect, useState, useCallback } from "react";
import { useLocale } from "@/components/i18n/locale-provider";
import { MeetingForm } from "@/components/meetings/meeting-form";
import { MeetingListState } from "@/components/meetings/meeting-list-state";

type Meeting = {
  id: string;
  title: string;
  status: string;
  scheduled_start: string;
  scheduled_end: string;
};

export default function TeacherCourseMeetingsPage({ params }: { params: { courseId: string } }) {
  const { t } = useLocale();
  const [status, setStatus] = useState<"loading" | "error" | "empty" | "ready">("loading");
  const [meetings, setMeetings] = useState<Meeting[]>([]);

  const load = useCallback(async () => {
    setStatus("loading");
    try {
      const res = await fetch(`/api/meetings?courseId=${params.courseId}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed");
      setMeetings(data.meetings || []);
      setStatus((data.meetings || []).length ? "ready" : "empty");
    } catch {
      setStatus("error");
    }
  }, [params.courseId]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">{t.meetings.title}</h1>
      <MeetingForm courseId={params.courseId} />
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
