"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Award,
  BookOpen,
  Camera,
  ClipboardCheck,
  FileCheck2,
  PlayCircle,
  ShieldCheck,
} from "lucide-react";

import { EmptyState } from "@/components/feedback/empty-state";
import { useLocale } from "@/components/i18n/locale-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { getStudentDictionary } from "@/i18n/student-dictionaries";
import type { StudentExamsCenterData } from "@/services/student/queries";

interface StudentExamsClientProps {
  data: StudentExamsCenterData;
}

const DARK_GLASS_CARD =
  "w-full border-border bg-card text-foreground backdrop-blur-xl shadow-[0_10px_34px_rgba(0,0,0,0.35),inset_0_1px_0_rgba(255,255,255,0.06)]";

const DARK_GLASS_ROW =
  "flex w-full flex-col items-center justify-between gap-4 rounded-xl border border-border bg-muted/60 p-4 backdrop-blur-md transition-colors hover:border-[#C99A22]/35 hover:bg-muted/60 md:flex-row";

const DARK_GLASS_ACTIVE_ROW =
  "flex w-full flex-col items-center justify-between gap-4 rounded-xl border border-[#C99A22]/50 bg-muted/60 p-4 backdrop-blur-md shadow-[0_0_24px_rgba(201,154,34,0.12)] transition-colors hover:bg-card md:flex-row";

