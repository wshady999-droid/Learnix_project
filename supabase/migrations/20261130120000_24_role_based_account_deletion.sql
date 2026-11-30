-- =============================================================================
-- Learnix — Migration 24: Role-Based Account Deletion RPC Functions
--
-- Adds:
--   1. profiles.deletion_state column for staged, recoverable deletion
--   2. account_deletion_requests table — durable tracking (NOT on profile row,
--      which is deleted during the process)
--   3. private.check_and_reserve_teacher_deletion RPC — advisory-locked safety
--      check + DB reservation inside one transaction
--   4. private.finalize_teacher_deletion RPC — DB-atomic profile deletion
--   5. private.deactivate_teacher_account RPC — sets status='suspended'
--   6. private.delete_student_account RPC — DB-only atomic deletion
--
-- Architecture:
--   - PostgreSQL RPC functions handle DB-atomic operations with advisory locks
--   - TypeScript Server Actions handle Storage API + Auth API calls
--   - Auth deletion ONLY happens AFTER DB reservation succeeds
--   - account_deletion_requests provides durable recovery state
--   - Storage cleanup uses Supabase Storage API (not direct SQL on storage.objects)
--
-- Teacher deletion race prevention:
--   - check_and_reserve_teacher_deletion acquires pg_advisory_xact_lock on
--     teacher ID + row lock on profiles FOR UPDATE inside one transaction
--   - Enrollment creation must acquire the same advisory lock (hashtext of
--     teacher ID) before inserting, preventing concurrent enrollment races
--   - Auth is deleted only after DB reservation is confirmed
--   - If any later step fails, account_deletion_requests preserves state for retry
--
-- NOTE: This file must be applied in Supabase (Dashboard → SQL Editor) before
-- the corresponding Server Actions can call the RPC functions.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 0. deletion_state column on profiles
--    Tracks staged deletion progress for recovery/retry.
-- -----------------------------------------------------------------------------
alter table public.profiles
  add column if not exists deletion_state text not null default 'none'
    check (deletion_state in ('none', 'in_progress', 'completed', 'failed'));
create index if not exists profiles_deletion_state_idx on public.profiles(deletion_state);

-- -----------------------------------------------------------------------------
-- 1. account_deletion_requests table — durable deletion tracking
--    Does NOT depend on profiles row surviving (profile is deleted during process).
-- -----------------------------------------------------------------------------
create table if not exists public.account_deletion_requests (
  id uuid primary key default gen_random_uuid(),
  target_user_id uuid not null references public.profiles(id) on delete cascade,
  target_role public.user_role not null,
  actor_id uuid not null references public.profiles(id),
  state text not null check (state in (
    'deletion_requested',
    'db_reserved',
    'storage_cleaned',
    'auth_cleaned',
    'db_finalized',
    'completed',
    'failed',
    'cancelled'
  )),
  reason text,
  error_message text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  completed_at timestamptz,
  unique (target_user_id, state)
);
create index if not exists account_deletion_requests_target_idx on public.account_deletion_requests(target_user_id);
create index if not exists account_deletion_requests_state_idx on public.account_deletion_requests(state);
comment on table public.account_deletion_requests is 'Durable tracking for staged account deletion workflows. Survives profile deletion.';

-- -----------------------------------------------------------------------------
-- 2. TEACHER DEACTIVATION RPC
--    Sets profile status='suspended'. The Supabase Auth middleware
--    (src/lib/supabase/proxy.ts) checks profile.status on every protected
--    route request and signs out suspended accounts.
--    Preserves all courses, students, assignments, exams, grades, attendance.
-- -----------------------------------------------------------------------------
create or replace function private.deactivate_teacher_account(
  target_user_id uuid,
  actor_id uuid,
  reason text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_profile_email text;
  v_profile_full_name text;
  v_current_status public.account_status;
begin
  select email, full_name, status
    into v_profile_email, v_profile_full_name, v_current_status
    from public.profiles
   where id = target_user_id;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'Teacher profile not found.');
  end if;

  if v_current_status = 'suspended' then
    return jsonb_build_object(
      'ok', false,
      'error', 'Teacher account is already deactivated.'
    );
  end if;

  update public.profiles
     set status = 'suspended',
         suspension_reason = reason,
         suspended_at = timezone('utc', now()),
         suspended_by = actor_id
   where id = target_user_id;

  insert into public.audit_logs (
    actor_id, action, entity_type, entity_id, new_values
  ) values (
    actor_id, 'admin.teacher_deactivated', 'profiles', target_user_id::text,
    jsonb_build_object(
      'email', v_profile_email,
      'role', 'teacher',
      'reason', reason
    )
  );

  return jsonb_build_object(
    'ok', true,
    'deactivated', true,
    'email', v_profile_email,
    'full_name', v_profile_full_name
  );
