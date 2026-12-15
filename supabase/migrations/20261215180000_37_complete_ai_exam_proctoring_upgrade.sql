-- =============================================================================
-- Learnix — Migration 37: Complete AI Exam Proctoring System Upgrade &
-- Teacher Authorization / Exam Resumption Hardening
-- =============================================================================
-- MANUAL REVIEW & EXECUTION NOTE:
--   All statements are strictly additive, idempotent, and non-destructive.
--   No tables, attempts, answers, violations, or notifications are dropped or deleted.
--   Review before executing in Supabase SQL Editor or via `supabase db push`.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. ADDITIVE PROCTORING CONFIGURATION & ATTEMPT METADATA COLUMNS
-- -----------------------------------------------------------------------------
ALTER TABLE public.exams
  ALTER COLUMN max_violations_allowed SET DEFAULT 5;

ALTER TABLE public.exams
  ADD COLUMN IF NOT EXISTS voice_monitoring_enabled boolean NOT NULL DEFAULT true;

ALTER TABLE public.exam_attempts
  ADD COLUMN IF NOT EXISTS warning_count integer NOT NULL DEFAULT 0
    CHECK (warning_count >= 0),
  ADD COLUMN IF NOT EXISTS microphone_consent_granted boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS microphone_verified_at timestamptz;

-- Expand resume_status check constraint to allow 'kept_paused' alongside existing states
DO $$
DECLARE
  r record;
BEGIN
  FOR r IN
    SELECT c.conname
    FROM pg_constraint c
    JOIN pg_class t ON t.oid = c.conrelid
    JOIN pg_namespace n ON n.oid = t.relnamespace
    WHERE n.nspname = 'public'
      AND t.relname = 'exam_attempts'
      AND c.contype = 'c'
      AND pg_get_constraintdef(c.oid) ILIKE '%resume_status%'
  LOOP
    EXECUTE format('ALTER TABLE public.exam_attempts DROP CONSTRAINT IF EXISTS %I', r.conname);
  END LOOP;
END $$;

ALTER TABLE public.exam_attempts
  ADD CONSTRAINT exam_attempts_resume_status_check
  CHECK (resume_status IN ('none', 'pending', 'kept_paused', 'approved', 'rejected'));

-- Expand camera_status check constraint if present from Migration 29 so new critical/technical states succeed
DO $$
DECLARE
  r record;
  v_has_camera_status boolean;
BEGIN
  SELECT EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'exam_attempts'
      AND column_name = 'camera_status'
  ) INTO v_has_camera_status;

  IF v_has_camera_status THEN
    FOR r IN
      SELECT c.conname
      FROM pg_constraint c
      JOIN pg_class t ON t.oid = c.conrelid
      JOIN pg_namespace n ON n.oid = t.relnamespace
      WHERE n.nspname = 'public'
        AND t.relname = 'exam_attempts'
        AND c.contype = 'c'
        AND pg_get_constraintdef(c.oid) ILIKE '%camera_status%'
    LOOP
      EXECUTE format('ALTER TABLE public.exam_attempts DROP CONSTRAINT IF EXISTS %I', r.conname);
    END LOOP;

    ALTER TABLE public.exam_attempts
      ADD CONSTRAINT exam_attempts_camera_status_check
      CHECK (camera_status IN (
        'unverified',
        'active',
        'camera_disabled',
        'camera_disconnected',
        'camera_permission_revoked',
        'camera_stream_interrupted',
        'microphone_disconnected',
        'microphone_permission_revoked',
        'phone_detected',
        'multiple_people_detected',
        'face_not_detected',
        'multiple_voices_detected',
        'warning_limit_reached'
      ));
  END IF;
END $$;

-- Normalize exam_violations.review_status constraint so both uppercase and legacy values are valid
DO $$
DECLARE
  r record;
BEGIN
  FOR r IN
    SELECT c.conname
    FROM pg_constraint c
    JOIN pg_class t ON t.oid = c.conrelid
    JOIN pg_namespace n ON n.oid = t.relnamespace
    WHERE n.nspname = 'public'
      AND t.relname = 'exam_violations'
      AND c.contype = 'c'
      AND pg_get_constraintdef(c.oid) ILIKE '%review_status%'
  LOOP
    EXECUTE format('ALTER TABLE public.exam_violations DROP CONSTRAINT IF EXISTS %I', r.conname);
  END LOOP;
