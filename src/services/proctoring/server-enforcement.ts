import "server-only";

import {
  isCriticalViolationType,
  isSessionExitPauseType,
  isTechnicalFailureType,
  resolveExamMaxWarnings,
} from "@/lib/proctoring/config";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Database, Json } from "@/types/database";

type ServerSupabaseClient = Awaited<ReturnType<typeof createSupabaseServerClient>>;
type ViolationSeverityEnum = Database["public"]["Enums"]["violation_severity"];

export interface DraftAnswerPayload {
  questionId: string;
  selectedOptionId?: string | null;
  selectedOptionIds?: string[];
  answerText?: string | null;
}

export interface ServerProctoringEventInput {
  supabase: ServerSupabaseClient;
  studentId: string;
  studentNameFallback?: string | null;
  attemptId: string;
  violationType: string;
  severity?: ViolationSeverityEnum;
  clientRequestedPause?: boolean;
  remainingSeconds?: number | null;
  confidence?: number | null;
  source?: string | null;
  description?: string | null;
  draftAnswer?: DraftAnswerPayload;
  details?: Record<string, unknown>;
}

export interface ServerProctoringEventOutcome {
  ok: boolean;
  error?: string;
  recorded: boolean;
  deduplicated: boolean;
  paused: boolean;
  pausedReason: string | null;
  pausedAtIso: string | null;
  remainingSeconds: number;
  warningCount: number;
  activeWarningCount: number;
  maxWarnings: number;
  totalViolationsCount: number;
  examId: string;
}

export function countAttemptWarnings(
  violations: ReadonlyArray<{
    violation_type: string;
    triggered_pause: boolean;
    occurred_at: string;
  }>,
): {
  totalWarnings: number;
  activeCycleWarnings: number;
} {
  const chronological = [...violations].sort((a, b) =>
    a.occurred_at.localeCompare(b.occurred_at),
  );

  let totalWarnings = 0;
  let activeCycleWarnings = 0;

  for (const violation of chronological) {
    const type = (violation.violation_type || "").toUpperCase();
    if (type === "WARNING_LIMIT_REACHED") {
      activeCycleWarnings = 0;
      continue;
    }

    const isWarning =
      !violation.triggered_pause &&
      !isCriticalViolationType(type) &&
      !isTechnicalFailureType(type) &&
      !isSessionExitPauseType(type);

    if (isWarning) {
      totalWarnings += 1;
      activeCycleWarnings += 1;
    }
  }

  return { totalWarnings, activeCycleWarnings };
}

export async function flushDraftAnswerAtomically(params: {
  supabase: ServerSupabaseClient;
  attemptId: string;
  draftAnswer?: DraftAnswerPayload;
  nowIso: string;
}): Promise<boolean> {
  const draft = params.draftAnswer;
  if (!draft) return true;

  const optionIds = draft.selectedOptionIds ?? [];
  const hasContent =
    Boolean(draft.selectedOptionId) ||
    optionIds.length > 0 ||
    Boolean(draft.answerText && draft.answerText.trim().length > 0);
  if (!hasContent) return true;

  const { data: existing, error: lookupError } = await params.supabase
    .from("student_answers")
    .select("id")
    .eq("attempt_id", params.attemptId)
    .eq("question_id", draft.questionId)
    .maybeSingle();

  if (lookupError) return false;

  if (existing) {
    const { error } = await params.supabase
      .from("student_answers")
      .update({
        selected_option_id: draft.selectedOptionId ?? null,
        selected_option_ids: optionIds,
        answer_text: draft.answerText ?? null,
        answered_at: params.nowIso,
      })
      .eq("id", existing.id);
    return !error;
  }

  const { error } = await params.supabase.from("student_answers").insert({
    attempt_id: params.attemptId,
    question_id: draft.questionId,
    selected_option_id: draft.selectedOptionId ?? null,
    selected_option_ids: optionIds,
    answer_text: draft.answerText ?? null,
    answered_at: params.nowIso,
  });
  return !error;
}

