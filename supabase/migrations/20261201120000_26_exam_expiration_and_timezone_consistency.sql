-- =============================================================================
-- Learnix — Migration 26: Exam availability timezone consistency + expired exams
--  * Adds an 'expired' attempt status for students who never submitted before
--    the availability window closed.
--  * Adds an idempotent, secure function that grades an expired exam for a
--    single student:
--      - a student with an unfinished (in_progress) attempt is graded on the
--        answers already saved (existing grading rules, may be 0);
--      - a student with no attempt gets a single 'expired' attempt + a 0 result;
--      - a student who already has a graded/submitted result is never touched.
--  * Exposed through a SECURITY INVOKER RPC that uses auth.uid() so students
--    can only expire their own exams, and teachers/admins can expire any.
-- =============================================================================

-- 1. Extend the attempt status enum (safe on PG12+; the value is only used at
--    runtime inside plpgsql bodies, never in this transaction's SQL statements).
alter type public.attempt_status add value if not exists 'expired';

-- 2. Core idempotent expiration routine (definer; RLS bypassed intentionally,
--    every access is validated against the exam + enrollment inside).
create or replace function private.expire_exam_for_student(
  p_exam_id uuid,
  p_student_id uuid
)
returns public.results
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_exam public.exams;
  v_attempt public.exam_attempts;
  v_result public.results;
  v_allowed boolean := false;
begin
  select * into v_exam from public.exams where id = p_exam_id;
  if not found then
    return null;
  end if;

  -- Only published exams with a closed availability window can expire.
  if v_exam.status <> 'published'
     or v_exam.available_until is null
     or v_exam.available_until >= now() then
    return null;
  end if;

  -- Authorization: enrolled student OR explicitly assigned student.
  select exists(
    select 1 from public.course_enrollments ce
    where ce.course_id = v_exam.course_id
      and ce.student_id = p_student_id
  ) into v_allowed;

  if not v_allowed
     and v_exam.assigned_student_ids is not null
     and p_student_id = any(v_exam.assigned_student_ids) then
    v_allowed := true;
  end if;

  if not v_allowed then
    return null;
  end if;

  -- Never overwrite an existing graded/submitted/expired result.
  select r.* into v_result
  from public.results r
  join public.exam_attempts ea on ea.id = r.attempt_id
  where ea.exam_id = p_exam_id
    and ea.student_id = p_student_id
  order by r.graded_at desc
  limit 1;

  if found then
    return v_result;
  end if;

  -- Unfinished attempt: grade it on the answers already saved.
  select * into v_attempt
  from public.exam_attempts
  where exam_id = p_exam_id
    and student_id = p_student_id
    and status = 'in_progress'
  order by attempt_number desc
  limit 1
  for update;

  if found then
    return private.submit_exam_attempt_internal(v_attempt.id);
  end if;

  -- No attempt at all: create exactly one 'expired' attempt + a zero result.
  insert into public.exam_attempts (
    exam_id, student_id, attempt_number, status,
    started_at, expires_at, submitted_at
  ) values (
    p_exam_id, p_student_id, 1, 'expired',
    v_exam.available_until, v_exam.available_until, now()
  )
  returning * into v_attempt;

  insert into public.results (
    attempt_id, exam_id, course_id, student_id,
    total_points, earned_points, score_percent, passed,
    is_published, feedback
  ) values (
    v_attempt.id, v_exam.id, v_exam.course_id, p_student_id,
    v_exam.total_points, 0, 0, false,
    v_exam.show_results_immediately,
    'The examination period ended before an attempt was submitted.'
  )
  on conflict (attempt_id) do update
    set updated_at = now()
  returning * into v_result;

  return v_result;
end;
$$;

-- 3. SECURITY INVOKER RPC wrapper. Students expire their own exams;
--    teachers/admins may expire any exam in a course they teach.
create or replace function public.expire_exam_for_student(p_exam_id uuid)
returns public.results
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_caller uuid := (select auth.uid());
  v_exam public.exams;
  v_result public.results;
begin
  if v_caller is null then
    raise exception 'Authentication required.';
  end if;

  select * into v_exam from public.exams where id = p_exam_id;
  if not found then
    raise exception 'Examination not found.';
  end if;

  if not ((select private.is_admin())
          or (select private.is_course_teacher(v_exam.course_id))) then
    -- A student may only expire an exam they are enrolled/assigned in.
    if not exists (
      select 1 from public.course_enrollments ce
      where ce.course_id = v_exam.course_id and ce.student_id = v_caller
    ) and not (
      v_exam.assigned_student_ids is not null
      and v_caller = any(v_exam.assigned_student_ids)
    ) then
      raise exception 'Forbidden: you are not authorized for this examination.';
    end if;
  end if;

  v_result := private.expire_exam_for_student(p_exam_id, v_caller);
  return v_result;
end;
$$;

grant execute on function public.expire_exam_for_student(uuid) to authenticated;

-- 4. Teacher/admin bulk expiration: finalize every enrolled/assigned student's
--    record for an exam whose window has closed. Lets teachers see expired
--    results even if a student never revisits the exam page. Returns the number
--    of student records that were finalized by this call.
create or replace function public.expire_exam_for_students(p_exam_id uuid)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_caller uuid := (select auth.uid());
  v_exam public.exams;
  v_student uuid;
  v_count integer := 0;
begin
  if v_caller is null then
    raise exception 'Authentication required.';
  end if;

  select * into v_exam from public.exams where id = p_exam_id;
  if not found then
    raise exception 'Examination not found.';
  end if;

  if not ((select private.is_admin())
          or (select private.is_course_teacher(v_exam.course_id))) then
    raise exception 'Forbidden: only the course teacher or an admin may expire examinations.';
  end if;

  -- Enrolled students.
  for v_student in
    select ce.student_id from public.course_enrollments ce
    where ce.course_id = v_exam.course_id
  loop
    if private.expire_exam_for_student(p_exam_id, v_student) is not null then
      v_count := v_count + 1;
    end if;
  end loop;

  -- Explicitly assigned students not already covered by enrollment.
  if v_exam.assigned_student_ids is not null then
    for v_student in
      select s from unnest(v_exam.assigned_student_ids) as s
      where not exists (
        select 1 from public.course_enrollments ce
        where ce.course_id = v_exam.course_id and ce.student_id = s
      )
    loop
      if private.expire_exam_for_student(p_exam_id, v_student) is not null then
        v_count := v_count + 1;
      end if;
    end loop;
  end if;

  return v_count;
end;
$$;

grant execute on function public.expire_exam_for_students(uuid) to authenticated;