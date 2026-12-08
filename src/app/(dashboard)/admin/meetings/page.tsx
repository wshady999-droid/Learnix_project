"use client";

import { useEffect, useState } from "react";
import { useLocale } from "@/components/i18n/locale-provider";

type Meeting = {
  id: string;
  title: string;
  status: string;
  course_id: string;
  teacher_id: string;
  scheduled_start: string;
  scheduled_end: string;
};

export default function AdminMeetingsPage() {
  const { t } = useLocale();
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const res = await fetch("/api/meetings");
      const data = await res.json();
      setMeetings(data.meetings || []);
      setLoading(false);
    })();
  }, []);

  if (loading) return <p className="text-sm text-muted-foreground">{t.common.loading}</p>;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">{t.meetings.title}</h1>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b text-left">
              <th className="py-2">Title</th>
              <th className="py-2">Course</th>
              <th className="py-2">Teacher</th>
              <th className="py-2">Status</th>
              <th className="py-2">Start</th>
            </tr>
          </thead>
          <tbody>
            {meetings.map((m) => (
              <tr key={m.id} className="border-b">
                <td className="py-2">{m.title}</td>
                <td className="py-2">{m.course_id}</td>
                <td className="py-2">{m.teacher_id}</td>
                <td className="py-2">{m.status}</td>
                <td className="py-2">{new Date(m.scheduled_start).toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
