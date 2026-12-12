"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireRole } from "@/services/db/utils";
import type { Json, ServiceResult } from "@/types";

// -----------------------------------------------------------------------------
// 1. COURSE ENROLLMENT ACTION
// -----------------------------------------------------------------------------
export async function studentEnrollInCourseAction(params: {
  courseId: string;
}): Promise<ServiceResult<{ enrollmentId: string; firstLessonId: string | null }>> {
  const auth = await requireRole(["student", "teacher", "admin"]);
  if (!auth.ok) return auth;

  const supabase = await createSupabaseServerClient();
  const studentId = auth.data.userId;

  const { data: existing } = await supabase
    .from("course_enrollments")
    .select("id")
    .eq("course_id", params.courseId)
    .eq("student_id", studentId)
    .maybeSingle();

  let enrollmentId = existing?.id ?? null;

  if (!enrollmentId) {
    const { data, error } = await supabase
      .from("course_enrollments")
      .insert({
        course_id: params.courseId,
        student_id: studentId,
        status: "active",
        progress_percent: 0,
      })
      .select("id")
      .single();

    if (error || !data) {
      return {
        ok: false,
        error: error?.message ?? "Failed to enroll in course.",
      };
    }
    enrollmentId = data.id;

    // Notify the course instructor of the new enrollment (deduplicated at DB level with trigger)
    try {
      const { data: courseRow } = await supabase
        .from("courses")
        .select("id, title, teacher_id")
        .eq("id", params.courseId)
        .maybeSingle();
      if (courseRow?.teacher_id && courseRow.teacher_id !== studentId) {
        const studentLabel = auth.data.fullName?.trim() || auth.data.email || "A student";
        await supabase.rpc("dispatch_event_notification", {
          p_recipient_ids: [courseRow.teacher_id],
          p_type: "course",
          p_title: `New Student Enrollment: ${courseRow.title}`,
          p_body: `${studentLabel} enrolled in "${courseRow.title}".`,
          p_course_id: courseRow.id,
          p_action_url: "/teacher/students",
          p_metadata: {
            course_id: courseRow.id,
            student_id: studentId,
            enrollment_id: enrollmentId,
          },
          p_is_announcement: false,
          p_target_scope: "individual",
        });
      }
    } catch {
      // Non-blocking notification dispatch
    }
  }

  // Fetch the first published lesson of this course now that the student is enrolled (so RLS allows reading it)
  const { data: firstLesson } = await supabase
    .from("lessons")
    .select("id")
    .eq("course_id", params.courseId)
    .eq("is_published", true)
    .order("position", { ascending: true })
    .limit(1)
    .maybeSingle();

  revalidatePath("/student");
  revalidatePath("/student/courses");
  return {
    ok: true,
    data: {
      enrollmentId,
      firstLessonId: firstLesson?.id ?? null,
    },
  };
}

// -----------------------------------------------------------------------------
// 2. LESSON PROGRESS, VIDEO RESUME & COURSE COMPLETION RECALCULATION
// -----------------------------------------------------------------------------
const updateLessonProgressSchema = z.object({
  courseId: z.string().uuid(),
  lessonId: z.string().uuid(),
  lastPositionSeconds: z.coerce.number().int().min(0).max(86400).default(0),
  watchedSecondsDelta: z.coerce.number().int().min(0).max(7200).default(60),
  isCompleted: z.boolean().default(false),
});

async function recalculateEnrollmentProgress(params: {
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>;
  courseId: string;
  studentId: string;
}): Promise<ServiceResult<{ courseProgressPercent: number }>> {
  const { data: lessons, error: lessonsError } = await params.supabase
    .from("lessons")
    .select("id, scheduled_publish_at")
    .eq("course_id", params.courseId)
    .eq("is_published", true);
  if (lessonsError) return { ok: false, error: lessonsError.message };

  const nowMs = Date.now();
  const availableLessonIds = (lessons ?? [])
    .filter(
      (lesson) =>
        !lesson.scheduled_publish_at || new Date(lesson.scheduled_publish_at).getTime() <= nowMs,
    )
    .map((lesson) => lesson.id);

  const { data: completedRows, error: completedError } =
    availableLessonIds.length > 0
      ? await params.supabase
          .from("lesson_progress")
          .select("lesson_id")
          .eq("course_id", params.courseId)
          .eq("student_id", params.studentId)
          .eq("is_completed", true)
          .in("lesson_id", availableLessonIds)
      : { data: [], error: null };
  if (completedError) return { ok: false, error: completedError.message };

  const completedLessonIds = new Set((completedRows ?? []).map((row) => row.lesson_id));
  const courseProgressPercent =
    availableLessonIds.length > 0
      ? Number(((completedLessonIds.size / availableLessonIds.length) * 100).toFixed(1))
      : 0;
  const completedAt = courseProgressPercent >= 100 ? new Date().toISOString() : null;
  const { error: enrollmentError } = await params.supabase
    .from("course_enrollments")
    .update({
      progress_percent: courseProgressPercent,
      status: courseProgressPercent >= 100 ? "completed" : "active",
      completed_at: completedAt,
      last_accessed_at: new Date().toISOString(),
    })
    .eq("course_id", params.courseId)
    .eq("student_id", params.studentId);
  if (enrollmentError) return { ok: false, error: enrollmentError.message };

  return { ok: true, data: { courseProgressPercent } };
}