END $$;

ALTER TABLE public.exam_violations
  ALTER COLUMN review_status SET DEFAULT 'PENDING_REVIEW';

ALTER TABLE public.exam_violations
  ADD CONSTRAINT exam_violations_review_status_check
  CHECK (review_status IN ('PENDING_REVIEW', 'CONFIRMED', 'DISMISSED', 'REVIEWED_KEPT_PAUSED', 'pending', 'reviewed', 'dismissed'));

ALTER TABLE public.exam_violations
  ADD COLUMN IF NOT EXISTS event_category text NOT NULL DEFAULT 'ORDINARY_WARNING'
    CHECK (event_category IN (
      'ORDINARY_WARNING',
      'CRITICAL_VIOLATION',
      'WARNING_LIMIT_STOP',
      'TECHNICAL_FAILURE',
      'SESSION_EXIT_PAUSE'
    ));

CREATE INDEX IF NOT EXISTS exam_violations_attempt_occurred_idx
  ON public.exam_violations (attempt_id, occurred_at DESC);

-- Expand exam_attempt_audit_logs.event_type check constraint for full proctoring & resume auditability
DO $$
DECLARE
  r record;
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'exam_attempt_audit_logs'
  ) THEN
    FOR r IN
      SELECT c.conname
      FROM pg_constraint c
      JOIN pg_class t ON t.oid = c.conrelid
      JOIN pg_namespace n ON n.oid = t.relnamespace
      WHERE n.nspname = 'public'
        AND t.relname = 'exam_attempt_audit_logs'
        AND c.contype = 'c'
        AND pg_get_constraintdef(c.oid) ILIKE '%event_type%'
    LOOP
      EXECUTE format('ALTER TABLE public.exam_attempt_audit_logs DROP CONSTRAINT IF EXISTS %I', r.conname);
    END LOOP;

    ALTER TABLE public.exam_attempt_audit_logs
      ADD CONSTRAINT exam_attempt_audit_logs_event_type_check
      CHECK (event_type IN (
        'started',
        'paused',
        'camera_violation',
        'phone_detected',
        'multiple_people_detected',
        'face_not_detected',
        'multiple_voices_detected',
        'warning_limit_reached',
        'technical_failure',
        'heartbeat_expired',
        'kept_paused',
        'resume_approved',
        'resume_rejected',
        'resumed_by_student',
        'cancelled_zeroed',
        'submitted'
      ));
  END IF;
END $$;

-- -----------------------------------------------------------------------------
-- 2. STRICT IMMUTABILITY & RLS HARDENING ON VIOLATIONS AND ATTEMPTS
-- -----------------------------------------------------------------------------
-- Ensure clients (students, teachers) can NEVER delete violation rows via Data API
REVOKE DELETE ON public.exam_violations FROM anon, authenticated;
REVOKE UPDATE, DELETE ON public.exam_attempt_audit_logs FROM anon, authenticated;

-- Students can ONLY read their own violations; teachers can ONLY read violations of their own courses; admins see all
DROP POLICY IF EXISTS "exam_violations_select_policy" ON public.exam_violations;
CREATE POLICY "exam_violations_select_policy" ON public.exam_violations
  FOR SELECT TO authenticated
  USING (
    student_id = (SELECT auth.uid())
    OR (SELECT private.is_admin())
    OR EXISTS (
      SELECT 1
      FROM public.exam_attempts ea
      JOIN public.exams e ON e.id = ea.exam_id
      WHERE ea.id = exam_violations.attempt_id
        AND (SELECT private.is_course_teacher(e.course_id))
    )
  );

-- Students can only insert violations for their own active attempt
DROP POLICY IF EXISTS "exam_violations_insert_student_or_teacher" ON public.exam_violations;
CREATE POLICY "exam_violations_insert_student_or_teacher" ON public.exam_violations
  FOR INSERT TO authenticated
  WITH CHECK (
    (
      student_id = (SELECT auth.uid())
      AND EXISTS (
        SELECT 1
        FROM public.exam_attempts ea
        WHERE ea.id = exam_violations.attempt_id
          AND ea.student_id = (SELECT auth.uid())
      )
    )
    OR (SELECT private.is_admin())
  );

