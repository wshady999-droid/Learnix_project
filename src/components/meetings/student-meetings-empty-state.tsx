"use client";

import { Video } from "lucide-react";
import { useLocale } from "@/components/i18n/locale-provider";

export function StudentMeetingsEmptyState() {
  const { t } = useLocale();
  return (
    <div className="flex flex-col items-center justify-center gap-4 rounded-2xl border bg-card p-10 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-full bg-muted">
        <Video className="h-8 w-8 text-muted-foreground" />
      </div>
      <h3 className="text-lg font-semibold">{t.meetings.emptyLiveTitle}</h3>
      <p className="max-w-md text-sm text-muted-foreground">{t.meetings.emptyLiveDescription}</p>
    </div>
  );
}