export async function studentUpdateLessonProgressAction(
  input: z.infer<typeof updateLessonProgressSchema>,
): Promise<ServiceResult<{ courseProgressPercent: number }>> {
  const auth = await requireRole(["student", "teacher", "admin"]);
  if (!auth.ok) return auth;

  const parsed = updateLessonProgressSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid lesson progress input.",
    };
  }

  const supabase = await createSupabaseServerClient();
  const studentId = auth.data.userId;
  const { data: lesson, error: lessonError } = await supabase
    .from("lessons")
    .select("course_id, is_published, scheduled_publish_at")
    .eq("id", parsed.data.lessonId)
    .eq("course_id", parsed.data.courseId)
    .maybeSingle();

  if (lessonError) return { ok: false, error: lessonError.message };
  if (
    !lesson ||
    !lesson.is_published ||
    (lesson.scheduled_publish_at && new Date(lesson.scheduled_publish_at).getTime() > Date.now())
  ) {
    return { ok: false, error: "This lesson is not currently available." };
  }

  const { data: existing } = await supabase
    .from("lesson_progress")
    .select("*")
    .eq("lesson_id", parsed.data.lessonId)
    .eq("student_id", studentId)
    .maybeSingle();

  const nextCompleted = parsed.data.isCompleted || Boolean(existing?.is_completed);
  const nextWatched = Number(existing?.watched_seconds ?? 0) + parsed.data.watchedSecondsDelta;

  if (existing) {
    const { error } = await supabase
      .from("lesson_progress")
      .update({
        last_position_seconds: parsed.data.lastPositionSeconds,
        watched_seconds: nextWatched,
        is_completed: nextCompleted,
        completed_at: nextCompleted ? (existing.completed_at ?? new Date().toISOString()) : null,
      })
      .eq("id", existing.id);

    if (error) return { ok: false, error: error.message };
  } else {
    const { error } = await supabase.from("lesson_progress").insert({
      course_id: parsed.data.courseId,
      lesson_id: parsed.data.lessonId,
      student_id: studentId,
      last_position_seconds: parsed.data.lastPositionSeconds,
      watched_seconds: parsed.data.watchedSecondsDelta,
      is_completed: nextCompleted,
      completed_at: nextCompleted ? new Date().toISOString() : null,
    });

    if (error) return { ok: false, error: error.message };
  }

  // Log study session activity
  if (parsed.data.watchedSecondsDelta > 0) {
    await supabase.from("study_sessions").insert({
      student_id: studentId,
      course_id: parsed.data.courseId,
      lesson_id: parsed.data.lessonId,
      duration_seconds: parsed.data.watchedSecondsDelta,
      ended_at: new Date().toISOString(),
    });
  }

  // Recalculate course completion percentage
  const recalculated = await recalculateEnrollmentProgress({
    supabase,
    courseId: parsed.data.courseId,
    studentId,
  });
  if (!recalculated.ok) return recalculated;

  if (recalculated.data.courseProgressPercent >= 100) {
    await supabase.rpc("issue_my_course_certificate", {
      p_course_id: parsed.data.courseId,
    });
  }

  revalidatePath("/student");
  revalidatePath("/student/courses");
  revalidatePath(`/student/lessons/${parsed.data.lessonId}`);
  revalidatePath("/student/performance");
  revalidatePath("/student/motivation");
  return recalculated;
}

// -----------------------------------------------------------------------------
// 3. FAVORITE LESSONS & PERSONAL NOTES ACTIONS
// -----------------------------------------------------------------------------
export async function studentToggleFavoriteLessonAction(params: {
  courseId: string;
  lessonId: string;
}): Promise<ServiceResult<{ isFavorited: boolean }>> {
  const auth = await requireRole(["student", "teacher", "admin"]);
  if (!auth.ok) return auth;

  const supabase = await createSupabaseServerClient();
  const studentId = auth.data.userId;

  const { data: existing } = await supabase
    .from("favorites")
    .select("id")
    .eq("student_id", studentId)
    .eq("lesson_id", params.lessonId)
    .maybeSingle();

  if (existing) {
    const { error } = await supabase.from("favorites").delete().eq("id", existing.id);
    if (error) return { ok: false, error: error.message };
    revalidatePath("/student/courses");
    revalidatePath(`/student/courses/${params.lessonId}`);
    return { ok: true, data: { isFavorited: false } };
  }

  const { error } = await supabase.from("favorites").insert({
    student_id: studentId,
    course_id: params.courseId,
    lesson_id: params.lessonId,
  });

  if (error) return { ok: false, error: error.message };
  revalidatePath("/student/courses");
  revalidatePath(`/student/courses/${params.lessonId}`);
  return { ok: true, data: { isFavorited: true } };
}

const saveNoteSchema = z.object({
  lessonId: z.string().uuid(),
  content: z.string().trim().min(2).max(5000),
  videoTimestampSeconds: z.coerce.number().int().min(0).max(86400).nullable().optional(),
});

export async function studentSaveLessonNoteAction(
  input: z.infer<typeof saveNoteSchema>,
): Promise<ServiceResult<{ noteId: string }>> {
  const auth = await requireRole(["student", "teacher", "admin"]);
  if (!auth.ok) return auth;

  const parsed = saveNoteSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid note content.",
    };
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("lesson_notes")
    .insert({
      student_id: auth.data.userId,
      lesson_id: parsed.data.lessonId,
      content: parsed.data.content,
      video_timestamp_seconds: parsed.data.videoTimestampSeconds ?? null,
    })
    .select("id")
    .single();

  if (error || !data) {
    return { ok: false, error: error?.message ?? "Failed to save note." };
  }

  revalidatePath(`/student/lessons/${parsed.data.lessonId}`);
  return { ok: true, data: { noteId: data.id } };
}

export async function studentDeleteLessonNoteAction(params: {
  noteId: string;
  lessonId: string;
}): Promise<ServiceResult<{ deleted: boolean }>> {
  const auth = await requireRole(["student", "teacher", "admin"]);
  if (!auth.ok) return auth;

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("lesson_notes")
    .delete()
    .eq("id", params.noteId)
    .eq("student_id", auth.data.userId);

  if (error) return { ok: false, error: error.message };
  revalidatePath(`/student/courses/${params.lessonId}`);
  return { ok: true, data: { deleted: true } };
}

// -----------------------------------------------------------------------------
// 4. CERTIFICATE CLAIM & COURSE / TEACHER RATINGS (NO DUPLICATES)
// -----------------------------------------------------------------------------
export async function studentClaimCourseCertificateAction(params: {
  courseId: string;
}): Promise<ServiceResult<{ certificateNumber: string }>> {
  const auth = await requireRole(["student", "teacher", "admin"]);
  if (!auth.ok) return auth;

  const supabase = await createSupabaseServerClient();
  const progress = await recalculateEnrollmentProgress({
    supabase,
    courseId: params.courseId,
    studentId: auth.data.userId,
  });
  if (!progress.ok) return progress;
  if (progress.data.courseProgressPercent < 100) {
    return {
      ok: false,
      error: "Complete every currently published lesson before requesting a certificate.",
    };
  }

  const { data, error } = await supabase.rpc("issue_my_course_certificate", {
    p_course_id: params.courseId,
  });

  if (error || !data) {
    return {
      ok: false,
      error: error?.message ?? "Course is not yet eligible for certificate issuance.",
    };
  }

  revalidatePath("/student/motivation");
  revalidatePath("/student/profile");
  return { ok: true, data: { certificateNumber: data.certificate_number } };
}

