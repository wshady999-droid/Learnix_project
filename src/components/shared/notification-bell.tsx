"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, CheckCheck, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import type { RealtimeChannel } from "@supabase/supabase-js";
import {
  adminDeleteNotificationForEveryoneAction,
  sharedDeleteNotificationAction,
  sharedMarkNotificationReadAction,
} from "@/services/shared/actions";
import {
  formatNotificationDate,
  getNotificationStrings,
  translateNotificationType,
} from "@/i18n/notification-translations";
import { useLocale } from "@/components/i18n/locale-provider";
import { getExamProctoringNotificationTarget } from "@/lib/proctoring/notification-navigation";

interface BellItem {
  recipientId: string;
  notificationId: string;
  title: string;
  body: string;
  category: string;
  actionUrl: string | null;
  metadata: unknown;
  isRead: boolean;
  createdAt: string;
}

export function NotificationBell({ canDeleteGlobally = false }: { canDeleteGlobally?: boolean }) {
  const router = useRouter();
  const { locale } = useLocale();
  const notifT = getNotificationStrings(locale);
  const [items, setItems] = useState<BellItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isPending, startTransition] = useTransition();
  const userIdRef = useRef<string | null>(null);
  const channelRef = useRef<RealtimeChannel | null>(null);
  const channelNameRef = useRef<string | null>(null);

  const loadNotifications = useCallback(async () => {
    const supabase = createSupabaseBrowserClient();
    let uid = userIdRef.current;
    if (!uid) {
      const { data: userData } = await supabase.auth.getUser();
      uid = userData.user?.id ?? null;
      userIdRef.current = uid;
    }
    if (!uid) return null;

    const { data: recipients, error } = await supabase
      .from("notification_recipients")
      .select(
        "id, notification_id, is_read, created_at, notifications(id, title, body, notification_type, action_url, metadata)",
      )
      .eq("recipient_id", uid)
      .order("created_at", { ascending: false })
      .limit(15);

    if (error) {
      console.error("[notifications] failed to load notification inbox", error);
      return uid;
    }

    const recList = recipients ?? [];
    if (recList.length === 0) {
      setItems([]);
      setUnreadCount(0);
      return uid;
    }

    const mapped: BellItem[] = recList
      .map((r) => {
        const rawNotif = r.notifications;
        const n = Array.isArray(rawNotif) ? rawNotif[0] : rawNotif;
        if (!n) return null;
        return {
          recipientId: r.id,
          notificationId: n.id,
          title: n.title,
          body: n.body,
          category: n.notification_type,
          actionUrl: n.action_url,
          metadata: n.metadata,
          isRead: r.is_read,
          createdAt: r.created_at,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    setItems(mapped);
    setUnreadCount(mapped.filter((m) => !m.isRead).length);
    return uid;
  }, []);

  useEffect(() => {
    let active = true;
    let refreshInterval: number | undefined;
    const supabase = createSupabaseBrowserClient();

    const refreshVisibleInbox = () => {
      if (document.visibilityState === "visible") {
        void loadNotifications();
      }
    };

    async function init() {
      const uid = await loadNotifications();
      if (!active || !uid) return;

      window.addEventListener("focus", refreshVisibleInbox);
      document.addEventListener("visibilitychange", refreshVisibleInbox);
      refreshInterval = window.setInterval(refreshVisibleInbox, 30_000);

      const channelName = `learnix-notifications-bell-${uid}-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      channelNameRef.current = channelName;

      const channel = supabase
        .channel(channelName)
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "notification_recipients",
            filter: `recipient_id=eq.${uid}`,
          },
          () => {
            if (active) {
              void loadNotifications();
            }
          },
        )
        .subscribe((status) => {
          if (status === "SUBSCRIBED") {
            channelRef.current = channel;
          } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
            if (active) {
              channelRef.current = null;
            }
          }
        });
    }

    void init();

    return () => {
      active = false;
      window.removeEventListener("focus", refreshVisibleInbox);
      document.removeEventListener("visibilitychange", refreshVisibleInbox);
      if (refreshInterval !== undefined) {
        window.clearInterval(refreshInterval);
      }
      const channel = channelRef.current;
      const name = channelNameRef.current;
      channelRef.current = null;
      channelNameRef.current = null;
      if (channel && name) {
        void supabase.removeChannel(channel);
      }
    };
  }, [loadNotifications]);

  function handleMarkAllRead() {
    startTransition(async () => {
      const result = await sharedMarkNotificationReadAction({ markAll: true });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      await loadNotifications();
    });
  }

  function handleDeleteItem(e: React.MouseEvent, recipientId: string) {
    e.stopPropagation();
    startTransition(async () => {
      const result = await sharedDeleteNotificationAction({ recipientId });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      await loadNotifications();
      router.refresh();
    });
  }

  function handleDeleteAll() {
    if (
      !window.confirm(notifT.deleteAllConfirm)
    ) {
      return;
    }
    startTransition(async () => {
      const result = await sharedDeleteNotificationAction({ deleteAll: true });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      await loadNotifications();
      toast.success(notifT.deleteAllSuccess);
      router.refresh();
    });
  }

  function handleDeleteForEveryone(e: React.MouseEvent, item: BellItem) {
    e.stopPropagation();
    if (!window.confirm(notifT.deleteForEveryoneConfirm)) {
      return;
    }

    startTransition(async () => {
      const result = await adminDeleteNotificationForEveryoneAction({
        notificationId: item.notificationId,
      });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }

      await loadNotifications();
      toast.success(notifT.deleteForEveryoneSuccess);
      router.refresh();
    });
  }

  function handleItemClick(item: BellItem) {
    startTransition(async () => {
      if (!item.isRead) {
        await sharedMarkNotificationReadAction({
          recipientId: item.recipientId,
          isRead: true,
        });
        await loadNotifications();
      }
      const proctoringTarget = getExamProctoringNotificationTarget(item.actionUrl, item.metadata);
      if (proctoringTarget) {
        router.push(proctoringTarget);
      } else if (item.actionUrl) {
        router.push(item.actionUrl);
      }
    });
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          aria-label={notifT.bellAria}
          className="relative size-9 rounded-full p-0"
        >
          <Bell className="size-4" />
          {unreadCount > 0 && (
            <span className="absolute -top-1 -right-1 flex size-4 items-center justify-center rounded-full bg-gold-primary font-mono text-[10px] font-bold text-white">
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80 p-0">
        <DropdownMenuLabel className="flex items-center justify-between px-3 py-2.5">
          <span className="text-xs font-semibold">{notifT.bellTitle(unreadCount)}</span>
          <div className="flex items-center gap-1">
            {unreadCount > 0 && (
              <Button
                variant="ghost"
                size="sm"
                className="h-7 px-2 text-[11px]"
                disabled={isPending}
                onClick={handleMarkAllRead}
              >
                <CheckCheck className="mr-1 size-3" />
                {notifT.bellMarkAllRead}
              </Button>
            )}
            {items.length > 0 && (
              <Button
                variant="outline"
                size="sm"
                className="h-7 border-destructive/35 bg-destructive/10 px-2 text-[11px] text-destructive hover:bg-destructive/20"
                disabled={isPending}
                onClick={handleDeleteAll}
              >
                {notifT.deleteAll}
              </Button>
            )}
          </div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <div className="max-h-80 space-y-1 overflow-y-auto p-2">
          {items.length === 0 ? (
            <p className="py-6 text-center text-xs text-muted-foreground">{notifT.bellEmpty}</p>
          ) : (
            items.map((item) => (
              <div
                key={item.recipientId}
                role="button"
                tabIndex={0}
                onClick={() => handleItemClick(item)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    handleItemClick(item);
                  }
                }}
                className={
                  item.isRead
                    ? "cursor-pointer rounded-lg p-2.5 text-xs text-muted-foreground transition-colors hover:bg-muted/50"
                    : "cursor-pointer rounded-lg border border-gold-primary/40 bg-gold-primary/5 p-2.5 text-xs text-foreground transition-colors hover:bg-gold-primary/10"
                }
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-semibold">{item.title}</span>
                  <div className="flex shrink-0 items-center gap-1">
                    <Badge variant={item.isRead ? "outline" : "gold"}>
                      {translateNotificationType(locale, item.category)}
                    </Badge>
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={(e) => handleDeleteItem(e, item.recipientId)}
                      title={notifT.deleteNotification}
                      className="rounded p-1 text-muted-foreground transition-colors hover:bg-destructive/15 hover:text-destructive"
                    >
                      <Trash2 className="size-3" />
                    </button>
                    {canDeleteGlobally && (
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={(e) => handleDeleteForEveryone(e, item)}
                        title={notifT.deleteForEveryone}
                        aria-label={notifT.deleteForEveryoneAria(item.title)}
                        className="flex items-center gap-0.5 rounded p-1 text-destructive/80 transition-colors hover:bg-destructive/15 hover:text-destructive"
                      >
                        <Trash2 className="size-3.5" />
                        <span className="text-[9px] font-semibold">{notifT.filterAll}</span>
                      </button>
                    )}
                  </div>
                </div>
                <p className="mt-1 line-clamp-2 text-[11px]">{item.body}</p>
                <p className="mt-1 font-mono text-[10px] opacity-70">
                  {formatNotificationDate(locale, item.createdAt)}
                </p>
              </div>
            ))
          )}
        </div>
        <DropdownMenuSeparator />
        <div className="flex items-center justify-between px-3 py-2 text-[11px]">
          <Link
            href="/notifications"
            className="font-semibold text-gold-foreground hover:underline"
          >
            {notifT.bellAllPreferences}
          </Link>
          <div className="flex items-center gap-3">
            <Link
              href="/calendar"
              className="font-medium text-muted-foreground hover:text-foreground"
            >
              {notifT.bellCalendar}
            </Link>
            <Link
              href="/messages"
              className="font-medium text-muted-foreground hover:text-foreground"
            >
              {notifT.bellMessages}
            </Link>
          </div>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
