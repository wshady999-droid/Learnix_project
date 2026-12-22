/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { useLocale } from "@/components/i18n/locale-provider";
import { fetchMeetingCredentials } from "@/lib/meetings/client";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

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
            // Always show my own video (clears a saved "Hide self view") and remove that option
            disableSelfView: false,
            disableSelfViewSettings: true,
            buttonsWithNotifyClick: [{ key: "invite", preventExecution: true }],
          },
        });
        // The invite button copies our own link instead of the 8x8 one
        api.addListener("toolbarButtonClicked", async ({ key }: { key: string }) => {
          if (key !== "invite") return;
          // Always share the public domain: per-deployment Vercel URLs ask for a Vercel login
          const link = `https://learnix-project-delta.vercel.app/meet/${meetingId}`;
          try {
            await navigator.clipboard.writeText(link);
            toast.success("Meeting link copied to clipboard");
          } catch {
            window.prompt("Copy the meeting link:", link);
          }
        });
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

  // If the teacher ends or deletes the meeting while a student is inside, exit immediately
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.location.pathname.startsWith("/teacher")) return;

    const supabase = createSupabaseBrowserClient();
    const channel = supabase
      .channel(`meeting-room-status-${meetingId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "meetings",
          filter: `id=eq.${meetingId}`,
        },
        (payload) => {
          const nextStatus = (payload.new as { status?: string } | null)?.status;
          if (payload.eventType === "DELETE" || (nextStatus && nextStatus !== "live")) {
            toast.info("The meeting has been ended by the instructor.");
            window.location.assign("/student/meetings");
          }
        },
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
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