const submitCourseReviewSchema = z.object({
  courseId: z.string().uuid(),
  rating: z.coerce.number().int().min(1).max(5),
  comment: z.string().trim().max(2500).optional(),
  improvementSuggestions: z.string().trim().max(2000).optional(),
});

export async function studentSaveCourseReviewAction(
  input: z.infer<typeof submitCourseReviewSchema>,
): Promise<ServiceResult<{ reviewId: string }>> {
  const auth = await requireRole(["student", "teacher", "admin"]);
  if (!auth.ok) return auth;

  const parsed = submitCourseReviewSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid course review.",
    };
  }

  const supabase = await createSupabaseServerClient();
  const studentId = auth.data.userId;

  const { data: enrollment } = await supabase
    .from("course_enrollments")
    .select("id")
    .eq("course_id", parsed.data.courseId)
    .eq("student_id", studentId)
    .maybeSingle();

  if (!enrollment) {
    return {
      ok: false,
      error: "Only students who have completed 100% of this course can submit a course rating.",
    };
  }

  const progress = await recalculateEnrollmentProgress({
    supabase,
    courseId: parsed.data.courseId,
    studentId,
  });
  if (!progress.ok) return progress;
  if (progress.data.courseProgressPercent < 100) {
    return {
      ok: false,
      error: "Only students who have completed 100% of this course can submit a course rating.",
    };
  }

  const { data: existing } = await supabase
    .from("course_reviews")
    .select("id")
    .eq("course_id", parsed.data.courseId)
    .eq("student_id", studentId)
    .maybeSingle();

  if (existing) {
    const { data, error } = await supabase
      .from("course_reviews")
      .update({
        rating: parsed.data.rating,
        comment: parsed.data.comment || null,
        improvement_suggestions: parsed.data.improvementSuggestions || null,
      })
      .eq("id", existing.id)
      .eq("student_id", studentId)
      .select("id")
      .single();

    if (error || !data) {
      return { ok: false, error: error?.message ?? "Failed to update course rating." };
    }
    revalidatePath("/student/ratings");
    revalidatePath("/student/my-learning");
    revalidatePath("/student/courses");
    return { ok: true, data: { reviewId: data.id } };
  }

  const { data, error } = await supabase
    .from("course_reviews")
    .insert({
      course_id: parsed.data.courseId,
      student_id: studentId,
      rating: parsed.data.rating,
      comment: parsed.data.comment || null,
      improvement_suggestions: parsed.data.improvementSuggestions || null,
      is_published: true,
      moderation_status: "approved",
    })
    .select("id")
    .single();

  if (error || !data) {
    return { ok: false, error: error?.message ?? "Failed to submit course rating." };
  }

  // Notify course teacher of new review
  const { data: courseRow } = await supabase
    .from("courses")
    .select("title, teacher_id")
    .eq("id", parsed.data.courseId)
    .maybeSingle();
  if (courseRow?.teacher_id) {
    await supabase.rpc("dispatch_event_notification", {
      p_recipient_ids: [courseRow.teacher_id],
      p_type: "review",
      p_title: `New Course Review (${parsed.data.rating}★)`,
      p_body: `A student rated "${courseRow.title}" ${parsed.data.rating}/5 stars.`,
      p_course_id: parsed.data.courseId,
      p_action_url: "/teacher/ratings",
      p_metadata: { reviewId: data.id },
      p_is_announcement: false,
      p_target_scope: "individual",
    });
  }

  revalidatePath("/student/ratings");
  revalidatePath("/student/my-learning");
  revalidatePath("/student/courses");
  revalidatePath("/teacher/ratings");
  return { ok: true, data: { reviewId: data.id } };
}

const submitTeacherReviewSchema = z.object({
  courseId: z.string().uuid(),
  teacherId: z.string().uuid(),
  rating: z.coerce.number().int().min(1).max(5),
  comment: z.string().trim().max(2500).optional(),
  improvementSuggestions: z.string().trim().max(2000).optional(),
});

export async function studentSaveTeacherReviewAction(
  input: z.infer<typeof submitTeacherReviewSchema>,
): Promise<ServiceResult<{ reviewId: string }>> {
  const auth = await requireRole(["student", "teacher", "admin"]);
  if (!auth.ok) return auth;

  const parsed = submitTeacherReviewSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid teacher review.",
    };
  }

  const supabase = await createSupabaseServerClient();
  const studentId = auth.data.userId;

  const { data: existing } = await supabase
    .from("teacher_reviews")
    .select("id")
    .eq("teacher_id", parsed.data.teacherId)
    .eq("student_id", studentId)
    .eq("course_id", parsed.data.courseId)
    .maybeSingle();

  if (existing) {
    const { data, error } = await supabase
      .from("teacher_reviews")
      .update({
        rating: parsed.data.rating,
        comment: parsed.data.comment || null,
        improvement_suggestions: parsed.data.improvementSuggestions || null,
      })
      .eq("id", existing.id)
      .eq("student_id", studentId)
      .select("id")
      .single();

    if (error || !data) {
      return { ok: false, error: error?.message ?? "Failed to update teacher rating." };
    }
    revalidatePath("/student/ratings");
    revalidatePath("/student/my-learning");
    revalidatePath("/teacher/ratings");
    return { ok: true, data: { reviewId: data.id } };
  }

  const { data, error } = await supabase
    .from("teacher_reviews")
    .insert({
      teacher_id: parsed.data.teacherId,
      student_id: studentId,
      course_id: parsed.data.courseId,
      rating: parsed.data.rating,
      comment: parsed.data.comment || null,
      improvement_suggestions: parsed.data.improvementSuggestions || null,
      is_published: true,
      moderation_status: "approved",
    })
    .select("id")
    .single();

  if (error || !data) {
    return { ok: false, error: error?.message ?? "Failed to submit teacher rating." };
  }

  await supabase.rpc("dispatch_event_notification", {
    p_recipient_ids: [parsed.data.teacherId],
    p_type: "review",
    p_title: `New Instructor Rating (${parsed.data.rating}★)`,
    p_body: `A student submitted a ${parsed.data.rating}/5 instructor rating.`,
    p_course_id: parsed.data.courseId,
    p_action_url: "/teacher/ratings",
    p_metadata: { reviewId: data.id },
    p_is_announcement: false,
    p_target_scope: "individual",
  });

  revalidatePath("/student/ratings");
  revalidatePath("/student/my-learning");
  revalidatePath("/teacher/ratings");
  return { ok: true, data: { reviewId: data.id } };
}

