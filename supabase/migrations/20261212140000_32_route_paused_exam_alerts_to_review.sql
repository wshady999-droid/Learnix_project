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
  v_action_url text;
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
    v_action_url := CASE
      WHEN new.triggered_pause THEN
        '/teacher/exams?tab=roster&examId=' || v_exam_id::text ||
        '&attemptId=' || new.attempt_id::text
      ELSE '/teacher/exams'
    END;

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
      v_action_url,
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

UPDATE public.notifications
SET action_url =
  '/teacher/exams?tab=roster&examId=' || (metadata ->> 'exam_id') ||
  '&attemptId=' || (metadata ->> 'attempt_id')
WHERE metadata ->> 'triggered_pause' = 'true'
  AND metadata ->> 'exam_id' IS NOT NULL
  AND metadata ->> 'attempt_id' IS NOT NULL;
