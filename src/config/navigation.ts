import {
  BarChart3,
  BookOpen,
  Compass,
  GraduationCap,
  Layers,
  LayoutGrid,
  Palette,
  Settings,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

import type { Locale } from "@/lib/preferences";
import type { NavSection, UserRole } from "@/types/navigation";

type NavItemDef = {
  id: string;
  labelKey: string;
  href: string;
  icon: React.ElementType;
  mobilePrimary?: boolean;
  exact?: boolean;
  badge?: string;
};

type NavSectionDef = {
  id: string;
  titleKey: string;
  items: ReadonlyArray<NavItemDef>;
};

type LabelMap = Record<Locale, { title: string; items: Record<string, string> }>;

const FOUNDATION_DEFS: NavSectionDef = {
  id: "foundation",
  titleKey: "foundation.title",
  items: [
    {
      id: "overview",
      labelKey: "foundation.overview",
      href: "/",
      icon: Compass,
      mobilePrimary: true,
      exact: true,
    },
    {
      id: "tokens",
      labelKey: "foundation.tokens",
      href: "/#tokens",
      icon: Palette,
      mobilePrimary: true,
      badge: "Gold",
    },
    {
      id: "components",
      labelKey: "foundation.components",
      href: "/#components",
      icon: Layers,
      mobilePrimary: true,
    },
    {
      id: "analytics",
      labelKey: "foundation.analytics",
      href: "/#analytics",
      icon: BarChart3,
      mobilePrimary: true,
    },
    {
      id: "architecture",
      labelKey: "foundation.architecture",
      href: "/#architecture",
      icon: LayoutGrid,
    },
  ],
};

const ROLE_DEFS: Record<UserRole, NavSectionDef> = {
  student: {
    id: "student-main",
    titleKey: "student.title",
    items: [
      {
        id: "student-home",
        labelKey: "student.dashboard",
        href: "/student",
        icon: GraduationCap,
        mobilePrimary: true,
        exact: true,
      },
      {
        id: "student-courses",
        labelKey: "student.courses",
        href: "/student/courses",
        icon: BookOpen,
        mobilePrimary: true,
      },
      {
        id: "student-ai",
        labelKey: "student.aiTutor",
        href: "/student/ai-tutor",
        icon: Sparkles,
        mobilePrimary: true,
        badge: "AI",
      },
    ],
  },
  teacher: {
    id: "teacher-main",
    titleKey: "teacher.title",
    items: [
      {
        id: "teacher-home",
        labelKey: "teacher.overview",
        href: "/teacher",
        icon: LayoutGrid,
        mobilePrimary: true,
        exact: true,
      },
      {
        id: "teacher-courses",
        labelKey: "teacher.courses",
        href: "/teacher/courses",
        icon: BookOpen,
        mobilePrimary: true,
      },
      {
        id: "teacher-analytics",
        labelKey: "teacher.analytics",
        href: "/teacher/analytics",
        icon: BarChart3,
        mobilePrimary: true,
      },
    ],
  },
  admin: {
    id: "admin-main",
    titleKey: "admin.title",
    items: [
      {
        id: "admin-home",
        labelKey: "admin.controlCenter",
        href: "/admin",
        icon: ShieldCheck,
        mobilePrimary: true,
        exact: true,
      },
      {
        id: "admin-analytics",
        labelKey: "admin.platformMetrics",
        href: "/admin/analytics",
        icon: BarChart3,
        mobilePrimary: true,
      },
      {
        id: "admin-settings",
        labelKey: "admin.settings",
        href: "/admin/settings",
        icon: Settings,
        mobilePrimary: true,
      },
    ],
  },
};

const LABELS: LabelMap = {
  en: {
    title: "Foundation",
    items: {
      "foundation.title": "Foundation",
      "foundation.overview": "Overview",
      "foundation.tokens": "Brand & Tokens",
      "foundation.components": "UI Components",
      "foundation.analytics": "Analytics Preview",
      "foundation.architecture": "Architecture",
      "student.title": "Learning",
      "student.dashboard": "Dashboard",
      "student.courses": "My Courses",
      "student.aiTutor": "AI Tutor",
      "teacher.title": "Teaching",
      "teacher.overview": "Overview",
      "teacher.courses": "Courses",
      "teacher.analytics": "Analytics",
      "admin.title": "Administration",
      "admin.controlCenter": "Control Center",
      "admin.platformMetrics": "Platform Metrics",
      "admin.settings": "Settings",
    },
  },
  ar: {
    title: "Foundation",
    items: {
      "foundation.title": "المؤسسة",
      "foundation.overview": "نظرة عامة",
      "foundation.tokens": "العلامة التجارية والرموز",
      "foundation.components": "مكونات واجهة المستخدم",
      "foundation.analytics": "معاينة التحليلات",
      "foundation.architecture": "الهندسة المعمارية",
      "student.title": "التعلّم",
      "student.dashboard": "لوحة التحكم",
      "student.courses": "دوراتي",
      "student.aiTutor": "مدرس الذكاء الاصطناعي",
      "teacher.title": "التدريس",
      "teacher.overview": "نظرة عامة",
      "teacher.courses": "الدورات",
      "teacher.analytics": "التحليلات",
      "admin.title": "الإدارة",
      "admin.controlCenter": "مركز التحكم",
      "admin.platformMetrics": "مقاييس المنصة",
      "admin.settings": "الإعدادات",
    },
  },
  de: {
    title: "Foundation",
    items: {
      "foundation.title": "Grundlagen",
      "foundation.overview": "Übersicht",
      "foundation.tokens": "Marke & Token",
      "foundation.components": "UI-Komponenten",
      "foundation.analytics": "Analyse-Vorschau",
      "foundation.architecture": "Architektur",
      "student.title": "Lernen",
      "student.dashboard": "Dashboard",
      "student.courses": "Meine Kurse",
      "student.aiTutor": "KI-Tutor",
      "teacher.title": "Lehren",
      "teacher.overview": "Übersicht",
      "teacher.courses": "Kurse",
      "teacher.analytics": "Analysen",
      "admin.title": "Administration",
      "admin.controlCenter": "Kontrollzentrum",
      "admin.platformMetrics": "Plattformkennzahlen",
      "admin.settings": "Einstellungen",
    },
  },
  it: {
    title: "Foundation",
    items: {
      "foundation.title": "Fondamenti",
      "foundation.overview": "Panoramica",
      "foundation.tokens": "Marchio e Token",
      "foundation.components": "Componenti UI",
      "foundation.analytics": "Anteprima Analitica",
      "foundation.architecture": "Architettura",
      "student.title": "Apprendimento",
      "student.dashboard": "Dashboard",
      "student.courses": "I Miei Corsi",
      "student.aiTutor": "Tutor IA",
      "teacher.title": "Insegnamento",
      "teacher.overview": "Panoramica",
      "teacher.courses": "Corsi",
      "teacher.analytics": "Analisi",
      "admin.title": "Amministrazione",
      "admin.controlCenter": "Centro di Controllo",
      "admin.platformMetrics": "Metriche Piattaforma",
      "admin.settings": "Impostazioni",
    },
  },
  fr: {
    title: "Foundation",
    items: {
      "foundation.title": "Fondations",
      "foundation.overview": "Vue d'ensemble",
      "foundation.tokens": "Marque & Jetons",
      "foundation.components": "Composants UI",
      "foundation.analytics": "Aperçu Analytique",
      "foundation.architecture": "Architecture",
      "student.title": "Apprentissage",
      "student.dashboard": "Tableau de bord",
      "student.courses": "Mes Cours",
      "student.aiTutor": "Tuteur IA",
      "teacher.title": "Enseignement",
      "teacher.overview": "Vue d'ensemble",
      "teacher.courses": "Cours",
      "teacher.analytics": "Analyses",
      "admin.title": "Administration",
      "admin.controlCenter": "Centre de Contrôle",
      "admin.platformMetrics": "Métriques de la Plateforme",
      "admin.settings": "Paramètres",
    },
  },
};

function t(locale: Locale, key: string): string {
  return LABELS[locale].items[key] ?? key;
}

function buildSection(locale: Locale, def: NavSectionDef): NavSection {
  return {
    id: def.id,
    title: t(locale, def.titleKey),
    items: def.items.map((item) => ({
      id: item.id,
      label: t(locale, item.labelKey),
      href: item.href,
      icon: item.icon as NonNullable<NavSection["items"][number]["icon"]>,
      mobilePrimary: item.mobilePrimary,
      exact: item.exact,
      badge: item.badge,
    })),
  };
}

/**
 * Foundation / Design System navigation sections, translated by locale.
 */
export function getFoundationNavSections(locale: Locale): readonly NavSection[] {
  return [buildSection(locale, FOUNDATION_DEFS)];
}

/**
 * Role-scoped navigation blueprints, translated by locale.
 */
export function getRoleNavBlueprints(
  locale: Locale,
): Readonly<Record<UserRole, readonly NavSection[]>> {
  return {
    student: [buildSection(locale, ROLE_DEFS.student)],
    teacher: [buildSection(locale, ROLE_DEFS.teacher)],
    admin: [buildSection(locale, ROLE_DEFS.admin)],
  };
}
