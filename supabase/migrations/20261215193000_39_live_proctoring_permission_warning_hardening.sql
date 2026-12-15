-- =============================================================================
-- Migration 39: Live Proctoring Permission & Warning Hardening
-- Apply only after reviewing and testing against a staging database.
-- Does not delete attempts, answers, violations, or notifications.
-- =============================================================================

-- 1. Runtime metadata missing from the live schema.
ALTER TABLE public.exams
  ADD COLUMN IF NOT EXISTS voice_monitoring_enabled boolean NOT NULL DEFAULT true;

ALTER TABLE public.exam_attempts
  ADD COLUMN IF NOT EXISTS warning_count integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS microphone_consent_granted boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS microphone_verified_at timestamptz;

ALTER TABLE public.exam_violations
  ADD COLUMN IF NOT EXISTS event_category text NOT NULL DEFAULT 'ORDINARY_WARNING';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint c
    JOIN pg_class t ON t.oid = c.conrelid
    JOIN pg_namespace n ON n.oid = t.relnamespace
    WHERE n.nspname = 'public'
      AND t.relname = 'exam_attempts'
      AND c.conname = 'exam_attempts_warning_count_nonnegative_check'
  ) THEN
    ALTER TABLE public.exam_attempts
      ADD CONSTRAINT exam_attempts_warning_count_nonnegative_check
      CHECK (warning_count >= 0);
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint c
    JOIN pg_class t ON t.oid = c.conrelid
    JOIN pg_namespace n ON n.oid = t.relnamespace
    WHERE n.nspname = 'public'
      AND t.relname = 'exam_violations'
      AND c.conname = 'exam_violations_event_category_check'
  ) THEN
    ALTER TABLE public.exam_violations
      ADD CONSTRAINT exam_violations_event_category_check
      CHECK (event_category IN (
        'ORDINARY_WARNING',
        'CRITICAL_VIOLATION',
        'WARNING_LIMIT_STOP',
        'TECHNICAL_FAILURE',
        'SESSION_EXIT_PAUSE'
      ));
  END IF;
END;
$$;

-- Students cannot change the server-maintained warning counter through the Data API.
CREATE OR REPLACE FUNCTION private.guard_exam_attempt_warning_count()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF current_setting('learnix.internal_exam_transition', true) = 'true' THEN
    RETURN new;
  END IF;

  IF TG_OP = 'INSERT' AND coalesce(new.warning_count, 0) <> 0 THEN
    RAISE EXCEPTION 'warning_count is maintained by the trusted proctoring service.';
  END IF;

  IF TG_OP = 'UPDATE' AND new.warning_count IS DISTINCT FROM old.warning_count THEN
    RAISE EXCEPTION 'warning_count is maintained by the trusted proctoring service.';
  END IF;

  RETURN new;
END;
$$;

DROP TRIGGER IF EXISTS exam_attempt_warning_count_insert_guard ON public.exam_attempts;
CREATE TRIGGER exam_attempt_warning_count_insert_guard
  BEFORE INSERT ON public.exam_attempts
  FOR EACH ROW EXECUTE FUNCTION private.guard_exam_attempt_warning_count();

DROP TRIGGER IF EXISTS exam_attempt_warning_count_update_guard ON public.exam_attempts;
CREATE TRIGGER exam_attempt_warning_count_update_guard
  BEFORE UPDATE OF warning_count ON public.exam_attempts
  FOR EACH ROW EXECUTE FUNCTION private.guard_exam_attempt_warning_count();

REVOKE ALL ON FUNCTION private.guard_exam_attempt_warning_count()
  FROM PUBLIC, anon, authenticated, service_role;