-- Students can NEVER update exam_violations; only the authorized course teacher or admin may update review metadata
DROP POLICY IF EXISTS "exam_violations_update_teacher" ON public.exam_violations;
CREATE POLICY "exam_violations_update_teacher" ON public.exam_violations
  FOR UPDATE TO authenticated
  USING (
    (SELECT private.is_admin())
    OR EXISTS (
      SELECT 1
      FROM public.exam_attempts ea
      JOIN public.exams e ON e.id = ea.exam_id
      WHERE ea.id = exam_violations.attempt_id
        AND (SELECT private.is_course_teacher(e.course_id))
    )
  )
  WITH CHECK (
    (SELECT private.is_admin())
    OR EXISTS (
      SELECT 1
      FROM public.exam_attempts ea
      JOIN public.exams e ON e.id = ea.exam_id
      WHERE ea.id = exam_violations.attempt_id
        AND (SELECT private.is_course_teacher(e.course_id))
    )
  );

-- Harden protective trigger on exam_attempts so students cannot tamper with warning_count, pause state, or authorization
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
    RAISE EXCEPTION 'Forbidden: paused exams require instructor authorization before resuming.';
  END IF;

  IF new.status IS DISTINCT FROM old.status THEN
    RAISE EXCEPTION 'Forbidden: students cannot directly modify examination attempt status.';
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

  IF new.expires_at > old.expires_at THEN
    RAISE EXCEPTION 'Forbidden: students cannot extend exam expiration timestamps.';
  END IF;

  IF old.remaining_seconds IS NOT NULL
     AND (new.remaining_seconds IS NULL OR new.remaining_seconds > old.remaining_seconds) THEN
    RAISE EXCEPTION 'Forbidden: students cannot increase remaining exam time.';
  END IF;

  IF new.violations_count < old.violations_count OR new.warning_count < old.warning_count THEN
    RAISE EXCEPTION 'Forbidden: students cannot decrement proctoring violation or warning counts.';
  END IF;

  RETURN new;
END;
$$;

REVOKE ALL ON FUNCTION private.protect_exam_attempt_integrity_columns() FROM PUBLIC, anon, authenticated;

-- -----------------------------------------------------------------------------
-- 3. SERVER-SIDE DEDUPLICATION & RICH SINGLE-DISPATCH TEACHER NOTIFICATION
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION private.guard_exam_violation_dedup()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_window interval;
  v_existing_id uuid;
BEGIN
  -- Always allow WARNING_LIMIT_REACHED to record immediately alongside the 5th warning
  IF upper(new.violation_type) = 'WARNING_LIMIT_REACHED' THEN
    SELECT id INTO v_existing_id
    FROM public.exam_violations
    WHERE attempt_id = new.attempt_id
      AND upper(violation_type) = 'WARNING_LIMIT_REACHED'
      AND occurred_at > (timezone('utc', now()) - interval '10 seconds')
    LIMIT 1;
    IF v_existing_id IS NOT NULL THEN
      RETURN NULL;
    END IF;
    RETURN new;
  END IF;

  v_window := CASE
    WHEN upper(new.violation_type) IN (
      'PHONE_DETECTED',
      'MULTIPLE_PEOPLE_DETECTED',
      'FACE_NOT_DETECTED',
      'MULTIPLE_VOICES_DETECTED'
    ) THEN interval '10 seconds'
    WHEN new.triggered_pause THEN interval '6 seconds'
    ELSE interval '6 seconds'
  END;

  SELECT id INTO v_existing_id
  FROM public.exam_violations ev
  WHERE ev.attempt_id = new.attempt_id
    AND (
      lower(ev.violation_type) = lower(new.violation_type)
      OR (
        ev.triggered_pause = true
        AND new.triggered_pause = true
        AND upper(new.violation_type) <> 'WARNING_LIMIT_REACHED'
      )
    )
    AND ev.occurred_at >= (timezone('utc', now()) - v_window)
  ORDER BY ev.occurred_at DESC
  LIMIT 1;

  IF v_existing_id IS NOT NULL THEN
    IF new.detection_confidence IS NOT NULL THEN
      UPDATE public.exam_violations
      SET detection_confidence = greatest(coalesce(detection_confidence, 0), new.detection_confidence),
          detection_source = coalesce(new.detection_source, detection_source)
      WHERE id = v_existing_id;
    END IF;
    RETURN NULL;
  END IF;

  RETURN new;