export async function studentMarkNotificationsReadAction(): Promise<
  ServiceResult<{ updated: boolean }>
> {
  const auth = await requireRole(["student", "teacher", "admin"]);
  if (!auth.ok) return auth;

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("notification_recipients")
    .update({
      is_read: true,
      read_at: new Date().toISOString(),
    })
    .eq("recipient_id", auth.data.userId)
    .eq("is_read", false);

  if (error) return { ok: false, error: error.message };
  revalidatePath("/student");
  return { ok: true, data: { updated: true } };
}

// -----------------------------------------------------------------------------
// 5. PART 8 — SECURE EXAMINATION ATTEMPT, AUTO-SAVE, VIOLATIONS & SUBMISSION
// -----------------------------------------------------------------------------
const startExamAttemptSchema = z.object({
  examId: z.string().uuid(),
  cameraConsentGranted: z.boolean().default(false),
  guardianConsentConfirmed: z.boolean().default(false),
  cameraVerified: z.boolean().default(false),
});

export async function studentStartExamAttemptAction(
  input: z.infer<typeof startExamAttemptSchema>,
): Promise<ServiceResult<{ attemptId: string }>> {
  const auth = await requireRole(["student", "teacher", "admin"]);
  if (!auth.ok) return auth;

  const parsed = startExamAttemptSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid exam start parameters.",
    };
  }

  const supabase = await createSupabaseServerClient();
  const studentId = auth.data.userId;

  const { data: exam, error: examErr } = await supabase
    .from("exams")
    .select("*")
    .eq("id", parsed.data.examId)
    .maybeSingle();

  if (examErr || !exam) {
    return {
      ok: false,
      error: examErr?.message ?? "Examination not found or unavailable.",
    };
  }

  if (exam.status !== "published") {
    return { ok: false, error: "This examination is not currently open." };
  }

  const now = new Date();
  const effectiveStartIso = exam.available_from ?? exam.created_at;
  if (effectiveStartIso && new Date(effectiveStartIso) > now) {
    return { ok: false, error: "This examination has not started yet." };
  }
  if (exam.available_until && new Date(exam.available_until) < now) {
    return { ok: false, error: "The examination availability window has ended." };
  }

  if (
    auth.data.role === "student" &&
    exam.assigned_student_ids &&
    exam.assigned_student_ids.length > 0 &&
    !exam.assigned_student_ids.includes(studentId)
  ) {
    return { ok: false, error: "You are not assigned to this examination." };
  }

  // Camera monitoring and active stream verification are mandatory for every exam
  if (!parsed.data.cameraVerified) {
    return {
      ok: false,
      error: "A verified, active camera stream is required before entering any examination.",
    };
  }
  if (!parsed.data.cameraConsentGranted || !parsed.data.guardianConsentConfirmed) {
    return {
      ok: false,
      error:
        "Explicit camera monitoring and student/guardian privacy consent are required before starting this examination.",
    };
  }

  // Check existing attempts for this student
  const { data: existingAttempts, error: attErr } = await supabase
    .from("exam_attempts")
    .select("*")
    .eq("exam_id", exam.id)
    .eq("student_id", studentId)
    .order("attempt_number", { ascending: false });

  if (attErr) return { ok: false, error: attErr.message };

  const active = (existingAttempts ?? []).find((a) => a.status === "in_progress");
  if (active) {
    return { ok: true, data: { attemptId: active.id } };
  }

  // Block starting a new attempt if there is an unresolved PHONE_DETECTED violation awaiting teacher review
  if ((existingAttempts ?? []).length > 0) {
    const attemptIds = (existingAttempts ?? []).map((a) => a.id);
    const { data: pendingPhoneEvents } = await supabase
      .from("exam_violations")
      .select("id")
      .in("attempt_id", attemptIds)
      .eq("violation_type", "PHONE_DETECTED")
      .eq("review_status", "pending")
      .limit(1);

    if ((pendingPhoneEvents ?? []).length > 0) {
      return {
        ok: false,
        error:
          "A previous attempt has a pending AI phone-detection event awaiting instructor review. Please wait for your instructor's decision before starting a new attempt.",
      };
    }
  }

  const usedCount = (existingAttempts ?? []).length;
  if (usedCount >= exam.max_attempts) {
    return {
      ok: false,
      error: `Maximum allowed attempts (${exam.max_attempts}) reached for this examination.`,
    };
  }

  // Fetch questions and prepare randomized / multi-version question draw
  const { data: allQuestions } = await supabase
    .from("questions")
    .select("id, position")
    .eq("exam_id", exam.id)
    .order("position", { ascending: true });

  const questionIds = (allQuestions ?? []).map((q) => q.id);
  const assignedVersion = exam.version_count > 1 ? (usedCount % exam.version_count) + 1 : 1;

  let drawnIds = [...questionIds];
  if (exam.shuffle_questions || exam.version_count > 1) {
    for (let i = drawnIds.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = drawnIds[i]!;
      drawnIds[i] = drawnIds[j]!;
      drawnIds[j] = tmp;
    }
  }
  if (exam.random_question_count && exam.random_question_count > 0) {
    drawnIds = drawnIds.slice(0, exam.random_question_count);
  }

  const expiresAt = new Date(now.getTime() + exam.duration_minutes * 60 * 1000).toISOString();

  const { data: created, error: createErr } = await supabase
    .from("exam_attempts")
    .insert({
      exam_id: exam.id,
      student_id: studentId,
      attempt_number: usedCount + 1,
      status: "in_progress",
      started_at: now.toISOString(),
      expires_at: expiresAt,
      assigned_version: assignedVersion,
      assigned_question_ids: drawnIds,
      camera_consent_granted: true,
      guardian_consent_confirmed: true,
      consent_recorded_at:
        parsed.data.cameraConsentGranted || parsed.data.guardianConsentConfirmed
          ? now.toISOString()
          : null,
    })
    .select("id")
    .single();

  if (createErr || !created) {
    return {
      ok: false,
      error: createErr?.message ?? "Failed to start examination attempt.",
    };
  }

  revalidatePath("/student/exams");
  revalidatePath(`/student/exams/${exam.id}`);
  return { ok: true, data: { attemptId: created.id } };
}

