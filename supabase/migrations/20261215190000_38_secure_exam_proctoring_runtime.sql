-- =============================================================================
-- Migration 38: Secure Exam Proctoring Runtime
-- Additive hardening for Migration 37.
-- No attempts, answers, violations, or notifications are deleted.
-- =============================================================================

-- 1. Violation writes must use the trusted server RPC.
REVOKE INSERT ON TABLE public.exam_violations FROM PUBLIC, anon, authenticated;
DROP POLICY IF EXISTS "exam_violations_insert_student_or_teacher" ON public.exam_violations;

-- 2. Trusted violation recorder used by server actions.
CREATE OR REPLACE FUNCTION private.record_exam_proctoring_event_internal(
  p_attempt_id uuid,
  p_violation_type text,
  p_severity text DEFAULT 'medium',
  p_trigger_pause boolean DEFAULT false,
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
  v_caller uuid := (SELECT auth.uid());
  v_attempt public.exam_attempts;
  v_exam public.exams;
  v_upper text := upper(trim(coalesce(p_violation_type, '')));
  v_severity public.violation_severity;
  v_server_pause boolean;
  v_remaining integer;
  v_warning_count integer;
  v_max_warnings integer;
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
    RAISE EXCEPTION 'Forbidden: only the student owning this attempt may report proctoring events.';
  END IF;

  IF v_attempt.status <> 'in_progress'::public.attempt_status
     OR v_attempt.is_paused THEN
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

  IF v_upper NOT IN (
    'PHONE_DETECTED',
    'MULTIPLE_PEOPLE_DETECTED',
    'FACE_NOT_DETECTED',
    'MULTIPLE_VOICES_DETECTED',
    'WARNING_LIMIT_REACHED',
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

  BEGIN
    v_severity := lower(trim(coalesce(p_severity, 'medium')))::public.violation_severity;
  EXCEPTION WHEN others THEN
    RAISE EXCEPTION 'Invalid violation severity.';
  END;

  SELECT * INTO v_exam
  FROM public.exams
  WHERE id = v_attempt.exam_id;

  v_remaining := CASE
    WHEN p_remaining_seconds IS NOT NULL AND p_remaining_seconds >= 0 THEN
      greatest(0, p_remaining_seconds)
    ELSE
      greatest(
        0,
        floor(extract(epoch FROM (v_attempt.expires_at - timezone('utc', now()))))::integer
      )
  END;

  v_max_warnings := CASE
    WHEN v_exam.max_violations_allowed IS NULL
      OR v_exam.max_violations_allowed <= 0
      OR v_exam.max_violations_allowed = 3 THEN 5
    ELSE least(25, greatest(1, v_exam.max_violations_allowed))
  END;

  v_server_pause :=
    coalesce(p_trigger_pause, false)
    OR v_upper IN (
      'WARNING_LIMIT_REACHED',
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
    );

  PERFORM set_config('learnix.internal_exam_transition', 'true', true);

  IF v_server_pause THEN
    PERFORM public.pause_exam_attempt(
      p_attempt_id,
      v_upper,
      CASE WHEN v_upper LIKE 'CAMERA_%' OR v_upper LIKE 'MICROPHONE_%' THEN 'high'::public.violation_severity
           ELSE CASE WHEN v_severity = 'critical' THEN 'critical'::public.violation_severity
                     ELSE 'high'::public.violation_severity END
      END,
      v_remaining,
      coalesce(p_details, '{}'::jsonb),
      p_confidence,
      p_detection_source
    );

    SELECT warning_count, remaining_seconds, paused_reason, is_paused
    INTO v_warning_count, v_remaining, v_upper, v_server_pause
    FROM public.exam_attempts
    WHERE id = p_attempt_id;

    RETURN jsonb_build_object(
      'ok', true,
      'recorded', true,
      'deduplicated', false,
      'paused', v_server_pause,
      'paused_reason', v_upper,
      'remaining_seconds', coalesce(v_remaining, 0),
      'warning_count', coalesce(v_warning_count, 0)
    );
  END IF;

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
    v_upper,
    v_severity,
    'ORDINARY_WARNING',
    coalesce(p_details, '{}'::jsonb),
    false,
    CASE WHEN p_confidence IS NULL THEN NULL
         ELSE round(least(1::numeric, greatest(0::numeric, p_confidence)), 3)
    END,
    p_detection_source,
    'PENDING_REVIEW'
  );

  SELECT coalesce(warning_count, 0), coalesce(remaining_seconds, v_remaining)
  INTO v_warning_count, v_remaining
  FROM public.exam_attempts
  WHERE id = p_attempt_id;

  IF v_warning_count >= v_max_warnings THEN
    PERFORM public.pause_exam_attempt(
      p_attempt_id,
      'WARNING_LIMIT_REACHED',
      'critical',
      v_remaining,
      jsonb_build_object(
        'description', 'Maximum warning limit (' || v_max_warnings || ') reached.',
        'triggeringWarningType', v_upper,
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

  RETURN jsonb_build_object(
    'ok', true,
    'recorded', true,
    'deduplicated', false,
    'paused', false,
    'paused_reason', null,
    'remaining_seconds', coalesce(v_remaining, 0),
    'warning_count', v_warning_count
  );
END;
$$;

REVOKE ALL ON FUNCTION private.record_exam_proctoring_event_internal(uuid, text, text, boolean, integer, numeric, text, jsonb)
FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private.record_exam_proctoring_event_internal(uuid, text, text, boolean, integer, numeric, text, jsonb)
TO service_role;

CREATE OR REPLACE FUNCTION public.record_exam_proctoring_event(
  p_attempt_id uuid,
  p_violation_type text,
  p_severity text DEFAULT 'medium',
  p_trigger_pause boolean DEFAULT false,
  p_remaining_seconds integer DEFAULT NULL,
  p_confidence numeric DEFAULT NULL,
  p_detection_source text DEFAULT NULL,
  p_details jsonb DEFAULT '{}'::jsonb
)
RETURNS jsonb
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT private.record_exam_proctoring_event_internal(
    p_attempt_id,
    p_violation_type,
    p_severity,
    p_trigger_pause,
    p_remaining_seconds,
    p_confidence,
    p_detection_source,
    p_details
  );
$$;

REVOKE ALL ON FUNCTION public.record_exam_proctoring_event(uuid, text, text, boolean, integer, numeric, text, jsonb)
FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_exam_proctoring_event(uuid, text, text, boolean, integer, numeric, text, jsonb)
TO authenticated, service_role;

-- 3. Notify the student after the trusted pause insert.
CREATE OR REPLACE FUNCTION private.notify_student_exam_pause()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_attempt public.exam_attempts;
  v_exam public.exams;
  v_reason text;
  v_title text;
BEGIN
  IF NOT coalesce(new.triggered_pause, false) THEN
    RETURN new;
  END IF;

  SELECT * INTO v_attempt
  FROM public.exam_attempts
  WHERE id = new.attempt_id;

  IF NOT FOUND THEN
    RETURN new;
  END IF;

  SELECT * INTO v_exam
  FROM public.exams
  WHERE id = v_attempt.exam_id;

  v_reason := CASE upper(new.violation_type)
    WHEN 'PHONE_DETECTED' THEN 'Phone detected'
    WHEN 'MULTIPLE_PEOPLE_DETECTED' THEN 'Multiple people detected'
    WHEN 'FACE_NOT_DETECTED' THEN 'Face not detected for the configured grace period'
    WHEN 'MULTIPLE_VOICES_DETECTED' THEN 'Multiple human voices detected'
    WHEN 'WARNING_LIMIT_REACHED' THEN 'Maximum warning limit reached'
    WHEN 'PAGE_EXIT' THEN 'Leaving the examination page'
    ELSE initcap(replace(new.violation_type, '_', ' '))
  END;

  v_title := 'Examination Paused: ' || coalesce(v_exam.title, 'Exam');

  PERFORM private.dispatch_event_notification_internal(
    ARRAY[v_attempt.student_id],
    'exam'::public.notification_type,
    v_title,
    v_reason || '. Your attempt is paused pending instructor authorization. Event time: ' ||
      to_char(new.occurred_at AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS') || ' UTC.',
    v_exam.course_id,
    '/student/exams/' || v_exam.id::text,
    jsonb_build_object(
      'attempt_id', v_attempt.id,
      'exam_id', v_exam.id,
      'paused_reason', new.violation_type,
      'pause_reason_label', v_reason,
      'occurred_at', new.occurred_at
    ),
    false,
    'individual'
  );

  RETURN new;
END;
$$;

DROP TRIGGER IF EXISTS notify_student_exam_pause ON public.exam_violations;
CREATE TRIGGER notify_student_exam_pause
  AFTER INSERT ON public.exam_violations
  FOR EACH ROW EXECUTE FUNCTION private.notify_student_exam_pause();

-- 4. Harden approve_resume and keep_paused state checks.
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
    RAISE EXCEPTION 'Invalid decision.';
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
    RAISE EXCEPTION 'Forbidden: only the assigned course teacher or an administrator can decide exam resumption.';
  END IF;

  IF p_decision IN ('approve_resume', 'keep_paused') THEN
    IF NOT v_attempt.is_paused OR v_attempt.resume_status <> 'pending'
       OR v_attempt.status <> 'in_progress'::public.attempt_status THEN
      RAISE EXCEPTION 'Forbidden: only a currently paused attempt awaiting instructor review can be decided.';
    END IF;
  END IF;

  v_actor_role := CASE WHEN (SELECT private.is_admin()) THEN 'admin' ELSE 'teacher' END;
  v_clean_notes := nullif(trim(coalesce(p_notes, '')), '');
  PERFORM set_config('learnix.internal_exam_transition', 'true', true);

  IF p_decision = 'approve_resume' THEN
    UPDATE public.exam_attempts
    SET resume_status = 'approved',
        is_paused = true,
        warning_count = 0,
        resume_reviewed_by = v_caller,
        resume_reviewed_at = v_now,
        resume_review_notes = coalesce(v_clean_notes, 'Instructor authorized student to resume examination.'),
        updated_at = v_now
    WHERE id = p_attempt_id;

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
      'Your instructor authorized you to resume "' || v_exam.title ||
      '". Re-verify camera/microphone monitoring and continue from your saved progress.',
      v_exam.course_id,
      '/student/exams/' || v_exam.id::text,
      jsonb_build_object('exam_id', v_exam.id, 'attempt_id', p_attempt_id, 'decision', 'approve_resume'),
      false,
      'individual'
    );

    RETURN jsonb_build_object('ok', true, 'decision', 'approve_resume', 'resume_status', 'approved');
  END IF;

  IF p_decision = 'keep_paused' THEN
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
      'Your instructor kept the examination paused.' ||
      CASE WHEN v_clean_notes IS NOT NULL THEN ' Note: ' || v_clean_notes ELSE ' Please message your instructor.' END,
      v_exam.course_id,
      '/student/exams/' || v_exam.id::text,
      jsonb_build_object('exam_id', v_exam.id, 'attempt_id', p_attempt_id, 'decision', 'keep_paused'),
      false,
      'individual'
    );

    RETURN jsonb_build_object('ok', true, 'decision', 'keep_paused', 'resume_status', 'kept_paused');
  END IF;

  -- Explicit cancel_attempt remains a separate terminal action.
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
      teacher_feedback = coalesce(v_clean_notes, 'Attempt terminated by instructor following proctoring review.')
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
      is_published = true;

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
END;
$$;

REVOKE ALL ON FUNCTION private.teacher_authorize_exam_resume_internal(uuid, text, text)
FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private.teacher_authorize_exam_resume_internal(uuid, text, text)
TO service_role;
