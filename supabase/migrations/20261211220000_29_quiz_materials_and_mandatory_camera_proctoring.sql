-- =============================================================================
-- Learnix — Migration 29: Quiz Materials Integration & Mandatory Camera Proctoring
--
-- 1. Extends public.attempt_status with 'camera_violation' and 'flagged'.
-- 2. Enforces camera_monitoring_enabled = true across public.exams.
-- 3. Adds server-side camera verification & heartbeat tracking to public.exam_attempts
--    plus append-only public.exam_attempt_audit_logs with RLS and FK indexes.
-- 4. Hardens RLS on exam_attempts and student_answers and adds protective trigger
--    private.protect_exam_attempt_integrity_columns to block direct API bypasses.
-- 5. Provides private.*_internal + public.* SECURITY INVOKER RPCs for pause/lock,
--    camera heartbeat, stale-session auto-lock, teacher review, and camera re-verify resume.
-- =============================================================================

ALTER TYPE public.attempt_status ADD VALUE IF NOT EXISTS 'camera_violation';
ALTER TYPE public.attempt_status ADD VALUE IF NOT EXISTS 'flagged';

-- 1. Mandatory camera monitoring on all exams
ALTER TABLE public.exams
  ALTER COLUMN camera_monitoring_enabled SET DEFAULT true;

UPDATE public.exams
SET camera_monitoring_enabled = true
WHERE camera_monitoring_enabled IS DISTINCT FROM true;

-- 2. Camera verification, status & heartbeat columns on exam_attempts
ALTER TABLE public.exam_attempts
  ADD COLUMN IF NOT EXISTS last_heartbeat_at timestamptz,
  ADD COLUMN IF NOT EXISTS resumed_at timestamptz,
  ADD COLUMN IF NOT EXISTS resume_count integer NOT NULL DEFAULT 0
    CHECK (resume_count >= 0),
  ADD COLUMN IF NOT EXISTS camera_verified_at timestamptz,
  ADD COLUMN IF NOT EXISTS camera_status text NOT NULL DEFAULT 'unverified'
    CHECK (camera_status IN (
      'unverified',
      'active',
      'camera_disabled',
      'camera_disconnected',
      'camera_permission_revoked',
      'camera_stream_interrupted',
      'phone_detected'
    ));

CREATE INDEX IF NOT EXISTS exam_attempts_active_heartbeat_idx
  ON public.exam_attempts (status, is_paused, last_heartbeat_at)
  WHERE status = 'in_progress'::public.attempt_status;

CREATE INDEX IF NOT EXISTS exam_attempts_student_status_paused_idx
  ON public.exam_attempts (student_id, status, is_paused, resume_status);

-- 3. Immutable audit history for proctoring state transitions
CREATE TABLE IF NOT EXISTS public.exam_attempt_audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  attempt_id uuid NOT NULL REFERENCES public.exam_attempts(id) ON DELETE CASCADE,
  exam_id uuid NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
  course_id uuid NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  actor_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  actor_role text NOT NULL DEFAULT 'system'
    CHECK (actor_role IN ('student', 'teacher', 'admin', 'system')),
  event_type text NOT NULL
    CHECK (event_type IN (
      'started',
      'paused',
      'camera_violation',
      'phone_detected',
      'heartbeat_expired',
      'resume_approved',
      'resume_rejected',
      'resumed_by_student',
      'cancelled_zeroed',
      'submitted'
    )),
  reason text,
  remaining_seconds integer,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS exam_attempt_audit_logs_attempt_idx
  ON public.exam_attempt_audit_logs (attempt_id, created_at DESC);
CREATE INDEX IF NOT EXISTS exam_attempt_audit_logs_exam_idx
  ON public.exam_attempt_audit_logs (exam_id);
CREATE INDEX IF NOT EXISTS exam_attempt_audit_logs_course_idx
  ON public.exam_attempt_audit_logs (course_id, created_at DESC);
CREATE INDEX IF NOT EXISTS exam_attempt_audit_logs_student_idx
  ON public.exam_attempt_audit_logs (student_id, created_at DESC);
CREATE INDEX IF NOT EXISTS exam_attempt_audit_logs_actor_idx
  ON public.exam_attempt_audit_logs (actor_id);

ALTER TABLE public.exam_attempt_audit_logs ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.exam_attempt_audit_logs TO authenticated;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'exam_attempt_audit_logs'
      AND policyname = 'exam_attempt_audit_logs_select_authorized'
  ) THEN
    CREATE POLICY "exam_attempt_audit_logs_select_authorized" ON public.exam_attempt_audit_logs
      FOR SELECT TO authenticated
      USING (
        student_id = (SELECT auth.uid())
        OR (SELECT private.is_course_teacher(course_id))
        OR (SELECT private.is_admin())
      );
  ELSE
    ALTER POLICY "exam_attempt_audit_logs_select_authorized" ON public.exam_attempt_audit_logs
      TO authenticated
      USING (
        student_id = (SELECT auth.uid())
        OR (SELECT private.is_course_teacher(course_id))
        OR (SELECT private.is_admin())
      );
  END IF;
END $$;

-- 4. Harden RLS policies on exam_attempts and student_answers
ALTER POLICY "exam_attempts_insert_student" ON public.exam_attempts
  TO authenticated
  WITH CHECK (
    student_id = (SELECT auth.uid())
    AND status = 'in_progress'::public.attempt_status
    AND camera_consent_granted = true
    AND camera_verified_at IS NOT NULL
    AND camera_status = 'active'
    AND NOT EXISTS (
      SELECT 1
      FROM public.exam_attempts prev
      WHERE prev.exam_id = exam_attempts.exam_id
        AND prev.student_id = (SELECT auth.uid())
        AND prev.status IN (
          'in_progress'::public.attempt_status,
          'camera_violation'::public.attempt_status,
          'flagged'::public.attempt_status
        )
    )
    AND EXISTS (
      SELECT 1
      FROM public.exams e
      WHERE e.id = exam_attempts.exam_id
        AND e.status = 'published'::public.exam_status
        AND (SELECT private.is_enrolled_in_course(e.course_id))
    )
  );

ALTER POLICY "exam_attempts_update_policy" ON public.exam_attempts
  TO authenticated
  USING (
    (
      student_id = (SELECT auth.uid())
      AND status IN (
        'in_progress'::public.attempt_status,
        'camera_violation'::public.attempt_status,
        'flagged'::public.attempt_status
      )
    )
    OR EXISTS (
      SELECT 1
      FROM public.exams e
      WHERE e.id = exam_attempts.exam_id
        AND (
          (SELECT private.is_course_teacher(e.course_id))
          OR (SELECT private.is_admin())
        )
    )
  )
  WITH CHECK (
    student_id = (SELECT auth.uid())
    OR EXISTS (
      SELECT 1
      FROM public.exams e
      WHERE e.id = exam_attempts.exam_id
        AND (
          (SELECT private.is_course_teacher(e.course_id))
          OR (SELECT private.is_admin())
        )
    )
  );

