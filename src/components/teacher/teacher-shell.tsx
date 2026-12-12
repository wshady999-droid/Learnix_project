"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ThemeSwitcher } from "@/components/theme/theme-switcher";
import {
  Award,
  BarChart3,
  Bell,
  BookOpen,
  ClipboardCheck,
  FileCheck2,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  Settings,
  Sparkles,
  Star,
  User,
  Video,
  Users,
} from "lucide-react";

import { LanguageSelector } from "@/components/i18n/language-selector";
import { useLocale } from "@/components/i18n/locale-provider";
import { GlobalSearchTrigger } from "@/components/shared/global-search-trigger";
import { NotificationBell } from "@/components/shared/notification-bell";
import { AppSidebar, AppTopbar, MobileBottomNav } from "@/components/navigation/app-navigation";
import { SidebarProvider } from "@/components/navigation/sidebar-provider";
import { Button } from "@/components/ui/button";
import { PWAInstallButton } from "@/components/pwa/pwa-install-button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { getAuthDictionary } from "@/i18n/auth-dictionaries";
import { getTeacherDictionary } from "@/i18n/teacher-dictionaries";
import { signOutAction } from "@/services/auth/actions";
import type { NavSection } from "@/types/navigation";

interface TeacherShellProps {
  teacherName: string;
  teacherEmail: string;
  teacherAvatarUrl: string | null;
  children: React.ReactNode;
}