const saveAnswerSchema = z.object({
  examId: z.string().uuid(),
  attemptId: z.string().uuid(),
  questionId: z.string().uuid(),
  selectedOptionId: z.string().uuid().nullable().optional(),
  selectedOptionIds: z.array(z.string().uuid()).default([]),
  answerText: z.string().max(15000).nullable().optional(),
});

export async function studentSaveExamAnswerAction(
  input: z.infer<typeof saveAnswerSchema>,
): Promise<ServiceResult<{ savedAt: string }>> {
  const auth = await requireRole(["student", "teacher", "admin"]);
  if (!auth.ok) return auth;

  const parsed = saveAnswerSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid answer payload.",
    };
  }

  const supabase = await createSupabaseServerClient();
  const { data: attemptCheck } = await supabase
    .from("exam_attempts")
    .select("id, is_paused, status")
    .eq("id", parsed.data.attemptId)
    .eq("student_id", auth.data.userId)
    .maybeSingle();

  if (!attemptCheck || attemptCheck.status !== "in_progress") {
    return { ok: false, error: "Active examination attempt not found." };
  }
  if (attemptCheck.is_paused) {
    return {
      ok: false,
      error: "Exam is paused awaiting instructor approval before resuming.",
    };
  }

  const { data: existing } = await supabase
    .from("student_answers")
    .select("id")
    .eq("attempt_id", parsed.data.attemptId)
    .eq("question_id", parsed.data.questionId)
    .maybeSingle();

  const nowIso = new Date().toISOString();

  if (existing) {
    const { error } = await supabase
      .from("student_answers")
      .update({
        selected_option_id: parsed.data.selectedOptionId ?? null,
        selected_option_ids: parsed.data.selectedOptionIds,
        answer_text: parsed.data.answerText ?? null,
        answered_at: nowIso,
      })
      .eq("id", existing.id);

    if (error) return { ok: false, error: error.message };
  } else {
    const { error } = await supabase.from("student_answers").insert({
      attempt_id: parsed.data.attemptId,
      question_id: parsed.data.questionId,
      selected_option_id: parsed.data.selectedOptionId ?? null,
      selected_option_ids: parsed.data.selectedOptionIds,
      answer_text: parsed.data.answerText ?? null,
      answered_at: nowIso,
    });

    if (error) return { ok: false, error: error.message };
  }

  return { ok: true, data: { savedAt: nowIso } };
}

const draftAnswerInlineSchema = z
  .object({
    questionId: z.string().uuid(),
    selectedOptionId: z.string().uuid().nullable().optional(),
    selectedOptionIds: z.array(z.string().uuid()).default([]),
    answerText: z.string().max(15000).nullable().optional(),
  })
  .optional();

const logViolationSchema = z.object({
  attemptId: z.string().uuid(),
  violationType: z.string().trim().min(2).max(80),
  severity: z.enum(["low", "medium", "high", "critical"]).default("medium"),
  pauseExam: z.boolean().default(false),
  remainingSeconds: z.coerce.number().int().min(0).optional(),
  draftAnswer: draftAnswerInlineSchema,
  details: z.record(z.string(), z.unknown()).default({}),
});

async function flushDraftAnswerBeforePause(params: {
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>;
  attemptId: string;
  draftAnswer: z.infer<typeof draftAnswerInlineSchema>;
  nowIso: string;
}) {
  const draft = params.draftAnswer;
  if (
    !draft ||
    (!draft.selectedOptionId &&
      draft.selectedOptionIds.length === 0 &&
      !(draft.answerText && draft.answerText.trim().length > 0))
  ) {
    return;
  }

  const { data: existing } = await params.supabase
    .from("student_answers")
    .select("id")
    .eq("attempt_id", params.attemptId)
    .eq("question_id", draft.questionId)
    .maybeSingle();

  if (existing) {
    await params.supabase
      .from("student_answers")
      .update({
        selected_option_id: draft.selectedOptionId ?? null,
        selected_option_ids: draft.selectedOptionIds,
        answer_text: draft.answerText ?? null,
        answered_at: params.nowIso,
      })
      .eq("id", existing.id);
  } else {
    await params.supabase.from("student_answers").insert({
      attempt_id: params.attemptId,
      question_id: draft.questionId,
      selected_option_id: draft.selectedOptionId ?? null,
      selected_option_ids: draft.selectedOptionIds,
      answer_text: draft.answerText ?? null,
      answered_at: params.nowIso,
    });
  }
}

