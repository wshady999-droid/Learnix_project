-- =============================================================================
-- Migration 30: security_events table (required by exam violation triggers)
--
-- Creates the missing security_events audit table that exam violation
-- triggers (see 29_quiz_materials_and_mandatory_camera_proctoring.sql)
-- insert into.
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.security_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES public.profiles (id) ON DELETE CASCADE,
  email text,
  event_type text NOT NULL DEFAULT 'exam_violation',
  severity text NOT NULL DEFAULT 'medium',
  description text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS security_events_user_idx ON public.security_events (user_id);
CREATE INDEX IF NOT EXISTS security_events_created_idx ON public.security_events (created_at DESC);

ALTER TABLE public.security_events ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'security_events' AND policyname = 'security_events_select_authorized'
  ) THEN
    CREATE POLICY "security_events_select_authorized" ON public.security_events
      FOR SELECT TO authenticated
      USING (
        user_id = (SELECT auth.uid())
        OR (SELECT private.is_admin())
      );
  END IF;
END $$;
