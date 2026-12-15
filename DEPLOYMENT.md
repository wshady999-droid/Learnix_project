# Learnix — Production Deployment & Operations Guide

## 1. Environment Variables

Configure these environment variables in your production host (Vercel / Docker / Windows Server) and **never** commit `.env.local` to Git.

| Variable                                                                    | Visibility                              | Required    | Purpose                                                             |
| --------------------------------------------------------------------------- | --------------------------------------- | ----------- | ------------------------------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`                                                  | Public                                  | Yes         | Supabase project URL (`https://<project-ref>.supabase.co`)          |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (or `NEXT_PUBLIC_SUPABASE_ANON_KEY`) | Public                                  | Yes         | Supabase publishable/anon client key                                |
| `NEXT_PUBLIC_SITE_URL`                                                      | Public                                  | Yes         | Canonical production URL (e.g., `https://learnix.edu`)              |
| `SUPABASE_SERVICE_ROLE_KEY` (or `SUPABASE_SECRET_KEY`)                      | **Server-Only**                         | Yes         | Required by trusted server-side proctoring RPCs and admin operations |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`                                 | **Supabase Dashboard**                  | Optional    | Configured in Supabase Auth → Providers → Google for Google Sign-In |
| `AI_PROVIDER`                                                               | **Supabase Edge Secrets / Server-Only** | Yes         | Set to `groq`                                                       |
| `GROQ_API_KEY`                                                              | **Supabase Edge Secrets / Server-Only** | Yes         | Groq API key for Learnix AI Student/Teacher/Quiz/Grading            |
| `GROQ_API_KEY_2`                                                            | **Supabase Edge Secrets / Server-Only** | Optional    | Secondary Groq credential used for failover within the same provider |
| `GROQ_MODEL`                                                                | **Supabase Edge Secrets / Server-Only** | Recommended | Defaults to `openai/gpt-oss-120b`                                   |
| `AI_ROUTER_MODE` / `AI_BUDGET_MODE` / `AI_ALLOW_PAID_FALLBACK`             | Server-only                           | Optional    | Router policy: default `automatic`, `free`, `false`                 |
| `GEMINI_API_KEY`, `OPENAI_API_KEY`, `MISTRAL_API_KEY`, `OPENROUTER_API_KEY` | Server-only                           | Optional    | Additional chat-provider adapters                                   |
| `COHERE_API_KEY`, `JINA_API_KEY`                                           | Server-only                           | Optional    | Real RAG embeddings and reranking                                  |

> **Security Note:** `GROQ_API_KEY` and `SUPABASE_SERVICE_ROLE_KEY` are read exclusively inside Supabase Edge Functions and server-only modules, including `src/services/proctoring/server-enforcement.ts` and `src/services/teacher/actions.ts`. They are never exposed to the browser bundle. Legacy `GEMINI_API_KEY` / `GEMINI_MODEL` secrets may be retained temporarily in Supabase Secrets until Groq production verification is complete.

---

## 2. Database Migrations

SQL migrations are stored in `supabase/migrations/` in chronological order.

To apply migrations to a new or staging Supabase project using Supabase CLI:

```bash
supabase link --project-ref <your-project-ref>
supabase db push
```

> **Note on Migration 15 (`20261123214300_15_part10_shared_features_review_eligibility_and_certificate_verification.sql`):** Ensure Migration 15 is applied so PostgreSQL enforces completed-course eligibility at the RLS level in addition to the server-action check already active in `src/services/student/actions.ts`.

### Proctoring migration 39

Migration 38 was applied manually to the current production project. Do not execute it again. Before deploying the server changes, test `20261215193000_39_live_proctoring_permission_warning_hardening.sql` on staging and take a production backup. Review the migration, then execute that file once in the Supabase SQL Editor. Do not run `supabase db push` against production until the manually applied migration history has been reconciled; otherwise the CLI may attempt to apply earlier proctoring migrations again.

The migration backfills only the derived `warning_count` on currently in-progress attempts from their violation/audit history. It does not change attempt status, saved answers, remaining time, or historical violations.

After the SQL succeeds, verify the new RPCs and grants, then deploy the application with `SUPABASE_SERVICE_ROLE_KEY` (or `SUPABASE_SECRET_KEY`) configured as a server-only Vercel variable. Never expose that key with a `NEXT_PUBLIC_` prefix.

Run these read-only checks in the Supabase SQL Editor:

```sql
SELECT
  to_regprocedure('public.record_exam_proctoring_event_trusted(uuid,uuid,text,integer,numeric,text,jsonb)') IS NOT NULL
    AS trusted_recorder_exists,
  to_regprocedure('public.teacher_authorize_exam_resume_trusted(uuid,uuid,text,text)') IS NOT NULL
    AS trusted_resume_exists,
  has_function_privilege(
    'authenticated',
    'public.record_exam_proctoring_event_trusted(uuid,uuid,text,integer,numeric,text,jsonb)',
    'EXECUTE'
  ) AS authenticated_can_record,
  has_function_privilege(
    'service_role',
    'public.record_exam_proctoring_event_trusted(uuid,uuid,text,integer,numeric,text,jsonb)',
    'EXECUTE'
  ) AS service_role_can_record,
  has_function_privilege(
    'authenticated',
    'private.record_exam_proctoring_event_internal(uuid,text,text,boolean,integer,numeric,text,jsonb)',
    'EXECUTE'
  ) AS authenticated_can_call_internal_recorder,
  has_function_privilege(
    'authenticated',
    'public.teacher_authorize_exam_resume_trusted(uuid,uuid,text,text)',
    'EXECUTE'
  ) AS authenticated_can_approve_resume,
  has_function_privilege(
    'service_role',
    'public.teacher_authorize_exam_resume_trusted(uuid,uuid,text,text)',
    'EXECUTE'
  ) AS service_role_can_approve_resume,
  has_function_privilege(
    'authenticated',
    'private.teacher_authorize_exam_resume_internal(uuid,text,text)',
    'EXECUTE'
  ) AS authenticated_can_call_resume_internal,
  has_function_privilege(
    'authenticated',
    'public.teacher_authorize_exam_resume(uuid,text,text)',
    'EXECUTE'
  ) AS authenticated_can_call_legacy_resume,
  has_function_privilege(
    'authenticated',
    'public.pause_exam_attempt(uuid,text,public.violation_severity,integer,jsonb,numeric,text)',
    'EXECUTE'
  ) AS authenticated_can_pause_directly,
  has_table_privilege('authenticated', 'public.exam_violations', 'INSERT')
    AS authenticated_can_insert_violations;