-- Backfill the active warning cycle for in-progress attempts only.
-- Historical violation rows and attempt state are left unchanged.
DO $$
BEGIN
  PERFORM set_config('learnix.internal_exam_transition', 'true', true);

  WITH active_attempts AS (
    SELECT
      ea.id,
      coalesce(
        max(a.created_at) FILTER (WHERE a.event_type = 'resume_approved'),
        '-infinity'::timestamptz
      ) AS cycle_started_at
    FROM public.exam_attempts ea
    LEFT JOIN public.exam_attempt_audit_logs a ON a.attempt_id = ea.id
    WHERE ea.status = 'in_progress'::public.attempt_status
    GROUP BY ea.id
  ),
  warnings AS (
    SELECT
      ev.id,
      ev.attempt_id,
      ev.occurred_at,
      upper(ev.violation_type) AS event_type,
      coalesce(ev.details->>'subtype', ev.details->>'behaviorSubtype', '') AS subtype
    FROM public.exam_violations ev
    JOIN active_attempts aa ON aa.id = ev.attempt_id
    WHERE ev.occurred_at > aa.cycle_started_at
      AND NOT coalesce(ev.triggered_pause, false)
      AND upper(ev.violation_type) IN (
        'SUSPICIOUS_BEHAVIOR',
        'COPY_ATTEMPT',
        'PASTE_ATTEMPT',
        'CUT_ATTEMPT',
        'TAB_SWITCH',
        'WINDOW_BLUR',
        'WINDOW_FOCUS_LOST',
        'FULLSCREEN_EXIT',
        'SCREEN_CAPTURE_ATTEMPT',
        'PRINT_ATTEMPT'
      )
  ),
  counted_warnings AS (
    SELECT w.attempt_id, count(*)::integer AS warning_count
    FROM warnings w
    WHERE NOT EXISTS (
      SELECT 1
      FROM warnings prior
      WHERE prior.attempt_id = w.attempt_id
        AND prior.event_type = w.event_type
        AND (prior.occurred_at, prior.id) < (w.occurred_at, w.id)
        AND prior.occurred_at >= w.occurred_at -
          CASE WHEN w.event_type = 'SUSPICIOUS_BEHAVIOR'
            THEN interval '16 seconds'
            ELSE interval '6 seconds'
          END
        AND (
          w.event_type <> 'SUSPICIOUS_BEHAVIOR'
          OR prior.subtype = w.subtype
        )
    )
    GROUP BY w.attempt_id
  )
  UPDATE public.exam_attempts ea
  SET warning_count = coalesce(cw.warning_count, 0)
  FROM active_attempts aa
  LEFT JOIN counted_warnings cw ON cw.attempt_id = aa.id
  WHERE ea.id = aa.id
    AND ea.status = 'in_progress'::public.attempt_status;
END;
$$;

-- 2. Server-side deduplication for repeat frames from the same incident.
CREATE OR REPLACE FUNCTION private.guard_exam_violation_dedup()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_type text := upper(coalesce(new.violation_type, ''));
  v_window interval;
  v_existing_id uuid;
BEGIN
  IF v_type = 'WARNING_LIMIT_REACHED' THEN
    v_window := interval '10 seconds';
  ELSIF v_type IN (
    'PHONE_DETECTED',
    'MULTIPLE_PEOPLE_DETECTED',
    'FACE_NOT_DETECTED',
    'MULTIPLE_VOICES_DETECTED'
  ) THEN
    v_window := interval '12 seconds';
  ELSIF v_type = 'SUSPICIOUS_BEHAVIOR' THEN
    v_window := interval '16 seconds';
  ELSE
    v_window := interval '6 seconds';
  END IF;

  SELECT ev.id
  INTO v_existing_id
  FROM public.exam_violations ev
  WHERE ev.attempt_id = new.attempt_id
    AND upper(ev.violation_type) = v_type
    AND ev.occurred_at >= now() - v_window
    AND (
      v_type <> 'SUSPICIOUS_BEHAVIOR'
      OR coalesce(ev.details->>'subtype', ev.details->>'behaviorSubtype', '') =
         coalesce(new.details->>'subtype', new.details->>'behaviorSubtype', '')
    )
  ORDER BY ev.occurred_at DESC
  LIMIT 1;

  IF v_existing_id IS NOT NULL THEN
    IF new.detection_confidence IS NOT NULL THEN
      UPDATE public.exam_violations
      SET detection_confidence =
            greatest(coalesce(detection_confidence, 0), new.detection_confidence),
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

REVOKE ALL ON FUNCTION private.guard_exam_violation_dedup()
  FROM PUBLIC, anon, authenticated, service_role;

