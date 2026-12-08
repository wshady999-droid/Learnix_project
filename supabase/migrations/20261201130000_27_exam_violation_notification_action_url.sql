-- =============================================================================
-- Learnix — Migration 27: Exam violation notification action URL
--
-- Updates the private.handle_exam_violation_insert trigger so that teacher
-- notifications created on exam_violations inserts include an action_url
-- pointing to the teacher's exam page (roster / violation-review section).
-- Additive only — no existing columns or behavior is removed.
-- =============================================================================

-- 1. Recreate the violation insert trigger with action_url on the notification.
CREATE OR REPLACE FUNCTION private.handle_exam_violation_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_exam_id uuid;
  v_exam_title text;
  v_course_id uuid;
  v_teacher_id uuid;
  v_student_name text;
  v_notif_id uuid;
  v_action_url text;
BEGIN
  SELECT e.id, e.title, e.course_id, c.teacher_id
  INTO v_exam_id, v_exam_title, v_course_id, v_teacher_id
  FROM public.exam_attempts ea
  JOIN public.exams e ON e.id = ea.exam_id
  JOIN public.courses c ON c.id = e.course_id
  WHERE ea.id = new.attempt_id;

  SELECT COALESCE(p.full_name, p.email, 'Student')
  INTO v_student_name
  FROM public.profiles p
  WHERE p.id = new.student_id;

  -- Build a navigable action URL for the teacher notification.
  v_action_url := '/teacher/exams';

  -- Increment violation counter while preserving exam progress (do NOT auto-fail/invalidate)
  UPDATE public.exam_attempts
  SET violations_count = violations_count + 1
  WHERE id = new.attempt_id;

  -- Notify the assigned course teacher with a navigable action URL.
  IF v_teacher_id IS NOT NULL THEN
    INSERT INTO public.notifications (
      title,
      body,
      notification_type,
      is_announcement,
      target_scope,
      course_id,
      sender_id,
      metadata,
      action_url,
      sent_at
    )
    VALUES (
      'Exam Proctoring Alert: ' || COALESCE(v_exam_title, 'Examination'),
      v_student_name || ' triggered a proctoring event (' || new.violation_type || ', severity: ' || new.severity::text || '). Exam progress was preserved for your review.',
      'exam',
      false,
      'individual',
      v_course_id,
      new.student_id,
      jsonb_build_object(
        'attempt_id', new.attempt_id,
        'exam_id', v_exam_id,
        'violation_id', new.id,
        'violation_type', new.violation_type,
        'severity', new.severity
      ),
      v_action_url,
      timezone('utc', now())
    )
    RETURNING id INTO v_notif_id;

    INSERT INTO public.notification_recipients (
      notification_id,
      recipient_id,
      is_read
    )
    VALUES (
      v_notif_id,
      v_teacher_id,
      false
    );
  END IF;

  RETURN new;
END;
$$;

-- 2. Re-attach the trigger (idempotent).
DROP TRIGGER IF EXISTS on_exam_violation_logged ON public.exam_violations;
CREATE TRIGGER on_exam_violation_logged
  AFTER INSERT ON public.exam_violations
  FOR EACH ROW EXECUTE FUNCTION private.handle_exam_violation_insert();
