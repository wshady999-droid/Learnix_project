-- =============================================================================
-- Learnix — Migration 28: Production Security, Exam Proctoring & Heartbeat,
-- Teacher Hybrid RAG (pgvector + FTS + Document Lifecycle), Global Notifications
-- Hardening, and Contact Us Admin Workflow
-- =============================================================================
-- MANUAL EXECUTION NOTE:
--   Review and execute this migration in the Supabase SQL Editor (or via
--   `supabase db push`) before enabling database-level enforcement in production.
--   All statements are strictly additive, idempotent, and non-destructive.
--   No existing user, course, exam, grade, message, or contact data is deleted.
--
-- ROLLBACK NOTES (if ever needed in staging):
--   - Drop triggers created below (`protect_exam_attempts_integrity`,
--     `guard_exam_violation_dedup_trigger`, `on_course_enrollment_notify`,
--     `guard_contact_messages_spam_trigger`, `on_contact_message_notify_admins`,
--     `cleanup_ai_docs_on_lesson_delete`, `cleanup_ai_docs_on_resource_delete`,
--     `cleanup_ai_docs_on_assignment_material_delete`).
--   - Drop functions `public.pause_exam_attempt`, `public.heartbeat_exam_attempt`,
--     `public.enforce_stale_exam_attempt_pauses`, `public.teacher_authorize_exam_resume`,
--     `public.student_confirm_exam_resumed`, `public.match_teacher_document_chunks`.
--   - Drop tables `public.exam_attempt_audit_logs`, `public.ai_indexed_documents`
--     (after unsetting `ai_document_chunks.document_id`).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 0. PREREQUISITE EXTENSIONS & DEFENSIVE COMPATIBILITY COLUMNS
-- -----------------------------------------------------------------------------
create schema if not exists extensions;
create extension if not exists vector with schema extensions;

-- Ensure Migration 23 phone-detection metadata columns exist on exam_violations
alter table public.exam_violations
  add column if not exists detection_confidence numeric(5,4),
  add column if not exists detection_source text,
  add column if not exists review_status text not null default 'pending'
    check (review_status in ('pending', 'reviewed', 'dismissed')),
  add column if not exists reviewed_by uuid references public.profiles(id) on delete set null,
  add column if not exists reviewed_at timestamptz;

create index if not exists exam_violations_review_status_idx
  on public.exam_violations (review_status, occurred_at desc)
  where review_status = 'pending';

-- -----------------------------------------------------------------------------
-- 1. MANDATORY EXAM CAMERA MONITORING & HEARTBEAT / RESUME AUDIT SCHEMA
-- -----------------------------------------------------------------------------
alter table public.exams
  alter column camera_monitoring_enabled set default true;

update public.exams
set camera_monitoring_enabled = true
where camera_monitoring_enabled is distinct from true;

alter table public.exam_attempts
  add column if not exists last_heartbeat_at timestamptz,
  add column if not exists resumed_at timestamptz,
  add column if not exists resume_count integer not null default 0
    check (resume_count >= 0);

create index if not exists exam_attempts_active_heartbeat_idx
  on public.exam_attempts (status, is_paused, last_heartbeat_at)
  where status = 'in_progress';

create index if not exists exam_attempts_student_status_paused_idx
  on public.exam_attempts (student_id, status, is_paused, resume_status);

-- Append-only audit trail for exam attempt pauses, heartbeat timeouts, and teacher resume decisions
create table if not exists public.exam_attempt_audit_logs (
  id uuid primary key default gen_random_uuid(),
  attempt_id uuid not null references public.exam_attempts(id) on delete cascade,
  exam_id uuid not null references public.exams(id) on delete cascade,
  course_id uuid not null references public.courses(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  actor_role text not null default 'system'
    check (actor_role in ('student', 'teacher', 'admin', 'system')),
  event_type text not null
    check (event_type in (
      'started',
      'paused',
      'heartbeat_expired',
      'resume_approved',
      'resume_rejected',
      'resumed_by_student',
      'cancelled_zeroed',
      'submitted'
    )),
  reason text,
  remaining_seconds integer,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now())
);

comment on table public.exam_attempt_audit_logs is
  'Immutable audit history of exam pauses, session interruptions, and teacher resume authorizations.';

create index if not exists exam_attempt_audit_logs_attempt_idx
  on public.exam_attempt_audit_logs (attempt_id, created_at desc);
create index if not exists exam_attempt_audit_logs_course_idx
  on public.exam_attempt_audit_logs (course_id, created_at desc);
create index if not exists exam_attempt_audit_logs_student_idx
  on public.exam_attempt_audit_logs (student_id, created_at desc);
create index if not exists exam_attempt_audit_logs_actor_idx
  on public.exam_attempt_audit_logs (actor_id);

alter table public.exam_attempt_audit_logs enable row level security;
grant select on public.exam_attempt_audit_logs to authenticated;

drop policy if exists "exam_attempt_audit_logs_select_authorized" on public.exam_attempt_audit_logs;
create policy "exam_attempt_audit_logs_select_authorized" on public.exam_attempt_audit_logs
  for select to authenticated
  using (
    student_id = (select auth.uid())
    or (select private.is_course_teacher(course_id))
    or (select private.is_admin())
  );

-- -----------------------------------------------------------------------------
-- 2. TAMPER-PROOF PROTECTIVE TRIGGER ON public.exam_attempts
--    Prevents students from unpausing, forging resume_status='approved',
--    extending expires_at/remaining_seconds, or submitting while paused.
-- -----------------------------------------------------------------------------
create or replace function private.protect_exam_attempt_integrity_columns()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_course_id uuid;
begin
  -- Allow internal server-authoritative RPC transitions
  if coalesce(current_setting('learnix.internal_exam_transition', true), '') = 'true' then
    return new;
  end if;

  -- Allow database superuser / service_role jobs
  if coalesce(current_setting('role', true), '') not in ('authenticated', 'anon')
     and (select auth.uid()) is null then
    return new;
  end if;

  select e.course_id into v_course_id
  from public.exams e
  where e.id = new.exam_id;

  -- Teachers of the course and admins may review/manage attempt pause state
  if (select private.is_admin()) or (select private.is_course_teacher(v_course_id)) then
    return new;
  end if;

  -- Student caller restrictions:
  if old.is_paused = true and new.is_paused = false then
    raise exception 'Forbidden: paused exams require instructor authorization before resuming.';
  end if;

  if new.resume_status is distinct from old.resume_status then
    if not (old.is_paused = false and new.is_paused = true and new.resume_status = 'pending') then
      raise exception 'Forbidden: students cannot modify exam resume authorization status.';
    end if;
  end if;

  if new.resume_reviewed_by is distinct from old.resume_reviewed_by
     or new.resume_reviewed_at is distinct from old.resume_reviewed_at
     or new.resume_review_notes is distinct from old.resume_review_notes
     or new.resumed_at is distinct from old.resumed_at
     or new.resume_count is distinct from old.resume_count then
    raise exception 'Forbidden: students cannot modify instructor review metadata.';
  end if;

  if new.expires_at > old.expires_at then
    raise exception 'Forbidden: students cannot extend exam expiration timestamps.';
  end if;

  if old.remaining_seconds is not null
     and (new.remaining_seconds is null or new.remaining_seconds > old.remaining_seconds) then
    raise exception 'Forbidden: students cannot increase remaining exam time.';
  end if;

  if new.violations_count < old.violations_count then
    raise exception 'Forbidden: students cannot decrement proctoring violation counts.';
  end if;

  if old.is_paused = true and new.status is distinct from old.status then
    raise exception 'Forbidden: paused exam attempts cannot change status until instructor review.';
  end if;

  return new;
