"use client";

import { useLocale } from "@/components/i18n/locale-provider";
import { MeetingsEmptyState } from "@/components/meetings/meetings-empty-state";
import { Button } from "@/components/ui/button";

export function MeetingListState({
  status,
  onRetry,
}: {
  status: "loading" | "error" | "empty";
  onRetry?: () => void;
}) {
  const { t } = useLocale();
  if (status === "loading") {
    return (
      <div className="space-y-3">
        <div className="h-16 animate-pulse rounded-xl bg-muted" />
        <div className="h-16 animate-pulse rounded-xl bg-muted" />
      </div>
    );
  }
  if (status === "error") {
    return (
      <div className="space-y-3 rounded-2xl border p-6 text-center">
        <p className="text-sm text-destructive">{t.meetings.permissionDenied}</p>
        {onRetry && (
          <Button variant="outline" size="sm" onClick={onRetry}>
            {t.common.retry}
          </Button>
        )}
      </div>
    );
  }
  return <MeetingsEmptyState />;
}
