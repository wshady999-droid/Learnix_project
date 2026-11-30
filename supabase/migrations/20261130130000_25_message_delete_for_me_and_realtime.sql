-- Learnix migration 25: Messaging "Delete for me" support + realtime publication
--
-- Adds a per-user hidden-message table so a user can remove a message from their
-- own conversation view without affecting other participants. "Delete for
-- everyone" continues to use messages.deleted_at (sender-only) as before.
--
-- Also adds the messaging tables to the supabase_realtime publication so the
-- existing postgres_changes subscriptions in messaging-client.tsx actually
-- receive INSERT/UPDATE events (previously they were never published).

-- 1. Per-user hidden messages -------------------------------------------------
create table if not exists public.message_hidden_for (
  message_id uuid not null references public.messages(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  hidden_at timestamptz not null default timezone('utc', now()),
  primary key (message_id, user_id)
);

create index if not exists message_hidden_for_user_id_idx
  on public.message_hidden_for(user_id);

alter table public.message_hidden_for enable row level security;

-- A user can only see/insert/delete their own hidden rows.
drop policy if exists "message_hidden_for_select_own" on public.message_hidden_for;
create policy "message_hidden_for_select_own" on public.message_hidden_for
  for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_admin()));

drop policy if exists "message_hidden_for_insert_own" on public.message_hidden_for;
create policy "message_hidden_for_insert_own" on public.message_hidden_for
  for insert to authenticated
  with check (user_id = (select auth.uid()));

drop policy if exists "message_hidden_for_delete_own" on public.message_hidden_for;
create policy "message_hidden_for_delete_own" on public.message_hidden_for
  for delete to authenticated
  using (user_id = (select auth.uid()) or (select private.is_admin()));

grant select, insert, delete on public.message_hidden_for to authenticated;

-- 2. Realtime publication for messaging tables --------------------------------
-- The client subscribes to postgres_changes on these tables; without being in
-- the publication no events are delivered. add table IF NOT EXISTS style via DO.
do $$
begin
  begin
    alter publication supabase_realtime add table public.messages;
  exception when duplicate_object then null;
  end;
  begin
    alter publication supabase_realtime add table public.conversation_participants;
  exception when duplicate_object then null;
  end;
  begin
    alter publication supabase_realtime add table public.message_hidden_for;
  exception when duplicate_object then null;
  end;
end $$;

-- Ensure messages UPDATE events carry the full row for realtime consumers.
do $$
begin
  begin
    alter table public.messages replica identity full;
  exception when others then null;
  end;
  begin
    alter table public.conversation_participants replica identity full;
  exception when others then null;
  end;
end $$;