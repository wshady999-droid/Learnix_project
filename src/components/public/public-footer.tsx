"use client";

import Link from "next/link";
import { Globe, Mail, MessageCircle, Phone } from "lucide-react";
import {
  FaFacebook,
  FaGithub,
  FaInstagram,
  FaLinkedin,
  FaTiktok,
  FaXTwitter,
} from "react-icons/fa6";

import { useLocale } from "@/components/i18n/locale-provider";
import { BrandLogo } from "@/components/shared/brand-logo";
import { Separator } from "@/components/ui/separator";

const SOCIAL_LINKS = [
  {
    id: "facebook",
    name: "Facebook",
    href: "https://www.facebook.com/profile.php?id=61596878617365",
    icon: FaFacebook,
  },
  {
    id: "instagram",
    name: "Instagram",
    href: "https://www.instagram.com/learnix2027",
    icon: FaInstagram,
  },
  { id: "tiktok", name: "TikTok", href: "https://www.tiktok.com/@learnix2027", icon: FaTiktok },
  { id: "x", name: "X", href: "https://x.com/learnix2027", icon: FaXTwitter },
  {
    id: "linkedin",
    name: "LinkedIn",
    href: "https://www.linkedin.com/in/learnix-165b87452",
    icon: FaLinkedin,
  },
  { id: "github", name: "GitHub", href: "https://github.com/learnix2027", icon: FaGithub },
] as const;

const CONTACT = {
  email: "learnix2027@gmail.com",
  phone: "01060324982",
  phoneIntl: "+201060324982",
  whatsapp: "https://wa.me/201060324982",
} as const;

