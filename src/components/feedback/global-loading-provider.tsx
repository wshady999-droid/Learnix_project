"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { AlertCircle, LoaderCircle } from "lucide-react";

import { useLocale } from "@/components/i18n/locale-provider";
import { cn } from "@/lib/utils";

export type GlobalLoadingState = "idle" | "loading" | "success" | "error";

interface GlobalLoadingTerminalOpts {
  title: string;
  message?: string;
  retry?: () => void;
}

interface GlobalLoadingShowOpts {
  operation?: string;
  message?: string;
  /** Determinate percentage (0-100). Omit or pass null for indeterminate animation. */
  progress?: number | null;
}

type GlobalLoadingArg = string | GlobalLoadingShowOpts | undefined;

interface GlobalLoadingContextValue {
  /** Start a blocking operation. Each call must be paired with `hideLoading`. */
  showLoading: (arg?: GlobalLoadingArg) => void;
  /** Update the message while one or more operations are running. */
  setLoadingMessage: (message: string) => void;
  /** Update the determinate progress (0-100). Pass null for indeterminate. */
  setLoadingProgress: (progress: number | null) => void;
  /** End a blocking operation started with `showLoading`. */
  hideLoading: () => void;
  /** Whether at least one blocking operation is currently running. */
  isLoading: boolean;
  /** Current dialog state. */
  state: GlobalLoadingState;
  /** Operation name shown while loading. */
  operation: string;
  /** Determinate progress percentage, or null when indeterminate. */
  progress: number | null;
  /** Show a terminal success state (auto-closes after ~1.4s). */
  showSuccess: (opts: { title: string; message?: string; duration?: number }) => void;
  /** Show a terminal error state with optional Retry action. */
  showError: (opts: GlobalLoadingTerminalOpts) => void;
  /** Whether a terminal state or blocking operation is currently shown. */
  isBusy: boolean;
  /**
   * Run an async operation inside the loading dialog.
   * Returns null while another operation is in flight (duplicate-submission guard).
   * On success shows the checkmark state; on failure shows the error state.
   */
  run: <T>(
    opts: {
      operation: string;
      successTitle: string;
      successMessage?: string;
      errorTitle?: string;
      errorMessage?: string;
      retry?: () => void;
    },
    fn: () => Promise<T>,
  ) => Promise<T | null>;
}

const GlobalLoadingContext = createContext<GlobalLoadingContextValue | null>(null);

const SUCCESS_DURATION = 1400;