export function StudentExamsClient({ data }: StudentExamsClientProps) {
  const { locale } = useLocale();
  const t = getStudentDictionary(locale);
  const [activeTab, setActiveTab] = useState<"available" | "history">("available");

  // ✅ تحصين البيانات ضد أي قيم غير معرّفة (Undefined)
  const safeExams = useMemo(() => data?.exams || [], [data?.exams]);
  const safeAttempts = useMemo(() => data?.attempts || [], [data?.attempts]);
  const safeEnrolledCourses = useMemo(() => data?.enrolledCourses || [], [data?.enrolledCourses]);

  const courseExamGroups = useMemo(() => {
    const enrolledList =
      safeEnrolledCourses.length > 0
        ? safeEnrolledCourses
        : Array.from(
            new Map(
              safeExams.map((e) => [
                e.course_id,
                {
                  id: e.course_id,
                  code: e.courseCode,
                  title: e.courseTitle,
                },
              ]),
            ).values(),
          );

    return enrolledList.map((course) => {
      const courseExams = safeExams.filter((e) => e.course_id === course.id);
      const completedExamsCount = courseExams.filter(
        (e) => !e.activeAttemptId && (e.attemptsUsed || 0) > 0,
      ).length;
      const inProgressExamsCount = courseExams.filter((e) => Boolean(e.activeAttemptId)).length;

      return {
        course,
        exams: courseExams,
        totalExams: courseExams.length,
        completedExamsCount,
        inProgressExamsCount,
      };
    });
  }, [safeEnrolledCourses, safeExams]);

  function getExamStatusBadge(exam: StudentExamsCenterData["exams"][number]) {
    if (exam.activeAttemptId) {
      const activeAtt = safeAttempts.find((a) => a.id === exam.activeAttemptId);
      if (activeAtt?.resume_status === "approved") {
        return <Badge variant="gold">Resume Authorized</Badge>;
      }
      if (activeAtt?.is_paused) {
        return <Badge variant="destructive">Paused — Instructor Review</Badge>;
      }
      return <Badge variant="gold">In Progress</Badge>;
    }
    if (exam.availabilityStatus === "expired") {
      return <Badge variant="destructive">Exam Time Expired</Badge>;
    }
    if (exam.latestResult) {
      return (
        <Badge variant={exam.latestResult.passed ? "gold" : "destructive"}>
          {exam.latestResult.passed ? "Passed" : "Completed"} (
          {Number(exam.latestResult.score_percent || 0).toFixed(1)}%)
        </Badge>
      );
    }
    if ((exam.attemptsUsed || 0) > 0) {
      return <Badge variant="outline">Submitted</Badge>;
    }
    if (exam.availabilityStatus === "upcoming") {
      return <Badge variant="outline">Not Started</Badge>;
    }
    return <Badge variant="outline">Available</Badge>;
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">{t.exams.title}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t.exams.subtitle}</p>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button
          variant={activeTab === "available" ? "gold" : "outline"}
          size="sm"
          onClick={() => setActiveTab("available")}
        >
          {t.exams.tabAvailable} ({safeExams.length})
        </Button>
        <Button
          variant={activeTab === "history" ? "gold" : "outline"}
          size="sm"
          onClick={() => setActiveTab("history")}
        >
          {t.exams.tabHistory} ({safeAttempts.length})
        </Button>
      </div>

      {activeTab === "available" && (
        <div>
          {courseExamGroups.length === 0 ? (
            <EmptyState
              icon={ClipboardCheck}
              title={t.common.noRecordsTitle}
              description="Enroll in a course to access assigned examinations."
            />
          ) : (
            <div className="flex flex-col gap-6">
              {courseExamGroups.map((group) => (
                <Card key={group.course.id} className={DARK_GLASS_CARD}>
                  <CardHeader className="border-b border-border px-5 pt-4 pb-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-[#C99A22]/30 bg-[#C99A22]/10 text-[#C99A22]">
                          <BookOpen className="size-4" />
                        </div>
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge
                              variant="outline"
                              className="border-border bg-muted/60 font-mono text-[10px] text-foreground"
                            >
                              {group.course.code}
                            </Badge>
                            <CardTitle className="text-lg">{group.course.title}</CardTitle>
                          </div>
                          <CardDescription className="mt-0.5 text-xs">
                            {group.totalExams}{" "}
                            {group.totalExams === 1 ? "Available Exam" : "Available Exams"} •{" "}
                            {group.completedExamsCount} Completed
                          </CardDescription>
                        </div>
                      </div>
                      <Badge variant={group.totalExams > 0 ? "gold" : "outline"}>
                        {group.totalExams} {group.totalExams === 1 ? "Exam" : "Exams"}
                      </Badge>
                    </div>
                  </CardHeader>

                  <CardContent className="p-5">
                    {group.exams.length === 0 ? (
                      <p className="py-4 text-center text-xs text-muted-foreground">
                        No published examinations available for this course yet.
                      </p>
                    ) : (
                      <div className="flex flex-col gap-4">
                        {group.exams.map((exam) => {
                          const attemptsUsed = exam.attemptsUsed || 0;
                          const maxAttempts = exam.max_attempts || 1;
                          const canStartNew = attemptsUsed < maxAttempts;
                          return (
                            <div
                              key={exam.id}
                              className={
                                exam.activeAttemptId ? DARK_GLASS_ACTIVE_ROW : DARK_GLASS_ROW
                              }
                            >
                              <div className="w-full space-y-1.5 md:w-1/3">
                                <div className="flex flex-wrap items-center gap-2">
                                  {getExamStatusBadge(exam)}
                                  {exam.strict_proctoring && (
                                    <Badge variant="gold" className="px-1.5 py-0.5 text-[10px]">
                                      <ShieldCheck className="mr-1 size-3" />
                                      {t.exams.proctoredBadge}
                                    </Badge>
                                  )}
                                  <Badge
                                    variant="outline"
                                    className="border-border bg-muted/60 px-1.5 py-0.5 text-[10px]"
                                  >
                                    <Camera className="mr-1 size-3 text-[#C99A22]" />
                                    Camera Required
                                  </Badge>
                                </div>
                                <CardTitle className="text-base">{exam.title}</CardTitle>
                                {exam.description && (
                                  <p className="line-clamp-1 text-xs text-muted-foreground">
                                    {exam.description}
                                  </p>
                                )}
                              </div>

                              <div className="flex w-full flex-1 items-center justify-evenly gap-2 border-y border-border py-3 md:border-x md:border-y-0 md:py-0">
                                <div className="text-center">
                                  <p className="text-sm font-semibold text-foreground">
                                    {exam.questionCount || 0}
                                  </p>
                                  <p className="text-[10px] text-muted-foreground">Qs</p>
                                </div>
                                <div className="text-center">
                                  <p className="text-sm font-semibold text-foreground">
                                    {exam.duration_minutes || 0}m
                                  </p>
                                  <p className="text-[10px] text-muted-foreground">Dur</p>
                                </div>
                                <div className="text-center">
                                  <p className="text-sm font-semibold text-foreground">
                                    {Number(exam.total_points || 0)}
                                  </p>
                                  <p className="text-[10px] text-muted-foreground">Marks</p>
                                </div>
                                <div className="text-center">
                                  <p className="text-sm font-semibold text-foreground">
                                    {Number(exam.passing_score || 0)}%
                                  </p>
                                  <p className="text-[10px] text-muted-foreground">Pass</p>
                                </div>
                                <div className="text-center">
                                  <p className="text-sm font-semibold text-foreground">
                                    {attemptsUsed} / {maxAttempts}
                                  </p>
                                  <p className="text-[10px] text-muted-foreground">Att</p>
                                </div>
                              </div>

                              <div className="w-full shrink-0 md:w-auto">
                                {exam.activeAttemptId ? (
                                  <Button
                                    asChild
                                    variant="gold"
                                    size="sm"
                                    className="w-full md:w-auto"
                                  >
                                    <Link href={`/student/exams/${exam.id}`}>
                                      <PlayCircle className="mr-2 size-4" />
                                      <span>{t.exams.resumeExamButton}</span>
                                    </Link>
                                  </Button>
                                ) : exam.availabilityStatus === "expired" ? (
                                  <div className="flex flex-col items-stretch gap-1.5">
                                    <Button
                                      variant="outline"
                                      size="sm"
                                      disabled
                                      className="w-full border-border bg-muted/60 md:w-auto"
                                    >
                                      Exam Time Expired
                                    </Button>
                                    {exam.latestResult && (
                                      <Button
                                        asChild
                                        variant="outline"
                                        size="sm"
                                        className="w-full border-border bg-muted/60 hover:bg-card md:w-auto"
                                      >
                                        <Link href={`/student/exams/${exam.id}`}>
                                          <Award className="mr-2 size-4" />
                                          <span>{t.exams.viewResultButton}</span>
                                        </Link>
                                      </Button>
                                    )}
                                  </div>
                                ) : exam.availabilityStatus === "upcoming" ? (
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    disabled
                                    className="w-full border-border bg-muted/60 md:w-auto"
                                  >
                                    Not Started
                                  </Button>
                                ) : canStartNew ? (
                                  <Button
                                    asChild
                                    variant="gold"
                                    size="sm"
                                    className="w-full md:w-auto"
                                  >
                                    <Link href={`/student/exams/${exam.id}`}>
                                      <PlayCircle className="mr-2 size-4" />
                                      <span>{t.exams.startExamButton}</span>
                                    </Link>
                                  </Button>
                                ) : (
                                  <Button
                                    asChild
                                    variant="outline"
                                    size="sm"
                                    className="w-full border-border bg-muted/60 hover:bg-card md:w-auto"
                                  >
                                    <Link href={`/student/exams/${exam.id}`}>
                                      <Award className="mr-2 size-4" />
                                      <span>{t.exams.viewResultButton}</span>
                                    </Link>
                                  </Button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === "history" && (
        <Card className={DARK_GLASS_CARD}>
          <CardContent className="pt-6">
            {safeAttempts.length === 0 ? (
              <EmptyState
                icon={FileCheck2}
                title={t.common.noRecordsTitle}
                description="Your completed examination attempts and results will appear here."
              />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow className="border-border hover:bg-muted/50">
                    <TableHead>Examination</TableHead>
                    <TableHead>Attempt</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Score</TableHead>
                    <TableHead>Started</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {safeAttempts.map((att) => (
                    <TableRow key={att.id} className="border-border hover:bg-muted/50">
                      <TableCell>
                        <p className="font-semibold text-foreground">{att.examTitle}</p>
                        <p className="text-xs text-muted-foreground">{att.courseTitle}</p>
                      </TableCell>
                      <TableCell className="font-mono text-xs">
                        #{att.attempt_number} (Ver. {att.assigned_version})
                      </TableCell>
                      <TableCell>
                        <Badge variant={att.status === "in_progress" ? "gold" : "outline"}>
                          {att.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="font-mono text-xs">
                        {att.result
                          ? `${Number(att.result.score_percent || 0).toFixed(1)}%`
                          : "Pending Review"}
                      </TableCell>
                      <TableCell className="font-mono text-xs text-muted-foreground">
                        {att.started_at ? att.started_at.slice(0, 16).replace("T", " ") : "N/A"}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          asChild
                          variant="outline"
                          size="sm"
                          className="border-border bg-muted/60 hover:bg-card"
                        >
                          <Link href={`/student/exams/${att.exam_id}`}>
                            {att.status === "in_progress"
                              ? t.exams.resumeExamButton
                              : t.exams.viewResultButton}
                          </Link>
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