-- 3. Replace authenticated-user RPC paths with service-role-only entry points.
-- The server actions authenticate the user, pass their ID, and the internal
-- functions re-check attempt ownership / teacher-course authorization.
REVOKE INSERT ON TABLE public.exam_violations FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION private.record_exam_proctoring_event_internal(
  uuid, text, text, boolean, integer, numeric, text, jsonb
) FROM PUBLIC, anon, authenticated, service_role;

REVOKE ALL ON FUNCTION public.record_exam_proctoring_event(
  uuid, text, text, boolean, integer, numeric, text, jsonb
) FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.record_exam_proctoring_event_trusted(
  p_actor_id uuid,
  p_attempt_id uuid,
  p_violation_type text,
  p_remaining_seconds integer DEFAULT NULL,
  p_confidence numeric DEFAULT NULL,
  p_detection_source text DEFAULT NULL,
  p_details jsonb DEFAULT '{}'::jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_type text := upper(trim(coalesce(p_violation_type, '')));
  v_severity public.violation_severity;
  v_attempt public.exam_attempts;
  v_exam public.exams;
  v_window interval;
  v_existing_id uuid;
  v_warning_before integer;
  v_warning_after integer;
  v_warning_count integer;
  v_max_warnings integer;
  v_remaining integer;
  v_result jsonb;
  v_details jsonb;
BEGIN
  IF p_actor_id IS NULL THEN
    RAISE EXCEPTION 'Authenticated student identity is required.';
  END IF;

  IF v_type NOT IN (
    'PHONE_DETECTED',
    'MULTIPLE_PEOPLE_DETECTED',
    'FACE_NOT_DETECTED',
    'MULTIPLE_VOICES_DETECTED',
    'SUSPICIOUS_BEHAVIOR',
    'COPY_ATTEMPT',
    'PASTE_ATTEMPT',
    'CUT_ATTEMPT',
    'TAB_SWITCH',
    'WINDOW_BLUR',
    'WINDOW_FOCUS_LOST',
    'FULLSCREEN_EXIT',
    'SCREEN_CAPTURE_ATTEMPT',
    'PRINT_ATTEMPT',
    'CAMERA_PERMISSION_REVOKED',
    'CAMERA_DISCONNECTED',
    'CAMERA_STREAM_INTERRUPTED',
    'MICROPHONE_PERMISSION_REVOKED',
    'MICROPHONE_DISCONNECTED',
    'PAGE_EXIT',
    'NAVIGATION_EXIT',
    'BROWSER_BACK_NAVIGATION',
    'SESSION_INTERRUPTED'
  ) THEN
    RAISE EXCEPTION 'Unsupported proctoring event type.';
  END IF;

  PERFORM set_config('request.jwt.claim.sub', p_actor_id::text, true);

  SELECT *
  INTO v_attempt
  FROM public.exam_attempts
  WHERE id = p_attempt_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Exam attempt not found.';
  END IF;

  IF v_attempt.student_id <> p_actor_id THEN
    RAISE EXCEPTION 'Forbidden: only the student owning this attempt may report proctoring events.';
  END IF;

  IF v_attempt.status <> 'in_progress'::public.attempt_status OR v_attempt.is_paused THEN
    RETURN jsonb_build_object(
      'ok', true,
      'already_closed', true,
      'recorded', false,
      'deduplicated', true,
      'paused', coalesce(v_attempt.is_paused, false),
      'paused_reason', v_attempt.paused_reason,
      'remaining_seconds', coalesce(v_attempt.remaining_seconds, 0),
      'warning_count', coalesce(v_attempt.warning_count, 0)
    );
  END IF;

  SELECT *
  INTO v_exam
  FROM public.exams
  WHERE id = v_attempt.exam_id;

  v_max_warnings := CASE
    WHEN v_exam.max_violations_allowed IS NULL
      OR v_exam.max_violations_allowed <= 0
      OR v_exam.max_violations_allowed = 3 THEN 5
    ELSE least(25, greatest(1, v_exam.max_violations_allowed))
  END;

  v_warning_before := coalesce(v_attempt.warning_count, 0);
  v_window := CASE
    WHEN v_type IN (
      'PHONE_DETECTED',
      'MULTIPLE_PEOPLE_DETECTED',
      'FACE_NOT_DETECTED',
      'MULTIPLE_VOICES_DETECTED'
    ) THEN interval '12 seconds'
    WHEN v_type = 'SUSPICIOUS_BEHAVIOR' THEN interval '16 seconds'
    ELSE interval '6 seconds'
  END;

  SELECT ev.id
  INTO v_existing_id
  FROM public.exam_violations ev
  WHERE ev.attempt_id = p_attempt_id
    AND upper(ev.violation_type) = v_type
    AND ev.occurred_at >= now() - v_window
    AND (
      v_type <> 'SUSPICIOUS_BEHAVIOR'
      OR coalesce(ev.details->>'subtype', ev.details->>'behaviorSubtype', '') =
         coalesce(
           CASE
             WHEN jsonb_typeof(p_details) = 'object' THEN p_details->>'subtype'
             ELSE NULL
           END,
           CASE
             WHEN jsonb_typeof(p_details) = 'object' THEN p_details->>'behaviorSubtype'
             ELSE NULL
           END,
           ''
         )
    )
  ORDER BY ev.occurred_at DESC
  LIMIT 1;

  IF v_existing_id IS NOT NULL THEN
    RETURN jsonb_build_object(
      'ok', true,
      'recorded', false,
      'deduplicated', true,
      'paused', false,
      'paused_reason', null,
      'remaining_seconds', coalesce(v_attempt.remaining_seconds, 0),
      'warning_count', v_warning_before
    );
  END IF;

  IF v_type IN (
    'PHONE_DETECTED',
    'MULTIPLE_PEOPLE_DETECTED',
    'FACE_NOT_DETECTED',
    'MULTIPLE_VOICES_DETECTED'
  ) THEN
    v_severity := 'critical'::public.violation_severity;
  ELSIF v_type IN (
    'CAMERA_PERMISSION_REVOKED',
    'CAMERA_DISCONNECTED',
    'CAMERA_STREAM_INTERRUPTED',
    'MICROPHONE_PERMISSION_REVOKED',
    'MICROPHONE_DISCONNECTED',
    'PAGE_EXIT',
    'NAVIGATION_EXIT',
    'BROWSER_BACK_NAVIGATION',
    'SESSION_INTERRUPTED'
  ) THEN
    v_severity := 'high'::public.violation_severity;
  ELSE
    v_severity := 'medium'::public.violation_severity;
  END IF;

  v_details := CASE
    WHEN jsonb_typeof(p_details) = 'object' THEN p_details
    ELSE '{}'::jsonb
  END;
  v_details := (v_details - ARRAY[
    'triggered_pause',
    'triggeredPause',
    'event_category',
    'eventCategory',
    'warning_count',
    'warningCount',
    'confirmed',
    'is_confirmed',
    'review_status'
  ]) || jsonb_build_object('maxWarnings', v_max_warnings);

  PERFORM set_config('learnix.internal_exam_transition', 'true', true);
  v_result := private.record_exam_proctoring_event_internal(
    p_attempt_id,
    v_type,
    v_severity::text,
    false,
    p_remaining_seconds,
    p_confidence,
    p_detection_source,
    v_details
  );

  IF coalesce((v_result->>'already_closed')::boolean, false)
     OR coalesce((v_result->>'recorded')::boolean, false) = false
     OR coalesce((v_result->>'deduplicated')::boolean, false) THEN
    RETURN v_result;
  END IF;

  IF v_type IN (
    'PHONE_DETECTED',
    'MULTIPLE_PEOPLE_DETECTED',
    'FACE_NOT_DETECTED',
    'MULTIPLE_VOICES_DETECTED',
    'CAMERA_PERMISSION_REVOKED',
    'CAMERA_DISCONNECTED',
    'CAMERA_STREAM_INTERRUPTED',
    'MICROPHONE_PERMISSION_REVOKED',
    'MICROPHONE_DISCONNECTED',
    'PAGE_EXIT',
    'NAVIGATION_EXIT',
    'BROWSER_BACK_NAVIGATION',
    'SESSION_INTERRUPTED'
  ) THEN
    RETURN v_result;
  END IF;

  IF coalesce((v_result->>'paused')::boolean, false) THEN
    RETURN v_result;
  END IF;

  SELECT coalesce(warning_count, 0), remaining_seconds
  INTO v_warning_after, v_remaining
  FROM public.exam_attempts
  WHERE id = p_attempt_id;

  v_warning_count := greatest(coalesce(v_warning_after, 0), v_warning_before + 1);
  UPDATE public.exam_attempts
  SET warning_count = v_warning_count,
      updated_at = timezone('utc', now())
  WHERE id = p_attempt_id;

  IF v_warning_count >= v_max_warnings THEN
    PERFORM public.pause_exam_attempt(
      p_attempt_id,
      'WARNING_LIMIT_REACHED',
      'critical'::public.violation_severity,
      coalesce(v_remaining, p_remaining_seconds),
      jsonb_build_object(
        'description', 'Maximum warning limit (' || v_max_warnings || ') reached.',
        'triggeringWarningType', v_type,
        'warningCount', v_warning_count,
        'maxWarnings', v_max_warnings
      ),
      NULL,
      'server:warning_threshold_enforcer'
    );

    RETURN jsonb_build_object(
      'ok', true,
      'recorded', true,
      'deduplicated', false,
      'paused', true,
      'paused_reason', 'WARNING_LIMIT_REACHED',
      'remaining_seconds', coalesce(v_remaining, 0),
      'warning_count', v_warning_count
    );
  END IF;

  RETURN jsonb_set(v_result, '{warning_count}', to_jsonb(v_warning_count), true);
END;
$$;

REVOKE ALL ON FUNCTION public.record_exam_proctoring_event_trusted(
  uuid, uuid, text, integer, numeric, text, jsonb
) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_exam_proctoring_event_trusted(
  uuid, uuid, text, integer, numeric, text, jsonb
) TO service_role;

-- Only the trusted recorder may pause attempts based on violation events.
REVOKE ALL ON FUNCTION public.pause_exam_attempt(
  uuid, text, public.violation_severity, integer, jsonb, numeric, text
) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.pause_exam_attempt_internal(
  uuid, text, public.violation_severity, integer, jsonb, numeric, text
) FROM PUBLIC, anon, authenticated, service_role;

-- 4. Teacher resume decisions also run only through a trusted server action.
REVOKE ALL ON FUNCTION private.teacher_authorize_exam_resume_internal(uuid, text, text)
  FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.teacher_authorize_exam_resume(uuid, text, text)
  FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.teacher_authorize_exam_resume_trusted(
  p_actor_id uuid,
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
  v_attempt public.exam_attempts;
  v_exam public.exams;
BEGIN
  IF p_actor_id IS NULL THEN
    RAISE EXCEPTION 'Authenticated teacher identity is required.';
  END IF;

  PERFORM set_config('request.jwt.claim.sub', p_actor_id::text, true);

  IF p_decision IN ('approve_resume', 'keep_paused') THEN
    SELECT *
    INTO v_attempt
    FROM public.exam_attempts
    WHERE id = p_attempt_id
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Exam attempt not found or unavailable.';
    END IF;

    SELECT *
    INTO v_exam
    FROM public.exams
    WHERE id = v_attempt.exam_id;

    IF NOT ((SELECT private.is_admin()) OR (SELECT private.is_course_teacher(v_exam.course_id))) THEN
      RAISE EXCEPTION 'Forbidden: only the assigned course teacher or an administrator can decide exam resumption.';
    END IF;

    IF v_attempt.is_paused IS DISTINCT FROM true
       OR v_attempt.resume_status IS DISTINCT FROM 'pending'
       OR v_attempt.status IS DISTINCT FROM 'in_progress'::public.attempt_status THEN
      RAISE EXCEPTION 'Only a paused active attempt awaiting instructor review can be decided.';
    END IF;
  END IF;

  RETURN private.teacher_authorize_exam_resume_internal(
    p_attempt_id,
    p_decision,
    p_notes
  );
END;
$$;

REVOKE ALL ON FUNCTION public.teacher_authorize_exam_resume_trusted(uuid, uuid, text, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.teacher_authorize_exam_resume_trusted(uuid, uuid, text, text)
  TO service_role;
