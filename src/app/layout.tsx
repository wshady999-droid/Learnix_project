import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";

import { LocaleProvider } from "@/components/i18n/locale-provider";
import { GlobalLoadingProvider } from "@/components/feedback/global-loading-provider";
import { PreferencesScript } from "@/components/theme/preferences-script";
import { ThemeProvider } from "@/components/theme/theme-provider";
import { Toaster } from "@/components/ui/sonner";
import { SWRegistration } from "@/components/pwa/sw-registration";
import { PWAInstallProvider } from "@/components/pwa/pwa-install-button";

import { SUPPORTED_LOCALES, type Locale, DEFAULT_LOCALE } from "@/lib/preferences";

import "./globals.css";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

const ogImage = {
  url: "https://learnix-project-delta.vercel.app/og-learnix.jpg",
  width: 1200,
  height: 630,
};

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Learnix | AI-Powered Educational Platform",
    template: "%s | Learnix",
  },
  description:
    "Learnix is a modern educational platform uniting structured online courses, smart examinations, student analytics, and an AI learning assistant.",
  applicationName: "Learnix",
  keywords: [
    "Learnix",
    "AI education platform",
    "online courses",
    "smart examinations",
    "AI learning assistant",
    "student analytics",
    "LMS",
  ],
  openGraph: {
    type: "website",
    siteName: "Learnix",
    title: "Learnix | AI-Powered Educational Platform",
    description:
      "Structured online courses, smart examinations, real-time analytics, and a context-aware AI tutor inside one secure learning environment.",
    url: siteUrl,
    images: [ogImage],
    locale: "en_US",
    alternateLocale: ["ar_SA", "de_DE", "it_IT", "fr_FR"],
  },
  twitter: {
    card: "summary_large_image",
    images: [ogImage.url],
    title: "Learnix | AI-Powered Educational Platform",
    description:
      "Structured online courses, smart examinations, real-time analytics, and a context-aware AI tutor inside one secure learning environment.",
  },
  robots: {
    index: true,
    follow: true,
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F4F1E7" },
    { media: "(prefers-color-scheme: dark)", color: "#0E2A24" },
  ],
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Read locale from cookie for SSR hydration match
  const cookieStore = await cookies();
  const cookieLocale = cookieStore.get("learnix-locale")?.value;
  const locale: Locale = (SUPPORTED_LOCALES as readonly string[]).includes(cookieLocale || "")
    ? (cookieLocale as Locale)
    : DEFAULT_LOCALE;

  const dir = locale === "ar" ? "rtl" : "ltr";

  return (
    <html
      lang={locale}
      dir={dir}
      data-sidebar-state="expanded"
      suppressHydrationWarning
      className={`${GeistSans.variable} ${GeistMono.variable} dark h-full antialiased`}
    >
      <head>
        <PreferencesScript />
      </head>
      <body className="flex min-h-full flex-col bg-background text-foreground">
        <ThemeProvider>
          <LocaleProvider initialLocale={locale}>
            <GlobalLoadingProvider>
              <SWRegistration />
              <PWAInstallProvider>{children}</PWAInstallProvider>
              <Toaster />
            </GlobalLoadingProvider>
          </LocaleProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
