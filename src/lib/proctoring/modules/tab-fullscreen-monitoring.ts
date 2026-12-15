import { DEFAULT_PROCTORING_CONFIG, type ProctoringConfig } from "../config";
import type { ProctoringDetectionEvent } from "../types";

export type FocusViolationType = "TAB_SWITCH" | "WINDOW_BLUR" | "FULLSCREEN_EXIT";

/**
 * Module 8: Independent Tab Switching and Fullscreen Monitoring State Machine.
 * - Deduplicates simultaneous `visibilitychange` + `window.blur` bursts from the same
 *   continuous focus-loss incident so a tab switch is counted strictly ONCE.
 * - Enforces a configurable cooldown between distinct focus/fullscreen warnings.
 */
export class TabFullscreenMonitor {
  private readonly cfg: ProctoringConfig["tabFullscreen"];
  private focusIncidentActive = false;
  private focusRestoredAtMs: number | null = null;
  private lastFocusEventAtMs = 0;
  private lastFullscreenExitAtMs = 0;
  private hadFullscreen = false;

  constructor(
    config: ProctoringConfig["tabFullscreen"] = DEFAULT_PROCTORING_CONFIG.tabFullscreen,
  ) {
    this.cfg = config;
  }

  markFullscreenEntered(): void {
    this.hadFullscreen = true;
  }

  markFocusRestored(nowMs: number = performance.now()): void {
    this.focusRestoredAtMs = nowMs;
  }

  private refreshFocusIncidentState(nowMs: number): void {
    if (
      this.focusIncidentActive &&
      this.focusRestoredAtMs !== null &&
      nowMs - this.focusRestoredAtMs >= this.cfg.incidentResetFocusDwellMs
    ) {
      this.focusIncidentActive = false;
      this.focusRestoredAtMs = null;
    }
  }

  handleVisibilityHidden(
    nowMs: number = performance.now(),
    nowIso: string = new Date().toISOString(),
  ): ProctoringDetectionEvent | null {
    this.refreshFocusIncidentState(nowMs);
    this.focusRestoredAtMs = null;

    if (this.focusIncidentActive) {
      return null;
    }
    this.focusIncidentActive = true;

    if (this.lastFocusEventAtMs > 0 && nowMs - this.lastFocusEventAtMs < this.cfg.cooldownMs) {
      return null;
    }
    this.lastFocusEventAtMs = nowMs;

    return {
      moduleId: "tab_fullscreen_monitoring",
      eventType: "TAB_SWITCH",
      policy: "WARNING",
      severity: "high",
      displaySeverity: "WARNING",
      category: "ORDINARY_WARNING",
      confidence: 1,
      source: "browser:visibility_monitor",
      description: "Student switched away from the active examination browser tab.",
      studentMessage:
        "Switching browser tabs during an active examination is prohibited and has been recorded as a warning.",
      occurredAtIso: nowIso,
      metadata: {
        visibilityState: "hidden",
      },
    };
  }

  handleWindowBlur(
    isDocumentHidden: boolean,
    nowMs: number = performance.now(),
    nowIso: string = new Date().toISOString(),
  ): ProctoringDetectionEvent | null {
    // If document is hidden, handleVisibilityHidden owns this exact incident
    if (isDocumentHidden) {
      return null;
    }

    this.refreshFocusIncidentState(nowMs);
    this.focusRestoredAtMs = null;

    if (this.focusIncidentActive) {
      return null;
    }
    this.focusIncidentActive = true;

    if (this.lastFocusEventAtMs > 0 && nowMs - this.lastFocusEventAtMs < this.cfg.cooldownMs) {
      return null;
    }
    this.lastFocusEventAtMs = nowMs;

    return {
      moduleId: "tab_fullscreen_monitoring",
      eventType: "WINDOW_BLUR",
      policy: "WARNING",
      severity: "high",
      displaySeverity: "WARNING",
      category: "ORDINARY_WARNING",
      confidence: 1,
      source: "browser:focus_monitor",
      description: "Examination browser window lost active focus.",
      studentMessage:
        "Leaving the examination window is prohibited and has been recorded as a warning. Keep focus on your exam.",
      occurredAtIso: nowIso,
      metadata: {
        windowFocused: false,
      },
    };
  }

