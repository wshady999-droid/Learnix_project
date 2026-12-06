"use client";

import { useMemo, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Award,
  Bell,
  BookOpen,
  CheckCheck,
  ClipboardCheck,
  Compass,
  FileText,
  MessageSquare,
  TrendingUp,
} from "lucide-react";

import { EmptyState } from "@/components/feedback/empty-state";
import { useLocale } from "@/components/i18n/locale-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getStudentDictionary } from "@/i18n/student-dictionaries";
import { cn } from "@/lib/utils";
import { studentMarkNotificationsReadAction } from "@/services/student/actions";
import type { StudentOverviewData } from "@/services/student/queries";

interface StudentOverviewClientProps {
  data: StudentOverviewData;
}

const DARK_GLASS_CARD =
  "min-w-0 overflow-hidden border-border bg-card text-card-foreground backdrop-blur-xl shadow-sm";

const KPI_HOVER_CARD =
  "min-w-0 border-border bg-card text-card-foreground backdrop-blur-xl shadow-sm transition-all duration-300 ease-out hover:-translate-y-1 hover:scale-[1.02] hover:border-primary/50 hover:bg-accent";

const DARK_GLASS_INNER = "min-w-0 border-border bg-muted/60 backdrop-blur-md";

export function StudentOverviewClient({ data }: StudentOverviewClientProps) {
  const router = useRouter();
  const { locale } = useLocale();
  const t = getStudentDictionary(locale);
  const [isPending, startTransition] = useTransition();

  const kpiCards = useMemo(
    () => [
      {
        label: t.overview.enrolledCourses,
        value: data.enrolledCoursesCount,
        icon: BookOpen,
        href: "/student/my-learning",
        highlight: true,
      },
      {
        label: t.overview.completionProgress,
        value: `${data.averageCompletionPercent}%`,
        icon: TrendingUp,
        href: "/student/performance",
      },
      {
        label: t.overview.upcomingAssignments,
        value: data.upcomingAssignmentsCount,
        icon: FileText,
        href: "/student/assignments",
      },
      {
        label: t.overview.upcomingExams,
        value: data.upcomingExamsCount,
        icon: ClipboardCheck,
        href: "/student/exams",
      },
    ],
    [t, data],
  );

  const chartData = useMemo(
    () =>
      data.enrolledCourses.map((c) => ({
        name: c.title.slice(0, 18),
        progress: c.progressPercent,
        examScore: c.averageExamScore,
      })),
    [data.enrolledCourses],
  );

  function handleMarkAllRead() {
    startTransition(async () => {
      const res = await studentMarkNotificationsReadAction();
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      router.refresh();
    });
  }

  return (
    <div className="w-full min-w-0 max-w-full space-y-6 overflow-x-hidden sm:space-y-8">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            {t.nav.overview}
          </h1>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {t.overview.heroDescription}
          </p>
        </div>

        <Button asChild variant="gold" size="sm" className="w-full sm:w-auto">
          <Link href="/student/courses">
            <Compass className="size-4" />
            <span>{t.nav.exploreCourses}</span>
          </Link>
        </Button>
      </div>

      {/* 1. KPI Cards */}
      <div className="grid min-w-0 grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4">
        {kpiCards.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.label}
              href={item.href}
              className="block min-w-0"
            >
              <Card
                className={cn(
                  "group relative h-full overflow-hidden",
                  KPI_HOVER_CARD,
                  item.highlight &&
                    "border-emerald-400/35 shadow-[0_0_24px_rgba(16,185,129,0.12)]",
                )}
              >
                <CardContent className="flex items-center justify-between gap-2 p-3 md:p-4">
                  <div className="min-w-0">
                    <p className="truncate text-[11px] font-medium text-muted-foreground transition-colors duration-300 group-hover:text-gold-foreground sm:text-xs">
                      {item.label}
                    </p>
                    <p className="mt-1 truncate text-lg font-bold text-foreground transition-transform duration-300 group-hover:translate-x-0.5 md:text-xl">
                      {item.value}
                    </p>
                  </div>
                  <div className="shrink-0 rounded-full border border-emerald-400/25 bg-emerald-500/15 p-1.5 text-gold-foreground transition-all duration-300 group-hover:scale-110 group-hover:border-emerald-400/60 group-hover:bg-emerald-500/25 group-hover:text-gold-foreground md:p-2.5">
                    <Icon className="size-4 md:size-5" />
                  </div>
                </CardContent>
              </Card>
            </Link>
          );
        })}
      </div>

      {/* 2. Enrolled Courses */}
      <Card className={DARK_GLASS_CARD}>
        <CardHeader className="flex flex-col items-start justify-between gap-3 border-b border-border p-4 sm:flex-row sm:items-center sm:p-6">
          <div className="min-w-0">
            <CardTitle className="text-base">
              {t.overview.enrolledCoursesSectionTitle}
            </CardTitle>
            <CardDescription>
              {t.overview.enrolledCoursesSectionDescription}
            </CardDescription>
          </div>
          <div className="flex w-full shrink-0 items-center gap-2 sm:w-auto">
            <Button
              asChild
              variant="outline"
              size="sm"
              className="hidden border-border bg-muted/60 text-foreground hover:bg-card sm:inline-flex"
            >
              <Link href="/student/my-learning">{t.nav.courses}</Link>
            </Button>
            <Button
              asChild
              variant="gold"
              size="sm"
              className="w-full sm:w-auto"
            >
              <Link href="/student/courses">{t.nav.exploreCourses}</Link>
            </Button>
          </div>
        </CardHeader>
        <CardContent className="min-w-0 p-4 pt-5 sm:p-6 sm:pt-5">
          {data.enrolledCourses.length === 0 ? (
            <EmptyState
              icon={BookOpen}
              title={t.common.noRecordsTitle}
              description={t.common.noRecordsDescription}
              actions={
                <Button asChild variant="gold" size="sm">
                  <Link href="/student/courses">{t.nav.exploreCourses}</Link>
                </Button>
              }
            />
          ) : (
            <div className="grid min-w-0 grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {data.enrolledCourses.slice(0, 6).map((course) => (
                <Card
                  key={course.id}
                  className={cn(DARK_GLASS_INNER, "text-foreground")}
                >
                  <CardHeader className="pb-2">
                    <div className="flex items-center justify-between gap-2">
                      <Badge
                        variant="outline"
                        className="min-w-0 max-w-[65%] truncate border-border bg-muted/60 text-xs"
                      >
                        {course.category || "Course"}
                      </Badge>
                      <Badge
                        className={cn(
                          "shrink-0 px-2 py-0.5",
                          course.progressPercent >= 100
                            ? "border-transparent bg-emerald-500 text-white"
                            : "border-border bg-muted/60 text-foreground",
                        )}
                      >
                        {course.progressPercent}%
                      </Badge>
                    </div>
                    <CardTitle className="mt-2 break-words text-sm">
                      {course.title}
                    </CardTitle>
                    <CardDescription className="text-xs">
                      <Link
                        href={`/teachers/${course.teacher_id}`}
                        className="hover:text-gold-foreground hover:underline"
                      >
                        {course.teacherName}
                      </Link>
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="pb-3">
                    <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full bg-emerald-500 transition-all"
                        style={{
                          width: `${Math.min(100, course.progressPercent)}%`,
                        }}
                      />
                    </div>
                  </CardContent>
                  <CardFooter className="pt-0">
                    <Button
                      asChild
                      variant="outline"
                      size="sm"
                      className="w-full border-border bg-muted/60 text-foreground hover:bg-card"
                    >
                      <Link href={`/student/my-learning?courseId=${course.id}`}>
                        {t.common.continueLearning}
                      </Link>
                    </Button>
                  </CardFooter>
                </Card>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* 3. Progress Chart & Notifications */}
      <div className="grid min-w-0 grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-12">
        <Card className={cn(DARK_GLASS_CARD, "lg:col-span-8")}>
          <CardHeader className="border-b border-border p-4 sm:p-6">
            <CardTitle className="text-base">
              {t.overview.studyChartTitle}
            </CardTitle>
            <CardDescription>
              {t.overview.studyChartDescription}
            </CardDescription>
          </CardHeader>
          <CardContent className="min-w-0 p-4 pt-5 sm:p-6 sm:pt-5">
            {chartData.length === 0 ? (
              <EmptyState
                icon={TrendingUp}
                title={t.common.noRecordsTitle}
                description={t.common.noRecordsDescription}
              />
            ) : (
              <div className="h-64 w-full min-w-0 sm:h-72">
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <BarChart
                    data={chartData}
                    margin={{ top: 8, right: 8, left: -16, bottom: 0 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="rgba(255,255,255,0.12)"
                    />
                    <XAxis
                      dataKey="name"
                      fontSize={11}
                      tickMargin={6}
                      interval="preserveStartEnd"
                      tickFormatter={(v: string) =>
                        v.length > 8 ? `${v.slice(0, 8)}…` : v
                      }
                    />
                    <YAxis fontSize={11} width={40} domain={[0, 100]} />
                    <Tooltip cursor={{ fill: "rgba(16, 185, 129, 0.12)" }} />
                    <Bar
                      dataKey="progress"
                      name={t.overview.completionProgress}
                      fill="#10b981"
                      radius={[6, 6, 0, 0]}
                    />
                    <Bar
                      dataKey="examScore"
                      name={t.overview.recentGrades}
                      fill="#0ea5e9"
                      radius={[6, 6, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className={cn(DARK_GLASS_CARD, "lg:col-span-4")}>
          <CardHeader className="flex flex-row items-center justify-between gap-2 border-b border-border p-4 sm:p-6">
            <CardTitle className="min-w-0 truncate text-base">
              {t.overview.notificationsTitle}
            </CardTitle>
            {data.unreadNotificationsCount > 0 && (
              <Button
                variant="ghost"
                size="sm"
                disabled={isPending}
                onClick={handleMarkAllRead}
                className="shrink-0 text-gold-foreground hover:bg-emerald-500/15 hover:text-gold-foreground"
              >
                <CheckCheck className="size-3.5" />
                <span>{t.overview.markAllReadButton}</span>
              </Button>
            )}
          </CardHeader>
          <CardContent className="min-w-0 p-4 pt-5 sm:p-6 sm:pt-5">
            {data.notifications.length === 0 ? (
              <EmptyState
                icon={Bell}
                title={t.common.noRecordsTitle}
                description={t.common.noRecordsDescription}
              />
            ) : (
              <div className="space-y-2.5">
                {data.notifications.slice(0, 5).map((notif) => (
                  <Link
                    key={notif.recipientId}
                    href={notif.actionUrl || "/notifications"}
                    className={cn(
                      "block rounded-lg border p-3 text-xs transition-colors hover:border-emerald-400/40",
                      DARK_GLASS_INNER,
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="min-w-0 truncate font-semibold text-foreground">
                        {notif.title}
                      </span>
                      <Badge
                        className={cn(
                          "max-w-[40%] shrink-0 truncate px-2 py-0.5",
                          notif.isRead
                            ? "border-border bg-muted/60 text-foreground"
                            : "border-transparent bg-emerald-500 text-white",
                        )}
                      >
                        {notif.category}
                      </Badge>
                    </div>
                    <p className="mt-1 line-clamp-2 break-words text-muted-foreground">
                      {notif.body}
                    </p>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* 4. Upcoming Exams, Assignments, Recent Grades & Teacher Messages */}
      <div className="grid min-w-0 grid-cols-1 gap-4 sm:gap-6 md:grid-cols-2 xl:grid-cols-4">
        <Card className={DARK_GLASS_CARD}>
          <CardHeader className="flex flex-row items-center justify-between gap-2 border-b border-border p-4 pb-3 sm:p-6 sm:pb-3">
            <CardTitle className="min-w-0 truncate text-base">
              {t.overview.upcomingExamsTitle}
            </CardTitle>
            <Link
              href="/student/exams"
              className="shrink-0 text-xs font-semibold text-[#C99A22] hover:underline"
            >
              {t.overview.viewAll}
            </Link>
          </CardHeader>
          <CardContent className="min-w-0 p-4 pt-4 sm:p-6 sm:pt-4">
            {data.upcomingExams.length === 0 ? (
              <EmptyState
                icon={ClipboardCheck}
                title={t.overview.upcomingExamsEmptyTitle}
                description={t.overview.upcomingExamsEmptyDescription}
              />
            ) : (
              <div className="space-y-2.5">
                {data.upcomingExams.map((exam) => (
                  <Link
                    key={exam.id}
                    href={`/student/exams/${exam.id}`}
                    className={cn(
                      "flex items-center justify-between gap-2 rounded-lg border p-3 text-xs transition-colors hover:border-emerald-400/40",
                      DARK_GLASS_INNER,
                    )}
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-foreground">
                        {exam.title}
                      </p>
                      <p className="truncate text-muted-foreground">
                        {exam.courseTitle} • {exam.duration_minutes}m
                      </p>
                    </div>
                    <Badge className="shrink-0 border border-emerald-400/25 bg-emerald-500/15 text-gold-foreground">
                      {Number(exam.total_points)} pts
                    </Badge>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className={DARK_GLASS_CARD}>
          <CardHeader className="flex flex-row items-center justify-between gap-2 border-b border-border p-4 pb-3 sm:p-6 sm:pb-3">
            <CardTitle className="min-w-0 truncate text-base">
              {t.overview.upcomingAssignmentsTitle}
            </CardTitle>
            <Link
              href="/student/assignments"
              className="shrink-0 text-xs font-semibold text-[#C99A22] hover:underline"
            >
              {t.common.open}
            </Link>
          </CardHeader>
          <CardContent className="min-w-0 p-4 pt-4 sm:p-6 sm:pt-4">
            {data.upcomingAssignments.length === 0 ? (
              <EmptyState
                icon={FileText}
                title={t.overview.upcomingAssignmentsEmptyTitle}
                description={t.overview.upcomingAssignmentsEmptyDescription}
              />
            ) : (
              <div className="space-y-2.5">
                {data.upcomingAssignments.map((asg) => (
                  <Link
                    key={asg.id}
                    href={`/student/assignments?assignmentId=${asg.id}`}
                    className={cn(
                      "flex items-center justify-between gap-2 rounded-lg border p-3 text-xs transition-colors hover:border-emerald-400/40",
                      DARK_GLASS_INNER,
                    )}
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-foreground">
                        {asg.title}
                      </p>
                      <p className="truncate text-muted-foreground">
                        {asg.courseTitle}
                        {asg.due_at ? ` • Due ${asg.due_at.slice(0, 10)}` : ""}
                      </p>
                    </div>
                    <Badge
                      variant="outline"
                      className="shrink-0 border-border bg-muted/60"
                    >
                      {Number(asg.max_points)} pts
                    </Badge>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className={DARK_GLASS_CARD}>
          <CardHeader className="flex flex-row items-center justify-between gap-2 border-b border-border p-4 pb-3 sm:p-6 sm:pb-3">
            <CardTitle className="min-w-0 truncate text-base">
              {t.overview.recentGradesTitle}
            </CardTitle>
            <Link
              href="/student/performance"
              className="shrink-0 text-xs font-semibold text-[#C99A22] hover:underline"
            >
              {t.overview.analyticsLink}
            </Link>
          </CardHeader>
          <CardContent className="min-w-0 p-4 pt-4 sm:p-6 sm:pt-4">
            {data.recentGrades.length === 0 ? (
              <EmptyState
                icon={Award}
                title={t.overview.recentGradesEmptyTitle}
                description={t.overview.recentGradesEmptyDescription}
              />
            ) : (
              <div className="space-y-2.5">
                {data.recentGrades.map((grade) => (
                  <div
                    key={grade.id}
                    className={cn(
                      "flex items-center justify-between gap-2 rounded-lg border p-3 text-xs",
                      DARK_GLASS_INNER,
                    )}
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-foreground">
                        {grade.title}
                      </p>
                      <p className="truncate text-muted-foreground">
                        {grade.courseTitle} •{" "}
                        <span className="capitalize">{grade.kind}</span>
                      </p>
                    </div>
                    <Badge
                      className={cn(
                        "shrink-0 px-2 py-0.5",
                        grade.passed
                          ? "border-transparent bg-emerald-500 text-white"
                          : "border-transparent bg-destructive text-destructive-foreground",
                      )}
                    >
                      {grade.scorePercent.toFixed(1)}%
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className={DARK_GLASS_CARD}>
          <CardHeader className="flex flex-row items-center justify-between gap-2 border-b border-border p-4 pb-3 sm:p-6 sm:pb-3">
            <CardTitle className="min-w-0 truncate text-base">
              {t.overview.recentMessagesTitle}
            </CardTitle>
            <Link
              href="/messages"
              className="shrink-0 text-xs font-semibold text-[#C99A22] hover:underline"
            >
              {t.overview.messagesLink}
            </Link>
          </CardHeader>
          <CardContent className="min-w-0 p-4 pt-4 sm:p-6 sm:pt-4">
            {data.recentTeacherMessages.length === 0 ? (
              <EmptyState
                icon={MessageSquare}
                title={t.overview.recentMessagesEmptyTitle}
                description={t.overview.recentMessagesEmptyDescription}
              />
            ) : (
              <div className="space-y-2.5">
                {data.recentTeacherMessages.map((msg) => (
                  <Link
                    key={msg.id}
                    href={`/messages?convId=${msg.conversationId}`}
                    className={cn(
                      "block rounded-lg border p-3 text-xs transition-colors hover:border-emerald-400/40",
                      DARK_GLASS_INNER,
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="min-w-0 truncate font-semibold text-foreground">
                        {msg.senderName}
                      </span>
                      <span className="shrink-0 font-mono text-[10px] text-muted-foreground">
                        {msg.createdAt.slice(5, 16).replace("T", " ")}
                      </span>
                    </div>
                    <p className="mt-1 line-clamp-2 break-words text-muted-foreground">
                      {msg.body}
                    </p>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}