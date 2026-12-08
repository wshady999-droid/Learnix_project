"use client";

import { useEffect, useState } from "react";
import { useLocale } from "@/components/i18n/locale-provider";

export function DailyMeetingRoom({ meetingId }: { meetingId: string }) {
  const { t } = useLocale();
  const [roomUrl, setRoomUrl] = useState<string | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch(`/api/meetings/${meetingId}/join`, { method: "POST" });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to join");
        if (active) {
          setRoomUrl(data.roomUrl);
          setToken(data.token);
        }
      } catch (e) {
        if (active) setError(e instanceof Error ? e.message : "Failed to join");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [meetingId]);

  if (loading) return <p className="text-sm text-muted-foreground">{t.common.loading}</p>;
  if (error) return <p className="text-sm text-destructive">{error}</p>;
  if (!roomUrl || !token)
    return <p className="text-sm text-destructive">{t.meetings.permissionDenied}</p>;

  return (
    <iframe
      src={`${roomUrl}?t=${token}`}
      allow="camera; microphone; fullscreen; display-capture; autoplay"
      className="aspect-video w-full rounded-2xl border"
      title="Meeting room"
    />
  );
}