export function GlobalLoadingProvider({ children }: { children: React.ReactNode }) {
  const { t } = useLocale();
  const [tracker, setTracker] = useState<{
    count: number;
    phase: GlobalLoadingState;
    operation: string;
    progress: number | null;
  }>({ count: 0, phase: "idle", operation: "", progress: null });
  const [message, setMessage] = useState<string>(t.common.loading);
  const [outcome, setOutcome] = useState<"success" | "error" | null>(null);
  const [title, setTitle] = useState("");
  const [confirmMessage, setConfirmMessage] = useState("");
  const [onRetry, setOnRetry] = useState<(() => void) | null>(null);
  const autoCloseRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const isLoading = tracker.count > 0;
  const isBusy = tracker.phase !== "idle";
  const state = tracker.phase;
  const operation = tracker.operation;
  const progress = tracker.progress;

  const clearAutoClose = useCallback(() => {
    if (autoCloseRef.current) {
      clearTimeout(autoCloseRef.current);
      autoCloseRef.current = null;
    }
  }, []);

  useEffect(() => clearAutoClose, [clearAutoClose]);

  const showLoading = useCallback(
    (arg?: GlobalLoadingArg) => {
      clearAutoClose();
      setTracker((prev) => ({
        ...prev,
        count: prev.count + 1,
        phase: "loading",
        outcome: null as "success" | "error" | null,
      }));
      setMessage(t.common.loading);

      if (typeof arg === "string") {
        setMessage(arg);
        setTracker((prev) => ({ ...prev, operation: "", progress: null }));
        return;
      }

      if (arg?.operation) setTracker((prev) => ({ ...prev, operation: arg?.operation ?? "" }));
      if (arg?.message) setMessage(arg.message);
      setTracker((prev) => ({ ...prev, progress: arg?.progress ?? null }));
    },
    [clearAutoClose, t.common.loading],
  );

  const setLoadingMessage = useCallback((next: string) => {
    setMessage(next);
  }, []);

  const setLoadingProgress = useCallback((next: number | null) => {
    setTracker((prev) => ({ ...prev, progress: next }));
  }, []);

  const hideLoading = useCallback(() => {
    setTracker((prev) => {
      const nextCount = Math.max(0, prev.count - 1);
      if (nextCount === 0) {
        return { ...prev, count: 0, phase: "idle", operation: "", progress: null };
      }
      return { ...prev, count: nextCount };
    });
  }, []);

  const showSuccess = useCallback(
    (opts: { title: string; message?: string; duration?: number }) => {
      clearAutoClose();
      setTracker((prev) => ({
        ...prev,
        phase: "success",
        progress: null,
        count: 0,
      }));
      setOutcome("success");
      setTitle(opts.title);
      setConfirmMessage(opts.message ?? "");
      const duration = Math.max(1000, Math.min(opts.duration ?? SUCCESS_DURATION, 3000));
      autoCloseRef.current = setTimeout(() => {
        setTracker((prev) => ({ ...prev, phase: "idle", operation: "", progress: null }));
        setOutcome(null);
        setTitle("");
        setConfirmMessage("");
        setOnRetry(null);
      }, duration);
    },
    [clearAutoClose],
  );

  const showError = useCallback(
    (opts: GlobalLoadingTerminalOpts) => {
      clearAutoClose();
      setTracker((prev) => ({
        ...prev,
        phase: "error",
        progress: null,
        count: 0,
      }));
      setOutcome("error");
      setTitle(opts.title);
      setConfirmMessage(opts.message ?? "");
      setOnRetry(opts.retry ?? null);
    },
    [clearAutoClose],
  );

  const run = useCallback(
    async (
      opts: {
        operation: string;
        successTitle: string;
        successMessage?: string;
        errorTitle?: string;
        errorMessage?: string;
        retry?: () => void;
      },
      fn: () => Promise<unknown>,
    ): Promise<unknown | null> => {
      if (isBusy) return null;

      showLoading({ operation: opts.operation });

      try {
        const result = await fn();
        showSuccess({
          title: opts.successTitle,
          message: opts.successMessage,
        });
        return result;
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err ?? "Operation failed.");
        showError({
          title: opts.errorTitle ?? "Operation failed",
          message: opts.errorMessage ?? message,
          retry: opts.retry,
        });
        return null;
      }
    },
    [isBusy, showLoading, showSuccess, showError],
  ) as <T>(
    opts: {
      operation: string;
      successTitle: string;
      successMessage?: string;
      errorTitle?: string;
      errorMessage?: string;
      retry?: () => void;
    },
    fn: () => Promise<T>,
  ) => Promise<T | null>;

  const value = useMemo<GlobalLoadingContextValue>(
    () => ({
      showLoading,
      setLoadingMessage,
      setLoadingProgress,
      hideLoading,
      isLoading,
      state,
      operation,
      progress,
      showSuccess,
      showError,
      isBusy,
      run,
    }),
    [
      showLoading,
      setLoadingMessage,
      setLoadingProgress,
      hideLoading,
      isLoading,
      state,
      operation,
      progress,
      showSuccess,
      showError,
      isBusy,
      run,
    ],
  );

  const overlay =
    typeof document !== "undefined"
      ? createPortal(
          <GlobalLoadingDialog
            state={state}
            outcome={outcome}
            operation={operation}
            message={message}
            progress={progress}
            title={title}
            confirmMessage={confirmMessage}
            retryLabel={t.common.retry}
            onRetry={onRetry}
          />,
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
    throw new Error("useGlobalLoading must be used within <GlobalLoadingProvider>.");
  }
  return context;
}

