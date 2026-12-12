-- Backfill contact inquiries submitted in the last 24 hours that have no admin notification.
insert into public.notifications (
  sender_id,
  course_id,
  notification_type,
  title,
  body,
  action_url,
  metadata,
  target_scope,
  is_announcement,
  sent_at
)
select
  null,
  null,
  'system'::public.notification_type,
  'New Contact Inquiry: ' || left(cm.subject, 80),
  cm.full_name || ' (' || cm.email || '): ' || left(cm.message, 160),
  '/admin/notifications?tab=inquiries',
  jsonb_build_object(
    'contact_message_id', cm.id,
    'sender_name', cm.full_name,
    'sender_email', cm.email,
    'subject', cm.subject
  ),
  'individual',
  false,
  cm.created_at
from public.contact_messages cm
where cm.created_at >= now() - interval '24 hours'
  and not exists (
    select 1
    from public.notifications n
    where n.metadata ->> 'contact_message_id' = cm.id::text
  );

insert into public.notification_recipients (notification_id, recipient_id, is_read)
select n.id, p.id, false
from public.notifications n
join public.profiles p
  on p.role = 'admin'
 and p.status = 'active'
where n.metadata ->> 'contact_message_id' in (
  select cm.id::text
  from public.contact_messages cm
  where cm.created_at >= now() - interval '24 hours'
)
on conflict (notification_id, recipient_id) do nothing;