export async function studentLogExamViolationAction(
  input: z.infer<typeof logViolationSchema>,
): Promise<ServiceResult<{ recorded: boolean; paused: boolean }>> {
  const auth = await requireRole(["student", "teacher", "admin"]);
  if (!auth.ok) return auth;

  const parsed = logViolationSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid violation payload.",
    };
  }

  const supabase = await createSupabaseServerClient();
  const nowIso = new Date().toISOString();

  const { data: attempt } = await supabase
    .from("exam_attempts")
    .select("id, exam_id, expires_at, is_paused, status")
    .eq("id", parsed.data.attemptId)
    .eq("student_id", auth.data.userId)
    .maybeSingle();

  if (!attempt || attempt.status !== "in_progress") {
    return { ok: false, error: "Active examination attempt not found." };
  }

  // Save current answer before pausing so student progress is preserved atomically
  if (parsed.data.pauseExam && !attempt.is_paused && parsed.data.draftAnswer) {
    await flushDraftAnswerBeforePause({
      supabase,
      attemptId: attempt.id,
      draftAnswer: parsed.data.draftAnswer,
      nowIso,
    });
  }

  const enrichedDetails = {
    ...parsed.data.details,
    recordedAt: nowIso,
  };

  if (parsed.data.pauseExam) {
    const rpcPause = await supabase.rpc("pause_exam_attempt", {
      p_attempt_id: attempt.id,
      p_reason: parsed.data.violationType,
      p_severity: parsed.data.severity,
      p_client_remaining_seconds: parsed.data.remainingSeconds ?? null,
      p_details: enrichedDetails as Json,
    });

    if (rpcPause.error) {
      // Fallback when Migration 28 RPC has not been manually executed yet
      const serverRem = Math.max(
        0,
        Math.floor((new Date(attempt.expires_at).getTime() - Date.now()) / 1000),
      );
      const computedRem =
        typeof parsed.data.remainingSeconds === "number"
          ? Math.min(serverRem, Math.max(0, parsed.data.remainingSeconds))
          : serverRem;

      if (!attempt.is_paused) {
        await supabase
          .from("exam_attempts")
          .update({
            is_paused: true,
            paused_at: nowIso,
            remaining_seconds: computedRem,
            paused_reason: parsed.data.violationType,
            resume_status: "pending",
          })
          .eq("id", attempt.id)
          .eq("student_id", auth.data.userId);
      }

      const { error: violErr } = await supabase.from("exam_violations").insert({
        attempt_id: parsed.data.attemptId,
        student_id: auth.data.userId,
        violation_type: parsed.data.violationType,
        severity: parsed.data.severity,
        triggered_pause: true,
        details: enrichedDetails as Json,
      });

      if (violErr) return { ok: false, error: violErr.message };
    }
  } else {
    const { error } = await supabase.from("exam_violations").insert({
      attempt_id: parsed.data.attemptId,
      student_id: auth.data.userId,
      violation_type: parsed.data.violationType,
      severity: parsed.data.severity,
      triggered_pause: false,
      details: enrichedDetails as Json,
    });

    if (error) return { ok: false, error: error.message };
  }

  // Note: Teacher notification is dispatched automatically by the database trigger
  // `on_exam_violation_logged` (`private.handle_exam_violation_insert`), avoiding duplicate alerts.

  revalidatePath("/teacher");
  revalidatePath("/teacher/exams");
  revalidatePath("/teacher/assignments");
  revalidatePath(`/student/exams/${attempt.exam_id}`);
  revalidatePath("/student/ai-assistant");
  return { ok: true, data: { recorded: true, paused: parsed.data.pauseExam } };
}

const logPhoneDetectionSchema = z.object({
  attemptId: z.string().uuid(),
  confidence: z.coerce.number().min(0).max(1),
  source: z.string().trim().min(2).max(120),
  remainingSeconds: z.coerce.number().int().min(0).optional(),
  draftAnswer: draftAnswerInlineSchema,
  details: z.record(z.string(), z.unknown()).default({}),
});

/**
 * Records an AI phone-detection incident, saves current answers, immediately pauses
 * the exam timer, notifies the teacher, and requires teacher authorization before resuming.
 */
export async function studentLogPhoneDetectionAction(
  input: z.infer<typeof logPhoneDetectionSchema>,
): Promise<ServiceResult<{ recorded: boolean; paused: boolean }>> {
  const auth = await requireRole(["student", "teacher", "admin"]);
  if (!auth.ok) return auth;

  const parsed = logPhoneDetectionSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid phone-detection payload.",
    };
  }

  const supabase = await createSupabaseServerClient();
  const nowIso = new Date().toISOString();

  const { data: attempt } = await supabase
    .from("exam_attempts")
    .select("id, exam_id, expires_at, is_paused, status")
    .eq("id", parsed.data.attemptId)
    .eq("student_id", auth.data.userId)
    .maybeSingle();

  if (!attempt || attempt.status !== "in_progress") {
    return { ok: false, error: "Active examination attempt not found." };
  }

  if (!attempt.is_paused && parsed.data.draftAnswer) {
    await flushDraftAnswerBeforePause({
      supabase,
      attemptId: attempt.id,
      draftAnswer: parsed.data.draftAnswer,
      nowIso,
    });
  }

  const enrichedDetails = {
    ...parsed.data.details,
    confidence: parsed.data.confidence,
    detectionSource: parsed.data.source,
    recordedAt: nowIso,
  };

  const rpcPause = await supabase.rpc("pause_exam_attempt", {
    p_attempt_id: attempt.id,
    p_reason: "PHONE_DETECTED",
    p_severity: "critical",
    p_client_remaining_seconds: parsed.data.remainingSeconds ?? null,
    p_details: enrichedDetails as Json,
    p_detection_confidence: parsed.data.confidence,
    p_detection_source: parsed.data.source,
  });

  if (rpcPause.error) {
    // Fallback when Migration 28 RPC has not been manually executed yet
    const serverRem = Math.max(
      0,
      Math.floor((new Date(attempt.expires_at).getTime() - Date.now()) / 1000),
    );
    const computedRem =
      typeof parsed.data.remainingSeconds === "number"
        ? Math.min(serverRem, Math.max(0, parsed.data.remainingSeconds))
        : serverRem;

    if (!attempt.is_paused) {
      const { error: pauseErr } = await supabase
        .from("exam_attempts")
        .update({
          is_paused: true,
          paused_at: nowIso,
          remaining_seconds: computedRem,
          paused_reason: "PHONE_DETECTED",
          resume_status: "pending",
        })
        .eq("id", attempt.id)
        .eq("student_id", auth.data.userId);

      if (pauseErr) {
        return { ok: false, error: pauseErr.message };
      }
    }

    const { error: violErr } = await supabase.from("exam_violations").insert({
      attempt_id: parsed.data.attemptId,
      student_id: auth.data.userId,
      violation_type: "PHONE_DETECTED",
      severity: "critical",
      triggered_pause: true,
      details: enrichedDetails as Json,
    });

    if (violErr) {
      return { ok: false, error: violErr.message };
    }
  }

  revalidatePath("/teacher");
  revalidatePath("/teacher/exams");
  revalidatePath(`/student/exams/${attempt.exam_id}`);
  revalidatePath("/student/ai-assistant");
  return { ok: true, data: { recorded: true, paused: true } };
}

const confirmExamResumeSchema = z.object({
  examId: z.string().uuid(),
  attemptId: z.string().uuid(),
  cameraVerified: z.boolean(),
  cameraConsentGranted: z.boolean(),
});

/**
 * Completes the 2-step resume handshake after the teacher approves resumption and
 * the student re-verifies a live camera stream.
 */