SELECT table_name, column_name, data_type, is_nullable, column_default
FROM information_schema.columns
WHERE table_schema = 'public'
  AND (table_name, column_name) IN (
    ('exam_attempts', 'warning_count'),
    ('exam_violations', 'event_category'),
    ('exams', 'voice_monitoring_enabled')
  )
ORDER BY table_name, column_name;
```

Expected permission results: `authenticated_can_record = false`, `service_role_can_record = true`, `service_role_can_approve_resume = true`, and all `authenticated_can_*` columns should be `false`. The three columns should each appear in the second result. Do not test these RPCs against real attempts; use a staging account and disposable attempt for behavioral checks.

---

## 3. Supabase Production Configuration

1. **Authentication → Providers**:
   - Enable Email + Password and Google OAuth.
   - Add `<NEXT_PUBLIC_SITE_URL>/auth/callback` to Redirect URLs.
   - Enable **Leaked Password Protection** (HaveIBeenPwned check) under Authentication → Password Security.
2. **Custom Production SMTP**:
   - Configure a verified transactional email provider (Resend, Postmark, or Amazon SES) under Authentication → SMTP Settings for password recovery links. Email confirmation on signup is disabled (`Confirm email` = OFF).
3. **Storage Buckets**:
   - Verified buckets: `profile-pictures`, `course-thumbnails`, `course-videos`, `course-pdfs`, `course-presentations`, `course-materials`, `assignment-attachments`, `message-attachments`, `certificates`.
4. **Realtime**:
   - Enable Realtime broadcast on `public.notification_recipients` for instant Notification Bell updates.

---

## 4. Production Build & Deployment

```bash
npm ci
npm run typecheck
npm run lint
npm run build
npm run start
```

For Vercel deployment:

- Connect the Git repository, set the environment variables above, and deploy directly with Next.js 16 App Router support.

---

## 5. Backup & Disaster Recovery Strategy

1. **Automated Daily Backups & PITR**:
   - Enable Supabase Point-in-Time Recovery (PITR) for continuous WAL archiving and daily snapshots.
2. **Manual Logical Snapshot**:
   ```bash
   pg_dump "$SUPABASE_DB_URL" --format=custom --no-owner --file="learnix-backup-$(date +%F).dump"
   ```
3. **Recovery Procedure**:
   - Provision a clean Supabase project, apply migrations via `supabase db push` (or restore logical dump via `pg_restore`), re-verify RLS policies, update `NEXT_PUBLIC_SUPABASE_URL` & keys, and run `GET /api/health`.

---

## 6. Future Windows Desktop App (Electron) Readiness

Learnix is architected to support a future Windows Electron wrapper without duplicating business logic:

- **Runtime Bridge**: `src/lib/platform/desktop-bridge.ts` provides a typed `window.learnixDesktop` interface (`isDesktopAppRuntime()`, `getDesktopBridge()`, `openSafeExternalLink()`).
- **Recommended Electron Architecture**:
  - Load the hosted production HTTPS URL inside an isolated `BrowserWindow` (`contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`).
  - Expose only whitelisted IPC methods via a preload script implementing `LearnixDesktopBridge`.
  - Never bundle `SUPABASE_SECRET_KEY` or `GROQ_API_KEY` inside the Electron installer.