  handleFullscreenChange(
    isCurrentlyFullscreen: boolean,
    nowMs: number = performance.now(),
    nowIso: string = new Date().toISOString(),
  ): ProctoringDetectionEvent | null {
    if (isCurrentlyFullscreen) {
      this.hadFullscreen = true;
      return null;
    }

    if (!this.hadFullscreen) {
      return null;
    }
    this.hadFullscreen = false;

    if (
      this.lastFullscreenExitAtMs > 0 &&
      nowMs - this.lastFullscreenExitAtMs < this.cfg.cooldownMs
    ) {
      return null;
    }
    this.lastFullscreenExitAtMs = nowMs;

    return {
      moduleId: "tab_fullscreen_monitoring",
      eventType: "FULLSCREEN_EXIT",
      policy: "WARNING",
      severity: "high",
      displaySeverity: "WARNING",
      category: "ORDINARY_WARNING",
      confidence: 1,
      source: "browser:fullscreen_monitor",
      description: "Student exited fullscreen mode during an active examination.",
      studentMessage:
        "Exiting fullscreen mode during an examination is recorded as a warning. Please return to fullscreen mode.",
      occurredAtIso: nowIso,
      metadata: {
        fullscreenActive: false,
      },
    };
  }
}

export function attachTabFullscreenMonitoring(params: {
  onDetection: (event: ProctoringDetectionEvent) => void;
  onFullscreenStateChange?: (isFullscreen: boolean) => void;
  isSuppressed?: () => boolean;
  config?: ProctoringConfig["tabFullscreen"];
}): () => void {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return () => undefined;
  }

  const monitor = new TabFullscreenMonitor(params.config);
  let blurDeferTimer: ReturnType<typeof setTimeout> | null = null;

  if (document.fullscreenElement) {
    monitor.markFullscreenEntered();
    params.onFullscreenStateChange?.(true);
  }

  const checkFocusRestored = () => {
    if (!document.hidden && document.hasFocus()) {
      monitor.markFocusRestored(performance.now());
    }
  };

  const handleVisibilityChange = () => {
    if (params.isSuppressed?.()) return;
    if (document.hidden) {
      if (blurDeferTimer) {
        clearTimeout(blurDeferTimer);
        blurDeferTimer = null;
      }
      const ev = monitor.handleVisibilityHidden(performance.now(), new Date().toISOString());
      if (ev) params.onDetection(ev);
    } else {
      checkFocusRestored();
    }
  };

  const handleWindowBlur = () => {
    if (params.isSuppressed?.()) return;
    if (blurDeferTimer) clearTimeout(blurDeferTimer);
    // Defer 140ms so simultaneous tab-switch visibilitychange coalesces into a single TAB_SWITCH incident
    blurDeferTimer = setTimeout(() => {
      blurDeferTimer = null;
      if (params.isSuppressed?.()) return;
      if (document.hasFocus() && !document.hidden) {
        return;
      }
      const ev = monitor.handleWindowBlur(
        document.hidden,
        performance.now(),
        new Date().toISOString(),
      );
      if (ev) params.onDetection(ev);
    }, 140);
  };

  const handleWindowFocus = () => {
    if (blurDeferTimer) {
      clearTimeout(blurDeferTimer);
      blurDeferTimer = null;
    }
    checkFocusRestored();
  };

  const handleFullscreenChange = () => {
    const isFs = Boolean(document.fullscreenElement);
    params.onFullscreenStateChange?.(isFs);
    if (params.isSuppressed?.()) return;
    const ev = monitor.handleFullscreenChange(isFs, performance.now(), new Date().toISOString());
    if (ev) params.onDetection(ev);
  };

  document.addEventListener("visibilitychange", handleVisibilityChange);
  window.addEventListener("blur", handleWindowBlur);
  window.addEventListener("focus", handleWindowFocus);
  document.addEventListener("fullscreenchange", handleFullscreenChange);

  return () => {
    if (blurDeferTimer) clearTimeout(blurDeferTimer);
    document.removeEventListener("visibilitychange", handleVisibilityChange);
    window.removeEventListener("blur", handleWindowBlur);
    window.removeEventListener("focus", handleWindowFocus);
    document.removeEventListener("fullscreenchange", handleFullscreenChange);
  };
}