end;
$$;

drop trigger if exists protect_exam_attempts_integrity on public.exam_attempts;
create trigger protect_exam_attempts_integrity
  before update on public.exam_attempts
  for each row execute function private.protect_exam_attempt_integrity_columns();

-- Also guard submit_exam_attempt so a paused attempt cannot be submitted bypassing teacher review
create or replace function public.submit_exam_attempt(p_attempt_id uuid)
returns public.results
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_caller_id uuid := (select auth.uid());
  v_attempt public.exam_attempts;
  v_exam public.exams;
  v_earned numeric(7,2) := 0;
  v_score_percent numeric(5,2) := 0;
  v_passed boolean := false;
  v_result public.results;
begin
  if v_caller_id is null then
    raise exception 'Authentication required to submit an exam attempt.';
  end if;

  select * into v_attempt
  from public.exam_attempts
  where id = p_attempt_id
  for update;

  if not found then
    raise exception 'Exam attempt not found.';
  end if;

  select * into v_exam
  from public.exams
  where id = v_attempt.exam_id;

  if v_attempt.student_id <> v_caller_id
     and not (select private.is_admin())
     and not (select private.is_course_teacher(v_exam.course_id)) then
    raise exception 'Forbidden: you are not authorized to submit this exam attempt.';
  end if;

  if v_attempt.is_paused = true
     and v_attempt.student_id = v_caller_id
     and not (select private.is_admin())
     and not (select private.is_course_teacher(v_exam.course_id)) then
    raise exception 'Forbidden: exam is paused pending instructor authorization and cannot be submitted.';
  end if;

  if v_attempt.status not in ('in_progress', 'submitted') then
    raise exception 'Exam attempt cannot be graded in status %.', v_attempt.status;
  end if;

  perform set_config('learnix.internal_exam_transition', 'true', true);

  -- Auto-grade objective questions (single_choice, true_false, multiple_choice)
  update public.student_answers sa
  set is_correct = coalesce(qo.is_correct, false),
      points_awarded = case when coalesce(qo.is_correct, false) then q.points else 0 end,
      updated_at = timezone('utc', now())
  from public.questions q
  left join public.question_options qo
    on qo.id = sa.selected_option_id
   and qo.question_id = q.id
  where sa.attempt_id = p_attempt_id
    and sa.question_id = q.id
    and q.question_type in ('single_choice', 'true_false');

  select coalesce(sum(coalesce(sa.points_awarded, 0)), 0)
  into v_earned
  from public.student_answers sa
  where sa.attempt_id = p_attempt_id;

  if v_exam.total_points > 0 then
    v_score_percent := least(100, round((v_earned / v_exam.total_points) * 100, 2));
  end if;
  v_passed := v_score_percent >= v_exam.passing_score;

  update public.exam_attempts
  set status = 'graded',
      is_paused = false,
      submitted_at = coalesce(submitted_at, timezone('utc', now())),
      updated_at = timezone('utc', now())
  where id = p_attempt_id;

  insert into public.results (
    attempt_id,
    exam_id,
    course_id,
    student_id,
    total_points,
    earned_points,
    score_percent,
    passed,
    is_published
  )
  values (
    p_attempt_id,
    v_exam.id,
    v_exam.course_id,
    v_attempt.student_id,
    v_exam.total_points,
    v_earned,
    v_score_percent,
    v_passed,
    v_exam.show_results_immediately
  )
  on conflict (attempt_id) do update
  set earned_points = excluded.earned_points,
      score_percent = excluded.score_percent,
      passed = excluded.passed,
      updated_at = timezone('utc', now())
  returning * into v_result;

  insert into public.exam_attempt_audit_logs (
    attempt_id,
    exam_id,
    course_id,
    student_id,
    actor_id,
    actor_role,
    event_type,
    reason,
    metadata
  )
  values (
    v_attempt.id,
    v_exam.id,
    v_exam.course_id,
    v_attempt.student_id,
    v_caller_id,
    case
      when (select private.is_admin()) then 'admin'
      when (select private.is_course_teacher(v_exam.course_id)) then 'teacher'
      else 'student'
    end,
    'submitted',
    'Exam submitted and graded',
    jsonb_build_object('score_percent', v_score_percent, 'earned_points', v_earned)
  );

  return v_result;
end;
$$;

revoke all on function public.submit_exam_attempt(uuid) from public, anon;
grant execute on function public.submit_exam_attempt(uuid) to authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 3. VIOLATION DEDUPLICATION & UNIFIED TEACHER PROCTORING NOTIFICATION TRIGGER
-- -----------------------------------------------------------------------------
create or replace function private.guard_exam_violation_dedup()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_window interval;
begin
  v_window := case
    when upper(new.violation_type) = 'PHONE_DETECTED' then interval '15 seconds'
    when new.triggered_pause then interval '8 seconds'
    else interval '4 seconds'
  end;

  if exists (
    select 1
    from public.exam_violations ev
    where ev.attempt_id = new.attempt_id
      and (
        lower(ev.violation_type) = lower(new.violation_type)
        or (ev.triggered_pause = true and new.triggered_pause = true)
      )
      and ev.occurred_at >= (timezone('utc', now()) - v_window)
  ) then
    -- Suppress rapid duplicate incident burst
    return null;
  end if;

  return new;
end;
$$;

drop trigger if exists guard_phone_detection_dedup_trigger on public.exam_violations;
drop trigger if exists guard_exam_violation_dedup_trigger on public.exam_violations;
create trigger guard_exam_violation_dedup_trigger
  before insert on public.exam_violations
  for each row execute function private.guard_exam_violation_dedup();

create or replace function private.handle_exam_violation_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_exam_id uuid;
  v_exam_title text;
  v_course_id uuid;
  v_teacher_id uuid;
  v_student_name text;
  v_student_email text;
  v_notif_id uuid;
