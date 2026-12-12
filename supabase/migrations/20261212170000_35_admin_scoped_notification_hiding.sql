create table if not exists public.admin_hidden_notifications (
  admin_id uuid not null references public.profiles(id) on delete cascade,
  notification_id uuid not null references public.notifications(id) on delete cascade,
  hidden_at timestamptz not null default timezone('utc', now()),
  primary key (admin_id, notification_id)
);

create table if not exists public.admin_hidden_contact_messages (
  admin_id uuid not null references public.profiles(id) on delete cascade,
  contact_message_id uuid not null references public.contact_messages(id) on delete cascade,
  hidden_at timestamptz not null default timezone('utc', now()),
  primary key (admin_id, contact_message_id)
);

alter table public.admin_hidden_notifications enable row level security;
alter table public.admin_hidden_contact_messages enable row level security;

drop policy if exists "admin_hidden_notifications_select_own" on public.admin_hidden_notifications;
create policy "admin_hidden_notifications_select_own" on public.admin_hidden_notifications
  for select to authenticated
  using (admin_id = (select auth.uid()) and (select private.is_admin()));

drop policy if exists "admin_hidden_notifications_insert_own" on public.admin_hidden_notifications;
create policy "admin_hidden_notifications_insert_own" on public.admin_hidden_notifications
  for insert to authenticated
  with check (admin_id = (select auth.uid()) and (select private.is_admin()));

drop policy if exists "admin_hidden_notifications_delete_own" on public.admin_hidden_notifications;
create policy "admin_hidden_notifications_delete_own" on public.admin_hidden_notifications
  for delete to authenticated
  using (admin_id = (select auth.uid()) and (select private.is_admin()));

drop policy if exists "admin_hidden_contact_messages_select_own" on public.admin_hidden_contact_messages;
create policy "admin_hidden_contact_messages_select_own" on public.admin_hidden_contact_messages
  for select to authenticated
  using (admin_id = (select auth.uid()) and (select private.is_admin()));

drop policy if exists "admin_hidden_contact_messages_insert_own" on public.admin_hidden_contact_messages;
create policy "admin_hidden_contact_messages_insert_own" on public.admin_hidden_contact_messages
  for insert to authenticated
  with check (admin_id = (select auth.uid()) and (select private.is_admin()));

drop policy if exists "admin_hidden_contact_messages_delete_own" on public.admin_hidden_contact_messages;
create policy "admin_hidden_contact_messages_delete_own" on public.admin_hidden_contact_messages
  for delete to authenticated
  using (admin_id = (select auth.uid()) and (select private.is_admin()));

grant select, insert, delete on public.admin_hidden_notifications to authenticated;
grant select, insert, delete on public.admin_hidden_contact_messages to authenticated;
