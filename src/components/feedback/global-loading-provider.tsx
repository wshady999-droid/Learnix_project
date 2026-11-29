"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from "react";
import { createPortal } from "react-dom";

import { useLocale } from "@/components/i18n/locale-provider";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";

interface GlobalLoadingContextValue {
  /** Start a blocking operation. Each call must be paired with `hideLoading`. */
  showLoading: (message?: string) => void;
  /** End a blocking operation started with `showLoading`. */
  hideLoading: () => void;
  /** Update the message while one or more operations are running. */
  setLoadingMessage: (message: string) => void;
  /** Whether at least one blocking operation is currently running. */
  isLoading: boolean;
}

const GlobalLoadingContext = createContext<GlobalLoadingContextValue | null>(
  null,
);

export function GlobalLoadingProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { t } = useLocale();
  const [count, setCount] = useState(0);
  const [message, setMessage] = useState<string>(t.common.loading);

  const isLoading = count > 0;

  const showLoading = useCallback((next?: string) => {
    setCount((c) => c + 1);
    if (next) setMessage(next);
  }, []);

  const hideLoading = useCallback(() => {
    setCount((c) => Math.max(0, c - 1));
  }, []);

  const setLoadingMessage = useCallback((next: string) => {
    setMessage(next);
  }, []);

  const value = useMemo<GlobalLoadingContextValue>(
    () => ({ showLoading, hideLoading, setLoadingMessage, isLoading }),
    [showLoading, hideLoading, setLoadingMessage, isLoading],
  );

  // The overlay stays mounted (toggling opacity) so both fade-in and fade-out
  // transitions play. `pointer-events-none` while hidden keeps the UI clickable.
  const overlay =
    typeof document !== "undefined"
      ? createPortal(
          <div
            role="status"
            aria-live="polite"
            aria-busy={isLoading}
            className={cn(
              "fixed inset-0 z-[100] flex items-center justify-center bg-overlay backdrop-blur-sm transition-opacity duration-300 ease-standard",
              isLoading ? "opacity-100" : "pointer-events-none opacity-0",
            )}
          >
            <div className="flex min-w-56 flex-col items-center gap-4 rounded-2xl border border-border bg-popover/95 px-8 py-7 text-center shadow-lg">
              <Spinner size="lg" label={null} className="text-gold-foreground" />
              <p className="text-sm font-medium text-popover-foreground">
                {message}
              </p>
            </div>
          </div>,
          document.body,
        )
      : null;

  return (
    <GlobalLoadingContext.Provider value={value}>
      {children}
      {overlay}
    </GlobalLoadingContext.Provider>
  );
}

export function useGlobalLoading(): GlobalLoadingContextValue {
  const context = useContext(GlobalLoadingContext);
  if (!context) {
    throw new Error(
      "useGlobalLoading must be used within <GlobalLoadingProvider>.",
    );
  }
  return context;
}