begin
  perform set_config('learnix.internal_exam_transition', 'true', true);

  select e.id, e.title, e.course_id, c.teacher_id
  into v_exam_id, v_exam_title, v_course_id, v_teacher_id
  from public.exam_attempts ea
  join public.exams e on e.id = ea.exam_id
  join public.courses c on c.id = e.course_id
  where ea.id = new.attempt_id;

  select coalesce(p.full_name, p.email, 'Student'), p.email
  into v_student_name, v_student_email
  from public.profiles p
  where p.id = new.student_id;

  update public.exam_attempts
  set violations_count = violations_count + 1
  where id = new.attempt_id;

  insert into public.security_events (
    user_id,
    email,
    event_type,
    severity,
    description,
    metadata
  )
  values (
    new.student_id,
    v_student_email,
    'exam_violation',
    case new.severity::text
      when 'critical' then 'critical'
      when 'high' then 'high'
      when 'medium' then 'medium'
      else 'info'
    end,
    v_student_name || ' triggered exam monitoring event: ' || new.violation_type,
    jsonb_build_object(
      'attempt_id', new.attempt_id,
      'exam_id', v_exam_id,
      'violation_id', new.id,
      'violation_type', new.violation_type,
      'triggered_pause', new.triggered_pause,
      'detection_confidence', new.detection_confidence,
      'details', new.details
    )
  );

  if v_teacher_id is not null then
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
    values (
      new.student_id,
      v_course_id,
      'security'::public.notification_type,
      case
        when upper(new.violation_type) = 'PHONE_DETECTED' then
          'Phone Detected — Exam Paused: ' || coalesce(v_exam_title, 'Examination')
        when new.triggered_pause then
          'Exam Paused (Approval Required): ' || coalesce(v_exam_title, 'Examination')
        else
          'Exam Monitoring Alert: ' || coalesce(v_exam_title, 'Examination')
      end,
      v_student_name || ' triggered ' || replace(new.violation_type, '_', ' ') ||
      case
        when new.triggered_pause then '. Exam is paused and answers were preserved awaiting your authorization to resume.'
        else '.'
      end,
      '/teacher/exams',
      jsonb_build_object(
        'attempt_id', new.attempt_id,
        'exam_id', v_exam_id,
        'violation_id', new.id,
        'violation_type', new.violation_type,
        'triggered_pause', new.triggered_pause,
        'detection_confidence', new.detection_confidence
      ),
      'individual',
      false,
      timezone('utc', now())
    )
    returning id into v_notif_id;

    insert into public.notification_recipients (notification_id, recipient_id, is_read)
    values (v_notif_id, v_teacher_id, false)
    on conflict (notification_id, recipient_id) do nothing;
  end if;

  return new;
end;
$$;

drop trigger if exists on_exam_violation_logged on public.exam_violations;
create trigger on_exam_violation_logged
  after insert on public.exam_violations
  for each row execute function private.handle_exam_violation_insert();

