-- Keep paused attempts active so instructors can approve camera re-verification.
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
    IF coalesce(current_setting('learnix.internal_exam_transition', true), '') = 'true'
       AND old.status = 'in_progress'::public.attempt_status
       AND new.is_paused = true
       AND new.resume_status = 'pending'
       AND new.status IN (
         'camera_violation'::public.attempt_status,
         'flagged'::public.attempt_status
       ) THEN
      new.status := old.status;
    END IF;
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

UPDATE public.exam_attempts
SET status = 'in_progress'::public.attempt_status
WHERE status IN (
    'camera_violation'::public.attempt_status,
    'flagged'::public.attempt_status
  )
  AND is_paused = true
  AND resume_status IN ('pending', 'approved');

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

  IF v_attempt.status <> 'in_progress'::public.attempt_status
     AND v_attempt.status NOT IN (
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
      'status', 'in_progress',
      'is_paused', true,
      'resume_status', v_attempt.resume_status,
      'paused_reason', v_attempt.paused_reason,
      'camera_status', v_attempt.camera_status,
      'remaining_seconds', coalesce(v_attempt.remaining_seconds, 0)
    );
  END IF;

  v_clean_reason := coalesce(nullif(trim(p_reason), ''), 'CAMERA_STREAM_INTERRUPTED');

  IF upper(v_clean_reason) = 'PHONE_DETECTED' THEN
    v_target_camera_status := 'phone_detected';
    v_audit_event_type := 'phone_detected';
  ELSIF upper(v_clean_reason) IN ('CAMERA_DISABLED') THEN
    v_target_camera_status := 'camera_disabled';
    v_audit_event_type := 'camera_violation';
  ELSIF upper(v_clean_reason) IN ('CAMERA_DISCONNECTED') THEN
    v_target_camera_status := 'camera_disconnected';
    v_audit_event_type := 'camera_violation';
  ELSIF upper(v_clean_reason) IN ('CAMERA_PERMISSION_REVOKED', 'CAMERA_PERMISSION_DENIED') THEN
    v_target_camera_status := 'camera_permission_revoked';
    v_audit_event_type := 'camera_violation';
  ELSE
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
  SET status = 'in_progress'::public.attempt_status,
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
    'status', 'in_progress',
    'is_paused', true,
    'resume_status', 'pending',
    'paused_reason', v_clean_reason,
    'camera_status', v_target_camera_status,
    'remaining_seconds', v_final_remaining
  );
END;
$$;

DROP POLICY IF EXISTS "exam_attempts_update_teacher" ON public.exam_attempts;

CREATE POLICY "exam_attempts_update_teacher"
ON public.exam_attempts
FOR UPDATE
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.exams e
    JOIN public.courses c ON c.id = e.course_id
    WHERE e.id = exam_attempts.exam_id
      AND c.teacher_id = (SELECT auth.uid())
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.exams e
    JOIN public.courses c ON c.id = e.course_id
    WHERE e.id = exam_attempts.exam_id
      AND c.teacher_id = (SELECT auth.uid())
  )
);
