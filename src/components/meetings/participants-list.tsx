"use client";

import { useLocale } from "@/components/i18n/locale-provider";
import type { MeetingParticipant } from "@/types/meetings";

export function ParticipantsList({ participants }: { participants: MeetingParticipant[] }) {
  const { t } = useLocale();
  if (participants.length === 0) {
    return <p className="text-sm text-muted-foreground">{t.meetings.noParticipants}</p>;
  }
  return (
    <ul className="space-y-2">
      {participants.map((p) => (
        <li
          key={p.id}
          className="flex items-center justify-between rounded-lg border px-3 py-2 text-sm"
        >
          <span>{p.displayName}</span>
          <span className="text-xs text-muted-foreground">{p.status}</span>
        </li>
      ))}
    </ul>
  );
}