ALTER POLICY "student_answers_insert_student" ON public.student_answers
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.exam_attempts ea
      WHERE ea.id = student_answers.attempt_id
        AND ea.student_id = (SELECT auth.uid())
        AND ea.status = 'in_progress'::public.attempt_status
        AND ea.is_paused = false
        AND (ea.expires_at + interval '1 minute') >= timezone('utc', now())
    )
  );

ALTER POLICY "student_answers_update_policy" ON public.student_answers
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.exam_attempts ea
      JOIN public.exams e ON e.id = ea.exam_id
      WHERE ea.id = student_answers.attempt_id
        AND (
          (
            ea.student_id = (SELECT auth.uid())
            AND ea.status = 'in_progress'::public.attempt_status
            AND ea.is_paused = false
            AND (ea.expires_at + interval '1 minute') >= timezone('utc', now())
          )
          OR (SELECT private.is_course_teacher(e.course_id))
          OR (SELECT private.is_admin())
        )
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.exam_attempts ea
      JOIN public.exams e ON e.id = ea.exam_id
      WHERE ea.id = student_answers.attempt_id
        AND (
          (
            ea.student_id = (SELECT auth.uid())
            AND ea.status = 'in_progress'::public.attempt_status
            AND ea.is_paused = false
            AND (ea.expires_at + interval '1 minute') >= timezone('utc', now())
          )
          OR (SELECT private.is_course_teacher(e.course_id))
          OR (SELECT private.is_admin())
        )
    )
  );

-- 5. Tamper-proof protective trigger on public.exam_attempts
CREATE OR REPLACE FUNCTION private.protect_exam_attempt_integrity_columns()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_course_id uuid;
BEGIN
  IF coalesce(current_setting('learnix.internal_exam_transition', true), '') = 'true'
     OR coalesce(current_setting('learnix.internal_grading', true), '') = 'true' THEN
    RETURN new;
  END IF;

  IF coalesce(current_setting('role', true), '') NOT IN ('authenticated', 'anon')
     AND (SELECT auth.uid()) IS NULL THEN
    RETURN new;
  END IF;

  SELECT e.course_id INTO v_course_id
  FROM public.exams e
  WHERE e.id = new.exam_id;

  IF (SELECT private.is_admin()) OR (SELECT private.is_course_teacher(v_course_id)) THEN
    RETURN new;
  END IF;

  IF old.is_paused = true AND new.is_paused = false THEN
    RAISE EXCEPTION 'Forbidden: locked or paused exams require instructor authorization before resuming.';
  END IF;

  IF old.status IN (
       'camera_violation'::public.attempt_status,
       'flagged'::public.attempt_status,
       'invalidated'::public.attempt_status,
       'graded'::public.attempt_status,
       'expired'::public.attempt_status
     )
     AND new.status IS DISTINCT FROM old.status THEN
    RAISE EXCEPTION 'Forbidden: students cannot unlock a flagged or violated exam attempt.';
  END IF;

  IF new.status IS DISTINCT FROM old.status
     AND NOT (
       old.status = 'in_progress'::public.attempt_status
       AND new.is_paused = true
       AND new.status IN ('camera_violation'::public.attempt_status, 'flagged'::public.attempt_status)
     ) THEN
    RAISE EXCEPTION 'Forbidden: students cannot directly alter attempt status.';
  END IF;

  IF new.resume_status IS DISTINCT FROM old.resume_status THEN
    IF NOT (old.is_paused = false AND new.is_paused = true AND new.resume_status = 'pending') THEN
      RAISE EXCEPTION 'Forbidden: students cannot modify exam resume authorization status.';
    END IF;
  END IF;

  IF new.resume_reviewed_by IS DISTINCT FROM old.resume_reviewed_by
     OR new.resume_reviewed_at IS DISTINCT FROM old.resume_reviewed_at
     OR new.resume_review_notes IS DISTINCT FROM old.resume_review_notes
     OR new.resumed_at IS DISTINCT FROM old.resumed_at
     OR new.resume_count IS DISTINCT FROM old.resume_count THEN
    RAISE EXCEPTION 'Forbidden: students cannot modify instructor review metadata.';
  END IF;

  IF (old.is_paused = true OR old.status IN ('camera_violation'::public.attempt_status, 'flagged'::public.attempt_status))
     AND (new.camera_status = 'active' OR new.camera_verified_at IS DISTINCT FROM old.camera_verified_at) THEN
    RAISE EXCEPTION 'Forbidden: camera status cannot be reset while attempt is locked.';
  END IF;

  IF new.expires_at > old.expires_at THEN
    RAISE EXCEPTION 'Forbidden: students cannot extend exam expiration timestamps.';
  END IF;

  IF old.remaining_seconds IS NOT NULL
     AND (new.remaining_seconds IS NULL OR new.remaining_seconds > old.remaining_seconds) THEN
    RAISE EXCEPTION 'Forbidden: students cannot increase remaining exam time.';
  END IF;

  IF new.violations_count < old.violations_count THEN
    RAISE EXCEPTION 'Forbidden: students cannot decrement proctoring violation counts.';
  END IF;

  RETURN new;
END;
$$;

REVOKE ALL ON FUNCTION private.protect_exam_attempt_integrity_columns() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE TRIGGER protect_exam_attempts_integrity
  BEFORE UPDATE ON public.exam_attempts
  FOR EACH ROW EXECUTE FUNCTION private.protect_exam_attempt_integrity_columns();

