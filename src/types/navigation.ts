import type { LucideIcon } from "lucide-react";

/** Platform user roles used across auth, RLS, and dashboard routing. */
export type UserRole = "admin" | "teacher" | "student";

export interface NavItem {
  id: string;
  label: string;
  href: string;
  icon: LucideIcon;
  badge?: string;
  /** Optional description for command palettes or accessible announcements. */
  description?: string;
  /** When true, only active on exact pathname match. */
  exact?: boolean;
  /**
   * Additional path prefixes that should also mark this item active. Used when
   * a section's content lives under a different URL prefix (e.g. lesson pages
   * under `/student/courses/*` belonging to "My Courses").
   */
  extraActivePrefixes?: string[];
  /** When true, shown in the mobile bottom navigation bar (up to 4 items). */
  mobilePrimary?: boolean;
}

export interface NavSection {
  id: string;
  title?: string;
  items: readonly NavItem[];
}
