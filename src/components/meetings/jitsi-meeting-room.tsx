/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { useLocale } from "@/components/i18n/locale-provider";
import { fetchMeetingCredentials } from "@/lib/meetings/client";

declare global {
  interface Window {
    JitsiMeetExternalAPI?: any;
  }
}

export function JitsiMeetingRoom({ meetingId }: { meetingId: string }) {
  const { t } = useLocale();
  const containerRef = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let api: any = null;
    let active = true;

    (async () => {
      try {
        const data = await fetchMeetingCredentials(meetingId);
        const domain = new URL(data.roomUrl).host;
        const roomName = new URL(data.roomUrl).pathname.replace(/^\//, "");

        if (!window.JitsiMeetExternalAPI) {
          await new Promise<void>((resolve, reject) => {
            const script = document.createElement("script");
            script.src = `https://${domain}/external_api.js`;
            script.async = true;
            script.onload = () => resolve();
            script.onerror = () => reject(new Error("Failed to load Jitsi"));
            document.body.appendChild(script);
          });
        }

        if (!active || !containerRef.current) return;
        api = new window.JitsiMeetExternalAPI(domain, {
          roomName,
          jwt: data.token,
          parentNode: containerRef.current,
          width: "100%",
          height: "100%",
          configOverwrite: {
            subject: "Learnix Live Class",
            buttonsWithNotifyClick: [{ key: "invite", preventExecution: true }],
          },
        });
        // The invite button copies our own link instead of the 8x8 one
        api.addListener("toolbarButtonClicked", async ({ key }: { key: string }) => {
          if (key !== "invite") return;
          const link = `${window.location.origin}/meet/${meetingId}`;
          try {
            await navigator.clipboard.writeText(link);
            toast.success("Meeting link copied to clipboard");
          } catch {
            window.prompt("Copy the meeting link:", link);
          }
        });
        // Alone: your camera fills the screen. With others: you are the small picture on the right
        const syncLayout = () =>
          api.executeCommand("setTileView", { enabled: api.getNumberOfParticipants() <= 1 });
        api.addListener("videoConferenceJoined", syncLayout);
        api.addListener("participantJoined", syncLayout);
        api.addListener("participantLeft", syncLayout);
        // Red hang-up button: the teacher ends the meeting, a student just leaves
        api.addListener("readyToClose", async () => {
          const isTeacher = window.location.pathname.startsWith("/teacher");
          if (isTeacher) await fetch(`/api/meetings/${meetingId}/end`, { method: "POST" });
          window.location.assign(isTeacher ? "/teacher/meetings" : "/student/meetings");
        });
        setLoading(false);
      } catch (e) {
        if (active) setError(e instanceof Error ? e.message : "Failed to join");
        setLoading(false);
      }
    })();

    return () => {
      active = false;
      if (api) api.dispose();
    };
  }, [meetingId]);

  if (error) return <p className="text-sm text-destructive">{error}</p>;

  return (
    <div className="space-y-2">
      {loading && <p className="text-sm text-muted-foreground">{t.common.loading}</p>}
      <div ref={containerRef} className="h-[calc(100dvh-19rem)] min-h-[320px] w-full overflow-hidden rounded-2xl border" />
    </div>
  );
}