export function TeacherShell({
  teacherName,
  teacherEmail,
  teacherAvatarUrl,
  children,
}: TeacherShellProps) {
  const router = useRouter();
  const { locale } = useLocale();
  const teacherT = getTeacherDictionary(locale);
  const authT = getAuthDictionary(locale);
  const [signingOut, setSigningOut] = useState(false);

  const sections: readonly NavSection[] = useMemo(
    () => [
      {
        id: "teacher-teaching",
        title: teacherT.nav.groupTeaching,
        items: [
          {
            id: "teacher-overview",
            label: teacherT.nav.overview,
            href: "/teacher",
            icon: LayoutDashboard,
            exact: true,
            mobilePrimary: true,
          },
          {
            id: "teacher-courses",
            label: teacherT.nav.courses,
            href: "/teacher/courses",
            icon: BookOpen,
            mobilePrimary: true,
          },
          {
            id: "teacher-students",
            label: teacherT.nav.students,
            href: "/teacher/students",
            icon: Users,
            mobilePrimary: true,
          },
          {
            id: "teacher-meetings",
            label: teacherT.nav.meetings,
            href: "/teacher/meetings",
            icon: Video,
            mobilePrimary: true,
          },
        ],
      },
      {
        id: "teacher-assessment",
        title: teacherT.nav.groupAssessment,
        items: [
          {
            id: "teacher-exams",
            label: teacherT.nav.exams,
            href: "/teacher/exams",
            icon: ClipboardCheck,
            mobilePrimary: true,
          },
          {
            id: "teacher-grading",
            label: teacherT.nav.grading,
            href: "/teacher/assignments",
            icon: FileCheck2,
          },
        ],
      },
      {
        id: "teacher-intelligence",
        title: teacherT.nav.groupIntelligence,
        items: [
          {
            id: "teacher-messages",
            label: teacherT.nav.messages,
            href: "/messages",
            icon: MessageSquare,
          },
          {
            id: "teacher-ai-assistant",
            label: teacherT.nav.aiAssistant,
            href: "/teacher/ai-assistant",
            icon: Sparkles,
            badge: "AI",
          },
          {
            id: "teacher-analytics",
            label: teacherT.nav.analytics,
            href: "/teacher/analytics",
            icon: BarChart3,
          },
          {
            id: "teacher-ratings",
            label: teacherT.nav.ratings,
            href: "/teacher/ratings",
            icon: Star,
          },
          {
            id: "teacher-notifications",
            label: teacherT.nav.notifications,
            href: "/notifications",
            icon: Bell,
          },
          {
            id: "teacher-profile",
            label: teacherT.nav.profile,
            href: "/profile",
            icon: User,
          },
        ],
      },
    ],
    [teacherT.nav],
  );

  async function handleSignOut() {
    setSigningOut(true);
    await signOutAction();
    toast.success(authT.common.signedOutToast);
    router.push("/login");
    router.refresh();
  }

  // دالة الترجمة للـ 5 لغات
  const getWelcomeMessage = (loc: string) => {
    switch (loc) {
      case "ar":
        return "أهلاً بعودتك،";
      case "de":
        return "Willkommen zurück,";
      case "it":
        return "Bentornato,";
      case "fr":
        return "Bon retour,";
      case "en":
      default:
        return "Welcome back,";
    }
  };

  return (
    <SidebarProvider>
      <div className="relative flex min-h-dvh w-full bg-transparent text-foreground">
        <div className="fixed inset-0 z-[-1] bg-[url('/student-light.png')] bg-cover bg-fixed bg-center bg-no-repeat dark:bg-[url('/student-dark.png')]" />

        <AppSidebar sections={sections} />
        <div className="flex min-w-0 flex-1 flex-col">
          <AppTopbar
            sections={sections}
            title={`${getWelcomeMessage(locale)} ${teacherName}`}
            actions={
              <div className="hidden items-center gap-2 md:flex">
                <GlobalSearchTrigger />
                <NotificationBell />
                <LanguageSelector />
              </div>
            }
            endActions={
              <div className="hidden items-center md:flex">
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="outline"
                      size="sm"
                      className="gap-2 rounded-full bg-white/20 backdrop-blur-md dark:bg-[#121a19]"
                    >
                      {teacherAvatarUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={teacherAvatarUrl}
                          alt={teacherName}
                          className="size-5 rounded-full object-cover"
                        />
                      ) : (
                        <User className="size-4 text-emerald-500" aria-hidden="true" />
                      )}
                      <span className="hidden max-w-32 truncate sm:inline">{teacherName}</span>
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-56">
                    <DropdownMenuLabel className="space-y-0.5">
                      <p className="flex items-center gap-1.5 truncate text-xs font-semibold text-foreground">
                        <Award className="size-3.5 text-emerald-500" />
                        <span>{teacherName}</span>
                      </p>
                      <p className="truncate font-mono text-[11px] text-muted-foreground">
                        {teacherEmail}
                      </p>
                    </DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem asChild>
                      <Link href="/profile">
                        <Settings className="size-4" aria-hidden="true" />
                        <span>{authT.common.profileSettingsLink}</span>
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem asChild>
                      <PWAInstallButton
                        variant="default"
                        showLabel={true}
                        className="w-full justify-start"
                      />
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      variant="destructive"
                      disabled={signingOut}
                      onClick={handleSignOut}
                    >
                      <LogOut className="size-4" aria-hidden="true" />
                      <span>{signingOut ? authT.common.signingOut : authT.common.signOut}</span>
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            }
            mobileActions={
              <div className="flex items-center gap-1.5 md:hidden">
                <GlobalSearchTrigger />
                <NotificationBell />
                <LanguageSelector />
                <ThemeSwitcher />
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-8 w-8 gap-0 rounded-full bg-white/20 backdrop-blur-md dark:bg-[#121a19]"
                    >
                      {teacherAvatarUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={teacherAvatarUrl}
                          alt={teacherName}
                          className="size-5 rounded-full object-cover"
                        />
                      ) : (
                        <User className="size-4 text-emerald-500" aria-hidden="true" />
                      )}
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-56">
                    <DropdownMenuLabel className="space-y-0.5">
                      <p className="flex items-center gap-1.5 truncate text-xs font-semibold text-foreground">
                        <Award className="size-3.5 text-emerald-500" />
                        <span>{teacherName}</span>
                      </p>
                      <p className="truncate font-mono text-[11px] text-muted-foreground">
                        {teacherEmail}
                      </p>
                    </DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem asChild>
                      <Link href="/profile">
                        <Settings className="size-4" aria-hidden="true" />
                        <span>{authT.common.profileSettingsLink}</span>
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem asChild>
                      <PWAInstallButton
                        variant="default"
                        showLabel={true}
                        className="w-full justify-start"
                      />
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      variant="destructive"
                      disabled={signingOut}
                      onClick={handleSignOut}
                    >
                      <LogOut className="size-4" aria-hidden="true" />
                      <span>{signingOut ? authT.common.signingOut : authT.common.signOut}</span>
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            }
          />

          <main
            id="main-content"
            className="mx-auto w-full max-w-[1600px] min-w-0 flex-1 px-4 pt-6 pb-24 sm:px-6 md:pb-12 lg:px-8"
          >
            {children}
          </main>
        </div>
        <MobileBottomNav sections={sections} />
      </div>
    </SidebarProvider>
  );
}
