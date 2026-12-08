import { NextResponse } from "next/server";
import { z } from "zod";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Json } from "@/types";

const draftAnswerSchema = z
  .object({
    questionId: z.string().uuid(),
    selectedOptionId: z.string().uuid().nullable().optional(),
    selectedOptionIds: z.array(z.string().uuid()).default([]),
    answerText: z.string().max(15000).nullable().optional(),
  })
  .optional();

const lifecycleRequestSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("heartbeat"),
    attemptId: z.string().uuid(),
  }),
  z.object({
    action: z.literal("exit_pause"),
    examId: z.string().uuid(),
    attemptId: z.string().uuid(),
    reason: z.string().trim().min(2).max(80).default("page_exit"),
    remainingSeconds: z.coerce.number().int().min(0).optional(),
    draftAnswer: draftAnswerSchema,
    details: z.record(z.string(), z.unknown()).default({}),
  }),
]);

export async function POST(request: Request) {
  try {
    const rawText = await request.text();
    if (!rawText) {
      return NextResponse.json({ ok: false, error: "Empty request body." }, { status: 400 });
    }

    let rawJson: unknown;
    try {
      rawJson = JSON.parse(rawText);
    } catch {
      return NextResponse.json({ ok: false, error: "Malformed JSON payload." }, { status: 400 });
    }

    const parsed = lifecycleRequestSchema.safeParse(rawJson);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid lifecycle payload." },
        { status: 400 },
      );
    }

    const supabase = await createSupabaseServerClient();
    const { data: claimsData, error: claimsErr } = await supabase.auth.getClaims();
    const userId = claimsData?.claims?.sub;
    if (claimsErr || !userId) {
      return NextResponse.json({ ok: false, error: "Unauthorized." }, { status: 401 });
    }

    const payload = parsed.data;

    if (payload.action === "heartbeat") {
      const rpcRes = await supabase.rpc("heartbeat_exam_attempt", {
        p_attempt_id: payload.attemptId,
      });

      if (!rpcRes.error && rpcRes.data && typeof rpcRes.data === "object") {
        return NextResponse.json({ ok: true, data: rpcRes.data });
      }

      // Fallback when Migration 28 RPC has not been manually executed yet
      const { data: attempt } = await supabase
        .from("exam_attempts")
        .select(
          "id, status, is_paused, resume_status, paused_reason, remaining_seconds, expires_at",
        )
        .eq("id", payload.attemptId)
        .eq("student_id", userId)
        .maybeSingle();

      if (!attempt) {
        return NextResponse.json({ ok: false, error: "Exam attempt not found." }, { status: 404 });
      }

      const computedRemaining =
        attempt.is_paused && typeof attempt.remaining_seconds === "number"
          ? Math.max(0, attempt.remaining_seconds)
          : Math.max(0, Math.floor((new Date(attempt.expires_at).getTime() - Date.now()) / 1000));

      return NextResponse.json({
        ok: true,
        data: {
          ok: true,
          status: attempt.status,
          is_paused: attempt.is_paused,
          resume_status: attempt.resume_status,
          paused_reason: attempt.paused_reason,
          remaining_seconds: computedRemaining,
        },
      });
    }

    // action === "exit_pause"
    const nowIso = new Date().toISOString();
    const { data: attempt } = await supabase
      .from("exam_attempts")
      .select(
        "id, exam_id, student_id, status, is_paused, resume_status, expires_at, remaining_seconds",
      )
      .eq("id", payload.attemptId)
      .eq("student_id", userId)
      .maybeSingle();

    if (!attempt || attempt.status !== "in_progress") {
      return NextResponse.json({ ok: true, data: { paused: false, closed: true } });
    }

    // 1. Flush any unsaved draft answer BEFORE pausing so student work is never lost on exit/refresh
    if (
      !attempt.is_paused &&
      payload.draftAnswer &&
      (Boolean(payload.draftAnswer.selectedOptionId) ||
        payload.draftAnswer.selectedOptionIds.length > 0 ||
        Boolean(payload.draftAnswer.answerText && payload.draftAnswer.answerText.trim().length > 0))
    ) {
      const { data: existingAns } = await supabase
        .from("student_answers")
        .select("id")
        .eq("attempt_id", attempt.id)
        .eq("question_id", payload.draftAnswer.questionId)
        .maybeSingle();

      if (existingAns) {
        await supabase
          .from("student_answers")
          .update({
            selected_option_id: payload.draftAnswer.selectedOptionId ?? null,
            selected_option_ids: payload.draftAnswer.selectedOptionIds,
            answer_text: payload.draftAnswer.answerText ?? null,
            answered_at: nowIso,
          })
          .eq("id", existingAns.id);
      } else {
        await supabase.from("student_answers").insert({
          attempt_id: attempt.id,
          question_id: payload.draftAnswer.questionId,
          selected_option_id: payload.draftAnswer.selectedOptionId ?? null,
          selected_option_ids: payload.draftAnswer.selectedOptionIds,
          answer_text: payload.draftAnswer.answerText ?? null,
          answered_at: nowIso,
        });
      }
    }

    // 2. Server-authoritative pause via RPC (with fallback if Migration 28 is pending manual execution)
    const rpcPause = await supabase.rpc("pause_exam_attempt", {
      p_attempt_id: attempt.id,
      p_reason: payload.reason,
      p_severity: "high",
      p_client_remaining_seconds: payload.remainingSeconds ?? null,
      p_details: {
        ...payload.details,
        exitLifecycle: true,
        recordedAt: nowIso,
      } as Json,
    });

    if (rpcPause.error) {
      const serverRem = Math.max(
        0,
        Math.floor((new Date(attempt.expires_at).getTime() - Date.now()) / 1000),
      );
      const safeRemaining =
        typeof payload.remainingSeconds === "number"
          ? Math.min(serverRem, Math.max(0, payload.remainingSeconds))
          : serverRem;

      if (!attempt.is_paused) {
        await supabase
          .from("exam_attempts")
          .update({
            is_paused: true,
            paused_at: nowIso,
            remaining_seconds: safeRemaining,
            paused_reason: payload.reason,
            resume_status: "pending",
          })
          .eq("id", attempt.id)
          .eq("student_id", userId);

        await supabase.from("exam_violations").insert({
          attempt_id: attempt.id,
          student_id: userId,
          violation_type: payload.reason,
          severity: "high",
          triggered_pause: true,
          details: {
            ...payload.details,
            exitLifecycle: true,
            recordedAt: nowIso,
          } as Json,
        });
      }
    }

    return NextResponse.json({ ok: true, data: { paused: true, reason: payload.reason } });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Lifecycle processing failed." },
      { status: 500 },
    );
  }
}
