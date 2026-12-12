"use client";

import type { CSSProperties } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { LanguageSelector } from "@/components/i18n/language-selector";
import { useLocale } from "@/components/i18n/locale-provider";
import { BrandLogo } from "@/components/shared/brand-logo";
import { ThemeSwitcher } from "@/components/theme/theme-switcher";
import { cn } from "@/lib/utils";

interface AuthPageLayoutProps {
  children: React.ReactNode;
  maxWidthClass?: string;
}

type TextContent = {
  login: { welcome: string; welcomeHighlight: string; sub: string };
  signup: { welcome: string; welcomeHighlight: string; sub: string };
};

const TEXTS: Record<string, TextContent> = {
  ar: {
    login: {
      welcome: "مرحباً",
      welcomeHighlight: "بعودتك!",
      sub: "استمر في التعلم واكتشف المزيد من المعرفة.",
    },
    signup: {
      welcome: "انضم",
      welcomeHighlight: "إلينا اليوم!",
      sub: "أنشئ حسابك وابدأ رحلة التعلم.",
    },
  },
  en: {
    login: {
      welcome: "Welcome",
      welcomeHighlight: "Back!",
      sub: "Keep learning and explore more knowledge.",
    },
    signup: {
      welcome: "Join",
      welcomeHighlight: "Learnix Today!",
      sub: "Create your account and start exploring.",
    },
  },
  de: {
    login: {
      welcome: "Willkommen",
      welcomeHighlight: "zurück!",
      sub: "Lerne weiter und entdecke mehr Wissen.",
    },
    signup: {
      welcome: "Tritt",
      welcomeHighlight: "Learnix bei!",
      sub: "Erstelle dein Konto und starte deine Reise.",
    },
  },
  fr: {
    login: {
      welcome: "Bon",
      welcomeHighlight: "retour !",
      sub: "Continuez à apprendre et à explorer.",
    },
    signup: {
      welcome: "Rejoignez",
      welcomeHighlight: "Learnix !",
      sub: "Créez votre compte et commencez.",
    },
  },
  it: {
    login: { welcome: "Bentornato", welcomeHighlight: "", sub: "Continua a imparare ed esplora." },
    signup: {
      welcome: "Unisciti a",
      welcomeHighlight: "Learnix!",
      sub: "Crea il tuo account e inizia.",
    },
  },
};

export function AuthPageLayout({ children, maxWidthClass }: AuthPageLayoutProps) {
  const { t, dir, isRtl, locale } = useLocale();
  const pathname = usePathname();

  const resolvedMaxWidth =
    maxWidthClass ?? (pathname?.startsWith("/signup") ? "max-w-[550px]" : "max-w-[440px]");
  const cardMotionStyle = {
    "--auth-slide-x": isRtl ? "-14px" : "14px",
  } as CSSProperties;

  const imageLang = locale === "ar" ? "ar" : "en";
  const pageText = TEXTS[locale] ?? TEXTS["en"]!;
  const text = pathname?.startsWith("/signup") ? pageText.signup : pageText.login;

  return (
    // رجعنا min-h-dvh عشان الصفحة كلها تنزل
    <div className="relative flex min-h-dvh flex-col bg-[#F8F8F7] text-foreground dark:bg-[#000000]">
      {/* الخلفية الثابتة */}
      <div className="fixed inset-0 z-0 h-full w-full overflow-hidden">
        <div className="absolute inset-0 h-full w-full">
          <Image
            src={`/images/auth/${imageLang}-light-login.png`}
            alt="Learnix Auth Light Background"
            fill
            priority
            sizes="100vw"
            quality={90}
            className="block object-cover object-center dark:hidden"
          />
          <Image
            src={`/images/auth/${imageLang}-dark-login.png`}
            alt="Learnix Auth Dark Background"
            fill
            priority
            sizes="100vw"
            quality={90}
            className="hidden object-cover object-center dark:block"
          />
        </div>
      </div>

      {/* الهيدر الثابت */}
      <header className="absolute top-0 z-30 w-full bg-transparent" dir="ltr">
        <div className="flex h-16 w-full items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <span
              aria-hidden="true"
              className="hidden h-6 w-1 rounded-full bg-emerald-500 sm:inline-block"
            />
            <Link
              href="/"
              aria-label={t.brand.fullName}
              className="flex items-center gap-3 rounded-md focus-visible:outline-none"
            >
              <BrandLogo />
            </Link>
          </div>

          <div className="flex items-center gap-2">
            <div className="rounded-xl border border-slate-300/50 bg-white/50 shadow-sm backdrop-blur-md transition-all hover:bg-white dark:border-white/10 dark:bg-black/20 dark:hover:bg-black/40 [&_button]:h-9 [&_button]:border-none [&_button]:bg-transparent [&_button]:px-3 [&_button]:text-slate-800 dark:[&_button]:text-white [&_svg]:!text-slate-800 dark:[&_svg]:!text-white">
              <LanguageSelector />
            </div>
            <div className="rounded-xl border border-slate-300/50 bg-white/50 shadow-sm backdrop-blur-md transition-all hover:bg-white dark:border-white/10 dark:bg-black/20 dark:hover:bg-black/40 [&_button]:h-9 [&_button]:border-none [&_button]:bg-transparent [&_button]:px-3 [&_button]:text-slate-800 dark:[&_button]:text-white [&_svg]:!text-slate-800 dark:[&_svg]:!text-white">
              <ThemeSwitcher />
            </div>
          </div>
        </div>
      </header>

      {/* المحتوى الرئيسي اللي هيعمل سكرول مع الكلام */}
      <main
        dir="ltr"
        className="relative z-10 mx-auto flex w-full max-w-[95rem] flex-1 items-center px-4 pt-16 pb-4 sm:px-6 lg:px-12"
      >
        <div className="flex min-h-[calc(100dvh-5rem)] w-full flex-col items-center justify-between gap-8 md:flex-row">
          {/* قسم الكلام (هيتحرك مع السكرول) */}
          <div
            dir={dir}
            className={cn(
              "hidden max-w-xl flex-1 flex-col justify-center md:flex",
              isRtl ? "order-2 items-end pe-12 text-right" : "order-1 items-start ps-12 text-left",
            )}
          >
            <h1 className="w-full text-5xl leading-tight font-bold text-slate-900 drop-shadow-sm lg:text-7xl dark:text-white">
              {text.welcome}{" "}
              {text.welcomeHighlight && (
                <span className="text-emerald-500 drop-shadow-sm dark:text-emerald-400">
                  {text.welcomeHighlight}
                </span>
              )}
            </h1>
            <p className="mt-5 w-full text-lg font-medium text-slate-700 drop-shadow-sm lg:text-xl dark:text-slate-200">
              {text.sub}
            </p>
          </div>

          {/* قسم الفورم (بدون سكرول داخلي) */}
          <div
            dir={dir}
            className={cn(
              "flex w-full justify-center",
              pathname?.startsWith("/login") && "mt-[8.5rem] md:mt-0",
              isRtl ? "order-1 md:justify-start" : "order-2 md:justify-end",
              resolvedMaxWidth,
            )}
          >
            <div
              key={pathname}
              style={cardMotionStyle}
              className="group relative w-full animate-auth-card-enter"
            >
              <div className="absolute -inset-1 rounded-[2rem] bg-gradient-to-r from-emerald-500 to-teal-500 opacity-20 blur-2xl transition duration-1000 group-hover:opacity-40 dark:opacity-30"></div>
              <div className="relative">{children}</div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