-- 6. Prevent direct RPC fetch of questions when attempt is paused or violated
CREATE OR REPLACE FUNCTION private.get_student_exam_payload_internal(p_attempt_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  v_uid uuid := (SELECT auth.uid());
  v_attempt public.exam_attempts;
  v_exam public.exams;
  v_payload jsonb;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required.';
  END IF;

  SELECT * INTO v_attempt
  FROM public.exam_attempts
  WHERE id = p_attempt_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Quiz attempt not found.';
  END IF;

  SELECT * INTO v_exam
  FROM public.exams
  WHERE id = v_attempt.exam_id;

  IF v_attempt.student_id <> v_uid
     AND NOT (SELECT private.is_course_teacher(v_exam.course_id))
     AND NOT (SELECT private.is_admin()) THEN
    RAISE EXCEPTION 'Forbidden: unauthorized attempt access.';
  END IF;

  IF v_attempt.student_id = v_uid
     AND NOT (SELECT private.is_course_teacher(v_exam.course_id))
     AND NOT (SELECT private.is_admin())
     AND (v_attempt.is_paused = true OR v_attempt.status <> 'in_progress'::public.attempt_status) THEN
    RETURN '[]'::jsonb;
  END IF;

  SELECT coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', q_ordered.id,
        'exam_id', q_ordered.exam_id,
        'question_type', q_ordered.question_type,
        'prompt', q_ordered.prompt,
        'points', q_ordered.points,
        'position', q_ordered.position,
        'difficulty', q_ordered.difficulty,
        'media_url', q_ordered.media_url,
        'options', coalesce(
          (
            SELECT jsonb_agg(
              jsonb_build_object(
                'id', qo.id,
                'question_id', qo.question_id,
                'option_text', qo.option_text,
                'position', qo.position
              )
              ORDER BY
                CASE WHEN v_exam.shuffle_options THEN md5(v_attempt.id::text || qo.id::text) ELSE lpad(qo.position::text, 6, '0') END
            )
            FROM public.question_options qo
            WHERE qo.question_id = q_ordered.id
          ),
          '[]'::jsonb
        )
      )
    ),
    '[]'::jsonb
  )
  INTO v_payload
  FROM (
    SELECT q.*
    FROM public.questions q
    WHERE q.exam_id = v_exam.id
      AND (
        coalesce(array_length(v_attempt.assigned_question_ids, 1), 0) = 0
        OR q.id = ANY(v_attempt.assigned_question_ids)
      )
    ORDER BY
      CASE WHEN v_exam.shuffle_questions THEN md5(v_attempt.id::text || q.id::text) ELSE lpad(q.position::text, 6, '0') END
  ) q_ordered;

  RETURN v_payload;
END;
$$;

-- 7. Guard submit_exam_attempt_internal against paused / camera_violation / flagged attempts
CREATE OR REPLACE FUNCTION private.submit_exam_attempt_internal(p_attempt_id uuid)
RETURNS public.results
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  v_caller_id uuid := (SELECT auth.uid());
  v_attempt public.exam_attempts;
  v_exam public.exams;
  v_course public.courses;
  v_earned numeric(7,2) := 0;
  v_score_percent numeric(5,2) := 0;
  v_passed boolean := false;
  v_has_manual_questions boolean := false;
  v_publish_now boolean := false;
  v_next_attempt_status public.attempt_status := 'graded';
  v_student_name text;
  v_result public.results;