/* -------------------------------------------------------------------------- */
/* Dialog UI                                                                  */
/* -------------------------------------------------------------------------- */

interface GlobalLoadingDialogProps {
  state: GlobalLoadingState;
  outcome: "success" | "error" | null;
  operation: string;
  message: string;
  progress: number | null;
  title: string;
  confirmMessage: string;
  retryLabel: string;
  onRetry: (() => void) | null;
}

function GlobalLoadingDialog({
  state,
  outcome,
  operation,
  message,
  progress,
  title,
  confirmMessage,
  retryLabel,
  onRetry,
}: GlobalLoadingDialogProps) {
  if (state === "idle") return null;
  const isError = state === "error";

  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy={true}
      className="fixed inset-0 z-[100] flex items-center justify-center bg-overlay p-4 backdrop-blur-sm"
    >
      <div
        className={cn(
          "flex h-[260px] w-full max-w-[280px] shrink-0 animate-lrx-fade-in flex-col items-center justify-center gap-3 rounded-[24px] border border-border bg-popover/96 p-6 text-center text-popover-foreground shadow-lg backdrop-blur-md",
        )}
      >
        {/* Icon */}
        <div className="flex size-14 shrink-0 items-center justify-center rounded-xl">
          {state === "loading" ? (
            <div className="flex size-10 items-center justify-center text-gold-foreground">
              <LoaderCircle className="size-8 animate-spin" aria-hidden="true" />
            </div>
          ) : outcome === "success" ? (
            <div className="flex size-10 items-center justify-center rounded-full bg-success/15 text-success-foreground shadow-[0_0_24px_rgba(16,185,129,0.35)]">
              <svg
                className="size-6 lrx-check-draw"
                fill="none"
                stroke="currentColor"
                strokeWidth="3"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path d="M20 6L9 17l-5-5" strokeDasharray="24" strokeDashoffset="24" />
              </svg>
            </div>
          ) : (
            <div className="flex size-10 items-center justify-center rounded-full bg-destructive/15 text-destructive">
              <AlertCircle className="size-6" aria-hidden="true" />
            </div>
          )}
        </div>

        {/* Content */}
        <div className="flex flex-col gap-1.5 text-center leading-relaxed">
          {state === "loading" ? (
            <>
              {operation ? (
                <p className="text-sm font-semibold text-foreground">{operation}</p>
              ) : null}
              <p className="text-xs text-muted-foreground">{message}</p>
            </>
          ) : (
            <>
              <p className="text-sm font-semibold text-foreground">{title}</p>
              {confirmMessage ? (
                <p className="text-xs text-muted-foreground">{confirmMessage}</p>
              ) : null}
            </>
          )}
        </div>

        {/* Progress bar (determinate only when a real percentage is available) */}
        {state === "loading" && progress !== null ? (
          <div className="flex w-full flex-col gap-1.5 pt-1">
            <div className="flex justify-between font-mono text-[10px] text-muted-foreground">
              <span>0%</span>
              <span>{Math.round(progress)}%</span>
            </div>
            <div className="h-1.5 w-full shrink-0 rounded-full border border-border bg-muted/40">
              <div
                className="h-1.5 rounded-full bg-success shadow-[0_0_12px_rgba(16,185,129,0.45)]"
                style={{ width: `${Math.max(0, Math.min(100, progress))}%` }}
              />
            </div>
          </div>
        ) : state === "loading" ? (
          <div className="flex w-full flex-col gap-1.5 pt-1">
            <div className="h-1.5 w-full shrink-0 overflow-hidden rounded-full border border-border bg-muted/40">
              <div className="h-full w-full lrx-pulse-bar bg-success" />
            </div>
          </div>
        ) : null}

        {/* Error actions */}
        {isError && onRetry ? (
          <button
            type="button"
            onClick={() => onRetry()}
            className="mt-2 flex shrink-0 items-center justify-center rounded-lg border border-input bg-input/60 px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-accent"
          >
            {retryLabel}
          </button>
        ) : null}
      </div>
    </div>
  );
}
