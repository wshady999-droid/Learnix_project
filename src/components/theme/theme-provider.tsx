"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
} from "react";

import { useMediaQuery } from "@/hooks/use-media-query";
import { createPreferenceStore } from "@/lib/preference-store";
import {
  DEFAULT_THEME,
  isTheme,
  THEME_STORAGE_KEY,
  type ResolvedTheme,
  type Theme,
} from "@/lib/preferences";

const themeStore = createPreferenceStore<Theme>({
  key: THEME_STORAGE_KEY,
  fallback: DEFAULT_THEME,
  validate: isTheme,
});

const DARK_QUERY = "(prefers-color-scheme: dark)";
const TRANSITION_MS = 260;

function resolveTheme(theme: Theme, prefersDark: boolean): ResolvedTheme {
  if (theme === "system") return prefersDark ? "dark" : "light";
  return theme;
}

function applyTheme(resolved: ResolvedTheme) {
  const root = document.documentElement;
  root.classList.toggle("dark", resolved === "dark");
  root.style.colorScheme = resolved;
}

interface ThemeContextValue {
  theme: Theme;
  resolvedTheme: ResolvedTheme;
  setTheme: (theme: Theme) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const prefersDark = useMediaQuery(DARK_QUERY);
  const theme = useSyncExternalStore(
    themeStore.subscribe,
    themeStore.getSnapshot,
    themeStore.getServerSnapshot,
  );
  const resolvedTheme = useMemo<ResolvedTheme>(
    () => resolveTheme(theme, prefersDark),
    [theme, prefersDark],
  );

  useEffect(() => {
    applyTheme(resolveTheme(themeStore.getSnapshot(), prefersDark));
  }, [prefersDark, resolvedTheme]);

  const setTheme = useCallback((next: Theme) => {
    const root = document.documentElement;
    root.classList.add("theme-transition");

    themeStore.set(next);

    const systemDark = typeof window !== "undefined" && window.matchMedia(DARK_QUERY).matches;
    const newResolved = resolveTheme(next, systemDark);
    applyTheme(newResolved);

    window.setTimeout(() => root.classList.remove("theme-transition"), TRANSITION_MS);
  }, []);

  const value = useMemo(
    () => ({ theme, resolvedTheme, setTheme }),
    [theme, resolvedTheme, setTheme],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext);
  if (!context) throw new Error("useTheme must be used within <ThemeProvider>.");
  return context;
}
