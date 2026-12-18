"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Bell, Inbox, Lock, Megaphone, Send, Trash2 } from "lucide-react";

import { EmptyState } from "@/components/feedback/empty-state";
import { useLocale } from "@/components/i18n/locale-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Textarea, fieldBase } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { getAdminDictionary } from "@/i18n/admin-dictionaries";
import {
  formatNotificationDate,
  translateNotificationType,
} from "@/i18n/notification-translations";
import {
  dateTimeLocalToIso,
  getNowDateTimeLocalString,
  validateNotPastDateTime,
} from "@/lib/date-validation";
import { cn } from "@/lib/utils";
import {
  adminDispatchNotificationAction,
  adminHideContactMessageFromHistoryAction,
  adminHideNotificationFromHistoryAction,
} from "@/services/admin/actions";
import type { AdminNotificationsData } from "@/services/admin/queries";

interface AdminNotificationsClientProps {
  data: AdminNotificationsData;
  initialTab?: "announcements" | "inquiries";
}

export function AdminNotificationsClient({
  data,
  initialTab = "announcements",
}: AdminNotificationsClientProps) {
  const router = useRouter();
  const { locale } = useLocale();
  const adminT = getAdminDictionary(locale);

  const [activeTab, setActiveTab] = useState<"announcements" | "inquiries">(initialTab);
  const [isHiding, startHideTransition] = useTransition();
  const [targetScope, setTargetScope] = useState<
    "all_students" | "all_teachers" | "all_users" | "one_student" | "one_teacher"
  >("all_students");
  const [targetId, setTargetId] = useState("");
  const [notificationType, setNotificationType] = useState<
    "system" | "course" | "exam" | "assignment" | "grade" | "message" | "review" | "security"
  >("system");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [scheduledFor, setScheduledFor] = useState("");
  const [sending, setSending] = useState(false);

  const studentOptions = useMemo(
    () => data.profiles.filter((p) => p.role === "student"),
    [data.profiles],
  );
  const teacherOptions = useMemo(
    () => data.profiles.filter((p) => p.role === "teacher"),
    [data.profiles],
  );

  function getAudienceLabel(scope: string) {
    switch (scope) {
      case "all_students":
        return adminT.notifications.audienceAllStudents;
      case "all_teachers":
        return adminT.notifications.audienceAllTeachers;
      case "all_users":
        return adminT.notifications.audienceAllUsers;
      case "department":
        return adminT.notifications.audienceDepartment;
      case "class":
        return adminT.notifications.audienceClass;
      default:
        return adminT.notifications.audienceIndividual;
    }
  }

  function handleHideNotification(notificationId: string) {
    if (!window.confirm(adminT.notifications.confirmHideAnnouncement)) return;

    startHideTransition(async () => {
      const result = await adminHideNotificationFromHistoryAction({ notificationId });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }

      toast.success(adminT.notifications.announcementHiddenToast);
      router.refresh();
    });
  }

  function handleHideContactMessage(contactMessageId: string) {
    if (!window.confirm(adminT.notifications.confirmHideContactMessage)) return;

    startHideTransition(async () => {
      const result = await adminHideContactMessageFromHistoryAction({ contactMessageId });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }

      toast.success(adminT.notifications.contactMessageHiddenToast);
      router.refresh();
    });
  }

  async function handleDispatch(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (scheduledFor.trim()) {
      const check = validateNotPastDateTime({
        dateTime: scheduledFor,
        fieldName: adminT.notifications.scheduleForLabel,
      });
      if (!check.ok) {
        toast.error(check.error);
        return;
      }
    }

    setSending(true);
    const res = await adminDispatchNotificationAction({
      targetScope,
      targetId: targetId || undefined,
      notificationType,
      title,
      body,
      // Convert the browser-local datetime-local value to a canonical UTC ISO
      // instant so the server never reinterprets it in server-local time.
      scheduledFor: dateTimeLocalToIso(scheduledFor) ?? undefined,
      isAnnouncement: true,
    });
    setSending(false);

    if (!res.ok) {
      toast.error(res.error);
      return;
    }

    toast.success(
      `${adminT.notifications.sentSuccessToast} (${res.data.recipientCount} recipients)`,
    );
    setTitle("");
    setBody("");
    setScheduledFor("");
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          {adminT.notifications.title}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {adminT.notifications.subtitle}
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button
          variant={activeTab === "announcements" ? "gold" : "outline"}
          size="sm"
          onClick={() => setActiveTab("announcements")}
        >
          <Megaphone className="size-3.5" />
          <span>
            {adminT.notifications.tabAnnouncements} ({data.notifications.length})
          </span>
        </Button>
        <Button
          variant={activeTab === "inquiries" ? "gold" : "outline"}
          size="sm"
          onClick={() => setActiveTab("inquiries")}
        >
          <Inbox className="size-3.5" />
          <span>
            {adminT.notifications.tabContactMessages} ({data.contactMessages.length})
          </span>
        </Button>
      </div>

      {activeTab === "announcements" ? (
        <div className="grid min-w-0 gap-6 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.35fr)]">
          <Card variant="premium" className="min-w-0">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Megaphone className="size-4 text-emerald-500" aria-hidden="true" />
                <span>{adminT.notifications.composeTitle}</span>
              </CardTitle>
              <CardDescription className="flex items-center gap-1.5 text-xs">
                <Lock className="size-3.5 text-emerald-500" />
                <span>{adminT.notifications.nonReplyableDescription}</span>
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleDispatch} className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="grid gap-1.5">
                    <Label htmlFor="notif-scope">{adminT.notifications.audienceLabel}</Label>
                    <select
                      id="notif-scope"
                      value={targetScope}
                      onChange={(e) => {
                        setTargetScope(e.target.value as typeof targetScope);
                        setTargetId("");
                      }}
                      className={cn(fieldBase, "h-10 py-2")}
                    >
                      <option value="all_students">{adminT.notifications.audienceAllStudents}</option>
                      <option value="all_teachers">{adminT.notifications.audienceAllTeachers}</option>
                      <option value="all_users">{adminT.notifications.audienceAllUsers}</option>
                      <option value="one_student">{adminT.notifications.audienceOneStudent}</option>
                      <option value="one_teacher">{adminT.notifications.audienceOneTeacher}</option>
                    </select>
                  </div>

                  <div className="grid gap-1.5">
                    <Label htmlFor="notif-type">{adminT.notifications.typeLabel}</Label>
                    <select
                      id="notif-type"
                      value={notificationType}
                      onChange={(e) =>
                        setNotificationType(e.target.value as typeof notificationType)
                      }
                      className={cn(fieldBase, "h-10 py-2")}
                    >
                      <option value="system">{translateNotificationType(locale, "system")}</option>
                      <option value="course">{translateNotificationType(locale, "course")}</option>
                      <option value="exam">{translateNotificationType(locale, "exam")}</option>
                      <option value="assignment">
                        {translateNotificationType(locale, "assignment")}
                      </option>
                      <option value="grade">{translateNotificationType(locale, "grade")}</option>
                      <option value="security">
                        {translateNotificationType(locale, "security")}
                      </option>
                    </select>
                  </div>
                </div>

                {targetScope === "one_student" ? (
                  <div className="grid gap-1.5">
                    <Label htmlFor="notif-student">{adminT.notifications.selectStudentLabel}</Label>
                    <select
                      id="notif-student"
                      value={targetId}
                      onChange={(e) => setTargetId(e.target.value)}
                      className={cn(fieldBase, "h-10 py-2")}
                      required
                    >
                      <option value="">{adminT.notifications.selectStudentPlaceholder}</option>
                      {studentOptions.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.full_name || p.email} ({p.email})
                        </option>
                      ))}
                    </select>
                  </div>
                ) : null}

                {targetScope === "one_teacher" ? (
                  <div className="grid gap-1.5">
                    <Label htmlFor="notif-teacher">{adminT.notifications.selectTeacherLabel}</Label>
                    <select
                      id="notif-teacher"
                      value={targetId}
                      onChange={(e) => setTargetId(e.target.value)}
                      className={cn(fieldBase, "h-10 py-2")}
                      required
                    >
                      <option value="">{adminT.notifications.selectTeacherPlaceholder}</option>
                      {teacherOptions.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.full_name || p.email} ({p.email})
                        </option>
                      ))}
                    </select>
                  </div>
                ) : null}

                <div className="grid gap-1.5">
                  <Label htmlFor="notif-title">{adminT.notifications.titleLabel}</Label>
                  <Input
                    id="notif-title"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder={adminT.notifications.titlePlaceholder}
                    required
                  />
                </div>

                <div className="grid gap-1.5">
                  <Label htmlFor="notif-body">{adminT.notifications.bodyLabel}</Label>
                  <Textarea
                    id="notif-body"
                    rows={4}
                    value={body}
                    onChange={(e) => setBody(e.target.value)}
                    placeholder={adminT.notifications.bodyPlaceholder}
                    required
                  />
                </div>

                <div className="grid gap-1.5">
                  <Label htmlFor="notif-schedule">{adminT.notifications.scheduleForLabel}</Label>
                  <Input
                    id="notif-schedule"
                    type="datetime-local"
                    min={getNowDateTimeLocalString()}
                    value={scheduledFor}
                    onChange={(e) => setScheduledFor(e.target.value)}
                  />
                </div>

                <p className="rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
                  {adminT.notifications.officialReadOnlyNotice}
                </p>

                <div className="flex justify-end pt-2">
                  <Button type="submit" variant="gold" loading={sending}>
                    <Send className="size-4" aria-hidden="true" />
                    <span>{adminT.notifications.sendNotificationButton}</span>
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          <Card className="min-w-0">
            <CardHeader>
              <CardTitle className="text-base">{adminT.notifications.historyTitle}</CardTitle>
              <CardDescription>{adminT.notifications.historyDescription}</CardDescription>
            </CardHeader>
            <CardContent className="min-w-0">
              {data.notifications.length === 0 ? (
                <EmptyState
                  icon={Bell}
                  title={adminT.common.noRecordsTitle}
                  description={adminT.common.noRecordsDescription}
                />
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{adminT.notifications.titleLabel}</TableHead>
                      <TableHead>{adminT.notifications.audienceLabel}</TableHead>
                      <TableHead>{adminT.notifications.deliveryReadHeader}</TableHead>
                      <TableHead className="text-end">{adminT.notifications.sentAtHeader}</TableHead>
                      <TableHead className="text-end">{adminT.notifications.actionsHeader}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.notifications.map((n) => (
                      <TableRow key={n.id}>
                        <TableCell>
                          <div className="flex flex-wrap items-center gap-1.5 font-medium text-foreground">
                            <span>{n.title}</span>
                            {n.is_announcement ? (
                              <Badge variant="gold">{adminT.notifications.announcementBadge}</Badge>
                            ) : null}
                          </div>
                          <div className="max-w-sm truncate text-xs text-muted-foreground">
                            {n.body}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className="font-mono">
                            {getAudienceLabel(n.target_scope)}
                          </Badge>
                        </TableCell>
                        <TableCell className="font-mono text-xs">
                          {n.readCount} / {n.deliveredCount} {adminT.notifications.readCountSuffix}
                        </TableCell>
                        <TableCell className="text-end font-mono text-xs text-muted-foreground">
                          {formatNotificationDate(locale, n.scheduled_for || n.created_at)}
                        </TableCell>
                        <TableCell className="text-end">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            disabled={isHiding}
                            onClick={() => handleHideNotification(n.id)}
                            aria-label={adminT.notifications.hideAnnouncementAria}
                            title={adminT.notifications.hideAnnouncementTitle}
                            className="text-muted-foreground hover:bg-destructive/15 hover:text-destructive"
                          >
                            <Trash2 className="size-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </div>
      ) : (
        <Card className="min-w-0">
          <CardHeader>
            <CardTitle className="text-base">
              {adminT.notifications.contactMessagesTitle}
            </CardTitle>
            <CardDescription>
              {adminT.notifications.contactMessagesDescription}
            </CardDescription>
          </CardHeader>
          <CardContent className="min-w-0">
            {data.contactMessages.length === 0 ? (
              <EmptyState
                icon={Inbox}
                title={adminT.notifications.noContactInquiries}
                description={adminT.notifications.contactInquiriesEmptyDescription}
              />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{adminT.notifications.senderHeader}</TableHead>
                    <TableHead>{adminT.notifications.subjectHeader}</TableHead>
                    <TableHead>{adminT.notifications.messageHeader}</TableHead>
                    <TableHead className="text-end">{adminT.notifications.submittedHeader}</TableHead>
                    <TableHead className="text-end">{adminT.notifications.actionsHeader}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.contactMessages.map((msg) => (
                    <TableRow key={msg.id}>
                      <TableCell>
                        <div className="font-medium text-foreground">{msg.full_name}</div>
                        <div className="font-mono text-xs text-muted-foreground">{msg.email}</div>
                      </TableCell>
                      <TableCell className="text-xs font-medium">{msg.subject}</TableCell>
                      <TableCell className="max-w-md text-xs whitespace-pre-wrap text-muted-foreground">
                        {msg.message}
                      </TableCell>
                      <TableCell className="text-end font-mono text-xs text-muted-foreground">
                        {formatNotificationDate(locale, msg.created_at)}
                      </TableCell>
                      <TableCell className="text-end">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={isHiding}
                          onClick={() => handleHideContactMessage(msg.id)}
                          aria-label={adminT.notifications.hideContactMessageAria}
                          title={adminT.notifications.hideContactMessageTitle}
                          className="text-muted-foreground hover:bg-destructive/15 hover:text-destructive"
                        >
                          <Trash2 className="size-4" />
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