END;
$$;

DROP TRIGGER IF EXISTS on_exam_violation_dedup ON public.exam_violations;
DROP TRIGGER IF EXISTS guard_phone_detection_dedup_trigger ON public.exam_violations;
DROP TRIGGER IF EXISTS guard_exam_violation_dedup_trigger ON public.exam_violations;

CREATE TRIGGER guard_exam_violation_dedup_trigger
  BEFORE INSERT ON public.exam_violations
  FOR EACH ROW EXECUTE FUNCTION private.guard_exam_violation_dedup();

CREATE OR REPLACE FUNCTION private.handle_exam_violation_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_exam_id uuid;
  v_exam_title text;
  v_max_warnings integer;
  v_course_id uuid;
  v_teacher_id uuid;
  v_is_paused boolean;
  v_attempt_status text;
  v_warning_count integer;
  v_prev_violations integer;
  v_student_name text;
  v_student_email text;
  v_upper_type text := upper(new.violation_type);
  v_display_severity text;
  v_incident_label text;
  v_status_label text;
  v_conf_label text;
  v_action_url text;
  v_title text;
  v_body text;
BEGIN
  PERFORM set_config('learnix.internal_exam_transition', 'true', true);

  SELECT
    e.id,
    e.title,
    CASE WHEN e.max_violations_allowed <= 0 OR e.max_violations_allowed = 3 THEN 5 ELSE e.max_violations_allowed END,
    e.course_id,
    c.teacher_id,
    ea.is_paused,
    ea.status::text,
    ea.violations_count,
    ea.warning_count
  INTO
    v_exam_id,
    v_exam_title,
    v_max_warnings,
    v_course_id,
    v_teacher_id,
    v_is_paused,
    v_attempt_status,
    v_prev_violations,
    v_warning_count
  FROM public.exam_attempts ea
  JOIN public.exams e ON e.id = ea.exam_id
  JOIN public.courses c ON c.id = e.course_id
  WHERE ea.id = new.attempt_id;

  SELECT coalesce(p.full_name, p.email, 'Student'), p.email
  INTO v_student_name, v_student_email
  FROM public.profiles p
  WHERE p.id = new.student_id;

  -- Increment warning_count ONLY for distinct non-pausing warning events
  IF NOT new.triggered_pause AND new.event_category = 'ORDINARY_WARNING' THEN
    v_warning_count := coalesce(v_warning_count, 0) + 1;
    UPDATE public.exam_attempts
    SET violations_count = coalesce(violations_count, 0) + 1,
        warning_count = v_warning_count
    WHERE id = new.attempt_id;
  ELSE
    UPDATE public.exam_attempts
    SET violations_count = coalesce(violations_count, 0) + 1
    WHERE id = new.attempt_id;
  END IF;

  v_display_severity := CASE
    WHEN new.triggered_pause OR v_upper_type IN (
      'PHONE_DETECTED',
      'MULTIPLE_PEOPLE_DETECTED',
      'FACE_NOT_DETECTED',
      'MULTIPLE_VOICES_DETECTED',
      'WARNING_LIMIT_REACHED'
    ) THEN 'CRITICAL'
    ELSE 'WARNING'
  END;

  v_incident_label := CASE v_upper_type
    WHEN 'PHONE_DETECTED' THEN 'A mobile phone was detected in the camera frame'
    WHEN 'MULTIPLE_PEOPLE_DETECTED' THEN 'More than one person was detected in the camera frame'
    WHEN 'FACE_NOT_DETECTED' THEN 'Student face remained absent beyond the grace period'
    WHEN 'MULTIPLE_VOICES_DETECTED' THEN 'Multiple human voices were detected'
    WHEN 'WARNING_LIMIT_REACHED' THEN 'Maximum warning limit (' || v_max_warnings || ') reached'
    WHEN 'SUSPICIOUS_BEHAVIOR' THEN 'Suspicious behavior warning'
    WHEN 'COPY_ATTEMPT' THEN 'Copy attempt blocked'
    WHEN 'PASTE_ATTEMPT' THEN 'Paste attempt blocked'
    WHEN 'CUT_ATTEMPT' THEN 'Cut attempt blocked'
    WHEN 'TAB_SWITCH' THEN 'Browser tab switch detected'
    WHEN 'WINDOW_BLUR' THEN 'Browser window lost focus'
    WHEN 'FULLSCREEN_EXIT' THEN 'Exited fullscreen examination mode'
    WHEN 'SCREEN_CAPTURE_ATTEMPT' THEN 'Screen capture shortcut detected'
    WHEN 'PRINT_ATTEMPT' THEN 'Print / save shortcut blocked'
    WHEN 'CAMERA_PERMISSION_REVOKED' THEN 'Technical failure: Camera permission revoked (not cheating)'
    WHEN 'CAMERA_DISCONNECTED' THEN 'Technical failure: Camera disconnected (not cheating)'
    WHEN 'CAMERA_STREAM_INTERRUPTED' THEN 'Technical failure: Camera stream interrupted (not cheating)'
    WHEN 'MICROPHONE_PERMISSION_REVOKED' THEN 'Technical failure: Microphone permission revoked (not cheating)'
    WHEN 'MICROPHONE_DISCONNECTED' THEN 'Technical failure: Microphone disconnected (not cheating)'
    ELSE initcap(replace(new.violation_type, '_', ' '))
  END;

  v_status_label := CASE
    WHEN new.triggered_pause OR v_is_paused THEN 'Paused — Instructor Authorization Required'
    ELSE 'Active (In Progress)'
  END;

  v_conf_label := CASE
    WHEN new.detection_confidence IS NOT NULL THEN
      ' • Confidence: ' || round(new.detection_confidence * 100, 1)::text || '%'
    ELSE ''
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
    v_student_name || ' (' || new.student_id::text || ') — ' || v_incident_label,
    jsonb_build_object(
      'attempt_id', new.attempt_id,
      'exam_id', v_exam_id,
      'violation_id', new.id,
      'violation_type', new.violation_type,
      'display_severity', v_display_severity,
      'event_category', new.event_category,
      'warning_count', v_warning_count,
      'previous_violations_count', coalesce(v_prev_violations, 0),
      'triggered_pause', new.triggered_pause,
      'detection_confidence', new.detection_confidence,
      'details', new.details
    )
  );

  IF v_teacher_id IS NOT NULL THEN
    v_action_url := '/teacher/exams?tab=monitoring&examId=' || v_exam_id::text ||
                    '&attemptId=' || new.attempt_id::text;

    v_title := CASE
      WHEN new.event_category = 'TECHNICAL_FAILURE' THEN
        '[TECHNICAL] Exam Paused — ' || coalesce(v_exam_title, 'Exam')
      WHEN new.triggered_pause THEN
        '[CRITICAL] Exam Paused (Authorization Required) — ' || coalesce(v_exam_title, 'Exam')
      ELSE
        '[WARNING ' || v_warning_count::text || '/' || v_max_warnings::text || '] Exam Alert — ' || coalesce(v_exam_title, 'Exam')
    END;

    v_body :=
      'Student: ' || v_student_name || ' (ID: ' || left(new.student_id::text, 8) || ') • ' ||
      'Exam: ' || coalesce(v_exam_title, 'Exam') || ' • ' ||
      'Attempt: ' || left(new.attempt_id::text, 8) || ' • ' ||
      'Event: ' || new.violation_type || ' (' || v_incident_label || ') • ' ||
      'Severity: ' || v_display_severity || v_conf_label || ' • ' ||
      'Warnings: ' || v_warning_count::text || '/' || v_max_warnings::text || ' • ' ||
      'Previous Violations: ' || coalesce(v_prev_violations, 0)::text || ' • ' ||
      'Status: ' || v_status_label || ' • ' ||
      'Time: ' || to_char(new.occurred_at AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS') || ' UTC';

    PERFORM private.dispatch_event_notification_internal(
      ARRAY[v_teacher_id],
      'security'::public.notification_type,
      v_title,
      v_body,
      v_course_id,
      v_action_url,
      jsonb_build_object(
        'student_id', new.student_id,
        'student_name', v_student_name,
        'exam_id', v_exam_id,
        'exam_title', v_exam_title,
        'attempt_id', new.attempt_id,
        'violation_id', new.id,
        'violation_type', new.violation_type,
        'incident_label', v_incident_label,
        'display_severity', v_display_severity,
        'event_category', new.event_category,
        'warning_count', v_warning_count,
        'max_warnings', v_max_warnings,
        'previous_violations_count', coalesce(v_prev_violations, 0),
        'exam_status', v_status_label,
        'triggered_pause', new.triggered_pause,
        'detection_confidence', new.detection_confidence,
        'occurred_at', new.occurred_at
      ),
      false,
      'individual'
    );
  END IF;

  RETURN new;
END;
$$;

DROP TRIGGER IF EXISTS on_exam_violation_logged ON public.exam_violations;
CREATE TRIGGER on_exam_violation_logged
  AFTER INSERT ON public.exam_violations
  FOR EACH ROW EXECUTE FUNCTION private.handle_exam_violation_insert();

-- -----------------------------------------------------------------------------
-- 4. SERVER-AUTHORITATIVE PROCTORING EVENT, PAUSE, TEACHER AUTHORIZE & RESUME RPCs
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION private.pause_exam_attempt_internal(
  p_attempt_id uuid,
  p_reason text,
  p_severity public.violation_severity DEFAULT 'critical',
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
  v_event_category text;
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

  IF v_attempt.status <> 'in_progress'::public.attempt_status THEN
    RETURN jsonb_build_object(
      'ok', true,
      'already_closed', true,
      'status', v_attempt.status,
      'is_paused', v_attempt.is_paused,
      'remaining_seconds', coalesce(v_attempt.remaining_seconds, 0)
    );
  END IF;

  IF v_attempt.is_paused AND v_attempt.resume_status IN ('pending', 'kept_paused') THEN
    RETURN jsonb_build_object(
      'ok', true,
      'already_paused', true,
      'status', 'in_progress',
      'is_paused', true,
      'resume_status', v_attempt.resume_status,
      'paused_reason', v_attempt.paused_reason,
      'remaining_seconds', coalesce(v_attempt.remaining_seconds, 0)
    );
  END IF;

  v_clean_reason := coalesce(nullif(trim(p_reason), ''), 'PROCTORING_VIOLATION');
  v_upper_reason := upper(v_clean_reason);

  IF v_upper_reason = 'WARNING_LIMIT_REACHED' THEN
    v_event_category := 'WARNING_LIMIT_STOP';
    v_audit_event_type := 'warning_limit_reached';
  ELSIF v_upper_reason IN ('PHONE_DETECTED', 'MULTIPLE_PEOPLE_DETECTED', 'FACE_NOT_DETECTED', 'MULTIPLE_VOICES_DETECTED') THEN
    v_event_category := 'CRITICAL_VIOLATION';
    v_audit_event_type := lower(v_upper_reason);
  ELSIF v_upper_reason LIKE 'CAMERA_%' OR v_upper_reason LIKE 'MICROPHONE_%' THEN
    v_event_category := 'TECHNICAL_FAILURE';
    v_audit_event_type := 'technical_failure';
  ELSE
    v_event_category := 'SESSION_EXIT_PAUSE';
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
  SET status = 'in_progress'::public.attempt_status,
      is_paused = true,
      paused_at = v_now,
      remaining_seconds = v_final_remaining,
      paused_reason = v_clean_reason,
      resume_status = 'pending',
      updated_at = v_now
  WHERE id = p_attempt_id;

  INSERT INTO public.exam_violations (
    attempt_id,
    student_id,
    violation_type,
    severity,
    event_category,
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
    v_event_category,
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
    'status', 'in_progress',
    'is_paused', true,
    'resume_status', 'pending',
    'paused_reason', v_clean_reason,
    'remaining_seconds', v_final_remaining
  );
END;
$$;

-- Upgrade teacher_authorize_exam_resume_internal to support 'approve_resume', 'keep_paused', and 'cancel_attempt'
-- while preserving all historical violations and warnings intact.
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

  IF p_decision NOT IN ('approve_resume', 'keep_paused', 'cancel_attempt') THEN
    RAISE EXCEPTION 'Invalid decision: expected approve_resume, keep_paused, or cancel_attempt.';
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
    RAISE EXCEPTION 'Forbidden: only the assigned course instructor or an administrator can authorize exam attempts.';
  END IF;

  v_actor_role := CASE WHEN (SELECT private.is_admin()) THEN 'admin' ELSE 'teacher' END;
  v_clean_notes := nullif(trim(coalesce(p_notes, '')), '');

  PERFORM set_config('learnix.internal_exam_transition', 'true', true);
  PERFORM set_config('learnix.internal_grading', 'true', true);

  IF p_decision = 'approve_resume' THEN
    IF v_attempt.status <> 'in_progress'::public.attempt_status THEN
      RAISE EXCEPTION 'Only active paused attempts can be authorized to resume.';
    END IF;

    UPDATE public.exam_attempts
    SET resume_status = 'approved',
        is_paused = true,
        resume_reviewed_by = v_caller,
        resume_reviewed_at = v_now,
        resume_review_notes = coalesce(v_clean_notes, 'Instructor authorized student to resume examination.'),
        updated_at = v_now
    WHERE id = p_attempt_id;

    -- Mark pending violations as reviewed without deleting or erasing any violation history
    UPDATE public.exam_violations
    SET review_status = 'DISMISSED',
        reviewed_by = v_caller,
        reviewed_at = v_now,
        review_notes = coalesce(v_clean_notes, 'Reviewed by instructor; student authorized to resume.')
    WHERE attempt_id = p_attempt_id
      AND review_status IN ('PENDING_REVIEW', 'pending', 'REVIEWED_KEPT_PAUSED');

    INSERT INTO public.exam_attempt_audit_logs (
      attempt_id, exam_id, course_id, student_id, actor_id, actor_role,
      event_type, reason, remaining_seconds, metadata
    )
    VALUES (
      p_attempt_id, v_exam.id, v_exam.course_id, v_attempt.student_id, v_caller, v_actor_role,
      'resume_approved',
      coalesce(v_clean_notes, 'Instructor authorized exam resumption'),
      v_attempt.remaining_seconds,
      jsonb_build_object('previous_paused_reason', v_attempt.paused_reason)
    );

    PERFORM private.dispatch_event_notification_internal(
      ARRAY[v_attempt.student_id],
      'exam'::public.notification_type,
      'Exam Resumption Authorized: ' || v_exam.title,
      'Your instructor authorized you to resume "' || v_exam.title || '". Return to the exam page to verify camera/microphone monitoring and continue from your saved progress.',
      v_exam.course_id,
      '/student/exams/' || v_exam.id::text,
      jsonb_build_object('exam_id', v_exam.id, 'attempt_id', p_attempt_id, 'decision', 'approve_resume'),
      false,
      'individual'
    );

    RETURN jsonb_build_object('ok', true, 'decision', 'approve_resume', 'resume_status', 'approved');

  ELSIF p_decision = 'keep_paused' THEN
    IF v_attempt.status <> 'in_progress'::public.attempt_status THEN
      RAISE EXCEPTION 'Only active paused attempts can be kept paused.';
    END IF;

    UPDATE public.exam_attempts
    SET resume_status = 'kept_paused',
        is_paused = true,
        resume_reviewed_by = v_caller,
        resume_reviewed_at = v_now,
        resume_review_notes = coalesce(v_clean_notes, 'Instructor reviewed violation details and kept examination paused.'),
        updated_at = v_now
    WHERE id = p_attempt_id;

    UPDATE public.exam_violations
    SET review_status = 'REVIEWED_KEPT_PAUSED',
        reviewed_by = v_caller,
        reviewed_at = v_now,
        review_notes = coalesce(v_clean_notes, 'Reviewed by instructor; exam kept paused.')
    WHERE attempt_id = p_attempt_id
      AND review_status IN ('PENDING_REVIEW', 'pending');

    INSERT INTO public.exam_attempt_audit_logs (
      attempt_id, exam_id, course_id, student_id, actor_id, actor_role,
      event_type, reason, remaining_seconds, metadata
    )
    VALUES (
      p_attempt_id, v_exam.id, v_exam.course_id, v_attempt.student_id, v_caller, v_actor_role,
      'kept_paused',
      coalesce(v_clean_notes, 'Instructor kept exam paused'),
      v_attempt.remaining_seconds,
      jsonb_build_object('paused_reason', v_attempt.paused_reason)
    );

    PERFORM private.dispatch_event_notification_internal(
      ARRAY[v_attempt.student_id],
      'exam'::public.notification_type,
      'Exam Remains Paused: ' || v_exam.title,
      'Your instructor reviewed your paused attempt on "' || v_exam.title || '" and kept the examination paused.' ||
      CASE WHEN v_clean_notes IS NOT NULL THEN ' Note: ' || v_clean_notes ELSE ' Please message your instructor for guidance.' END,
      v_exam.course_id,
      '/student/exams/' || v_exam.id::text,
      jsonb_build_object('exam_id', v_exam.id, 'attempt_id', p_attempt_id, 'decision', 'keep_paused'),
      false,
      'individual'
    );

    RETURN jsonb_build_object('ok', true, 'decision', 'keep_paused', 'resume_status', 'kept_paused');

  ELSE
    -- cancel_attempt (explicit termination & zeroing when chosen by instructor)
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
        teacher_feedback = coalesce(v_clean_notes, 'Attempt terminated by instructor following proctoring review.'),
        updated_at = v_now
    WHERE attempt_id = p_attempt_id;

    INSERT INTO public.results (
      attempt_id, exam_id, course_id, student_id, total_points, earned_points,
      score_percent, passed, feedback, graded_by, graded_at, is_published
    )
    VALUES (
      p_attempt_id, v_exam.id, v_exam.course_id, v_attempt.student_id,
      v_exam.total_points, 0, 0, false,
      coalesce(v_clean_notes, 'Attempt terminated by instructor following proctoring review.'),
      v_caller, v_now, true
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
      AND review_status IN ('PENDING_REVIEW', 'pending', 'REVIEWED_KEPT_PAUSED');

    INSERT INTO public.exam_attempt_audit_logs (
      attempt_id, exam_id, course_id, student_id, actor_id, actor_role,
      event_type, reason, remaining_seconds, metadata
    )
    VALUES (
      p_attempt_id, v_exam.id, v_exam.course_id, v_attempt.student_id, v_caller, v_actor_role,
      'cancelled_zeroed',
      coalesce(v_clean_notes, 'Attempt terminated and zeroed'),
      0,
      jsonb_build_object('previous_paused_reason', v_attempt.paused_reason)
    );

    RETURN jsonb_build_object('ok', true, 'decision', 'cancel_attempt', 'resume_status', 'rejected');
  END IF;
END;
$$;

-- Upgrade student_confirm_exam_resumed_internal to preserve EXACT remaining_seconds (no artificial 30s bump)
-- and prevent duplicate resume operations via FOR UPDATE + resume_status='approved' check.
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

  -- Idempotent guard against duplicate concurrent resume requests
  IF v_attempt.status = 'in_progress'::public.attempt_status
     AND v_attempt.is_paused = false
     AND v_attempt.resume_status = 'none' THEN
    v_remaining := greatest(1, floor(extract(epoch FROM (v_attempt.expires_at - v_now)))::integer);
    RETURN jsonb_build_object(
      'ok', true,
      'already_resumed', true,
      'expires_at', v_attempt.expires_at,
      'remaining_seconds', v_remaining
    );
  END IF;

  IF v_attempt.status <> 'in_progress'::public.attempt_status THEN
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

  -- Preserve the exact remaining seconds saved when the attempt was paused
  v_remaining := greatest(
    1,
    coalesce(
      v_attempt.remaining_seconds,
      greatest(1, floor(extract(epoch FROM (v_attempt.expires_at - v_now)))::integer)
    )
  );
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
      camera_consent_granted = true,
      updated_at = v_now
  WHERE id = p_attempt_id;

  INSERT INTO public.exam_attempt_audit_logs (
    attempt_id, exam_id, course_id, student_id, actor_id, actor_role,
    event_type, reason, remaining_seconds, metadata
  )
  VALUES (
    p_attempt_id, v_exam.id, v_exam.course_id, v_attempt.student_id, v_caller, 'student',
    'resumed_by_student',
    'Student re-verified required camera & microphone monitoring and resumed examination',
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