BEGIN
  IF v_caller_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required to submit an exam attempt.';
  END IF;

  SELECT * INTO v_attempt
  FROM public.exam_attempts
  WHERE id = p_attempt_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Exam attempt not found.';
  END IF;

  SELECT * INTO v_exam
  FROM public.exams
  WHERE id = v_attempt.exam_id;

  SELECT * INTO v_course
  FROM public.courses
  WHERE id = v_exam.course_id;

  IF v_attempt.student_id <> v_caller_id
     AND NOT (SELECT private.is_admin())
     AND NOT (SELECT private.is_course_teacher(v_exam.course_id)) THEN
    RAISE EXCEPTION 'Forbidden: you are not authorized to submit this exam attempt.';
  END IF;

  IF (v_attempt.is_paused = true OR v_attempt.status IN ('camera_violation'::public.attempt_status, 'flagged'::public.attempt_status))
     AND v_attempt.student_id = v_caller_id
     AND NOT (SELECT private.is_admin())
     AND NOT (SELECT private.is_course_teacher(v_exam.course_id)) THEN
    RAISE EXCEPTION 'Forbidden: exam is locked due to a proctoring violation awaiting instructor review.';
  END IF;

  IF v_attempt.status = 'graded' THEN
    SELECT * INTO v_result FROM public.results WHERE attempt_id = p_attempt_id;
    IF FOUND THEN
      RETURN v_result;
    END IF;
  END IF;

  IF v_attempt.status NOT IN ('in_progress', 'submitted') THEN
    RAISE EXCEPTION 'Exam attempt cannot be graded in status %.', v_attempt.status;
  END IF;

  PERFORM set_config('learnix.internal_grading', 'true', true);
  PERFORM set_config('learnix.internal_exam_transition', 'true', true);

  UPDATE public.student_answers sa
  SET is_correct = COALESCE(
        (
          SELECT qo.is_correct
          FROM public.question_options qo
          WHERE qo.id = COALESCE(sa.selected_option_id, sa.selected_option_ids[1])
            AND qo.question_id = q.id
        ),
        false
      ),
      points_awarded = CASE
        WHEN COALESCE(
          (
            SELECT qo.is_correct
            FROM public.question_options qo
            WHERE qo.id = COALESCE(sa.selected_option_id, sa.selected_option_ids[1])
              AND qo.question_id = q.id
          ),
          false
        ) THEN q.points
        ELSE 0
      END,
      updated_at = timezone('utc', now())
  FROM public.questions q
  WHERE sa.attempt_id = p_attempt_id
    AND sa.question_id = q.id
    AND q.question_type IN ('single_choice', 'true_false');

  UPDATE public.student_answers sa
  SET is_correct = (
        COALESCE(array_length(sa.selected_option_ids, 1), 0) > 0
        AND NOT EXISTS (
          SELECT 1
          FROM public.question_options qo
          WHERE qo.question_id = q.id
            AND qo.is_correct = true
            AND NOT (qo.id = ANY(sa.selected_option_ids))
        )
        AND NOT EXISTS (
          SELECT 1
          FROM public.question_options qo
          WHERE qo.question_id = q.id
            AND qo.is_correct = false
            AND (qo.id = ANY(sa.selected_option_ids))
        )
      ),
      points_awarded = CASE
        WHEN (
          COALESCE(array_length(sa.selected_option_ids, 1), 0) > 0
          AND NOT EXISTS (
            SELECT 1
            FROM public.question_options qo
            WHERE qo.question_id = q.id
              AND qo.is_correct = true
              AND NOT (qo.id = ANY(sa.selected_option_ids))
          )
          AND NOT EXISTS (
            SELECT 1
            FROM public.question_options qo
            WHERE qo.question_id = q.id
              AND qo.is_correct = false
              AND (qo.id = ANY(sa.selected_option_ids))
          )
        ) THEN q.points
        ELSE 0
      END,
      updated_at = timezone('utc', now())
  FROM public.questions q
  WHERE sa.attempt_id = p_attempt_id
    AND sa.question_id = q.id
    AND q.question_type = 'multiple_choice';

  SELECT EXISTS (
    SELECT 1
    FROM public.questions q
    WHERE q.exam_id = v_exam.id
      AND (
        coalesce(array_length(v_attempt.assigned_question_ids, 1), 0) = 0
        OR q.id = ANY(v_attempt.assigned_question_ids)
      )
      AND q.question_type IN ('essay', 'short_answer')
  )
  INTO v_has_manual_questions;

  PERFORM set_config('learnix.internal_grading', 'false', true);

  SELECT COALESCE(SUM(COALESCE(sa.points_awarded, 0)), 0)
  INTO v_earned
  FROM public.student_answers sa
  WHERE sa.attempt_id = p_attempt_id;

  IF v_exam.total_points > 0 THEN
    v_score_percent := LEAST(100, ROUND((v_earned / v_exam.total_points) * 100, 2));
  END IF;
  v_passed := v_score_percent >= v_exam.passing_score;

  IF v_has_manual_questions THEN
    v_next_attempt_status := 'submitted'::public.attempt_status;
    v_publish_now := false;
  ELSE
    v_next_attempt_status := 'graded'::public.attempt_status;
    v_publish_now := v_exam.show_results_immediately;
  END IF;

  UPDATE public.exam_attempts
  SET status = v_next_attempt_status,
      is_paused = false,
      submitted_at = COALESCE(
        submitted_at,
        LEAST(timezone('utc', now()), v_attempt.expires_at + interval '60 seconds')
      ),
      updated_at = timezone('utc', now())
  WHERE id = p_attempt_id;

  INSERT INTO public.results (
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
  VALUES (
    p_attempt_id,
    v_exam.id,
    v_exam.course_id,
    v_attempt.student_id,
    v_exam.total_points,
    v_earned,
    v_score_percent,
    v_passed,
    v_publish_now
  )
  ON CONFLICT (attempt_id) DO UPDATE
  SET earned_points = excluded.earned_points,
      score_percent = excluded.score_percent,
      passed = excluded.passed,
      updated_at = timezone('utc', now())
  RETURNING * INTO v_result;

  INSERT INTO public.exam_attempt_audit_logs (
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
  VALUES (
    v_attempt.id,
    v_exam.id,
    v_exam.course_id,
    v_attempt.student_id,
    v_caller_id,
    CASE
      WHEN (SELECT private.is_admin()) THEN 'admin'
      WHEN (SELECT private.is_course_teacher(v_exam.course_id)) THEN 'teacher'
      ELSE 'student'
    END,
    'submitted',
    'Exam submitted and graded',
    jsonb_build_object('score_percent', v_score_percent, 'earned_points', v_earned)
  );

  IF v_course.teacher_id IS NOT NULL THEN
    SELECT COALESCE(full_name, email, 'A student')
    INTO v_student_name
    FROM public.profiles
    WHERE id = v_attempt.student_id;

    PERFORM private.dispatch_event_notification_internal(
      ARRAY[v_course.teacher_id],
      'exam'::public.notification_type,
      'Quiz Submitted: ' || v_exam.title,
      v_student_name || CASE WHEN v_has_manual_questions THEN ' submitted a quiz awaiting your review.' ELSE ' completed "' || v_exam.title || '" (' || v_score_percent || '%).' END,
      v_exam.course_id,
      '/teacher/exams',
      jsonb_build_object('exam_id', v_exam.id, 'attempt_id', p_attempt_id),
      false,
      'individual'
    );
  END IF;

  RETURN v_result;
END;
$$;

-- 8. Unified violation dedup & teacher notification trigger
CREATE OR REPLACE FUNCTION private.guard_phone_detection_dedup()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_window interval;
  v_existing_id uuid;
BEGIN
  v_window := CASE
    WHEN upper(new.violation_type) = 'PHONE_DETECTED' THEN interval '15 seconds'
    WHEN new.triggered_pause THEN interval '6 seconds'
    ELSE interval '3 seconds'
  END;

  SELECT id INTO v_existing_id
  FROM public.exam_violations
  WHERE attempt_id = new.attempt_id
    AND (
      lower(violation_type) = lower(new.violation_type)
      OR (triggered_pause = true AND new.triggered_pause = true)
    )
    AND occurred_at > (SELECT timezone('utc', now()) - v_window)
  ORDER BY occurred_at DESC
  LIMIT 1;

  IF v_existing_id IS NOT NULL THEN
    IF upper(new.violation_type) = 'PHONE_DETECTED' THEN
      UPDATE public.exam_violations
      SET details = new.details,
          detection_confidence = coalesce(new.detection_confidence, detection_confidence),
          detection_source = coalesce(new.detection_source, detection_source)
      WHERE id = v_existing_id;
    END IF;
    RETURN NULL;
  END IF;

  RETURN new;
END;
$$;

CREATE OR REPLACE FUNCTION private.handle_exam_violation_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  v_exam_id uuid;
  v_exam_title text;
  v_course_id uuid;
  v_teacher_id uuid;
  v_student_name text;
  v_student_email text;
  v_incident_label text;
BEGIN
  PERFORM set_config('learnix.internal_exam_transition', 'true', true);

  SELECT e.id, e.title, e.course_id, c.teacher_id
  INTO v_exam_id, v_exam_title, v_course_id, v_teacher_id
  FROM public.exam_attempts ea
  JOIN public.exams e ON e.id = ea.exam_id
  JOIN public.courses c ON c.id = e.course_id
  WHERE ea.id = new.attempt_id;

  SELECT coalesce(p.full_name, p.email, 'Student'), p.email
  INTO v_student_name, v_student_email
  FROM public.profiles p
  WHERE p.id = new.student_id;

  UPDATE public.exam_attempts
  SET violations_count = violations_count + 1
  WHERE id = new.attempt_id;

  v_incident_label := CASE upper(new.violation_type)
    WHEN 'PHONE_DETECTED' THEN 'Mobile Phone Detected'
    WHEN 'CAMERA_DISABLED' THEN 'Camera Disabled'
    WHEN 'CAMERA_DISCONNECTED' THEN 'Camera Disconnected'
    WHEN 'CAMERA_PERMISSION_REVOKED' THEN 'Camera Permission Revoked'
    WHEN 'CAMERA_STREAM_INTERRUPTED' THEN 'Camera Stream Interrupted'
    ELSE initcap(replace(new.violation_type, '_', ' '))
  END;

  INSERT INTO public.security_events (
    user_id,
    email,
    event_type,
    severity,
    description,
    metadata
  )
  VALUES (
    new.student_id,
    v_student_email,
    'exam_violation',
    CASE new.severity::text
      WHEN 'critical' THEN 'critical'
      WHEN 'high' THEN 'high'
      WHEN 'medium' THEN 'medium'
      ELSE 'info'
    END,
    v_student_name || ' triggered exam proctoring incident: ' || v_incident_label,
    jsonb_build_object(
      'attempt_id', new.attempt_id,
      'exam_id', v_exam_id,
      'violation_id', new.id,
      'violation_type', new.violation_type,
      'incident_label', v_incident_label,
      'triggered_pause', new.triggered_pause,
      'detection_confidence', new.detection_confidence,
      'details', new.details
    )
  );

  IF v_teacher_id IS NOT NULL THEN
    PERFORM private.dispatch_event_notification_internal(
      ARRAY[v_teacher_id],
      'security'::public.notification_type,
      CASE
        WHEN upper(new.violation_type) = 'PHONE_DETECTED' THEN
          'Mobile Phone Detected — Exam Flagged: ' || coalesce(v_exam_title, 'Exam')
        WHEN upper(new.violation_type) LIKE 'CAMERA_%' THEN
          v_incident_label || ' — Exam Stopped: ' || coalesce(v_exam_title, 'Exam')
        WHEN new.triggered_pause THEN
          'Exam Locked (Review Required): ' || coalesce(v_exam_title, 'Exam')
        ELSE
          'Exam Monitoring Alert: ' || coalesce(v_exam_title, 'Exam')
      END,
      v_student_name || ' — ' || v_incident_label ||
      CASE
        WHEN new.triggered_pause THEN '. Exam was locked immediately and saved answers were preserved for your review.'
        ELSE '.'
      END,
      v_course_id,
      '/teacher/exams',
      jsonb_build_object(
        'attempt_id', new.attempt_id,
        'exam_id', v_exam_id,
        'violation_id', new.id,
        'violation_type', new.violation_type,
        'incident_label', v_incident_label,
        'triggered_pause', new.triggered_pause,
        'detection_confidence', new.detection_confidence
      ),
      false,
      'individual'
    );
  END IF;

  RETURN new;
END;
$$;

-- 9. Server-authoritative exam lifecycle RPCs
CREATE OR REPLACE FUNCTION private.pause_exam_attempt_internal(
  p_attempt_id uuid,
  p_reason text,
  p_severity public.violation_severity DEFAULT 'high',
  p_client_remaining_seconds integer DEFAULT NULL,
  p_details jsonb DEFAULT '{}'::jsonb,
  p_detection_confidence numeric DEFAULT NULL,
  p_detection_source text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_caller uuid := (SELECT auth.uid());
  v_now timestamptz := timezone('utc', now());
  v_attempt public.exam_attempts;
  v_exam public.exams;
  v_server_remaining integer;
  v_final_remaining integer;
  v_clean_reason text;
  v_upper_reason text;
  v_target_status public.attempt_status;
  v_target_camera_status text;
  v_audit_event_type text;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'Authentication required.';
  END IF;

  SELECT * INTO v_attempt
  FROM public.exam_attempts
  WHERE id = p_attempt_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Exam attempt not found.';
  END IF;

  SELECT * INTO v_exam
  FROM public.exams
  WHERE id = v_attempt.exam_id;

  IF v_attempt.student_id <> v_caller
     AND NOT (SELECT private.is_admin())
     AND NOT (SELECT private.is_course_teacher(v_exam.course_id)) THEN
    RAISE EXCEPTION 'Forbidden: unauthorized exam attempt access.';
  END IF;

  IF v_attempt.status NOT IN (
       'in_progress'::public.attempt_status,
       'camera_violation'::public.attempt_status,
       'flagged'::public.attempt_status
     ) THEN
    RETURN jsonb_build_object(
      'ok', true,
      'already_closed', true,
      'status', v_attempt.status,
      'is_paused', v_attempt.is_paused,
      'remaining_seconds', coalesce(v_attempt.remaining_seconds, 0)
    );
  END IF;

  IF v_attempt.is_paused AND v_attempt.resume_status = 'pending' THEN
    RETURN jsonb_build_object(
      'ok', true,
      'already_paused', true,
      'status', v_attempt.status,
      'is_paused', true,
      'resume_status', v_attempt.resume_status,
      'paused_reason', v_attempt.paused_reason,
      'camera_status', v_attempt.camera_status,
      'remaining_seconds', coalesce(v_attempt.remaining_seconds, 0)
    );
  END IF;

  v_clean_reason := coalesce(nullif(trim(p_reason), ''), 'CAMERA_STREAM_INTERRUPTED');
  v_upper_reason := upper(v_clean_reason);

  IF v_upper_reason = 'PHONE_DETECTED' THEN
    v_target_status := 'flagged'::public.attempt_status;
    v_target_camera_status := 'phone_detected';
    v_audit_event_type := 'phone_detected';
  ELSIF v_upper_reason IN ('CAMERA_DISABLED') THEN
    v_target_status := 'camera_violation'::public.attempt_status;
    v_target_camera_status := 'camera_disabled';
    v_audit_event_type := 'camera_violation';
  ELSIF v_upper_reason IN ('CAMERA_DISCONNECTED') THEN
    v_target_status := 'camera_violation'::public.attempt_status;
    v_target_camera_status := 'camera_disconnected';
    v_audit_event_type := 'camera_violation';
  ELSIF v_upper_reason IN ('CAMERA_PERMISSION_REVOKED', 'CAMERA_PERMISSION_DENIED') THEN
    v_target_status := 'camera_violation'::public.attempt_status;
    v_target_camera_status := 'camera_permission_revoked';
    v_audit_event_type := 'camera_violation';
  ELSIF v_upper_reason LIKE 'CAMERA_%' THEN
    v_target_status := 'camera_violation'::public.attempt_status;
    v_target_camera_status := 'camera_stream_interrupted';
    v_audit_event_type := 'camera_violation';
  ELSE
    v_target_status := 'flagged'::public.attempt_status;
    v_target_camera_status := 'camera_stream_interrupted';
    v_audit_event_type := 'paused';
  END IF;

  v_server_remaining := CASE
    WHEN v_attempt.is_paused AND v_attempt.remaining_seconds IS NOT NULL THEN
      greatest(0, v_attempt.remaining_seconds)
    ELSE
      greatest(0, floor(extract(epoch FROM (v_attempt.expires_at - v_now)))::integer)
  END;

  IF p_client_remaining_seconds IS NOT NULL AND p_client_remaining_seconds >= 0 THEN
    v_final_remaining := least(v_server_remaining, p_client_remaining_seconds);
  ELSE
    v_final_remaining := v_server_remaining;
  END IF;

  PERFORM set_config('learnix.internal_exam_transition', 'true', true);

  UPDATE public.exam_attempts
  SET status = v_target_status,
      is_paused = true,
      paused_at = v_now,
      remaining_seconds = v_final_remaining,
      paused_reason = v_clean_reason,
      resume_status = 'pending',
      camera_status = v_target_camera_status,
      updated_at = v_now
  WHERE id = p_attempt_id;

  INSERT INTO public.exam_violations (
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
  VALUES (
    p_attempt_id,
    v_attempt.student_id,
    v_clean_reason,
    coalesce(p_severity, 'critical'),
    coalesce(p_details, '{}'::jsonb),
    true,
    CASE
      WHEN p_detection_confidence IS NULL THEN NULL
      ELSE round(least(1::numeric, greatest(0::numeric, p_detection_confidence)), 3)
    END,
    p_detection_source,
    'PENDING_REVIEW'
  );

  INSERT INTO public.exam_attempt_audit_logs (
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
  VALUES (
    p_attempt_id,
    v_exam.id,
    v_exam.course_id,
    v_attempt.student_id,
    v_caller,
    CASE
      WHEN (SELECT private.is_admin()) THEN 'admin'
      WHEN (SELECT private.is_course_teacher(v_exam.course_id)) THEN 'teacher'
      ELSE 'student'
    END,
    v_audit_event_type,
    v_clean_reason,
    v_final_remaining,
    coalesce(p_details, '{}'::jsonb)
  );

  RETURN jsonb_build_object(
    'ok', true,
    'status', v_target_status,
    'is_paused', true,
    'resume_status', 'pending',
    'paused_reason', v_clean_reason,
    'camera_status', v_target_camera_status,
    'remaining_seconds', v_final_remaining
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.pause_exam_attempt(
  p_attempt_id uuid,
  p_reason text,
  p_severity public.violation_severity DEFAULT 'high',
  p_client_remaining_seconds integer DEFAULT NULL,
  p_details jsonb DEFAULT '{}'::jsonb,
  p_detection_confidence numeric DEFAULT NULL,
  p_detection_source text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT private.pause_exam_attempt_internal(
    p_attempt_id,
    p_reason,
    p_severity,
    p_client_remaining_seconds,
    p_details,
    p_detection_confidence,
    p_detection_source
  );
$$;

REVOKE ALL ON FUNCTION private.pause_exam_attempt_internal(uuid, text, public.violation_severity, integer, jsonb, numeric, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.pause_exam_attempt_internal(uuid, text, public.violation_severity, integer, jsonb, numeric, text) TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.pause_exam_attempt(uuid, text, public.violation_severity, integer, jsonb, numeric, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pause_exam_attempt(uuid, text, public.violation_severity, integer, jsonb, numeric, text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION private.enforce_stale_exam_attempt_pauses_internal(
  p_student_id uuid DEFAULT NULL,
  p_exam_id uuid DEFAULT NULL,
  p_stale_seconds integer DEFAULT 18
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_caller uuid := (SELECT auth.uid());
  v_now timestamptz := timezone('utc', now());
  v_threshold interval := make_interval(secs => greatest(12, coalesce(p_stale_seconds, 18)));
  v_row record;
  v_remaining integer;
  v_count integer := 0;
BEGIN
  IF v_caller IS NULL THEN
    RETURN 0;
  END IF;

  PERFORM set_config('learnix.internal_exam_transition', 'true', true);

  FOR v_row IN
    SELECT ea.*, e.course_id
    FROM public.exam_attempts ea
    JOIN public.exams e ON e.id = ea.exam_id
    WHERE ea.status = 'in_progress'::public.attempt_status
      AND ea.is_paused = false
      AND ea.expires_at > v_now
      AND ea.last_heartbeat_at IS NOT NULL
      AND ea.last_heartbeat_at < (v_now - v_threshold)
      AND (p_student_id IS NULL OR ea.student_id = p_student_id)
      AND (p_exam_id IS NULL OR ea.exam_id = p_exam_id)
      AND (
        ea.student_id = v_caller
        OR (SELECT private.is_course_teacher(e.course_id))
        OR (SELECT private.is_admin())
      )
    FOR UPDATE OF ea SKIP LOCKED
  LOOP
    v_remaining := greatest(
      0,
      floor(extract(epoch FROM (v_row.expires_at - v_row.last_heartbeat_at)))::integer
    );

    UPDATE public.exam_attempts
    SET status = 'camera_violation'::public.attempt_status,
        is_paused = true,
        paused_at = v_now,
        remaining_seconds = v_remaining,
        paused_reason = 'CAMERA_STREAM_INTERRUPTED',
        resume_status = 'pending',
        camera_status = 'camera_stream_interrupted',
        updated_at = v_now
    WHERE id = v_row.id;

    INSERT INTO public.exam_violations (
      attempt_id,
      student_id,
      violation_type,
      severity,
      details,
      triggered_pause,
      review_status
    )
    VALUES (
      v_row.id,
      v_row.student_id,
      'CAMERA_STREAM_INTERRUPTED',
      'critical',
      jsonb_build_object(
        'reason', 'Exam tab closed, refreshed, or camera heartbeat interrupted',
        'last_heartbeat_at', v_row.last_heartbeat_at,
        'detected_at', v_now
      ),
      true,
      'PENDING_REVIEW'
    );

    INSERT INTO public.exam_attempt_audit_logs (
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
    VALUES (
      v_row.id,
      v_row.exam_id,
      v_row.course_id,
      v_row.student_id,
      NULL,
      'system',
      'heartbeat_expired',
      'CAMERA_STREAM_INTERRUPTED',
      v_remaining,
      jsonb_build_object('last_heartbeat_at', v_row.last_heartbeat_at)
    );

    v_count := v_count + 1;
  END LOOP;

  RETURN v_count;
END;
$$;

CREATE OR REPLACE FUNCTION public.enforce_stale_exam_attempt_pauses(
  p_student_id uuid DEFAULT NULL,
  p_exam_id uuid DEFAULT NULL,
  p_stale_seconds integer DEFAULT 18
)
RETURNS integer
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT private.enforce_stale_exam_attempt_pauses_internal(p_student_id, p_exam_id, p_stale_seconds);
$$;

REVOKE ALL ON FUNCTION private.enforce_stale_exam_attempt_pauses_internal(uuid, uuid, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.enforce_stale_exam_attempt_pauses_internal(uuid, uuid, integer) TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.enforce_stale_exam_attempt_pauses(uuid, uuid, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.enforce_stale_exam_attempt_pauses(uuid, uuid, integer) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION private.heartbeat_exam_attempt_internal(
  p_attempt_id uuid,
  p_camera_healthy boolean DEFAULT true
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_caller uuid := (SELECT auth.uid());
  v_now timestamptz := timezone('utc', now());
  v_attempt public.exam_attempts;
  v_remaining integer;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'Authentication required.';
  END IF;

  SELECT * INTO v_attempt
  FROM public.exam_attempts
  WHERE id = p_attempt_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Exam attempt not found.';
  END IF;

  IF v_attempt.student_id <> v_caller THEN
    RAISE EXCEPTION 'Forbidden: cannot heartbeat another student''s attempt.';
  END IF;

  IF v_attempt.is_paused OR v_attempt.status <> 'in_progress'::public.attempt_status THEN
    RETURN jsonb_build_object(
      'ok', true,
      'status', v_attempt.status,
      'is_paused', v_attempt.is_paused,
      'resume_status', v_attempt.resume_status,
      'paused_reason', v_attempt.paused_reason,
      'camera_status', v_attempt.camera_status,
      'remaining_seconds', coalesce(v_attempt.remaining_seconds, 0)
    );
  END IF;

  IF p_camera_healthy IS DISTINCT FROM true THEN
    RETURN private.pause_exam_attempt_internal(
      p_attempt_id,
      'CAMERA_STREAM_INTERRUPTED',
      'critical',
      NULL,
      jsonb_build_object('reason', 'Heartbeat reported inactive or unhealthy camera stream')
    );
  END IF;

  IF v_attempt.last_heartbeat_at IS NOT NULL
     AND v_attempt.last_heartbeat_at < (v_now - interval '22 seconds') THEN
    RETURN private.pause_exam_attempt_internal(
      p_attempt_id,
      'CAMERA_STREAM_INTERRUPTED',
      'critical',
      greatest(0, floor(extract(epoch FROM (v_attempt.expires_at - v_attempt.last_heartbeat_at)))::integer),
      jsonb_build_object(
        'reason', 'Exam camera heartbeat interrupted and detected on reconnect',
        'last_heartbeat_at', v_attempt.last_heartbeat_at
      )
    );
  END IF;

  PERFORM set_config('learnix.internal_exam_transition', 'true', true);

  v_remaining := greatest(0, floor(extract(epoch FROM (v_attempt.expires_at - v_now)))::integer);

  UPDATE public.exam_attempts
  SET last_heartbeat_at = v_now,
      camera_status = 'active',
      updated_at = v_now
  WHERE id = p_attempt_id;

  RETURN jsonb_build_object(
    'ok', true,
    'status', v_attempt.status,
    'is_paused', false,
    'resume_status', v_attempt.resume_status,
    'camera_status', 'active',
    'remaining_seconds', v_remaining
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.heartbeat_exam_attempt(
  p_attempt_id uuid,
  p_camera_healthy boolean DEFAULT true
)
RETURNS jsonb
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT private.heartbeat_exam_attempt_internal(p_attempt_id, p_camera_healthy);
$$;

REVOKE ALL ON FUNCTION private.heartbeat_exam_attempt_internal(uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.heartbeat_exam_attempt_internal(uuid, boolean) TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.heartbeat_exam_attempt(uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.heartbeat_exam_attempt(uuid, boolean) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION private.teacher_authorize_exam_resume_internal(
  p_attempt_id uuid,
  p_decision text,
  p_notes text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_caller uuid := (SELECT auth.uid());
  v_now timestamptz := timezone('utc', now());
  v_attempt public.exam_attempts;
  v_exam public.exams;
  v_actor_role text;
  v_clean_notes text;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'Authentication required.';
  END IF;

  IF p_decision NOT IN ('approve_resume', 'cancel_attempt') THEN
    RAISE EXCEPTION 'Invalid decision: expected approve_resume or cancel_attempt.';
  END IF;

  SELECT * INTO v_attempt
  FROM public.exam_attempts
  WHERE id = p_attempt_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Exam attempt not found.';
  END IF;

  SELECT * INTO v_exam
  FROM public.exams
  WHERE id = v_attempt.exam_id;

  IF NOT ((SELECT private.is_admin()) OR (SELECT private.is_course_teacher(v_exam.course_id))) THEN
    RAISE EXCEPTION 'Forbidden: only the assigned course instructor or an administrator can review flagged exam attempts.';
  END IF;

  v_actor_role := CASE WHEN (SELECT private.is_admin()) THEN 'admin' ELSE 'teacher' END;
  v_clean_notes := nullif(trim(coalesce(p_notes, '')), '');

  PERFORM set_config('learnix.internal_exam_transition', 'true', true);
  PERFORM set_config('learnix.internal_grading', 'true', true);

  IF p_decision = 'approve_resume' THEN
    IF v_attempt.status NOT IN (
         'in_progress'::public.attempt_status,
         'camera_violation'::public.attempt_status,
         'flagged'::public.attempt_status
       ) THEN
      RAISE EXCEPTION 'Only paused or flagged attempts can be authorized to resume.';
    END IF;

    UPDATE public.exam_attempts
    SET resume_status = 'approved',
        is_paused = true,
        resume_reviewed_by = v_caller,
        resume_reviewed_at = v_now,
        resume_review_notes = v_clean_notes,
        updated_at = v_now
    WHERE id = p_attempt_id;

    UPDATE public.exam_violations
    SET review_status = 'DISMISSED',
        reviewed_by = v_caller,
        reviewed_at = v_now,
        review_notes = coalesce(v_clean_notes, 'Instructor authorized student to re-verify camera and continue.')
    WHERE attempt_id = p_attempt_id
      AND review_status = 'PENDING_REVIEW';

    INSERT INTO public.exam_attempt_audit_logs (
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
    VALUES (
      p_attempt_id,
      v_exam.id,
      v_exam.course_id,
      v_attempt.student_id,
      v_caller,
      v_actor_role,
      'resume_approved',
      coalesce(v_clean_notes, 'Instructor authorized exam resume'),
      v_attempt.remaining_seconds,
      jsonb_build_object('previous_paused_reason', v_attempt.paused_reason, 'previous_status', v_attempt.status)
    );

    PERFORM private.dispatch_event_notification_internal(
      ARRAY[v_attempt.student_id],
      'exam'::public.notification_type,
      'Exam Resume Authorized: ' || v_exam.title,
      'Your instructor authorized you to continue "' || v_exam.title || '". Re-verify your live camera to resume from your saved progress.',
      v_exam.course_id,
      '/student/exams/' || v_exam.id::text,
      jsonb_build_object('exam_id', v_exam.id, 'attempt_id', p_attempt_id, 'decision', 'approve_resume'),
      false,
      'individual'
    );

    RETURN jsonb_build_object('ok', true, 'decision', 'approve_resume', 'resume_status', 'approved');
  ELSE
    UPDATE public.exam_attempts
    SET status = 'invalidated'::public.attempt_status,
        is_paused = false,
        resume_status = 'rejected',
        submitted_at = coalesce(submitted_at, v_now),
        resume_reviewed_by = v_caller,
        resume_reviewed_at = v_now,
        resume_review_notes = v_clean_notes,
        updated_at = v_now
    WHERE id = p_attempt_id;

    UPDATE public.student_answers
    SET is_correct = false,
        points_awarded = 0,
        teacher_feedback = coalesce(
          v_clean_notes,
          'Attempt terminated and zeroed due to proctoring violation.'
        ),
        updated_at = v_now
    WHERE attempt_id = p_attempt_id;

    INSERT INTO public.results (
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
    VALUES (
      p_attempt_id,
      v_exam.id,
      v_exam.course_id,
      v_attempt.student_id,
      v_exam.total_points,
      0,
      0,
      false,
      coalesce(
        v_clean_notes,
        'Attempt terminated and zeroed due to proctoring violation.'
      ),
      v_caller,
      v_now,
      true
    )
    ON CONFLICT (attempt_id) DO UPDATE
    SET earned_points = 0,
        score_percent = 0,
        passed = false,
        feedback = excluded.feedback,
        graded_by = excluded.graded_by,
        graded_at = excluded.graded_at,
        is_published = true,
        updated_at = v_now;

    UPDATE public.exam_violations
    SET review_status = 'CONFIRMED',
        reviewed_by = v_caller,
        reviewed_at = v_now,
        review_notes = coalesce(v_clean_notes, 'Proctoring violation confirmed by instructor.')
    WHERE attempt_id = p_attempt_id
      AND review_status = 'PENDING_REVIEW';

    INSERT INTO public.exam_attempt_audit_logs (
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
    VALUES (
      p_attempt_id,
      v_exam.id,
      v_exam.course_id,
      v_attempt.student_id,
      v_caller,
      v_actor_role,
      'cancelled_zeroed',
      coalesce(v_clean_notes, 'Attempt terminated and zeroed'),
      0,
      jsonb_build_object('previous_paused_reason', v_attempt.paused_reason, 'previous_status', v_attempt.status)
    );

    PERFORM private.dispatch_event_notification_internal(
      ARRAY[v_attempt.student_id],
      'grade'::public.notification_type,
      'Exam Attempt Cancelled: ' || v_exam.title,
      'Your flagged attempt on "' || v_exam.title || '" was terminated and recorded with a score of 0.',
      v_exam.course_id,
      '/student/exams/' || v_exam.id::text,
      jsonb_build_object('exam_id', v_exam.id, 'attempt_id', p_attempt_id, 'decision', 'cancel_attempt'),
      false,
      'individual'
    );

    RETURN jsonb_build_object('ok', true, 'decision', 'cancel_attempt', 'resume_status', 'rejected');
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.teacher_authorize_exam_resume(
  p_attempt_id uuid,
  p_decision text,
  p_notes text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT private.teacher_authorize_exam_resume_internal(p_attempt_id, p_decision, p_notes);
$$;

REVOKE ALL ON FUNCTION private.teacher_authorize_exam_resume_internal(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.teacher_authorize_exam_resume_internal(uuid, text, text) TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.teacher_authorize_exam_resume(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.teacher_authorize_exam_resume(uuid, text, text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION private.student_confirm_exam_resumed_internal(p_attempt_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_caller uuid := (SELECT auth.uid());
  v_now timestamptz := timezone('utc', now());
  v_attempt public.exam_attempts;
  v_exam public.exams;
  v_remaining integer;
  v_new_expires timestamptz;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'Authentication required.';
  END IF;

  SELECT * INTO v_attempt
  FROM public.exam_attempts
  WHERE id = p_attempt_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Exam attempt not found.';
  END IF;

  IF v_attempt.student_id <> v_caller THEN
    RAISE EXCEPTION 'Forbidden: you can only resume your own exam attempt.';
  END IF;

  IF v_attempt.status NOT IN (
       'in_progress'::public.attempt_status,
       'camera_violation'::public.attempt_status,
       'flagged'::public.attempt_status
     ) THEN
    RAISE EXCEPTION 'Exam attempt can no longer be resumed.';
  END IF;

  IF v_attempt.resume_status <> 'approved' THEN
    RAISE EXCEPTION 'Forbidden: instructor resume authorization is required before continuing.';
  END IF;

  SELECT * INTO v_exam
  FROM public.exams
  WHERE id = v_attempt.exam_id;

  IF v_exam.available_until IS NOT NULL AND v_now >= v_exam.available_until THEN
    RAISE EXCEPTION 'This exam''s availability window has ended.';
  END IF;

  v_remaining := greatest(30, coalesce(v_attempt.remaining_seconds, 60));
  v_new_expires := v_now + make_interval(secs => v_remaining);
  IF v_exam.available_until IS NOT NULL AND v_new_expires > v_exam.available_until THEN
    v_new_expires := v_exam.available_until;
    v_remaining := greatest(1, floor(extract(epoch FROM (v_new_expires - v_now)))::integer);
  END IF;

  PERFORM set_config('learnix.internal_exam_transition', 'true', true);

  UPDATE public.exam_attempts
  SET status = 'in_progress'::public.attempt_status,
      is_paused = false,
      paused_at = NULL,
      resume_status = 'none',
      resumed_at = v_now,
      resume_count = coalesce(resume_count, 0) + 1,
      remaining_seconds = v_remaining,
      expires_at = v_new_expires,
      last_heartbeat_at = v_now,
      camera_verified_at = v_now,
      camera_status = 'active',
      camera_consent_granted = true,
      updated_at = v_now
  WHERE id = p_attempt_id;

  INSERT INTO public.exam_attempt_audit_logs (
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
  VALUES (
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

  RETURN jsonb_build_object(
    'ok', true,
    'expires_at', v_new_expires,
    'remaining_seconds', v_remaining
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.student_confirm_exam_resumed(p_attempt_id uuid)
RETURNS jsonb
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT private.student_confirm_exam_resumed_internal(p_attempt_id);
$$;

REVOKE ALL ON FUNCTION private.student_confirm_exam_resumed_internal(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.student_confirm_exam_resumed_internal(uuid) TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.student_confirm_exam_resumed(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.student_confirm_exam_resumed(uuid) TO authenticated, service_role;

-- 10. Realtime publication for instant student lock/resume & teacher monitoring dashboard
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'exam_attempts'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.exam_attempts;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'exam_violations'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.exam_violations;
  END IF;
END $$;
