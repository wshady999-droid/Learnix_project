"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, PanelLeftClose, PanelLeftOpen } from "lucide-react";

import { useSidebar } from "@/components/navigation/sidebar-provider";
import { BrandLogo } from "@/components/shared/brand-logo";
import { ThemeSwitcher } from "@/components/theme/theme-switcher";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useLocale } from "@/components/i18n/locale-provider";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import type { NavItem, NavSection } from "@/types/navigation";

function isItemActive(pathname: string, activeItemId: string | undefined, item: NavItem): boolean {
  if (activeItemId) return activeItemId === item.id;
  if (item.href.includes("#")) return false;
  if (item.extraActivePrefixes?.some((prefix) => pathname.startsWith(prefix))) {
    return true;
  }
  if (item.exact) return pathname === item.href;
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

interface NavItemLinkProps {
  item: NavItem;
  active: boolean;
  compact?: boolean;
  onSelect?: (item: NavItem) => void;
}

function NavItemLink({ item, active, compact = false, onSelect }: NavItemLinkProps) {
  const Icon = item.icon;

  const link = (
    <Link
      href={item.href}
      onClick={() => onSelect?.(item)}
      aria-current={active ? "page" : undefined}
      className={cn(
        "group relative mx-1 flex h-10 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-all duration-150",
        "compact:justify-center compact:px-0",
        active
          ? "gold-sheen rounded-full bg-gold-metallic font-semibold text-primary-foreground shadow-gold"
          : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
      )}
    >
      <Icon
        aria-hidden="true"
        className={cn(
          "size-4 shrink-0 transition-colors",
          active
            ? "text-primary-foreground"
            : "text-sidebar-muted-foreground group-hover:text-gold-foreground",
        )}
      />
      <span className="truncate compact:sr-only">{item.label}</span>
      {item.badge ? (
        <Badge
          variant={active ? "neutral" : "gold-subtle"}
          className={cn(
            "ms-auto px-1.5 py-0 text-[10px] compact:hidden",
            active && "bg-primary-foreground/15 text-primary-foreground",
          )}
        >
          {item.badge}
        </Badge>
      ) : null}
    </Link>
  );

  if (!compact) return link;

  return (
    <Tooltip>
      <TooltipTrigger asChild>{link}</TooltipTrigger>
      <TooltipContent side="right" sideOffset={10}>
        <span>{item.label}</span>
        {item.badge ? <span className="ms-1.5 opacity-75">({item.badge})</span> : null}
      </TooltipContent>
    </Tooltip>
  );
}

interface AppSidebarProps {
  sections: readonly NavSection[];
  activeItemId?: string;
  onSelectItem?: (item: NavItem) => void;
  footerSlot?: React.ReactNode;
}

export function AppSidebar({ sections, activeItemId, onSelectItem, footerSlot }: AppSidebarProps) {
  const pathname = usePathname();
  const { state, isCompact, toggle } = useSidebar();

  const seg = pathname.split("/")[1] || "";
  const currentRole =
    seg === "admin" || seg === "teacher" || seg === "student"
      ? seg
      : sections[0]?.id.startsWith("admin")
        ? "admin"
        : sections[0]?.id.startsWith("teacher")
          ? "teacher"
          : "student";

  return (
    <TooltipProvider delayDuration={120}>
      <aside
        aria-label="Primary sidebar"
        className={cn(
          "sticky top-3 mx-6 my-3 hidden h-[calc(100dvh-1.5rem)] shrink-0 flex-col rounded-3xl border border-sidebar-border bg-sidebar/70 text-sidebar-foreground shadow-xl backdrop-blur-2xl md:flex",
          "w-64 transition-[width] duration-200 ease-standard compact:w-17",
        )}
      >
        <div className="flex h-16 items-center justify-between px-4 compact:justify-center compact:px-2">
          <Link
            href={`/${currentRole}`}
            aria-label="Go to dashboard"
            className="rounded-md focus-visible:outline-2 focus-visible:outline-ring"
          >
            <BrandLogo hideWordmarkInCompact />
          </Link>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={toggle}
                aria-label={state === "collapsed" ? "Expand sidebar" : "Collapse sidebar"}
                className="hidden lg:inline-flex compact:hidden"
              >
                <PanelLeftClose className="size-4" aria-hidden="true" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right">Collapse sidebar</TooltipContent>
          </Tooltip>
        </div>

        <nav
          aria-label="Main navigation"
          className="flex flex-1 flex-col gap-4 overflow-y-auto px-3 py-4 compact:px-2"
        >
          {sections.map((section) => (
            <div key={section.id} className="flex flex-col gap-1">
              {section.title ? (
                <p className="px-3 pb-1 text-[11px] font-semibold tracking-wider text-sidebar-muted-foreground uppercase compact:sr-only">
                  {section.title}
                </p>
              ) : null}
              <ul className="flex flex-col gap-1" role="list">
                {section.items.map((item) => (
                  <li key={item.id}>
                    <NavItemLink
                      item={item}
                      active={isItemActive(pathname, activeItemId, item)}
                      compact={isCompact}
                      onSelect={onSelectItem}
                    />
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>

        <div className="flex flex-col gap-2 border-t border-sidebar-border p-3 compact:items-center compact:p-2">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={toggle}
                aria-label="Expand sidebar"
                className="hidden lg:compact:inline-flex"
              >
                <PanelLeftOpen className="size-4" aria-hidden="true" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right">Expand sidebar</TooltipContent>
          </Tooltip>
          {footerSlot}
        </div>
      </aside>
    </TooltipProvider>
  );
}

interface MobileNavDrawerProps {
  sections: readonly NavSection[];
  activeItemId?: string;
  onSelectItem?: (item: NavItem) => void;
}

export function MobileNavDrawer({ sections, activeItemId, onSelectItem }: MobileNavDrawerProps) {
  const pathname = usePathname();
  const { mobileOpen, setMobileOpen } = useSidebar();
  const { isRtl } = useLocale();

  const seg = pathname.split("/")[1] || "";
  const currentRole =
    seg === "admin" || seg === "teacher" || seg === "student"
      ? seg
      : sections[0]?.id.startsWith("admin")
        ? "admin"
        : sections[0]?.id.startsWith("teacher")
          ? "teacher"
          : "student";

  return (
    <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
      <SheetTrigger asChild>
        <Button
          variant="outline"
          size="icon-sm"
          className="bg-background/90 md:hidden dark:bg-[#0a1f1d]"
          aria-label="Open navigation menu"
        >
          <Menu className="size-4" aria-hidden="true" />
        </Button>
      </SheetTrigger>
      <SheetContent
        side={isRtl ? "right" : "left"}
        className="w-72 bg-background/95 p-0 backdrop-blur-xl dark:bg-[#0a1f1d] dark:backdrop-blur-none"
      >
        <SheetHeader className="border-b border-border px-4 py-3.5 text-start">
          <SheetTitle asChild>
            <Link href={`/${currentRole}`} aria-label="Go to dashboard" className="inline-block">
              <BrandLogo />
            </Link>
          </SheetTitle>
          <SheetDescription className="sr-only">Navigate across Learnix sections.</SheetDescription>
        </SheetHeader>
        <nav
          aria-label="Mobile navigation"
          className="flex flex-1 flex-col gap-5 overflow-y-auto p-3"
        >
          {sections.map((section) => (
            <div key={section.id} className="flex flex-col gap-1">
              {section.title ? (
                <p className="px-3 pb-1 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                  {section.title}
                </p>
              ) : null}
              <ul className="flex flex-col gap-1" role="list">
                {section.items.map((item) => (
                  <li key={item.id}>
                    <NavItemLink
                      item={item}
                      active={isItemActive(pathname, activeItemId, item)}
                      onSelect={(selected) => {
                        setMobileOpen(false);
                        onSelectItem?.(selected);
                      }}
                    />
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </SheetContent>
    </Sheet>
  );
}

interface MobileBottomNavProps {
  sections: readonly NavSection[];
  activeItemId?: string;
  onSelectItem?: (item: NavItem) => void;
}

export function MobileBottomNav({ sections, activeItemId, onSelectItem }: MobileBottomNavProps) {
  const pathname = usePathname();
  const primaryItems = sections
    .flatMap((section) => section.items)
    .filter((item) => item.mobilePrimary)
    .slice(0, 4);

  if (primaryItems.length === 0) return null;

  return (
    <nav
      aria-label="Quick mobile navigation"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/90 backdrop-blur-md md:hidden dark:bg-[#0a1f1d] dark:backdrop-blur-none"
    >
      <ul className="grid h-16 grid-cols-4 items-center px-2" role="list">
        {primaryItems.map((item) => {
          const Icon = item.icon;
          const active = isItemActive(pathname, activeItemId, item);
          return (
            <li key={item.id} className="flex justify-center">
              <Link
                href={item.href}
                onClick={() => onSelectItem?.(item)}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-[44px] w-full flex-col items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-medium transition-colors",
                  active ? "text-gold-foreground" : "text-muted-foreground hover:text-foreground",
                )}
              >
                <span
                  className={cn(
                    "flex size-7 items-center justify-center rounded-full transition-all",
                    active && "gold-sheen bg-gold-metallic text-primary-foreground shadow-gold",
                  )}
                >
                  <Icon className="size-4" aria-hidden="true" />
                </span>
                <span className="max-w-full truncate px-1">{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

interface AppTopbarProps {
  sections: readonly NavSection[];
  activeItemId?: string;
  onSelectItem?: (item: NavItem) => void;
  title?: string;
  subtitle?: string;
  actions?: React.ReactNode;
  endActions?: React.ReactNode;
  mobileActions?: React.ReactNode;
}

export function AppTopbar({
  sections,
  activeItemId,
  onSelectItem,
  title = "Learnix Foundation",
  subtitle,
  actions,
  endActions,
  mobileActions,
}: AppTopbarProps) {
  const [isVisible, setIsVisible] = useState(true);
  const [isAtTop, setIsAtTop] = useState(true);
  const lastScrollYRef = useRef(0);

  useEffect(() => {
    function handleScroll() {
      const currentScrollY = window.scrollY;
      const scrollDelta = currentScrollY - lastScrollYRef.current;

      setIsAtTop(currentScrollY <= 8);
      if (currentScrollY <= 48 || scrollDelta < -6) {
        setIsVisible(true);
      } else if (scrollDelta > 6) {
        setIsVisible(false);
      }

      lastScrollYRef.current = currentScrollY;
    }

    lastScrollYRef.current = window.scrollY;
    const initialScrollFrame = window.requestAnimationFrame(() => {
      const currentScrollY = window.scrollY;
      lastScrollYRef.current = currentScrollY;
      setIsAtTop(currentScrollY <= 8);
      setIsVisible(currentScrollY <= 48);
    });
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      window.cancelAnimationFrame(initialScrollFrame);
      window.removeEventListener("scroll", handleScroll);
    };
  }, []);

  return (
    <header
      className={cn(
        "sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b px-4 transition-[transform,background-color,border-color,box-shadow] duration-300 ease-in-out sm:px-6 lg:px-8",
        isAtTop
          ? "backdrop-blur-0 border-transparent bg-transparent shadow-none"
          : "border-border/70 bg-background/95 shadow-md backdrop-blur-xl dark:bg-[#050908]/95",
        isVisible ? "translate-y-0" : "-translate-y-full",
      )}
    >
      <div className="flex min-w-0 flex-1 items-center gap-2">
        <MobileNavDrawer
          sections={sections}
          activeItemId={activeItemId}
          onSelectItem={onSelectItem}
        />
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <p className="truncate text-lg font-bold tracking-tight text-foreground sm:text-xl">
              {title}
            </p>
          </div>
          {subtitle ? (
            <p className="hidden text-sm break-words text-muted-foreground sm:block">{subtitle}</p>
          ) : null}
        </div>
        {mobileActions}
      </div>
      <div className="hidden items-center gap-2 md:flex [&_button]:!rounded-full">
        {actions}
        <ThemeSwitcher />
        {endActions}
      </div>
    </header>
  );
}
