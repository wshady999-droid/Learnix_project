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

type TextContent = { welcome: string; welcomeHighlight: string; sub: string };

const TEXTS: Record<string, TextContent> = {
  ar: {
    welcome: "مرحباً",
    welcomeHighlight: "بعودتك!",
    sub: "استمر في التعلم واكتشف المزيد من المعرفة.",
  },
  en: {
    welcome: "Welcome",
    welcomeHighlight: "Back!",
    sub: "Keep learning and explore more knowledge.",
  },
  de: {
    welcome: "Willkommen",
    welcomeHighlight: "zurück!",
    sub: "Lerne weiter und entdecke mehr Wissen.",
  },
  fr: { welcome: "Bon", welcomeHighlight: "retour !", sub: "Continuez à apprendre et à explorer." },
  it: { welcome: "Bentornato", welcomeHighlight: "", sub: "Continua a imparare ed esplora." },
};

export function AuthPageLayout({ children, maxWidthClass }: AuthPageLayoutProps) {
  const { t, dir, isRtl, locale } = useLocale();
  const pathname = usePathname();

  // كبرنا العرض لـ 520px عشان الحقول تبقى أعرض
  const resolvedMaxWidth =
    maxWidthClass ?? (pathname?.startsWith("/signup") ? "max-w-[550px]" : "max-w-[440px]");
  const cardMotionStyle = {
    "--auth-slide-x": isRtl ? "-14px" : "14px",
  } as CSSProperties;

  const imageLang = locale === "ar" ? "ar" : "en";
  const text = (TEXTS[locale] ?? TEXTS["en"]) as TextContent;

  return (
    <div className="relative flex min-h-dvh flex-col overflow-x-clip bg-[#F8F8F7] text-foreground dark:bg-[#000000]">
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

      {/* 
        هنا التعديل: شيلنا pt-16 وخلينا pt-4، وضفنا max-h-[calc(100vh-4rem)] و overflow-y-auto
        عشان لو الشاشة صغيرة، اليوزر يقدر يعمل سكرول جوه الفورم نفسه.
      */}
      <main
        dir="ltr"
        className="relative z-10 mx-auto flex w-full max-w-[95rem] flex-1 items-center px-4 pt-16 pb-4 sm:px-6 lg:px-12"
      >
        <div className="flex min-h-[calc(100dvh-5rem)] w-full flex-col items-center justify-between gap-8 md:flex-row">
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

          <div
            dir={dir}
            className={cn(
              "flex w-full justify-center",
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
