/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useEffect, useRef, useState } from "react";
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
  const [copied, setCopied] = useState(false);

  const copyLink = async () => {
    await navigator.clipboard.writeText(`${window.location.origin}/meet/${meetingId}`);
    setCopied(true);
  };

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
          configOverwrite: { disableInviteFunctions: true },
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
      <button type="button" onClick={copyLink} className="rounded-md border px-3 py-2 text-sm">
        {copied ? "اتنسخ ✓" : "نسخ لينك الميتنج"}
      </button>
      <div ref={containerRef} className="aspect-video w-full overflow-hidden rounded-2xl border" />
    </div>
  );
}