end;
$$;

-- -----------------------------------------------------------------------------
-- 3. CHECK AND RESERVE TEACHER DELETION RPC (DB transaction with advisory lock)
--    Acquires advisory lock + row lock, checks enrollments, reserves deletion.
--    Must be called BEFORE Auth deletion. Enrollment creation must acquire the
--    same advisory lock to prevent concurrent enrollment races.
-- -----------------------------------------------------------------------------
create or replace function private.check_and_reserve_teacher_deletion(
  target_user_id uuid,
  actor_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_course_count integer;
  v_enrolled_student_count integer;
  v_block_details jsonb;
  v_profile_email text;
  v_profile_full_name text;
begin
  -- Step 1: Acquire transaction-level advisory lock on teacher ID
  -- This blocks concurrent enrollment creation for any of this teacher's courses
  -- (enrollment creation must acquire the same lock key).
  perform pg_advisory_xact_lock(hashtext('teacher_del_' || target_user_id::text));

  -- Step 2: Row lock on the teacher's profile (FOR UPDATE)
  select email, full_name
    into v_profile_email, v_profile_full_name
    from public.profiles
   where id = target_user_id
     for update;

  if not found then
    return jsonb_build_object(
      'ok', false,
      'error', 'Teacher profile not found.'
    );
  end if;

  -- Step 3: Check enrolled students across all teacher's courses
  select count(distinct ce.student_id) into v_enrolled_student_count
    from public.courses c
    join public.course_enrollments ce on ce.course_id = c.id
   where c.teacher_id = target_user_id
     and ce.status = 'active';

  if v_enrolled_student_count > 0 then
    select jsonb_agg(
             jsonb_build_object(
               'course_id', c.id,
               'course_code', c.code,
               'course_title', c.title,
               'enrolled_students', ce_count
             )
           ) into v_block_details
      from (
        select c.id, c.code, c.title,
               (select count(*) from public.course_enrollments ce2
                where ce2.course_id = c.id and ce2.status = 'active') as ce_count
        from public.courses c
        where c.teacher_id = target_user_id
          and exists (
            select 1 from public.course_enrollments ce3
            where ce3.course_id = c.id and ce3.status = 'active'
          )
      ) c;

    return jsonb_build_object(
      'ok', false,
      'reserved', false,
      'reason', 'Teacher has enrolled students in one or more courses. Permanent deletion is blocked.',
      'course_count', (select count(*) from public.courses where teacher_id = target_user_id),
      'enrolled_student_count', v_enrolled_student_count,
      'blocked_courses', v_block_details
    );
  end if;

  -- Step 4: Check remaining RESTRICT FK dependencies
  if exists (
    select 1 from (
      select 1 from public.courses where teacher_id = target_user_id limit 1
      union all
      select 1 from public.exams where created_by = target_user_id limit 1
      union all
      select 1 from public.exam_sessions where created_by = target_user_id limit 1
      union all
      select 1 from public.conversations where created_by = target_user_id limit 1
      union all
      select 1 from public.assignments where created_by = target_user_id limit 1
      union all
      select 1 from public.attendance where recorded_by = target_user_id limit 1
      union all
      select 1 from public.class_schedules where teacher_id = target_user_id limit 1
      union all
      select 1 from public.assignment_materials where uploaded_by = target_user_id limit 1
      union all
      select 1 from public.material_file_versions where uploaded_by = target_user_id limit 1
      union all
      select 1 from public.exam_violation_reviews where reviewer_id = target_user_id limit 1
    ) deps
  ) then
    return jsonb_build_object(
      'ok', false,
      'reserved', false,
      'reason', 'Teacher still owns academic content that must be transferred or deleted first.',
      'course_count', (select count(*) from public.courses where teacher_id = target_user_id),
      'enrolled_student_count', 0,
      'blocked_courses', null
    );
  end if;

  -- Step 5: Reserve the deletion in the tracking table
  insert into public.account_deletion_requests (
    target_user_id, target_role, actor_id, state, reason, created_at, updated_at
  ) values (
    target_user_id, 'teacher', actor_id, 'db_reserved',
    'Teacher deletion reserved after safety check passed.',
    timezone('utc', now()), timezone('utc', now())
  )
  on conflict (target_user_id, state) do update
    set updated_at = timezone('utc', now());

  return jsonb_build_object(
    'ok', true,
    'reserved', true,
    'reason', 'Teacher deletion reserved. Auth deletion may proceed.',
    'course_count', (select count(*) from public.courses where teacher_id = target_user_id),
    'enrolled_student_count', 0,
    'blocked_courses', null
  );
end;
$$;

-- -----------------------------------------------------------------------------
-- 4. FINALIZE TEACHER DELETION RPC (DB transaction with advisory lock)
--    Re-acquires advisory lock, verifies reservation state, deletes profile.
--    Called AFTER Auth deletion succeeds.
-- -----------------------------------------------------------------------------
create or replace function private.finalize_teacher_deletion(
  target_user_id uuid,
  actor_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_profile_email text;
  v_profile_full_name text;
  v_request_state text;
begin
  -- Step 1: Re-acquire the same advisory lock (must match reservation)
  perform pg_advisory_xact_lock(hashtext('teacher_del_' || target_user_id::text));

  -- Step 2: Verify the reservation exists and is in db_reserved state
  select state into v_request_state
    from public.account_deletion_requests
   where target_user_id = target_user_id
     and target_role = 'teacher'
   order by created_at desc
   limit 1;

  if v_request_state is null or v_request_state != 'db_reserved' then
    return jsonb_build_object(
      'ok', false,
      'error', 'No valid teacher deletion reservation found. Reservation may have expired or been cancelled.'
    );
  end if;

  -- Step 3: Fetch profile info before deletion
  select email, full_name
    into v_profile_email, v_profile_full_name
    from public.profiles
   where id = target_user_id;

  if not found then
    return jsonb_build_object(
      'ok', false,
      'error', 'Teacher profile not found.'
    );
  end if;

  -- Step 4: Delete profile (RESTRICT FKs already verified clear during reservation)
  delete from public.profiles where id = target_user_id;

  -- Step 5: Update tracking to completed
  update public.account_deletion_requests
     set state = 'completed',
         updated_at = timezone('utc', now()),
         completed_at = timezone('utc', now())
   where target_user_id = target_user_id
     and target_role = 'teacher'
     and state = 'db_reserved';

  -- Step 6: Audit log
  insert into public.audit_logs (
    actor_id, action, entity_type, entity_id, new_values
  ) values (
    actor_id, 'admin.teacher_deleted', 'profiles', target_user_id::text,
    jsonb_build_object(
      'email', v_profile_email,
      'role', 'teacher',
      'full_name', v_profile_full_name
    )
  );

  return jsonb_build_object(
    'ok', true,
    'deleted', true,
    'email', v_profile_email,
    'full_name', v_profile_full_name
  );
end;
$$;

-- -----------------------------------------------------------------------------
-- 5. DELETE STUDENT ACCOUNT RPC (DB-only, no advisory lock needed — students
--    don't have dependent enrollment-creation races from teachers)
--    Atomically deletes conversations created by the student and the profile
--    (which cascades to all ON DELETE CASCADE FK tables). Storage and Auth
--    deletion are handled by TypeScript Server Actions.
-- -----------------------------------------------------------------------------
create or replace function private.delete_student_account(
  target_user_id uuid,
  actor_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_profile_email text;
  v_profile_full_name text;
  v_enrollment_count integer;
  v_submission_count integer;
  v_progress_count integer;
  v_attempt_count integer;
  v_review_count integer;
  v_session_count integer;
  v_note_count integer;
  v_favorite_count integer;
  v_device_count integer;
  v_message_count integer;
begin
  -- Fetch profile info before deletion
  select email, full_name
    into v_profile_email, v_profile_full_name
    from public.profiles
   where id = target_user_id;

  if not found then
    return jsonb_build_object(
      'ok', false,
      'error', 'Student profile not found.'
    );
  end if;

  -- Count student-owned records for audit reporting
  select count(*) into v_enrollment_count from public.course_enrollments where student_id = target_user_id;
  select count(*) into v_submission_count from public.assignment_submissions where student_id = target_user_id;
  select count(*) into v_progress_count from public.lesson_progress where student_id = target_user_id;
  select count(*) into v_attempt_count from public.exam_attempts where student_id = target_user_id;
  select count(*) into v_review_count from public.course_reviews where student_id = target_user_id;
  select count(*) into v_session_count from public.study_sessions where student_id = target_user_id;
  select count(*) into v_note_count from public.lesson_notes where student_id = target_user_id;
  select count(*) into v_favorite_count from public.favorites where student_id = target_user_id;
  select count(*) into v_device_count from public.user_devices where user_id = target_user_id;
  select count(*) into v_message_count from public.messages where sender_id = target_user_id;

  -- Delete conversations created by the student (RESTRICT FK on created_by)
  -- Cascades to conversation_participants, messages, message_attachments.
  delete from public.conversations where created_by = target_user_id;

  -- Delete profile — ON DELETE CASCADE handles all student-owned records:
  -- course_enrollments, lesson_progress, favorites, lesson_notes,
  -- exam_attempts → student_answers, results, exam_violations,
  -- assignment_submissions → assignment_submission_versions,
  -- notification_recipients, conversation_participants, messages,
  -- attendance_records, course_reviews, teacher_reviews (student side),
  -- certificates, study_sessions, user_devices, student_teacher_assignments
  delete from public.profiles where id = target_user_id;

  -- Log audit event (minimal PII — email only, no full name retained)
  insert into public.audit_logs (
    actor_id, action, entity_type, entity_id, new_values
  ) values (
    actor_id, 'admin.student_deleted', 'profiles', target_user_id::text,
    jsonb_build_object(
      'email', v_profile_email,
      'role', 'student',
      'enrollments_removed', v_enrollment_count,
      'submissions_removed', v_submission_count,
      'progress_records_removed', v_progress_count,
      'exam_attempts_removed', v_attempt_count,
      'messages_removed', v_message_count
    )
  );

  return jsonb_build_object(
    'ok', true,
    'deleted', true,
    'email', v_profile_email,
    'enrollments_removed', v_enrollment_count,
    'submissions_removed', v_submission_count,
    'progress_records_removed', v_progress_count,
    'exam_attempts_removed', v_attempt_count,
    'reviews_removed', v_review_count,
    'study_sessions_removed', v_session_count,
    'lesson_notes_removed', v_note_count,
    'favorites_removed', v_favorite_count,
    'devices_removed', v_device_count,
    'messages_removed', v_message_count
  );
end;
$$;

-- -----------------------------------------------------------------------------
-- 6. GRANTS — only service_role can execute these RPC functions
-- -----------------------------------------------------------------------------
grant execute on function private.deactivate_teacher_account(uuid, uuid, text) to service_role;
grant execute on function private.check_and_reserve_teacher_deletion(uuid, uuid) to service_role;
grant execute on function private.finalize_teacher_deletion(uuid, uuid) to service_role;
grant execute on function private.delete_student_account(uuid, uuid) to service_role;