export async function studentConfirmExamResumeAction(
  input: z.infer<typeof confirmExamResumeSchema>,
): Promise<ServiceResult<{ expiresAt: string; remainingSeconds: number }>> {
  const auth = await requireRole(["student", "teacher", "admin"]);
  if (!auth.ok) return auth;

  const parsed = confirmExamResumeSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Invalid exam resume confirmation parameters." };
  }

  if (!parsed.data.cameraVerified || !parsed.data.cameraConsentGranted) {
    return {
      ok: false,
      error: "Live camera verification and consent are required before resuming.",
    };
  }

  const supabase = await createSupabaseServerClient();

  const rpcRes = await supabase.rpc("student_confirm_exam_resumed", {
    p_attempt_id: parsed.data.attemptId,
  });

  if (!rpcRes.error && rpcRes.data && typeof rpcRes.data === "object") {
    const payload = rpcRes.data as { expires_at?: string; remaining_seconds?: number };
    revalidatePath(`/student/exams/${parsed.data.examId}`);
    revalidatePath("/student/ai-assistant");
    revalidatePath("/teacher/exams");
    return {
      ok: true,
      data: {
        expiresAt: payload.expires_at ?? new Date(Date.now() + 60000).toISOString(),
        remainingSeconds: Number(payload.remaining_seconds ?? 60),
      },
    };
  }

  // Fallback when Migration 28 RPC has not been manually executed yet
  const { data: attempt } = await supabase
    .from("exam_attempts")
    .select("*")
    .eq("id", parsed.data.attemptId)
    .eq("student_id", auth.data.userId)
    .maybeSingle();

  if (!attempt || attempt.status !== "in_progress") {
    return { ok: false, error: "Active examination attempt not found." };
  }

  if (attempt.resume_status !== "approved") {
    return {
      ok: false,
      error: "Instructor authorization is required before resuming this examination.",
    };
  }

  const resumeSec = Math.max(
    30,
    attempt.remaining_seconds ??
      Math.max(30, Math.floor((new Date(attempt.expires_at).getTime() - Date.now()) / 1000)),
  );
  const nextExpiresAt = new Date(Date.now() + resumeSec * 1000).toISOString();

  const { error: updateErr } = await supabase
    .from("exam_attempts")
    .update({
      is_paused: false,
      paused_at: null,
      resume_status: "none",
      remaining_seconds: resumeSec,
      expires_at: nextExpiresAt,
      camera_consent_granted: true,
    })
    .eq("id", attempt.id)
    .eq("student_id", auth.data.userId);

  if (updateErr) {
    return { ok: false, error: updateErr.message };
  }

  revalidatePath(`/student/exams/${parsed.data.examId}`);
  revalidatePath("/student/ai-assistant");
  revalidatePath("/teacher/exams");
  return {
    ok: true,
    data: {
      expiresAt: nextExpiresAt,
      remainingSeconds: resumeSec,
    },
  };
}

export async function studentSubmitExamAttemptAction(params: {
  examId: string;
  attemptId: string;
}): Promise<
  ServiceResult<{
    scorePercent: number;
    passed: boolean;
    isPublished: boolean;
  }>
> {
  const auth = await requireRole(["student", "teacher", "admin"]);
  if (!auth.ok) return auth;

  const supabase = await createSupabaseServerClient();
  const { data: attemptState } = await supabase
    .from("exam_attempts")
    .select("is_paused")
    .eq("id", params.attemptId)
    .eq("student_id", auth.data.userId)
    .maybeSingle();

  if (attemptState?.is_paused) {
    return {
      ok: false,
      error: "This examination is paused awaiting instructor approval.",
    };
  }
  const { data, error } = await supabase.rpc("submit_exam_attempt", {
    p_attempt_id: params.attemptId,
  });

  if (error || !data) {
    return {
      ok: false,
      error: error?.message ?? "Failed to submit and grade examination.",
    };
  }

  revalidatePath("/student");
  revalidatePath("/student/exams");
  revalidatePath(`/student/exams/${params.examId}`);
  revalidatePath("/student/performance");
  revalidatePath("/teacher");
  revalidatePath("/teacher/grading");

  return {
    ok: true,
    data: {
      scorePercent: Number(data.score_percent ?? 0),
      passed: Boolean(data.passed),
      isPublished: Boolean(data.is_published),
    },
  };
}

// -----------------------------------------------------------------------------
// 6. STUDENT ASSIGNMENT DRAFT & SUBMISSION ACTION
// -----------------------------------------------------------------------------
const saveAssignmentSubmissionSchema = z.object({
  assignmentId: z.string().uuid(),
  submissionText: z.string().trim().max(25000).optional(),
  attachmentStoragePath: z.string().trim().max(500).nullable().optional(),
  attachmentFileName: z.string().trim().max(240).nullable().optional(),
  attachmentMimeType: z.string().trim().max(140).nullable().optional(),
  attachmentFileSizeBytes: z.coerce.number().int().min(1).nullable().optional(),
  isDraft: z.boolean().default(false),
});

