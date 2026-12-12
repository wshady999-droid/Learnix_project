-- Ensure notification recipients can read the notification row linked to their inbox entry.
-- Qualify notifications.id so it cannot resolve to notification_recipients.id.
drop policy if exists "notifications_select_recipient_or_sender" on public.notifications;

create policy "notifications_select_recipient_or_sender" on public.notifications
  for select to authenticated
  using (
    sender_id = (select auth.uid())
    or (select private.is_admin())
    or exists (
      select 1
      from public.notification_recipients nr
      where nr.notification_id = notifications.id
        and nr.recipient_id = (select auth.uid())
    )
  );
