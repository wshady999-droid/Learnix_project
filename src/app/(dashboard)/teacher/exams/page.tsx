import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";

import { ErrorState } from "@/components/feedback/error-state";
import { LoadingState } from "@/components/feedback/loading-state";
import { TeacherExamsClient } from "@/components/teacher/teacher-exams-client";
import { getTeacherExamBuilderData } from "@/services/teacher/queries";

type TeacherExamsPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function getUuidParam(value: string | string[] | undefined): string | null {
  return typeof value === "string" && UUID_PATTERN.test(value) ? value : null;
}

export const metadata: Metadata = {
  title: "Smart Examination Builder | Learnix Teacher",
  description:
    "Author multi-version examinations with MCQ, True/False, and Essay items, diagrams, and random bank selection.",
};

async function TeacherExamsLoader({ searchParams }: TeacherExamsPageProps) {
  await connection();
  const query = await searchParams;
  const examId = getUuidParam(query.examId);
  const attemptId = getUuidParam(query.attemptId);
  const violationId = getUuidParam(query.violationId);
  const notificationFocus = examId && attemptId ? { examId, attemptId, violationId } : undefined;
  const res = await getTeacherExamBuilderData(notificationFocus);
  if (!res.ok) {
    return <ErrorState description={res.error} />;
  }
  return <TeacherExamsClient data={res.data} />;
}

export default function TeacherExamsPage({ searchParams }: TeacherExamsPageProps) {
  return (
    <Suspense fallback={<LoadingState />}>
      <TeacherExamsLoader searchParams={searchParams} />
    </Suspense>
  );
}
