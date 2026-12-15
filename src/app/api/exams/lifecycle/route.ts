import { NextResponse } from "next/server";
import { z } from "zod";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { recordServerProctoringEvent } from "@/services/proctoring/server-enforcement";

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
    cameraHealthy: z.boolean().optional(),
  }),
  z.object({
    action: z.literal("exit_pause"),
    examId: z.string().uuid(),
    attemptId: z.string().uuid(),
    reason: z.string().trim().min(2).max(80).default("PAGE_EXIT"),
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

      const { data: attempt } = await supabase
        .from("exam_attempts")
        .select(
          "id, status, is_paused, resume_status, paused_reason, paused_at, remaining_seconds, expires_at, resume_reviewed_at, resume_review_notes",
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
          paused_at: attempt.paused_at,
          resume_reviewed_at: attempt.resume_reviewed_at,
          resume_review_notes: attempt.resume_review_notes,
          remaining_seconds: computedRemaining,
        },
      });
    }

    // action === "exit_pause"
    const outcome = await recordServerProctoringEvent({
      supabase,
      studentId: userId,
      attemptId: payload.attemptId,
      violationType: payload.reason.toUpperCase(),
      severity: "high",
      clientRequestedPause: true,
      remainingSeconds: payload.remainingSeconds,
      draftAnswer: payload.draftAnswer,
      details: {
        ...payload.details,
        exitLifecycle: true,
      },
    });

    if (!outcome.ok) {
      return NextResponse.json(
        { ok: false, error: outcome.error ?? "Unable to securely pause the exam." },
        { status: 500 },
      );
    }

    return NextResponse.json({
      ok: true,
      data: {
        paused: outcome.paused,
        reason: outcome.pausedReason ?? payload.reason.toUpperCase(),
      },
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Lifecycle processing failed." },
      { status: 500 },
    );
  }
}