export function PublicFooter() {
  const { t } = useLocale();
  const currentYear = 2026;

  const usefulLinks = [
    { label: t.nav.home, href: "/#home" },
    { label: t.nav.about, href: "/#about" },
    { label: t.nav.features, href: "/#features" },
    { label: t.nav.courses, href: "/#courses" },
    { label: t.nav.ai, href: "/#ai-learning" },
    { label: t.nav.whyLearnix, href: "/#why-learnix" },
    { label: t.nav.contact, href: "/#contact" },
  ] as const;

  const legalAndAccountLinks = [
    { label: t.nav.login, href: "/login" },
    { label: t.nav.createAccount, href: "/signup" },
    { label: t.footer.privacyPolicy, href: "/privacy" },
    { label: t.footer.termsOfService, href: "/terms" },
  ] as const;

  return (
    <footer className="border-t border-gray-200 bg-[#FAF9F4] text-[#0a1f1d] dark:border-[#1A453B] dark:bg-[#09251F] dark:text-[#FAF9F4]">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-[1.35fr_0.85fr_0.9fr_1.3fr]">
          {/* Column 1: About Learnix */}
          <div className="flex flex-col gap-4">
            <div className="[&_span]:!text-[#0a1f1d] dark:[&_span]:!text-white">
              <BrandLogo />
            </div>
            <p className="max-w-sm text-sm leading-relaxed text-gray-600 dark:text-[#B8CECA]">
              {t.footer.aboutDescription}
            </p>
            <div className="space-y-3 pt-1">
              <p className="text-xs font-semibold tracking-wider text-gray-500 uppercase dark:text-[#7A9993]">
                Official Social Channels
              </p>
              <div className="flex flex-wrap items-center gap-2">
                {SOCIAL_LINKS.map((social) => {
                  const Icon = social.icon;
                  return (
                    <a
                      key={social.id}
                      href={social.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={social.name}
                      title={social.name}
                      className="inline-flex items-center justify-center rounded-lg border border-gray-300 bg-white p-2 text-gray-700 transition-colors hover:border-emerald-500 hover:text-emerald-600 dark:border-[#1A453B] dark:bg-[#12352D] dark:text-[#B8CECA] dark:hover:border-[#20B89A] dark:hover:bg-[#20B89A]/10 dark:hover:text-[#8FFFD2]"
                    >
                      <Icon className="size-4" />
                    </a>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Column 2: Useful links */}
          <div className="flex flex-col gap-3">
            <h2 className="text-xs font-semibold tracking-wider text-[#0a1f1d] uppercase dark:text-white">
              {t.footer.usefulLinksTitle}
            </h2>
            <ul className="flex flex-col gap-2 text-sm">
              {usefulLinks.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="text-gray-600 transition-colors hover:text-emerald-600 dark:text-[#B8CECA] dark:hover:text-[#00E5C0]"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 3: Legal & Account */}
          <div className="flex flex-col gap-3">
            <h2 className="text-xs font-semibold tracking-wider text-[#0a1f1d] uppercase dark:text-white">
              {t.footer.legalLinksTitle}
            </h2>
            <ul className="flex flex-col gap-2 text-sm">
              {legalAndAccountLinks.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="text-gray-600 transition-colors hover:text-emerald-600 dark:text-[#B8CECA] dark:hover:text-[#00E5C0]"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 4: Contact Information */}
          <div className="flex flex-col gap-3">
            <h2 className="text-xs font-semibold tracking-wider text-[#0a1f1d] uppercase dark:text-white">
              {t.footer.contactTitle}
            </h2>
            <ul className="flex flex-col gap-3 text-sm text-gray-600 dark:text-[#B8CECA]">
              <li className="flex items-center gap-2.5">
                <Mail
                  className="size-4 shrink-0 text-emerald-600 dark:text-[#00E5C0]"
                  aria-hidden="true"
                />
                <div className="flex flex-wrap items-center gap-x-1">
                  <span className="font-semibold text-[#0a1f1d] dark:text-white">
                    Support Email:
                  </span>
                  <a
                    href={`mailto:${CONTACT.email}`}
                    className="transition-colors hover:text-emerald-600 dark:hover:text-[#00E5C0]"
                  >
                    {CONTACT.email}
                  </a>
                </div>
              </li>
              <li className="flex items-center gap-2.5">
                <Phone
                  className="size-4 shrink-0 text-emerald-600 dark:text-[#00E5C0]"
                  aria-hidden="true"
                />
                <div className="flex flex-wrap items-center gap-x-1">
                  <span className="font-semibold text-[#0a1f1d] dark:text-white">
                    Phone / Desk:
                  </span>
                  <a
                    href={`tel:${CONTACT.phoneIntl}`}
                    className="transition-colors hover:text-emerald-600 dark:hover:text-[#00E5C0]"
                    dir="ltr"
                  >
                    {CONTACT.phone}
                  </a>
                </div>
              </li>
              <li className="flex items-center gap-2.5">
                <MessageCircle
                  className="size-4 shrink-0 text-emerald-600 dark:text-[#00E5C0]"
                  aria-hidden="true"
                />
                <div className="flex flex-wrap items-center gap-x-1">
                  <span className="font-semibold text-[#0a1f1d] dark:text-white">WhatsApp:</span>
                  <a
                    href={CONTACT.whatsapp}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="transition-colors hover:text-emerald-600 dark:hover:text-[#00E5C0]"
                    dir="ltr"
                  >
                    {CONTACT.phone}
                  </a>
                </div>
              </li>
            </ul>
          </div>
        </div>

        <Separator className="my-8 bg-gray-200 dark:bg-[#1A453B]" />

        <div className="flex flex-col items-center justify-between gap-4 text-xs text-gray-500 sm:flex-row dark:text-[#B8CECA]">
          <p>
            © {currentYear} {t.footer.copyright}
          </p>
          <div className="flex flex-wrap items-center gap-4">
            <Link
              href="/privacy"
              className="transition-colors hover:text-emerald-600 dark:hover:text-[#00E5C0]"
            >
              {t.footer.privacyPolicy}
            </Link>
            <Link
              href="/terms"
              className="transition-colors hover:text-emerald-600 dark:hover:text-[#00E5C0]"
            >
              {t.footer.termsOfService}
            </Link>
            <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-[#8FFFD2]">
              <Globe className="size-3.5" aria-hidden="true" />
              <span>EN · AR · DE · IT · FR</span>
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}