/**
 * Sends proctoring events through a service-role-only RPC after the server action
 * has authenticated the student. The database remains the source of truth for
 * pause policy, warning counts, deduplication, and notifications.
 */
export async function recordServerProctoringEvent(
  input: ServerProctoringEventInput,
): Promise<ServerProctoringEventOutcome> {
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const normalizedType = input.violationType.trim().toUpperCase();

  const { data: attempt, error: attemptError } = await input.supabase
    .from("exam_attempts")
    .select(
      "id, exam_id, student_id, status, is_paused, paused_reason, paused_at, remaining_seconds, expires_at, resume_status, warning_count",
    )
    .eq("id", input.attemptId)
    .eq("student_id", input.studentId)
    .maybeSingle();

  if (attemptError || !attempt || attempt.status !== "in_progress") {
    return {
      ok: false,
      error: "Active examination attempt not found.",
      recorded: false,
      deduplicated: false,
      paused: Boolean(attempt?.is_paused),
      pausedReason: attempt?.paused_reason ?? null,
      pausedAtIso: attempt?.paused_at ?? null,
      remainingSeconds: attempt?.remaining_seconds ?? 0,
      warningCount: 0,
      activeWarningCount: 0,
      maxWarnings: 5,
      totalViolationsCount: 0,
      examId: attempt?.exam_id ?? "",
    };
  }

  const [examRes, violationsRes] = await Promise.all([
    input.supabase
      .from("exams")
      .select("id, max_violations_allowed")
      .eq("id", attempt.exam_id)
      .maybeSingle(),
    input.supabase
      .from("exam_violations")
      .select("id, violation_type, triggered_pause, occurred_at")
      .eq("attempt_id", attempt.id)
      .order("occurred_at", { ascending: false }),
  ]);

  if (examRes.error || !examRes.data || violationsRes.error) {
    return {
      ok: false,
      error: "Unable to verify the examination proctoring state.",
      recorded: false,
      deduplicated: false,
      paused: Boolean(attempt.is_paused),
      pausedReason: attempt.paused_reason,
      pausedAtIso: attempt.paused_at,
      remainingSeconds: attempt.remaining_seconds ?? 0,
      warningCount: 0,
      activeWarningCount: 0,
      maxWarnings: 5,
      totalViolationsCount: 0,
      examId: attempt.exam_id,
    };
  }

  const violations = violationsRes.data ?? [];
  const previousViolationsCount = violations.length;
  const { totalWarnings, activeCycleWarnings } = countAttemptWarnings(violations);
  const maxWarnings = resolveExamMaxWarnings(examRes.data.max_violations_allowed);

  const serverRemaining =
    attempt.is_paused && typeof attempt.remaining_seconds === "number"
      ? Math.max(0, attempt.remaining_seconds)
      : Math.max(0, Math.floor((new Date(attempt.expires_at).getTime() - nowMs) / 1000));
  const safeRemaining =
    typeof input.remainingSeconds === "number" && input.remainingSeconds >= 0
      ? Math.min(serverRemaining, input.remainingSeconds)
      : serverRemaining;

  if (attempt.is_paused && attempt.resume_status !== "none") {
    return {
      ok: true,
      recorded: false,
      deduplicated: true,
      paused: true,
      pausedReason: attempt.paused_reason,
      pausedAtIso: attempt.paused_at,
      remainingSeconds: safeRemaining,
      warningCount: attempt.warning_count ?? totalWarnings,
      activeWarningCount: activeCycleWarnings,
      maxWarnings,
      totalViolationsCount: previousViolationsCount,
      examId: attempt.exam_id,
    };
  }

  const answerSaved = await flushDraftAnswerAtomically({
    supabase: input.supabase,
    attemptId: attempt.id,
    draftAnswer: input.draftAnswer,
    nowIso,
  });

  if (!answerSaved) {
    return {
      ok: false,
      error: "Your latest answer could not be saved, so the proctoring event was not recorded.",
      recorded: false,
      deduplicated: false,
      paused: Boolean(attempt.is_paused),
      pausedReason: attempt.paused_reason,
      pausedAtIso: attempt.paused_at,
      remainingSeconds: safeRemaining,
      warningCount: totalWarnings,
      activeWarningCount: activeCycleWarnings,
      maxWarnings,
      totalViolationsCount: previousViolationsCount,
      examId: attempt.exam_id,
    };
  }

  const adminClient = createSupabaseAdminClient();
  if (!adminClient) {
    return {
      ok: false,
      error: "Secure proctoring service is unavailable. Please contact your instructor.",
      recorded: false,
      deduplicated: false,
      paused: Boolean(attempt.is_paused),
      pausedReason: attempt.paused_reason,
      pausedAtIso: attempt.paused_at,
      remainingSeconds: safeRemaining,
      warningCount: totalWarnings,
      activeWarningCount: activeCycleWarnings,
      maxWarnings,
      totalViolationsCount: previousViolationsCount,
      examId: attempt.exam_id,
    };
  }

  const trustedRpc = await adminClient.rpc("record_exam_proctoring_event_trusted", {
    p_actor_id: input.studentId,
    p_attempt_id: attempt.id,
    p_violation_type: normalizedType,
    p_remaining_seconds: safeRemaining,
    p_confidence: input.confidence ?? null,
    p_detection_source: input.source ?? null,
    p_details: {
      ...(input.details ?? {}),
      ...(input.description ? { description: input.description } : {}),
      warningCount: activeCycleWarnings,
      maxWarnings,
      previousViolationsCount,
      recordedAt: nowIso,
    } as Json,
  });

  if (trustedRpc.error) {
    console.error("[proctoring] trusted event RPC failed", trustedRpc.error.code);
    return {
      ok: false,
      error: "The proctoring event could not be securely recorded. Please contact your instructor.",
      recorded: false,
      deduplicated: false,
      paused: Boolean(attempt.is_paused),
      pausedReason: attempt.paused_reason,
      pausedAtIso: attempt.paused_at,
      remainingSeconds: safeRemaining,
      warningCount: totalWarnings,
      activeWarningCount: activeCycleWarnings,
      maxWarnings,
      totalViolationsCount: previousViolationsCount,
      examId: attempt.exam_id,
    };
  }

  if (!trustedRpc.data || typeof trustedRpc.data !== "object" || Array.isArray(trustedRpc.data)) {
    return {
      ok: false,
      error: "The secure proctoring service returned an invalid response.",
      recorded: false,
      deduplicated: false,
      paused: Boolean(attempt.is_paused),
      pausedReason: attempt.paused_reason,
      pausedAtIso: attempt.paused_at,
      remainingSeconds: safeRemaining,
      warningCount: totalWarnings,
      activeWarningCount: activeCycleWarnings,
      maxWarnings,
      totalViolationsCount: previousViolationsCount,
      examId: attempt.exam_id,
    };
  }

  const result = trustedRpc.data as {
    ok?: boolean;
    recorded?: boolean;
    deduplicated?: boolean;
    paused?: boolean;
    paused_reason?: string | null;
    remaining_seconds?: number;
    warning_count?: number;
    already_closed?: boolean;
  };
  const paused = Boolean(result.paused);
  const recorded = result.recorded === true;
  const warningCount = result.warning_count ?? totalWarnings;

  return {
    ok: result.ok !== false,
    recorded,
    deduplicated: Boolean(result.deduplicated),
    paused,
    pausedReason: result.paused_reason ?? null,
    pausedAtIso: paused ? nowIso : null,
    remainingSeconds: result.remaining_seconds ?? safeRemaining,
    warningCount,
    activeWarningCount: warningCount,
    maxWarnings,
    totalViolationsCount: previousViolationsCount + (recorded ? (paused && result.paused_reason === "WARNING_LIMIT_REACHED" ? 2 : 1) : 0),
    examId: attempt.exam_id,
  };
}
