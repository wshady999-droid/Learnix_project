"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Activity,
  Award,
  BarChart3,
  BookOpen,
  ClipboardCheck,
  FileCheck2,
  GraduationCap,
  MessageSquare,
  Plus,
  TrendingUp,
  Users,
} from "lucide-react";

import { EmptyState } from "@/components/feedback/empty-state";
import { useLocale } from "@/components/i18n/locale-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getTeacherDictionary } from "@/i18n/teacher-dictionaries";
import { getAdminDictionary } from "@/i18n/admin-dictionaries";
import { cn } from "@/lib/utils";
import type { TeacherOverviewData } from "@/services/teacher/queries";
import type { AdminOverviewData } from "@/services/admin/queries";

interface TeacherOverviewClientProps {
  data: TeacherOverviewData;
}

export function TeacherOverviewClient({ data }: TeacherOverviewClientProps) {
  const { locale } = useLocale();
  const t = getTeacherDictionary(locale);

  const kpiCards = [
    {
      label: t.overview.assignedCourses,
      value: data.assignedCoursesCount,
      icon: BookOpen,
      highlight: true,
    },
    {
      label: t.overview.enrolledStudents,
      value: data.enrolledStudentsCount,
      icon: Users,
    },
    {
      label: t.overview.recentSubmissions,
      value: data.pendingSubmissionsCount,
      icon: FileCheck2,
    },
    {
      label: t.overview.averagePerformance,
      value: `${data.averageStudentPerformance}%`,
      icon: TrendingUp,
    },
  ];

  const chartData = data.courses.map((course) => ({
    name: course.title.slice(0, 18),
    students: course.enrolledCount,
    avgScore: course.averageExamScore,
  }));

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-end gap-2">
        <Button asChild variant="gold" size="sm">
          <Link href="/teacher/courses?action=new">
            <Plus className="size-4" />
            <span>{t.courses.createCourse}</span>
          </Link>
        </Button>
        <Button
          asChild
          variant="outline"
          size="sm"
          className="bg-white/20 backdrop-blur-md dark:bg-[#121a19]"
        >
          <Link href="/teacher/exams">{t.exams.createExam}</Link>
        </Button>
      </div>

      {/* 4 KPI Metric Cards */}
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
        {kpiCards.map((item) => {
          const Icon = item.icon;
          return (
            <Card
              key={item.label}
              className={cn(
                "group relative overflow-hidden bg-white/30 backdrop-blur-md transition-all duration-300 ease-in-out hover:-translate-y-1 hover:shadow-lg dark:bg-[#121a19] dark:backdrop-blur-none",
                item.highlight
                  ? "border-emerald-500/50 shadow-sm shadow-emerald-500/10"
                  : "border-border/50",
              )}
            >
              <CardContent className="flex items-center justify-between p-3">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-muted-foreground transition-colors group-hover:text-foreground truncate">
                    {item.label}
                  </p>
                  <p className="mt-1 text-lg font-bold text-foreground">
                    {item.value}
                  </p>
                </div>
                <div className="shrink-0 rounded-full bg-emerald-100 p-1.5 md:p-2 text-emerald-600 transition-all duration-300 group-hover:scale-110 dark:bg-emerald-900/30 dark:text-emerald-400">
                  <Icon className="size-3.5 md:size-4" />
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Course Performance Chart + Notifications */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="border-border/50 bg-white/30 backdrop-blur-md lg:col-span-8 dark:bg-[#121a19] dark:backdrop-blur-none">
          <CardHeader>
            <CardTitle className="text-base">
              {t.overview.performanceChartTitle}
            </CardTitle>
            <CardDescription>
              {t.overview.performanceChartDescription}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {chartData.length === 0 ? (
              <EmptyState
                icon={GraduationCap}
                title={t.common.noRecordsTitle}
                description={t.common.noRecordsDescription}
              />
            ) : (
              <div className="h-72 w-full">
                <ResponsiveContainer
                  width="100%"
                  height="100%"
                  minWidth={0}
                  minHeight={260}
                >
                  <BarChart data={chartData}>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="rgba(115,115,115,0.2)"
                    />
                    <XAxis dataKey="name" fontSize={12} />
                    <YAxis fontSize={12} />
                    <Tooltip cursor={{ fill: "rgba(16, 185, 129, 0.1)" }} />
                    <Bar
                      dataKey="students"
                      name={t.overview.enrolledStudents}
                      fill="#10b981"
                      radius={[6, 6, 0, 0]}
                    />
                    <Bar
                      dataKey="avgScore"
                      name={t.overview.averagePerformance}
                      fill="#34d399"
                      radius={[6, 6, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="border-border/50 bg-white/30 backdrop-blur-md lg:col-span-4 dark:bg-[#121a19] dark:backdrop-blur-none">
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base">
                {t.overview.notificationsSectionTitle}
              </CardTitle>
              <CardDescription>
                {data.unreadNotificationsCount} unread alerts
              </CardDescription>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link href="/notifications">View All</Link>
            </Button>
          </CardHeader>
          <CardContent>
            {data.notifications.length === 0 ? (
              <EmptyState
                icon={Activity}
                title={t.common.noRecordsTitle}
                description={t.common.noRecordsDescription}
              />
            ) : (
              <div className="space-y-3">
                {data.notifications.slice(0, 5).map((notif) => (
                  <div
                    key={notif.recipientId}
                    className="rounded-lg border border-border/50 bg-white/20 p-3 text-xs backdrop-blur-md dark:bg-[#1a2624] dark:backdrop-blur-none"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-foreground">
                        {notif.title}
                      </span>
                      <Badge
                        className={cn(
                          "px-2 py-0.5",
                          notif.isRead
                            ? "border-border bg-transparent text-foreground"
                            : "border-transparent bg-emerald-500 text-white dark:text-white",
                        )}
                      >
                        {notif.category}
                      </Badge>
                    </div>
                    <p className="mt-1 line-clamp-2 text-muted-foreground">
                      {notif.body}
                    </p>
                    <p className="mt-1.5 font-mono text-[11px] text-muted-foreground">
                      {notif.createdAt.slice(0, 16).replace("T", " ")}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recent Student Messages, Active Quizzes, Recent Submissions */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="border-border/50 bg-white/30 backdrop-blur-md dark:bg-[#121a19] dark:backdrop-blur-none">
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base">Recent Messages</CardTitle>
              <CardDescription>Latest student conversations</CardDescription>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link href="/messages">Open Chat</Link>
            </Button>
          </CardHeader>
          <CardContent>
            {data.recentMessages.length === 0 ? (
              <EmptyState
                icon={MessageSquare}
                title={t.common.noRecordsTitle}
                description={t.common.noRecordsDescription}
              />
            ) : (
              <div className="space-y-2.5">
                {data.recentMessages.map((msg) => (
                  <Link
                    key={msg.id}
                    href="/messages"
                    className="block rounded-lg border border-border/50 bg-white/20 p-3 text-xs backdrop-blur-md transition-colors hover:border-emerald-500/40 dark:bg-[#1a2624] dark:backdrop-blur-none"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-foreground">
                        {msg.senderName}
                      </span>
                      <span className="font-mono text-[11px] text-muted-foreground">
                        {msg.createdAt.slice(0, 16).replace("T", " ")}
                      </span>
                    </div>
                    <p className="mt-1 line-clamp-2 text-muted-foreground">
                      {msg.body || "Sent an attachment"}
                    </p>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="border-border/50 bg-white/30 backdrop-blur-md dark:bg-[#121a19] dark:backdrop-blur-none">
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base">
                {t.overview.examsSectionTitle}
              </CardTitle>
              <CardDescription>
                {t.overview.examsSectionDescription}
              </CardDescription>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link href="/teacher/exams">Manage</Link>
            </Button>
          </CardHeader>
          <CardContent>
            {data.upcomingExams.length === 0 ? (
              <EmptyState
                icon={ClipboardCheck}
                title={t.common.noRecordsTitle}
                description={t.common.noRecordsDescription}
              />
            ) : (
              <div className="space-y-2.5">
                {data.upcomingExams.slice(0, 6).map((exam) => (
                  <div
                    key={exam.id}
                    className="flex items-center justify-between rounded-lg border border-border/50 bg-white/20 p-3 text-xs backdrop-blur-md dark:bg-[#1a2624] dark:backdrop-blur-none"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-foreground">
                        {exam.title}
                      </p>
                      <p className="text-muted-foreground">
                        {exam.duration_minutes} min •{" "}
                        {Number(exam.total_points)} pts
                      </p>
                    </div>
                    <Badge
                      className={cn(
                        "px-2 py-0.5",
                        exam.status === "published"
                          ? "border-transparent bg-emerald-500 text-white dark:text-white"
                          : "border-border bg-transparent text-foreground",
                      )}
                    >
                      {exam.status}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="border-border/50 bg-white/30 backdrop-blur-md dark:bg-[#121a19] dark:backdrop-blur-none">
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base">
                {t.overview.submissionsSectionTitle}
              </CardTitle>
              <CardDescription>
                {data.pendingSubmissionsCount} awaiting review
              </CardDescription>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link href="/teacher/assignments">Grade</Link>
            </Button>
          </CardHeader>
          <CardContent>
            {data.recentSubmissions.length === 0 ? (
              <EmptyState
                icon={FileCheck2}
                title={t.common.noRecordsTitle}
                description={t.common.noRecordsDescription}
              />
            ) : (
              <div className="space-y-2.5">
                {data.recentSubmissions.slice(0, 6).map((sub) => (
                  <div
                    key={`${sub.kind}-${sub.id}`}
                    className="flex items-center justify-between rounded-lg border border-border/50 bg-white/20 p-3 text-xs backdrop-blur-md dark:bg-[#1a2624] dark:backdrop-blur-none"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-foreground">
                        {sub.studentName} — {sub.title}
                      </p>
                      <p className="font-mono text-[11px] text-muted-foreground">
                        {sub.submittedAt.slice(0, 16).replace("T", " ")}
                      </p>
                    </div>
                    <Badge variant="outline" className="bg-transparent">
                      {sub.scoreLabel}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export function AdminOverviewClient({ data }: { data: AdminOverviewData }) {
  const { locale } = useLocale();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMounted(true);
  }, []);

  // Use server locale for SSR, client locale after mount
  // This ensures identical JSX structure on server and client
  // Only text content differs (patched by React during hydration)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const t = useMemo(() => getAdminDictionary(mounted ? locale : "en"), [mounted, locale]);

  const formatNumber = (value: number) => value.toLocaleString(mounted ? locale : "en");

  const COLORS = ["#10b981", "#34d399", "#059669", "#047857", "#065f46", "#064e3b"];

  const kpiCards = [
    {
      label: t.overview.totalStudents,
      value: formatNumber(data.totalStudents),
      icon: Users,
    },
    {
      label: t.overview.totalTeachers,
      value: formatNumber(data.totalTeachers),
      icon: GraduationCap,
    },
    {
      label: t.overview.totalCourses,
      value: formatNumber(data.totalCourses),
      icon: BookOpen,
    },
    {
      label: t.overview.pendingTeacherRequests,
      value: formatNumber(data.pendingTeacherRequests),
      icon: ClipboardCheck,
    },
    {
      label: t.overview.activeUsers,
      value: formatNumber(data.activeUsers),
      icon: MessageSquare,
    },
    {
      label: t.overview.completionRate,
      value: `${data.completionRatePercent}%`,
      icon: TrendingUp,
    },
  ];

  const platformDistribution = [
    { name: t.overview.totalStudents, value: data.totalStudents, color: COLORS[0] },
    { name: t.overview.totalTeachers, value: data.totalTeachers, color: COLORS[1] },
    { name: t.overview.pendingTeacherRequests, value: data.pendingTeacherRequests, color: COLORS[2] },
  ].filter((d) => d.value > 0);

  const enrollmentBreakdown = [
    { name: "Active Enrollments", value: data.activeEnrollments, color: COLORS[0] },
    { name: "Completed", value: data.completedEnrollments, color: COLORS[1] },
    { name: "Dropped", value: data.droppedEnrollments, color: COLORS[3] },
  ].filter((d) => d.value > 0);

  const courseStatusBreakdown = [
    { name: "Published", value: data.publishedCourses, color: COLORS[0] },
    { name: "Draft", value: data.draftCourses, color: COLORS[1] },
    { name: "Archived", value: data.totalCourses - data.publishedCourses - data.draftCourses, color: COLORS[2] },
  ].filter((d) => d.value > 0);

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            {t.overview.title}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {t.overview.subtitle}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button asChild variant="gold" size="sm">
            <Link href="/admin/users?action=new">
              <Plus className="size-4" />
              <span>{t.users.addUserButton}</span>
            </Link>
          </Button>
        </div>
      </div>

      {/* KPI Metric Cards - 6 columns on XL, 3 on LG, 2 on MD, 1 on mobile */}
      <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {kpiCards.map((kpi, index) => {
          const Icon = kpi.icon;
          return (
            <Card
              key={index}
              className={cn(
                "group relative overflow-hidden transition-all duration-300 ease-in-out hover:-translate-y-1 hover:shadow-lg border-border/50 bg-white/30 backdrop-blur-md dark:bg-[#121a19] dark:backdrop-blur-none",
              )}
            >
              <CardContent className="flex items-start justify-between p-4">
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium text-muted-foreground truncate">
                    {kpi.label}
                  </p>
                  <p className="mt-1.5 text-2xl font-bold text-foreground">
                    {kpi.value}
                  </p>
                </div>
                <div
                  className="shrink-0 rounded-xl p-3 transition-all duration-300 group-hover:scale-110 bg-emerald-500/10 text-emerald-500 dark:bg-emerald-500/20 dark:text-emerald-400"
                >
                  <Icon className="size-5" aria-hidden="true" />
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Charts Row - Platform Distribution & Enrollment Breakdown */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Platform Account Distribution - Bar Chart */}
        <Card className="border-border/50 bg-white/30 backdrop-blur-md dark:bg-[#121a19] dark:backdrop-blur-none">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <BarChart3 className="size-4 text-emerald-500" aria-hidden="true" />
              <span>{t.overview.activityChartTitle}</span>
            </CardTitle>
            <CardDescription>
              {t.overview.activityChartDescription}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {platformDistribution.length === 0 ? (
              <EmptyState
                icon={Users}
                title={t.common.noRecordsTitle}
                description={t.common.noRecordsDescription}
              />
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer
                  width="100%"
                  height="100%"
                  minWidth={0}
                  minHeight={240}
                >
                  <BarChart
                    data={platformDistribution}
                    layout="vertical"
                    margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="rgba(115,115,115,0.2)"
                      vertical={false}
                    />
                    <XAxis type="number" fontSize={12} allowDecimals={false} />
                    <YAxis
                      type="category"
                      dataKey="name"
                      fontSize={12}
                      width={100}
                      tick={{ fill: "currentColor" }}
                    />
                    <Tooltip cursor={{ fill: "rgba(16, 185, 129, 0.1)" }} />
                    <Bar
                      dataKey="value"
                      name="Count"
                      radius={[0, 6, 6, 0]}
                      maxBarSize={40}
                    >
                      {platformDistribution.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Enrollment & Completion Breakdown - Bar Chart */}
        <Card className="border-border/50 bg-white/30 backdrop-blur-md dark:bg-[#121a19] dark:backdrop-blur-none">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Award className="size-4 text-emerald-500" aria-hidden="true" />
              <span>{t.overview.completionChartTitle}</span>
            </CardTitle>
            <CardDescription>
              {t.overview.completionChartDescription}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {enrollmentBreakdown.length === 0 ? (
              <EmptyState
                icon={Award}
                title={t.common.noRecordsTitle}
                description={t.common.noRecordsDescription}
              />
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer
                  width="100%"
                  height="100%"
                  minWidth={0}
                  minHeight={240}
                >
                  <BarChart
                    data={enrollmentBreakdown}
                    layout="vertical"
                    margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="rgba(115,115,115,0.2)"
                      vertical={false}
                    />
                    <XAxis type="number" fontSize={12} allowDecimals={false} />
                    <YAxis
                      type="category"
                      dataKey="name"
                      fontSize={12}
                      width={100}
                      tick={{ fill: "currentColor" }}
                    />
                    <Tooltip cursor={{ fill: "rgba(16, 185, 129, 0.1)" }} />
                    <Bar
                      dataKey="value"
                      name="Count"
                      radius={[0, 6, 6, 0]}
                      maxBarSize={40}
                    >
                      {enrollmentBreakdown.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Course Status & Recent Audit Logs */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Course Status Breakdown - Horizontal Bar Chart */}
        <Card className="border-border/50 bg-white/30 backdrop-blur-md dark:bg-[#121a19] dark:backdrop-blur-none">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <BookOpen className="size-4 text-emerald-500" aria-hidden="true" />
              <span>Course Status Distribution</span>
            </CardTitle>
            <CardDescription>
              Breakdown of courses by publication status across the platform.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {courseStatusBreakdown.length === 0 ? (
              <EmptyState
                icon={BookOpen}
                title={t.common.noRecordsTitle}
                description={t.common.noRecordsDescription}
              />
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer
                  width="100%"
                  height="100%"
                  minWidth={0}
                  minHeight={240}
                >
                  <BarChart
                    data={courseStatusBreakdown}
                    layout="vertical"
                    margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="rgba(115,115,115,0.2)"
                      vertical={false}
                    />
                    <XAxis type="number" fontSize={12} allowDecimals={false} />
                    <YAxis
                      type="category"
                      dataKey="name"
                      fontSize={12}
                      width={100}
                      tick={{ fill: "currentColor" }}
                    />
                    <Tooltip cursor={{ fill: "rgba(16, 185, 129, 0.1)" }} />
                    <Bar
                      dataKey="value"
                      name="Count"
                      radius={[0, 6, 6, 0]}
                      maxBarSize={40}
                    >
                      {courseStatusBreakdown.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Recent Audit Logs Table */}
        <Card className="border-border/50 bg-white/30 backdrop-blur-md dark:bg-[#121a19] dark:backdrop-blur-none">
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <Activity className="size-4 text-emerald-500" aria-hidden="true" />
                <span>{t.overview.recentAuditTitle}</span>
              </CardTitle>
              <CardDescription>
                {t.overview.recentAuditDescription}
              </CardDescription>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link href="/admin/security">
                View All
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            {data.recentAuditLogs.length === 0 ? (
              <EmptyState
                icon={Activity}
                title={t.common.noRecordsTitle}
                description={t.common.noRecordsDescription}
              />
            ) : (
              <div className="space-y-3 max-h-80 overflow-y-auto">
                {data.recentAuditLogs.slice(0, 8).map((log) => (
                  <div
                    key={log.id}
                    className="flex items-center justify-between gap-3 rounded-lg border border-border/50 bg-white/20 p-3 text-xs backdrop-blur-md dark:bg-[#1a2624] dark:backdrop-blur-none"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-foreground truncate">
                        {log.action}
                      </p>
                      <p className="text-muted-foreground truncate">
                        {log.entity_type} • {log.entity_id?.slice(0, 12)}...
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Badge variant="outline" className="bg-transparent text-[10px]">
                        {log.actor_id ? "user" : "system"}
                      </Badge>
                      <span className="font-mono text-[11px] text-muted-foreground hidden sm:block">
                        {log.created_at.slice(0, 16).replace("T", " ")}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Platform Statistics Summary */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card className="border-border/50 bg-white/30 backdrop-blur-md dark:bg-[#121a19] dark:backdrop-blur-none">
          <CardContent className="pt-6">
            <p className="text-sm font-medium text-muted-foreground">
              {t.overview.totalExaminations}
            </p>
            <p className="mt-1.5 text-2xl font-bold text-foreground">
              {formatNumber(data.totalExaminations)}
            </p>
          </CardContent>
        </Card>
        <Card className="border-border/50 bg-white/30 backdrop-blur-md dark:bg-[#121a19] dark:backdrop-blur-none">
          <CardContent className="pt-6">
            <p className="text-sm font-medium text-muted-foreground">
              Total Assignments
            </p>
            <p className="mt-1.5 text-2xl font-bold text-foreground">
              {formatNumber(data.totalAssignments)}
            </p>
          </CardContent>
        </Card>
        <Card className="border-border/50 bg-white/30 backdrop-blur-md dark:bg-[#121a19] dark:backdrop-blur-none">
          <CardContent className="pt-6">
            <p className="text-sm font-medium text-muted-foreground">
              Total Reviews
            </p>
            <p className="mt-1.5 text-2xl font-bold text-foreground">
              {formatNumber(data.totalReviews)}
            </p>
          </CardContent>
        </Card>
        <Card className="border-border/50 bg-white/30 backdrop-blur-md dark:bg-[#121a19] dark:backdrop-blur-none">
          <CardContent className="pt-6">
            <p className="text-sm font-medium text-muted-foreground">
              {t.overview.platformActivityCount}
            </p>
            <p className="mt-1.5 text-2xl font-bold text-foreground">
              {formatNumber(data.platformActivityCount)}
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}