-- -----------------------------------------------------------------------------
-- 4. SERVER-AUTHORITATIVE EXAM LIFECYCLE RPCs
--    (Pause, Heartbeat, Stale-Session Auto-Pause, Teacher Resume, Student Confirm)
-- -----------------------------------------------------------------------------
create or replace function public.pause_exam_attempt(
  p_attempt_id uuid,
  p_reason text,
  p_severity public.violation_severity default 'high',
  p_client_remaining_seconds integer default null,
  p_details jsonb default '{}'::jsonb,
  p_detection_confidence numeric default null,
  p_detection_source text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_caller uuid := (select auth.uid());
  v_now timestamptz := timezone('utc', now());
  v_attempt public.exam_attempts;
  v_exam public.exams;
  v_server_remaining integer;
  v_final_remaining integer;
begin
  if v_caller is null then
    raise exception 'Authentication required.';
  end if;

  select * into v_attempt
  from public.exam_attempts
  where id = p_attempt_id
  for update;

  if not found then
    raise exception 'Exam attempt not found.';
  end if;

  select * into v_exam
  from public.exams
  where id = v_attempt.exam_id;

  if v_attempt.student_id <> v_caller
     and not (select private.is_admin())
     and not (select private.is_course_teacher(v_exam.course_id)) then
    raise exception 'Forbidden: unauthorized exam attempt access.';
  end if;

  if v_attempt.status <> 'in_progress' then
    return jsonb_build_object(
      'ok', true,
      'already_closed', true,
      'status', v_attempt.status,
      'is_paused', v_attempt.is_paused,
      'remaining_seconds', coalesce(v_attempt.remaining_seconds, 0)
    );
  end if;

  if v_attempt.is_paused and v_attempt.resume_status = 'pending' then
    return jsonb_build_object(
      'ok', true,
      'already_paused', true,
      'is_paused', true,
      'resume_status', v_attempt.resume_status,
      'paused_reason', v_attempt.paused_reason,
      'remaining_seconds', coalesce(v_attempt.remaining_seconds, 0)
    );
  end if;

  v_server_remaining := case
    when v_attempt.is_paused and v_attempt.remaining_seconds is not null then
      greatest(0, v_attempt.remaining_seconds)
    else
      greatest(0, floor(extract(epoch from (v_attempt.expires_at - v_now)))::integer)
  end;

  if p_client_remaining_seconds is not null and p_client_remaining_seconds >= 0 then
    v_final_remaining := least(v_server_remaining, p_client_remaining_seconds);
  else
    v_final_remaining := v_server_remaining;
  end if;

  perform set_config('learnix.internal_exam_transition', 'true', true);

  update public.exam_attempts
  set is_paused = true,
      paused_at = v_now,
      remaining_seconds = v_final_remaining,
      paused_reason = coalesce(nullif(trim(p_reason), ''), 'proctoring_violation'),
      resume_status = 'pending',
      updated_at = v_now
  where id = p_attempt_id;

  insert into public.exam_violations (
    attempt_id,
    student_id,
    violation_type,
    severity,
    details,
    triggered_pause,
    detection_confidence,
    detection_source,
    review_status
  )
  values (
    p_attempt_id,
    v_attempt.student_id,
    coalesce(nullif(trim(p_reason), ''), 'proctoring_violation'),
    coalesce(p_severity, 'high'),
    coalesce(p_details, '{}'::jsonb),
    true,
    p_detection_confidence,
    p_detection_source,
    'pending'
  );

  insert into public.exam_attempt_audit_logs (
    attempt_id,
    exam_id,
    course_id,
    student_id,
    actor_id,
    actor_role,
    event_type,
    reason,
    remaining_seconds,
    metadata
  )
  values (
    p_attempt_id,
    v_exam.id,
    v_exam.course_id,
    v_attempt.student_id,
    v_caller,
    case
      when (select private.is_admin()) then 'admin'
      when (select private.is_course_teacher(v_exam.course_id)) then 'teacher'
      else 'student'
    end,
    'paused',
    coalesce(nullif(trim(p_reason), ''), 'proctoring_violation'),
    v_final_remaining,
    coalesce(p_details, '{}'::jsonb)
  );

  return jsonb_build_object(
    'ok', true,
    'is_paused', true,
    'resume_status', 'pending',
    'paused_reason', coalesce(nullif(trim(p_reason), ''), 'proctoring_violation'),
    'remaining_seconds', v_final_remaining
  );
end;
$$;

revoke all on function public.pause_exam_attempt(uuid, text, public.violation_severity, integer, jsonb, numeric, text) from public, anon;
grant execute on function public.pause_exam_attempt(uuid, text, public.violation_severity, integer, jsonb, numeric, text) to authenticated, service_role;

create or replace function public.enforce_stale_exam_attempt_pauses(
  p_student_id uuid default null,
  p_exam_id uuid default null,
  p_stale_seconds integer default 18
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_caller uuid := (select auth.uid());
  v_now timestamptz := timezone('utc', now());
  v_threshold interval := make_interval(secs => greatest(12, coalesce(p_stale_seconds, 18)));
  v_row record;
  v_remaining integer;
  v_count integer := 0;
begin
  if v_caller is null then
    return 0;
  end if;

  perform set_config('learnix.internal_exam_transition', 'true', true);

  for v_row in
    select ea.*, e.course_id
    from public.exam_attempts ea
    join public.exams e on e.id = ea.exam_id
    where ea.status = 'in_progress'
      and ea.is_paused = false
      and ea.expires_at > v_now
      and ea.last_heartbeat_at is not null
      and ea.last_heartbeat_at < (v_now - v_threshold)
      and (p_student_id is null or ea.student_id = p_student_id)
      and (p_exam_id is null or ea.exam_id = p_exam_id)
      and (
        ea.student_id = v_caller
        or (select private.is_course_teacher(e.course_id))
        or (select private.is_admin())
      )
    for update of ea skip locked
  loop
    v_remaining := greatest(
      0,
      floor(extract(epoch from (v_row.expires_at - v_row.last_heartbeat_at)))::integer
    );

    update public.exam_attempts
    set is_paused = true,
        paused_at = v_now,
        remaining_seconds = v_remaining,
        paused_reason = 'session_interrupted',
        resume_status = 'pending',
        updated_at = v_now
    where id = v_row.id;

    insert into public.exam_violations (
      attempt_id,
      student_id,
      violation_type,
      severity,
      details,
      triggered_pause,
      review_status
    )
    values (
      v_row.id,
      v_row.student_id,
      'session_interrupted',
      'high',
      jsonb_build_object(
        'reason', 'Exam tab closed, refreshed, or disconnected without active heartbeat',
        'last_heartbeat_at', v_row.last_heartbeat_at,
        'detected_at', v_now
      ),
      true,
      'pending'
    );

    insert into public.exam_attempt_audit_logs (
      attempt_id,
      exam_id,
      course_id,
      student_id,
      actor_id,
      actor_role,
      event_type,
      reason,
      remaining_seconds,
      metadata
    )
    values (
      v_row.id,
      v_row.exam_id,
      v_row.course_id,
      v_row.student_id,
      null,
      'system',
      'heartbeat_expired',
      'session_interrupted',
      v_remaining,
      jsonb_build_object('last_heartbeat_at', v_row.last_heartbeat_at)
    );

    v_count := v_count + 1;
  end loop;

  return v_count;
end;
$$;

revoke all on function public.enforce_stale_exam_attempt_pauses(uuid, uuid, integer) from public, anon;
grant execute on function public.enforce_stale_exam_attempt_pauses(uuid, uuid, integer) to authenticated, service_role;

create or replace function public.heartbeat_exam_attempt(p_attempt_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_caller uuid := (select auth.uid());
  v_now timestamptz := timezone('utc', now());
  v_attempt public.exam_attempts;
  v_remaining integer;
begin
  if v_caller is null then
    raise exception 'Authentication required.';
  end if;

  select * into v_attempt
  from public.exam_attempts
  where id = p_attempt_id
  for update;

  if not found then
    raise exception 'Exam attempt not found.';
  end if;

  if v_attempt.student_id <> v_caller then
    raise exception 'Forbidden: cannot heartbeat another student''s attempt.';
  end if;

  if v_attempt.status <> 'in_progress' then
    return jsonb_build_object(
      'ok', true,
      'status', v_attempt.status,
      'is_paused', v_attempt.is_paused,
      'resume_status', v_attempt.resume_status,
      'remaining_seconds', coalesce(v_attempt.remaining_seconds, 0)
    );
  end if;

  if v_attempt.is_paused then
    return jsonb_build_object(
      'ok', true,
      'status', v_attempt.status,
      'is_paused', true,
      'resume_status', v_attempt.resume_status,
      'paused_reason', v_attempt.paused_reason,
      'remaining_seconds', coalesce(v_attempt.remaining_seconds, 0)
    );
  end if;

  -- If previous heartbeat is stale (> 20s), transition to paused instead of silent resume
  if v_attempt.last_heartbeat_at is not null
     and v_attempt.last_heartbeat_at < (v_now - interval '20 seconds') then
    return public.pause_exam_attempt(
      p_attempt_id,
      'session_interrupted',
      'high',
      greatest(0, floor(extract(epoch from (v_attempt.expires_at - v_attempt.last_heartbeat_at)))::integer),
      jsonb_build_object(
        'reason', 'Exam session interrupted and detected on reconnect',
        'last_heartbeat_at', v_attempt.last_heartbeat_at
      )
    );
  end if;

  perform set_config('learnix.internal_exam_transition', 'true', true);

  v_remaining := greatest(0, floor(extract(epoch from (v_attempt.expires_at - v_now)))::integer);

  update public.exam_attempts
  set last_heartbeat_at = v_now,
      updated_at = v_now
  where id = p_attempt_id;

  return jsonb_build_object(
    'ok', true,
    'status', v_attempt.status,
    'is_paused', false,
    'resume_status', v_attempt.resume_status,
    'remaining_seconds', v_remaining
  );
end;
$$;

revoke all on function public.heartbeat_exam_attempt(uuid) from public, anon;
grant execute on function public.heartbeat_exam_attempt(uuid) to authenticated, service_role;

create or replace function public.teacher_authorize_exam_resume(
  p_attempt_id uuid,
  p_decision text,
  p_notes text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_caller uuid := (select auth.uid());
  v_now timestamptz := timezone('utc', now());
  v_attempt public.exam_attempts;
  v_exam public.exams;
  v_actor_role text;
begin
  if v_caller is null then
    raise exception 'Authentication required.';
  end if;

  if p_decision not in ('approve_resume', 'cancel_attempt') then
    raise exception 'Invalid decision: expected approve_resume or cancel_attempt.';
  end if;

  select * into v_attempt
  from public.exam_attempts
  where id = p_attempt_id
  for update;

  if not found then
    raise exception 'Exam attempt not found.';
  end if;

  select * into v_exam
  from public.exams
  where id = v_attempt.exam_id;

  if not ((select private.is_admin()) or (select private.is_course_teacher(v_exam.course_id))) then
    raise exception 'Forbidden: only the assigned course instructor or an administrator can authorize exam resumption.';
  end if;

  v_actor_role := case when (select private.is_admin()) then 'admin' else 'teacher' end;

  perform set_config('learnix.internal_exam_transition', 'true', true);

  if p_decision = 'approve_resume' then
    if v_attempt.status <> 'in_progress' then
      raise exception 'Only in-progress paused attempts can be authorized to resume.';
    end if;

    -- Mark resume_status = 'approved' while keeping is_paused = true until the student
    -- re-verifies a live camera stream via student_confirm_exam_resumed (freezing remaining_seconds).
    update public.exam_attempts
    set resume_status = 'approved',
        is_paused = true,
        resume_reviewed_by = v_caller,
        resume_reviewed_at = v_now,
        resume_review_notes = nullif(trim(coalesce(p_notes, '')), ''),
        updated_at = v_now
    where id = p_attempt_id;

    update public.exam_violations
    set review_status = 'reviewed',
        reviewed_by = v_caller,
        reviewed_at = v_now
    where attempt_id = p_attempt_id
      and review_status = 'pending';

    insert into public.exam_attempt_audit_logs (
      attempt_id,
      exam_id,
      course_id,
      student_id,
      actor_id,
      actor_role,
      event_type,
      reason,
      remaining_seconds,
      metadata
    )
    values (
      p_attempt_id,
      v_exam.id,
      v_exam.course_id,
      v_attempt.student_id,
      v_caller,
      v_actor_role,
      'resume_approved',
      coalesce(nullif(trim(coalesce(p_notes, '')), ''), 'Instructor authorized exam resume'),
      v_attempt.remaining_seconds,
      jsonb_build_object('previous_paused_reason', v_attempt.paused_reason)
    );

    perform private.dispatch_event_notification_internal(
      array[v_attempt.student_id],
      'exam'::public.notification_type,
      'Exam Resume Authorized: ' || v_exam.title,
      'Your instructor authorized you to continue "' || v_exam.title || '". Re-verify your camera to resume from your saved progress.',
      v_exam.course_id,
      '/student/exams/' || v_exam.id::text,
      jsonb_build_object('exam_id', v_exam.id, 'attempt_id', p_attempt_id, 'decision', 'approve_resume'),
      false,
      'individual'
    );

    return jsonb_build_object('ok', true, 'decision', 'approve_resume', 'resume_status', 'approved');
  else
    update public.exam_attempts
    set status = 'graded',
        is_paused = false,
        resume_status = 'rejected',
        submitted_at = coalesce(submitted_at, v_now),
        resume_reviewed_by = v_caller,
        resume_reviewed_at = v_now,
        resume_review_notes = nullif(trim(coalesce(p_notes, '')), ''),
        updated_at = v_now
    where id = p_attempt_id;

    update public.student_answers
    set is_correct = false,
        points_awarded = 0,
        teacher_feedback = coalesce(
          nullif(trim(coalesce(p_notes, '')), ''),
          'Attempt cancelled and zeroed due to proctoring violation.'
        ),
        updated_at = v_now
    where attempt_id = p_attempt_id;

    insert into public.results (
      attempt_id,
      exam_id,
      course_id,
      student_id,
      total_points,
      earned_points,
      score_percent,
      passed,
      feedback,
      graded_by,
      graded_at,
      is_published
    )
    values (
      p_attempt_id,
      v_exam.id,
      v_exam.course_id,
      v_attempt.student_id,
      v_exam.total_points,
      0,
      0,
      false,
      coalesce(
        nullif(trim(coalesce(p_notes, '')), ''),
        'Attempt cancelled and zeroed due to proctoring violation.'
      ),
      v_caller,
      v_now,
      true
    )
    on conflict (attempt_id) do update
    set earned_points = 0,
        score_percent = 0,
        passed = false,
        feedback = excluded.feedback,
        graded_by = excluded.graded_by,
        graded_at = excluded.graded_at,
        is_published = true,
        updated_at = v_now;

    update public.exam_violations
    set review_status = 'reviewed',
        reviewed_by = v_caller,
        reviewed_at = v_now
    where attempt_id = p_attempt_id
      and review_status = 'pending';

    insert into public.exam_attempt_audit_logs (
      attempt_id,
      exam_id,
      course_id,
      student_id,
      actor_id,
      actor_role,
      event_type,
      reason,
      remaining_seconds,
      metadata
    )
    values (
      p_attempt_id,
      v_exam.id,
      v_exam.course_id,
      v_attempt.student_id,
      v_caller,
      v_actor_role,
      'cancelled_zeroed',
      coalesce(nullif(trim(coalesce(p_notes, '')), ''), 'Attempt cancelled and zeroed'),
      0,
      jsonb_build_object('previous_paused_reason', v_attempt.paused_reason)
    );

    perform private.dispatch_event_notification_internal(
      array[v_attempt.student_id],
      'grade'::public.notification_type,
      'Exam Attempt Cancelled: ' || v_exam.title,
      'Your paused attempt on "' || v_exam.title || '" was cancelled and recorded with a score of 0.',
      v_exam.course_id,
      '/student/grades',
      jsonb_build_object('exam_id', v_exam.id, 'attempt_id', p_attempt_id, 'decision', 'cancel_attempt'),
      false,
      'individual'
    );

    return jsonb_build_object('ok', true, 'decision', 'cancel_attempt', 'resume_status', 'rejected');
  end if;
end;
$$;

revoke all on function public.teacher_authorize_exam_resume(uuid, text, text) from public, anon;
grant execute on function public.teacher_authorize_exam_resume(uuid, text, text) to authenticated, service_role;

create or replace function public.student_confirm_exam_resumed(p_attempt_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_caller uuid := (select auth.uid());
  v_now timestamptz := timezone('utc', now());
  v_attempt public.exam_attempts;
  v_exam public.exams;
  v_remaining integer;
  v_new_expires timestamptz;
begin
  if v_caller is null then
    raise exception 'Authentication required.';
  end if;

  select * into v_attempt
  from public.exam_attempts
  where id = p_attempt_id
  for update;

  if not found then
    raise exception 'Exam attempt not found.';
  end if;

  if v_attempt.student_id <> v_caller then
    raise exception 'Forbidden: you can only resume your own exam attempt.';
  end if;

  if v_attempt.status <> 'in_progress' then
    raise exception 'Exam attempt is no longer in progress.';
  end if;

  if v_attempt.resume_status <> 'approved' then
    raise exception 'Forbidden: instructor resume authorization is required before continuing.';
  end if;

  select * into v_exam
  from public.exams
  where id = v_attempt.exam_id;

  if v_exam.available_until is not null and v_now >= v_exam.available_until then
    raise exception 'This exam''s availability window has ended.';
  end if;

  v_remaining := greatest(30, coalesce(v_attempt.remaining_seconds, 60));
  v_new_expires := v_now + make_interval(secs => v_remaining);
  if v_exam.available_until is not null and v_new_expires > v_exam.available_until then
    v_new_expires := v_exam.available_until;
    v_remaining := greatest(1, floor(extract(epoch from (v_new_expires - v_now)))::integer);
  end if;

  perform set_config('learnix.internal_exam_transition', 'true', true);

  update public.exam_attempts
  set is_paused = false,
      paused_at = null,
      resume_status = 'none',
      resumed_at = v_now,
      resume_count = coalesce(resume_count, 0) + 1,
      remaining_seconds = v_remaining,
      expires_at = v_new_expires,
      last_heartbeat_at = v_now,
      camera_consent_granted = true,
      updated_at = v_now
  where id = p_attempt_id;

  insert into public.exam_attempt_audit_logs (
    attempt_id,
    exam_id,
    course_id,
    student_id,
    actor_id,
    actor_role,
    event_type,
    reason,
    remaining_seconds,
    metadata
  )
  values (
    p_attempt_id,
    v_exam.id,
    v_exam.course_id,
    v_attempt.student_id,
    v_caller,
    'student',
    'resumed_by_student',
    'Student re-verified live camera and resumed exam',
    v_remaining,
    jsonb_build_object('new_expires_at', v_new_expires)
  );

  return jsonb_build_object(
    'ok', true,
    'expires_at', v_new_expires,
    'remaining_seconds', v_remaining
  );
end;
$$;

revoke all on function public.student_confirm_exam_resumed(uuid) from public, anon;
grant execute on function public.student_confirm_exam_resumed(uuid) to authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 5. TEACHER AI RAG: DOCUMENT INDEX LIFECYCLE & SECURED HYBRID PGVECTOR SEARCH
-- -----------------------------------------------------------------------------
create table if not exists public.ai_indexed_documents (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses(id) on delete cascade,
  lesson_id uuid references public.lessons(id) on delete cascade,
  source_type text not null,
  source_id text,
  source_key text not null,
  source_title text not null,
  storage_bucket text,
  storage_path text,
  mime_type text,
  content_hash text not null,
  extracted_chars integer not null default 0 check (extracted_chars >= 0),
  chunks_count integer not null default 0 check (chunks_count >= 0),
  indexing_status text not null default 'indexed'
    check (indexing_status in ('pending', 'processing', 'indexed', 'failed')),
  error_message text,
  metadata jsonb not null default '{}'::jsonb,
  uploaded_by uuid references public.profiles(id) on delete set null,
  indexed_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (course_id, source_key)
);

comment on table public.ai_indexed_documents is
  'Tracks RAG document ingestion status, SHA-256 content hashes for deduplication, and source lifecycle.';

create index if not exists ai_indexed_documents_course_status_idx
  on public.ai_indexed_documents (course_id, indexing_status);
create index if not exists ai_indexed_documents_uploaded_by_idx
  on public.ai_indexed_documents (uploaded_by);
create index if not exists ai_indexed_documents_lesson_id_idx
  on public.ai_indexed_documents (lesson_id);

alter table public.ai_indexed_documents enable row level security;
grant select, insert, update, delete on public.ai_indexed_documents to authenticated;

drop policy if exists "ai_indexed_documents_select_authorized" on public.ai_indexed_documents;
create policy "ai_indexed_documents_select_authorized" on public.ai_indexed_documents
  for select to authenticated
  using (
    (select private.is_admin())
    or (select private.is_course_teacher(course_id))
    or (select private.is_enrolled_in_course(course_id))
  );

drop policy if exists "ai_indexed_documents_write_teacher" on public.ai_indexed_documents;
create policy "ai_indexed_documents_write_teacher" on public.ai_indexed_documents
  for all to authenticated
  using ((select private.is_admin()) or (select private.is_course_teacher(course_id)))
  with check ((select private.is_admin()) or (select private.is_course_teacher(course_id)));

alter table public.ai_document_chunks
  add column if not exists document_id uuid references public.ai_indexed_documents(id) on delete cascade,
  add column if not exists source_key text,
  add column if not exists metadata jsonb not null default '{}'::jsonb;

create index if not exists ai_document_chunks_document_id_idx
  on public.ai_document_chunks (document_id);
create index if not exists ai_document_chunks_course_source_key_idx
  on public.ai_document_chunks (course_id, source_key);
create index if not exists ai_document_chunks_embedding_hnsw_idx
  on public.ai_document_chunks using hnsw (embedding extensions.vector_cosine_ops);

-- Automatic stale-chunk cleanup triggers when source records are deleted
create or replace function private.cleanup_ai_chunks_on_source_delete()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_key text;
begin
  if tg_table_name = 'lessons' then
    v_key := 'lesson:' || old.id::text;
  elsif tg_table_name = 'learning_resources' then
    v_key := 'resource:' || old.id::text;
  elsif tg_table_name = 'assignment_materials' then
    v_key := 'assignment_material:' || old.id::text;
  else
    return old;
  end if;

  delete from public.ai_document_chunks
  where course_id = old.course_id
    and source_key = v_key;

  delete from public.ai_indexed_documents
  where course_id = old.course_id
    and source_key = v_key;

  return old;
end;
$$;

drop trigger if exists cleanup_ai_docs_on_lesson_delete on public.lessons;
create trigger cleanup_ai_docs_on_lesson_delete
  after delete on public.lessons
  for each row execute function private.cleanup_ai_chunks_on_source_delete();

drop trigger if exists cleanup_ai_docs_on_resource_delete on public.learning_resources;
create trigger cleanup_ai_docs_on_resource_delete
  after delete on public.learning_resources
  for each row execute function private.cleanup_ai_chunks_on_source_delete();

drop trigger if exists cleanup_ai_docs_on_assignment_material_delete on public.assignment_materials;
create trigger cleanup_ai_docs_on_assignment_material_delete
  after delete on public.assignment_materials
  for each row execute function private.cleanup_ai_chunks_on_source_delete();

-- Teacher-isolated Hybrid Semantic (pgvector) + Full-Text Search RPC
create or replace function public.match_teacher_document_chunks(
  p_query_embedding text default null,
  p_query_text text default '',
  p_course_id uuid default null,
  p_match_count integer default 12
)
returns table (
  chunk_id uuid,
  course_id uuid,
  course_code text,
  course_title text,
  lesson_id uuid,
  source_title text,
  source_type text,
  source_key text,
  chunk_index integer,
  content text,
  metadata jsonb,
  semantic_score double precision,
  lexical_score double precision,
  combined_score double precision
)
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_caller uuid := (select auth.uid());
  v_vec extensions.vector(768);
  v_clean_query text := trim(coalesce(p_query_text, ''));
  v_tsquery tsquery;
  v_limit integer := least(40, greatest(1, coalesce(p_match_count, 12)));
begin
  if v_caller is null then
    raise exception 'Authentication required for teacher RAG retrieval.';
  end if;

  if p_query_embedding is not null and length(trim(p_query_embedding)) > 10 then
    v_vec := trim(p_query_embedding)::extensions.vector(768);
  else
    v_vec := null;
  end if;

  if length(v_clean_query) > 0 then
    begin
      v_tsquery := websearch_to_tsquery('simple', v_clean_query);
    exception when others then
      v_tsquery := plainto_tsquery('simple', v_clean_query);
    end;
  else
    v_tsquery := null;
  end if;

  return query
  with scoped_chunks as (
    select
      adc.id as chunk_id,
      adc.course_id,
      c.code as course_code,
      c.title as course_title,
      adc.lesson_id,
      adc.source_title,
      adc.source_type,
      adc.source_key,
      adc.chunk_index,
      adc.content,
      coalesce(adc.metadata, '{}'::jsonb) as metadata,
      case
        when v_vec is not null and adc.embedding is not null then
          greatest(0.0, 1.0 - (adc.embedding operator(extensions.<=>) v_vec))
        else 0.0
      end as sem_score,
      case
        when v_tsquery is not null and adc.tsv @@ v_tsquery then
          least(1.0, ts_rank_cd(adc.tsv, v_tsquery)::double precision)
        when length(v_clean_query) >= 3 and position(lower(v_clean_query) in lower(adc.content)) > 0 then
          0.35
        else 0.0
      end as lex_score
    from public.ai_document_chunks adc
    join public.courses c on c.id = adc.course_id
    where c.deleted_at is null
      and (
        c.teacher_id = v_caller
        or (select private.is_admin())
      )
      and (p_course_id is null or adc.course_id = p_course_id)
  )
  select
    sc.chunk_id,
    sc.course_id,
    sc.course_code,
    sc.course_title,
    sc.lesson_id,
    sc.source_title,
    sc.source_type,
    sc.source_key,
    sc.chunk_index,
    sc.content,
    sc.metadata,
    sc.sem_score as semantic_score,
    sc.lex_score as lexical_score,
    (sc.sem_score * 0.65 + sc.lex_score * 0.35) as combined_score
  from scoped_chunks sc
  where sc.sem_score > 0.08 or sc.lex_score > 0.0
  order by (sc.sem_score * 0.65 + sc.lex_score * 0.35) desc, sc.chunk_index asc
  limit v_limit;
end;
$$;

revoke all on function public.match_teacher_document_chunks(text, text, uuid, integer) from public, anon;
grant execute on function public.match_teacher_document_chunks(text, text, uuid, integer) to authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 6. GLOBAL NOTIFICATIONS HARDENING & COURSE ENROLLMENT TRIGGER
-- -----------------------------------------------------------------------------
create or replace function private.dispatch_event_notification_internal(
  p_recipient_ids uuid[],
  p_type public.notification_type,
  p_title text,
  p_body text,
  p_course_id uuid default null,
  p_action_url text default null,
  p_metadata jsonb default '{}'::jsonb,
  p_is_announcement boolean default false,
  p_target_scope text default 'individual'
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_caller uuid := (select auth.uid());
  v_allow_system boolean := coalesce(current_setting('learnix.allow_system_notification', true), '') = 'true';
  v_notif_id uuid;
  v_existing_id uuid;
  v_pref_key text;
  v_safe_scope text;
  v_filtered_recipients uuid[];
begin
  if v_caller is null
     and not v_allow_system
     and coalesce(current_setting('role', true), '') in ('authenticated', 'anon') then
    raise exception 'Authentication required.';
  end if;

  if array_length(p_recipient_ids, 1) is null or array_length(p_recipient_ids, 1) = 0 then
    return null;
  end if;

  -- Prevent duplicate burst notifications with identical sender, type, title, body, and course within 5s
  select n.id
  into v_existing_id
  from public.notifications n
  where n.notification_type = p_type
    and n.title = p_title
    and n.body = p_body
    and n.course_id is not distinct from p_course_id
    and n.sender_id is not distinct from v_caller
    and n.created_at >= (timezone('utc', now()) - interval '5 seconds')
  order by n.created_at desc
  limit 1;

  if v_existing_id is not null then
    return v_existing_id;
  end if;

  v_safe_scope := case
    when p_target_scope in ('all_students', 'all_teachers', 'all_users', 'department', 'class', 'individual') then p_target_scope
    else 'individual'
  end;

  v_pref_key := case p_type
    when 'course' then 'course_alerts'
    when 'exam' then 'exam_reminders'
    when 'assignment' then 'course_alerts'
    when 'grade' then 'grade_notifications'
    when 'security' then 'security_alerts'
    else null
  end;

  select array_agg(distinct p.id)
  into v_filtered_recipients
  from public.profiles p
  where p.id = any(p_recipient_ids)
    and p.status = 'active'
    and (
      p_is_announcement = true
      or p_type = 'security'
      or v_pref_key is null
      or coalesce((p.notification_preferences ->> v_pref_key)::boolean, true) = true
    );

  if v_filtered_recipients is null or array_length(v_filtered_recipients, 1) = 0 then
    return null;
  end if;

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
  values (
    v_caller,
    p_course_id,
    p_type,
    p_title,
    p_body,
    p_action_url,
    coalesce(p_metadata, '{}'::jsonb),
    v_safe_scope,
    coalesce(p_is_announcement, false),
    timezone('utc', now())
  )
  returning id into v_notif_id;

  insert into public.notification_recipients (notification_id, recipient_id, is_read)
  select v_notif_id, r_id, false
  from unnest(v_filtered_recipients) as r_id
  on conflict (notification_id, recipient_id) do nothing;

  return v_notif_id;
end;
$$;

create or replace function public.dispatch_event_notification(
  p_recipient_ids uuid[],
  p_type public.notification_type,
  p_title text,
  p_body text,
  p_course_id uuid default null,
  p_action_url text default null,
  p_metadata jsonb default '{}'::jsonb,
  p_is_announcement boolean default false,
  p_target_scope text default 'individual'
)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_caller uuid := (select auth.uid());
  v_authorized_recipients uuid[];
begin
  if v_caller is null or not (select private.is_active_user()) then
    raise exception 'Forbidden: active authenticated session required.';
  end if;

  if p_is_announcement and not (select private.is_admin()) then
    raise exception 'Forbidden: only administrators can send announcements.';
  end if;

  -- Scope student-dispatched notifications strictly to teachers of enrolled courses or conversation peers
  if not ((select private.is_admin()) or (select private.is_teacher())) then
    select array_agg(distinct r_id)
    into v_authorized_recipients
    from unnest(p_recipient_ids) as r_id
    where r_id = v_caller
       or (select private.shares_conversation_with(r_id))
       or exists (
         select 1
         from public.courses c
         join public.course_enrollments ce on ce.course_id = c.id
         where c.teacher_id = r_id
           and ce.student_id = v_caller
       );

    if v_authorized_recipients is null or array_length(v_authorized_recipients, 1) = 0 then
      return null;
    end if;
  else
    v_authorized_recipients := p_recipient_ids;
  end if;

  return private.dispatch_event_notification_internal(
    v_authorized_recipients,
    p_type,
    p_title,
    p_body,
    p_course_id,
    p_action_url,
    p_metadata,
    p_is_announcement,
    p_target_scope
  );
end;
$$;

-- Notify course instructor automatically when a student enrolls in their course
create or replace function private.handle_course_enrollment_notification()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_teacher_id uuid;
  v_course_title text;
  v_student_name text;
begin
  select c.teacher_id, c.title
  into v_teacher_id, v_course_title
  from public.courses c
  where c.id = new.course_id
    and c.deleted_at is null;

  if v_teacher_id is null or v_teacher_id = new.student_id then
    return new;
  end if;

  select coalesce(p.full_name, p.email, 'A student')
  into v_student_name
  from public.profiles p
  where p.id = new.student_id;

  perform set_config('learnix.allow_system_notification', 'true', true);

  perform private.dispatch_event_notification_internal(
    array[v_teacher_id],
    'course'::public.notification_type,
    'New Student Enrollment: ' || coalesce(v_course_title, 'Course'),
    v_student_name || ' enrolled in "' || coalesce(v_course_title, 'your course') || '".',
    new.course_id,
    '/teacher/students',
    jsonb_build_object(
      'course_id', new.course_id,
      'student_id', new.student_id,
      'enrollment_id', new.id
    ),
    false,
    'individual'
  );

  return new;
end;
$$;

drop trigger if exists on_course_enrollment_notify on public.course_enrollments;
create trigger on_course_enrollment_notify
  after insert on public.course_enrollments
  for each row execute function private.handle_course_enrollment_notification();

-- -----------------------------------------------------------------------------
-- 7. CONTACT US: READ/STATUS COLUMNS, SPAM/DEDUP GUARD & ADMIN NOTIFICATIONS
-- -----------------------------------------------------------------------------
alter table public.contact_messages
  add column if not exists is_read boolean not null default false,
  add column if not exists read_at timestamptz,
  add column if not exists admin_status text not null default 'new'
    check (admin_status in ('new', 'in_progress', 'resolved', 'archived')),
  add column if not exists admin_notes text,
  add column if not exists ip_hash text;

create index if not exists contact_messages_is_read_created_idx
  on public.contact_messages (is_read, created_at desc);
create index if not exists contact_messages_admin_status_created_idx
  on public.contact_messages (admin_status, created_at desc);
create index if not exists contact_messages_email_created_idx
  on public.contact_messages (lower(email), created_at desc);

create or replace function private.guard_contact_message_spam()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_recent_count integer;
begin
  new.full_name := trim(new.full_name);
  new.email := lower(trim(new.email));
  new.subject := trim(new.subject);
  new.message := trim(new.message);

  -- Reject exact duplicate submission within 10 minutes
  if exists (
    select 1
    from public.contact_messages cm
    where lower(cm.email) = new.email
      and lower(cm.subject) = lower(new.subject)
      and cm.message = new.message
      and cm.created_at >= (timezone('utc', now()) - interval '10 minutes')
  ) then
    raise exception 'Duplicate contact message detected. Please wait before sending the same inquiry again.';
  end if;

  -- Rate limit: max 5 contact submissions per email or IP hash per 15 minutes
  select count(*)
  into v_recent_count
  from public.contact_messages cm
  where cm.created_at >= (timezone('utc', now()) - interval '15 minutes')
    and (
      lower(cm.email) = new.email
      or (new.ip_hash is not null and cm.ip_hash = new.ip_hash)
    );

  if v_recent_count >= 5 then
    raise exception 'Too many contact inquiries submitted recently. Please try again in 15 minutes.';
  end if;

  return new;
end;
$$;

drop trigger if exists guard_contact_messages_spam_trigger on public.contact_messages;
create trigger guard_contact_messages_spam_trigger
  before insert on public.contact_messages
  for each row execute function private.guard_contact_message_spam();

create or replace function private.handle_contact_message_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin_ids uuid[];
begin
  select array_agg(p.id)
  into v_admin_ids
  from public.profiles p
  where p.role = 'admin'
    and p.status = 'active';

  if v_admin_ids is not null and array_length(v_admin_ids, 1) > 0 then
    perform set_config('learnix.allow_system_notification', 'true', true);

    perform private.dispatch_event_notification_internal(
      v_admin_ids,
      'system'::public.notification_type,
      'New Contact Inquiry: ' || left(new.subject, 80),
      new.full_name || ' (' || new.email || '): ' || left(new.message, 160),
      null,
      '/admin/notifications?tab=inquiries',
      jsonb_build_object(
        'contact_message_id', new.id,
        'sender_name', new.full_name,
        'sender_email', new.email,
        'subject', new.subject
      ),
      false,
      'individual'
    );
  end if;

  return new;
end;
$$;

drop trigger if exists on_contact_message_notify_admins on public.contact_messages;
create trigger on_contact_message_notify_admins
  after insert on public.contact_messages
  for each row execute function private.handle_contact_message_insert();

-- -----------------------------------------------------------------------------
-- 8. REALTIME PUBLICATION COVERAGE
-- -----------------------------------------------------------------------------
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'contact_messages'
  ) then
    alter publication supabase_realtime add table public.contact_messages;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'notification_recipients'
  ) then
    alter publication supabase_realtime add table public.notification_recipients;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'exam_attempts'
  ) then
    alter publication supabase_realtime add table public.exam_attempts;
  end if;
end $$;