export async function studentSaveAssignmentSubmissionAction(
  input: z.infer<typeof saveAssignmentSubmissionSchema>,
): Promise<ServiceResult<{ submissionId: string; status: string }>> {
  const auth = await requireRole(["student", "teacher", "admin"]);
  if (!auth.ok) return auth;

  const parsed = saveAssignmentSubmissionSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid submission payload.",
    };
  }

  const supabase = await createSupabaseServerClient();
  const studentId = auth.data.userId;
  const studentName = auth.data.fullName?.trim() || auth.data.email || "Student";

  const { data: asg, error: asgErr } = await supabase
    .from("assignments")
    .select("*")
    .eq("id", parsed.data.assignmentId)
    .maybeSingle();

  if (asgErr || !asg || !asg.is_published) {
    return {
      ok: false,
      error: asgErr?.message ?? "Assignment not found or unavailable.",
    };
  }

  const cleanText = parsed.data.submissionText?.trim() || null;
  const cleanPath = parsed.data.attachmentStoragePath || null;

  if (!parsed.data.isDraft && !cleanText && !cleanPath) {
    return {
      ok: false,
      error: "Please write an answer or upload an assignment file before submitting.",
    };
  }

  const now = new Date();
  const isPastDue = Boolean(asg.due_at && new Date(asg.due_at) < now);

  if (!parsed.data.isDraft && isPastDue && !asg.allow_late_submissions) {
    return {
      ok: false,
      error: "The deadline for this assignment has passed and late submissions are closed.",
    };
  }

  const nextStatus: "draft" | "submitted" | "late" = parsed.data.isDraft
    ? "draft"
    : isPastDue
      ? "late"
      : "submitted";

  const { data: existing } = await supabase
    .from("assignment_submissions")
    .select(
      "id, is_grade_published, status, attachment_storage_path, attachment_file_name, attachment_mime_type",
    )
    .eq("assignment_id", asg.id)
    .eq("student_id", studentId)
    .maybeSingle();

  if (existing?.is_grade_published || existing?.status === "graded") {
    return {
      ok: false,
      error: "This assignment has already been graded and locked.",
    };
  }

  let submissionId = existing?.id ?? "";

  if (existing) {
    // Preserve previous file version when replacing an uploaded submission file
    if (
      existing.attachment_storage_path &&
      cleanPath &&
      existing.attachment_storage_path !== cleanPath
    ) {
      const { count } = await supabase
        .from("assignment_submission_versions")
        .select("id", { count: "exact", head: true })
        .eq("submission_id", existing.id);

      await supabase.from("assignment_submission_versions").insert({
        submission_id: existing.id,
        student_id: studentId,
        storage_bucket: "assignment-attachments",
        storage_path: existing.attachment_storage_path,
        file_name:
          existing.attachment_file_name ||
          existing.attachment_storage_path.split("/").pop() ||
          "submission",
        mime_type: existing.attachment_mime_type || "application/octet-stream",
        version_number: (count ?? 0) + 1,
      });
    }

    const { data, error } = await supabase
      .from("assignment_submissions")
      .update({
        submission_text: cleanText,
        attachment_storage_path: cleanPath,
        attachment_file_name: parsed.data.attachmentFileName ?? null,
        attachment_mime_type: parsed.data.attachmentMimeType ?? null,
        status: nextStatus,
        submitted_at: now.toISOString(),
      })
      .eq("id", existing.id)
      .eq("student_id", studentId)
      .select("id")
      .single();

    if (error || !data) {
      return {
        ok: false,
        error: error?.message ?? "Failed to update assignment submission.",
      };
    }
    submissionId = data.id;
  } else {
    const { data, error } = await supabase
      .from("assignment_submissions")
      .insert({
        assignment_id: asg.id,
        student_id: studentId,
        submission_text: cleanText,
        attachment_storage_path: cleanPath,
        attachment_file_name: parsed.data.attachmentFileName ?? null,
        attachment_mime_type: parsed.data.attachmentMimeType ?? null,
        status: nextStatus,
        submitted_at: now.toISOString(),
      })
      .select("id")
      .single();

    if (error || !data) {
      return {
        ok: false,
        error: error?.message ?? "Failed to save assignment submission.",
      };
    }
    submissionId = data.id;
  }

  if (!parsed.data.isDraft) {
    const { data: courseRow } = await supabase
      .from("courses")
      .select("teacher_id, title")
      .eq("id", asg.course_id)
      .maybeSingle();

    if (courseRow?.teacher_id) {
      await supabase.rpc("dispatch_event_notification", {
        p_recipient_ids: [courseRow.teacher_id],
        p_type: "assignment",
        p_title: `Assignment Submitted: ${asg.title}`,
        p_body: `${studentName} submitted "${asg.title}"${nextStatus === "late" ? " (Late)" : ""}.`,
        p_course_id: asg.course_id,
        p_action_url: "/teacher/assignments",
        p_metadata: { assignmentId: asg.id, submissionId },
        p_is_announcement: false,
        p_target_scope: "individual",
      });
    }
  }

  revalidatePath("/student");
  revalidatePath("/student/assignments");
  revalidatePath("/teacher");
  revalidatePath("/teacher/assignments");
  revalidatePath("/teacher/grading");
  return { ok: true, data: { submissionId, status: nextStatus } };
}

export async function studentToggleLessonCompletionAction(params: {
  courseId: string;
  lessonId: string;
  completed: boolean;
}): Promise<ServiceResult<{ courseProgressPercent: number }>> {
  const auth = await requireRole(["student", "teacher", "admin"]);
  if (!auth.ok) return auth;

  const supabase = await createSupabaseServerClient();
  const studentId = auth.data.userId;
  const nowIso = new Date().toISOString();
  const { data: lesson, error: lessonError } = await supabase
    .from("lessons")
    .select("course_id, is_published, scheduled_publish_at")
    .eq("id", params.lessonId)
    .eq("course_id", params.courseId)
    .maybeSingle();

  if (lessonError) return { ok: false, error: lessonError.message };
  if (
    !lesson ||
    !lesson.is_published ||
    (lesson.scheduled_publish_at && new Date(lesson.scheduled_publish_at).getTime() > Date.now())
  ) {
    return { ok: false, error: "This lesson is not currently available." };
  }

  const { data: existing } = await supabase
    .from("lesson_progress")
    .select("id")
    .eq("lesson_id", params.lessonId)
    .eq("student_id", studentId)
    .maybeSingle();

  if (existing) {
    const { error } = await supabase
      .from("lesson_progress")
      .update({
        is_completed: params.completed,
        completed_at: params.completed ? nowIso : null,
      })
      .eq("id", existing.id);
    if (error) return { ok: false, error: error.message };
  } else {
    const { error } = await supabase.from("lesson_progress").insert({
      course_id: params.courseId,
      lesson_id: params.lessonId,
      student_id: studentId,
      is_completed: params.completed,
      completed_at: params.completed ? nowIso : null,
      watched_seconds: params.completed ? 60 : 0,
    });
    if (error) return { ok: false, error: error.message };
  }

  const recalculated = await recalculateEnrollmentProgress({
    supabase,
    courseId: params.courseId,
    studentId,
  });
  if (!recalculated.ok) return recalculated;

  if (recalculated.data.courseProgressPercent >= 100) {
    await supabase.rpc("issue_my_course_certificate", {
      p_course_id: params.courseId,
    });
  }

  revalidatePath("/student");
  revalidatePath("/student/my-learning");
  revalidatePath("/student/courses");
  revalidatePath(`/student/courses/${params.lessonId}`);
  revalidatePath("/student/performance");
  return recalculated;
}
