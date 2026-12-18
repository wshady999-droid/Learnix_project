function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function getExamProctoringNotificationTarget(
  actionUrl: string | null,
  metadata: unknown,
): string | null {
  if (!isRecord(metadata)) return null;

  const record = metadata;
  const examId = record.exam_id;
  const attemptId = record.attempt_id;
  const violationId = record.violation_id;
  const violationType = record.violation_type;
  const isProctoringNotification =
    typeof violationType === "string" ||
    typeof violationId === "string" ||
    actionUrl?.includes("/teacher/exams");

  if (!isProctoringNotification || typeof examId !== "string" || typeof attemptId !== "string") {
    return null;
  }

  const params = new URLSearchParams({ tab: "roster", examId, attemptId });
  if (typeof violationId === "string") {
    params.set("violationId", violationId);
  }
  if (typeof violationType === "string" && violationType.trim()) {
    params.set("violationType", violationType.trim().toUpperCase());
  }

  return `/teacher/exams?${params.toString()}#exam-detection-events`;
}
