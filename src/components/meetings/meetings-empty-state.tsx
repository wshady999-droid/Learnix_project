"use client";

import { useLocale } from "@/components/i18n/locale-provider";

export function MeetingsEmptyState() {
  const { t } = useLocale();
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed p-10 text-center">
      <h3 className="text-lg font-semibold">{t.meetings.emptyTitle}</h3>
      <p className="text-sm text-muted-foreground">{t.meetings.emptyDescription}</p>
    </div>
  );
}
