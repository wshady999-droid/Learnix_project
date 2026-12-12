/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import { useEffect, useState } from "react";
import { useLocale } from "@/components/i18n/locale-provider";
import { JitsiMeetingRoom } from "@/components/meetings/jitsi-meeting-room";
import { MeetingListState } from "@/components/meetings/meeting-list-state";
import { Button } from "@/components/ui/button";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

type Meeting = {
  id: string;
  title: string;
  status: string;
  course_id: string;
  teacher_id: string;
  scheduled_start: string;
  scheduled_end: string;
};
type Course = { id: string; title: string };

export default function TeacherMeetingsPage() {
  const { t } = useLocale();
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [selectedCourse, setSelectedCourse] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [activeMeetingId, setActiveMeetingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(false);
    try {
      const res = await fetch("/api/meetings");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed");
      setMeetings(data.meetings || []);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    (async () => {
      const supabase = createSupabaseBrowserClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;
      const { data } = await supabase.from("courses").select("id,title").eq("teacher_id", user.id);
      setCourses((data as Course[]) || []);
      if (data && data.length) setSelectedCourse(data[0]?.id ?? "");
    })();
  }, []);

  const startMeeting = async () => {
    if (!selectedCourse) return;
    setError(false);
    setMessage(null);
    try {
      const res = await fetch("/api/meetings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ courseId: selectedCourse }),
      });
      const text = await res.text();
      let data: { error?: string; meeting?: { id: string } } = {};
      try {
        data = text ? JSON.parse(text) : {};
      } catch {
        data = {};
      }
      if (!res.ok) {
        setError(true);
        alert(data.error || "Failed to start meeting");
        return;
      }
      setMeetings((prev) => [data.meeting as Meeting, ...prev]);
      if (data.meeting?.id) setActiveMeetingId(data.meeting.id);
    } catch {
      setError(true);
      alert("Failed to start meeting");
    }
  };

  const endMeeting = async (id: string) => {
    await fetch(`/api/meetings/${id}/end`, { method: "POST" });
    load();
    setActiveMeetingId(null);
  };

  const deleteMeeting = async (id: string) => {
    if (!window.confirm("Delete this meeting?")) return;
    setDeletingId(id);
    setMessage(null);
    try {
      const res = await fetch(`/api/meetings/${id}`, { method: "DELETE" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Failed");
      setMeetings((prev) => prev.filter((m) => m.id !== id));
      setMessage("Meeting deleted successfully.");
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Failed to delete meeting");
    } finally {
      setDeletingId(null);
    }
  };
  if (activeMeetingId) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold">{t.meetings.title}</h1>
        {message && <p className="text-sm text-muted-foreground">{message}</p>}
        <JitsiMeetingRoom meetingId={activeMeetingId} />
        <Button variant="destructive" onClick={() => endMeeting(activeMeetingId)}>
          End Meeting
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">{t.meetings.title}</h1>
      <div className="flex flex-wrap items-center gap-3">
        <select
          className="rounded-md border bg-background px-3 py-2 text-sm"
          value={selectedCourse}
          onChange={(e) => setSelectedCourse(e.target.value)}
        >
          {courses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.title}
            </option>
          ))}
        </select>
        <Button onClick={startMeeting} disabled={!selectedCourse}>
          Start Meeting
        </Button>
      </div>
      {loading && <MeetingListState status="loading" />}
      {error && <MeetingListState status="error" onRetry={load} />}
      {!loading && !error && meetings.length === 0 && <MeetingListState status="empty" />}
      {!loading && !error && meetings.length > 0 && (
        <ul className="space-y-2">
          {meetings.map((m) => (
            <li
              key={m.id}
              className="flex items-center justify-between rounded-lg border px-3 py-2 text-sm"
            >
              <span>
                {m.title} — {m.status} — {new Date(m.scheduled_start).toLocaleString()}
              </span>
              <div className="flex gap-2">
                {m.status === "live" && (
                  <Button size="sm" onClick={() => setActiveMeetingId(m.id)}>
                    Join
                  </Button>
                )}
                {m.status === "live" && (
                  <Button size="sm" variant="destructive" onClick={() => endMeeting(m.id)}>
                    End
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="destructive"
                  disabled={deletingId === m.id}
                  onClick={() => deleteMeeting(m.id)}
                >
                  {deletingId === m.id ? "Deleting..." : "Delete"}
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
