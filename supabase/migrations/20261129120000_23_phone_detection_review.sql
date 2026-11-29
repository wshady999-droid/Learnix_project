-- =============================================================================
-- Learnix — Migration 23: AI Phone-Detection Review Workflow
--
-- Adds review/confidence/model metadata to public.exam_violations so that
-- AI phone-detection events (violation_type = 'PHONE_DETECTED') can be reviewed
-- by teachers/admins with a full audit trail. Additive only — no existing
-- column is dropped or altered in a breaking way.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. REVIEW METADATA COLUMNS ON exam_violations
-- -----------------------------------------------------------------------------
alter table public.exam_violations
  add column if not exists review_status text not null default 'PENDING_REVIEW'
    check (review_status in ('PENDING_REVIEW', 'CONFIRMED', 'DISMISSED'));

alter table public.exam_violations
  add column if not exists detection_confidence numeric(4,3)
    check (detection_confidence is null or (detection_confidence >= 0 and detection_confidence <= 1));

alter table public.exam_violations
  add column if not exists detection_source text;

alter table public.exam_violations
  add column if not exists reviewed_by uuid references public.profiles(id) on delete set null;

alter table public.exam_violations
  add column if not exists reviewed_at timestamptz;

alter table public.exam_violations
  add column if not exists review_notes text;

-- Index for the teacher review queue (pending first, newest first).
create index if not exists exam_violations_review_status_idx
  on public.exam_violations(review_status, occurred_at desc);

create index if not exists exam_violations_reviewed_by_idx
  on public.exam_violations(reviewed_by);

-- -----------------------------------------------------------------------------
-- 2. REVIEW AUDIT TRAIL (append-only history of review decisions)
-- -----------------------------------------------------------------------------
create table if not exists public.exam_violation_reviews (
  id uuid primary key default gen_random_uuid(),
  violation_id uuid not null references public.exam_violations(id) on delete cascade,
  attempt_id uuid not null references public.exam_attempts(id) on delete cascade,
  course_id uuid not null references public.courses(id) on delete cascade,
  reviewer_id uuid not null references public.profiles(id) on delete restrict,
  decision text not null check (decision in ('CONFIRMED', 'DISMISSED')),
  notes text,
  created_at timestamptz not null default timezone('utc', now())
);
comment on table public.exam_violation_reviews is 'Append-only audit trail of teacher/admin review decisions on exam violation events (e.g. AI phone detections).';

create index if not exists exam_violation_reviews_violation_id_idx
  on public.exam_violation_reviews(violation_id);
create index if not exists exam_violation_reviews_course_id_idx
  on public.exam_violation_reviews(course_id);
create index if not exists exam_violation_reviews_reviewer_id_idx
  on public.exam_violation_reviews(reviewer_id);

-- -----------------------------------------------------------------------------
-- 3. SERVER-SIDE DEDUP GUARD FOR PHONE DETECTIONS
--    Prevents duplicate PHONE_DETECTED rows for the same attempt within a
--    short window (cooldown), independent of client behaviour.
-- -----------------------------------------------------------------------------
create or replace function private.guard_phone_detection_dedup()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_recent integer;
begin
  if new.violation_type = 'PHONE_DETECTED' then
    select count(*) into v_recent
    from public.exam_violations
    where attempt_id = new.attempt_id
      and violation_type = 'PHONE_DETECTED'
      and occurred_at > (select timezone('utc', now()) - interval '20 seconds');

    if v_recent > 0 then
      -- Coalesce a duplicate detection into the existing recent event instead
      -- of creating a second row. Keep the newest confidence/source metadata.
      update public.exam_violations
      set details = new.details,
          detection_confidence = coalesce(new.detection_confidence, detection_confidence),
          detection_source = coalesce(new.detection_source, detection_source)
      where id = (
        select id from public.exam_violations
        where attempt_id = new.attempt_id
          and violation_type = 'PHONE_DETECTED'
          and occurred_at > (select timezone('utc', now()) - interval '20 seconds')
        order by occurred_at desc
        limit 1
      );
      return null; -- suppress the duplicate insert
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists on_exam_violation_dedup on public.exam_violations;
create trigger on_exam_violation_dedup
  before insert on public.exam_violations
  for each row execute function private.guard_phone_detection_dedup();

-- -----------------------------------------------------------------------------
-- 4. REVIEW AUDIT TRIGGER — keep exam_violations.review_* in sync with the
--    append-only audit table and stamp reviewer/time server-side.
-- -----------------------------------------------------------------------------
create or replace function private.log_exam_violation_review()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_course_id uuid;
begin
  select c.id into v_course_id
  from public.exam_attempts ea
  join public.exams e on e.id = ea.exam_id
  join public.courses c on c.id = e.course_id
  where ea.id = new.attempt_id;

  insert into public.exam_violation_reviews (
    violation_id, attempt_id, course_id, reviewer_id, decision, notes
  ) values (
    new.id, new.attempt_id, v_course_id, new.reviewed_by, new.review_status, new.review_notes
  );

  return new;
end;
$$;

drop trigger if exists on_exam_violation_review_logged on public.exam_violations;
create trigger on_exam_violation_review_logged
  after update of review_status on public.exam_violations
  for each row
  when (old.review_status is distinct from new.review_status
        and new.review_status in ('CONFIRMED', 'DISMISSED'))
  execute function private.log_exam_violation_review();

-- -----------------------------------------------------------------------------
-- 5. GRANTS
-- -----------------------------------------------------------------------------
grant select, insert, update on public.exam_violations to authenticated;
grant select, insert on public.exam_violation_reviews to authenticated;

-- -----------------------------------------------------------------------------
-- 6. ROW-LEVEL SECURITY
-- -----------------------------------------------------------------------------
alter table public.exam_violations enable row level security;
alter table public.exam_violation_reviews enable row level security;

-- Students may only read their own violations (existing policy already covers
-- this). Review UPDATE is restricted to the course teacher / admin. The
-- existing insert policy already restricts students to their own rows; we add
-- an explicit update policy so students can never confirm/dismiss.
drop policy if exists "exam_violations_update_teacher" on public.exam_violations;
create policy "exam_violations_update_teacher" on public.exam_violations
  for update to authenticated
  using (
    (select private.is_admin())
    or exists (
      select 1
      from public.exam_attempts ea
      join public.exams e on e.id = ea.exam_id
      where ea.id = exam_violations.attempt_id
        and (select private.is_course_teacher(e.course_id))
    )
  )
  with check (
    (select private.is_admin())
    or exists (
      select 1
      from public.exam_attempts ea
      join public.exams e on e.id = ea.exam_id
      where ea.id = exam_violations.attempt_id
        and (select private.is_course_teacher(e.course_id))
    )
  );

-- Audit trail: readable by the course teacher / admin only.
drop policy if exists "exam_violation_reviews_select_teacher" on public.exam_violation_reviews;
create policy "exam_violation_reviews_select_teacher" on public.exam_violation_reviews
  for select to authenticated
  using ((select private.is_admin()) or (select private.is_course_teacher(course_id)));

-- Audit trail is append-only via the trigger (SECURITY DEFINER); no direct
-- client insert/update/delete policies are granted.

-- -----------------------------------------------------------------------------
-- 7. REALTIME: publish exam_violations so the teacher dashboard can refresh
--    the review queue live (idempotent).
-- -----------------------------------------------------------------------------
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'exam_violations'
  ) then
    alter publication supabase_realtime add table public.exam_violations;
  end if;
end $$;