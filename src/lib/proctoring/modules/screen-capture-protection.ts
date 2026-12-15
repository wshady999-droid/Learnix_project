import {
  BROWSER_SCREEN_PROTECTION_LIMITATION_NOTICE,
  DEFAULT_PROCTORING_CONFIG,
  type ProctoringConfig,
} from "../config";
import type { ProctoringDetectionEvent } from "../types";

export const SCREEN_CAPTURE_LIMITATIONS = {
  notice: BROWSER_SCREEN_PROTECTION_LIMITATION_NOTICE,
  supportedInBrowser: [
    "Blocks standard Ctrl/Cmd+P printing and hides exam content via @media print rules and beforeprint hooks.",
    "Blocks right-click context menus and drag-exporting on exam question cards and diagrams.",
    "Detects PrintScreen key events and common browser save/print/capture shortcuts when delivered to the page.",
    "Monitors Picture-in-Picture and in-page getDisplayMedia invocations where exposed by the browser.",
    "Renders a persistent student identity watermark across the examination viewport.",
  ],
  browserAndOsLimitations: [
    "Standard web browsers do not block all operating-system screenshot utilities (such as Windows Snipping Tool Win+Shift+S, macOS Cmd+Shift+3/4/5 intercepted by the OS compositor, or mobile hardware screenshot buttons).",
    "Standard web browsers cannot detect external cameras photographing the display or OS-level background screen recorders that do not invoke browser WebRTC APIs.",
    "Learnix never claims 100% screenshot prevention and never terminates an exam on an unverified assumption that a screenshot occurred.",
  ],
} as const;

function isEditableInputTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName.toLowerCase();
  return tag === "textarea" || tag === "input" || target.isContentEditable;
}

/**
 * Module 6: Independent Screenshot and Screen Recording Protection Module.
 * Applies browser-supported anti-print/anti-drag/capture-detection hooks and records
 * supported capture/print warning events with cooldown deduplication.
 * Never stops an exam based on an unsupported assumption that an OS screenshot occurred.
 */
export function attachScreenCaptureProtection(params: {
  onDetection: (event: ProctoringDetectionEvent) => void;
  config?: ProctoringConfig["screenCapture"];
}): () => void {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return () => undefined;
  }

  const cfg = params.config ?? DEFAULT_PROCTORING_CONFIG.screenCapture;
  let lastCaptureEventAtMs = 0;
  let lastPrintEventAtMs = 0;

  const emitCaptureAttempt = (trigger: string, description: string) => {
    const nowMs = performance.now();
    if (lastCaptureEventAtMs > 0 && nowMs - lastCaptureEventAtMs < cfg.cooldownMs) {
      return;
    }
    lastCaptureEventAtMs = nowMs;
    params.onDetection({
      moduleId: "screen_capture_protection",
      eventType: "SCREEN_CAPTURE_ATTEMPT",
      policy: "WARNING",
      severity: "high",
      displaySeverity: "WARNING",
      category: "ORDINARY_WARNING",
      confidence: null,
      source: "browser:screen_capture_guard",
      description,
      studentMessage:
        "Screen capture and recording shortcuts are prohibited during active examinations. This attempt has been logged.",
      occurredAtIso: new Date().toISOString(),
      metadata: {
        trigger,
        osBlockingGuaranteed: false,
      },
    });
  };

  const emitPrintAttempt = (trigger: string) => {
    const nowMs = performance.now();
    if (lastPrintEventAtMs > 0 && nowMs - lastPrintEventAtMs < cfg.cooldownMs) {
      return;
    }
    lastPrintEventAtMs = nowMs;
    params.onDetection({
      moduleId: "screen_capture_protection",
      eventType: "PRINT_ATTEMPT",
      policy: "WARNING",
      severity: "medium",
      displaySeverity: "WARNING",
      category: "ORDINARY_WARNING",
      confidence: null,
      source: "browser:print_guard",
      description: `Blocked examination print/save action (${trigger}).`,
      studentMessage:
        "Printing or saving examination pages is disabled during active examinations.",
      occurredAtIso: new Date().toISOString(),
      metadata: { trigger },
    });
  };

  const handleKeyDown = (e: KeyboardEvent) => {
    const keyLower = (e.key || "").toLowerCase();

    if ((e.ctrlKey || e.metaKey) && (keyLower === "p" || keyLower === "s")) {
      e.preventDefault();
      emitPrintAttempt(`${e.metaKey ? "Cmd" : "Ctrl"}+${keyLower.toUpperCase()}`);
      return;
    }

    if (e.key === "PrintScreen" || e.code === "PrintScreen") {
      e.preventDefault();
      emitCaptureAttempt(
        "PrintScreen_keydown",
        "PrintScreen key event detected while examination content was displayed.",
      );
      return;
    }

    // macOS screenshot chords if delivered to the browser window
    if (e.metaKey && e.shiftKey && ["3", "4", "5"].includes(keyLower)) {
      emitCaptureAttempt(
        `Cmd+Shift+${keyLower}`,
        `Screen capture keyboard shortcut (Cmd+Shift+${keyLower}) detected in browser window.`,
      );
    }
  };

  const handleKeyUp = (e: KeyboardEvent) => {
    // Many Windows/Linux browsers only expose PrintScreen on keyup rather than keydown
    if (e.key === "PrintScreen" || e.code === "PrintScreen") {
      emitCaptureAttempt(
        "PrintScreen_keyup",
        "PrintScreen key release detected during active examination.",
      );
    }
  };

  const handleBeforePrint = () => {
    emitPrintAttempt("beforeprint");
  };

  const handleContextMenu = (e: MouseEvent) => {
    if (isEditableInputTarget(e.target)) return;
    e.preventDefault();
  };

  const handleDragStart = (e: DragEvent) => {
    if (isEditableInputTarget(e.target)) return;
    e.preventDefault();
  };

  const handleEnterPiP = (e: Event) => {
    if (document.pictureInPictureElement && typeof document.exitPictureInPicture === "function") {
      void document.exitPictureInPicture().catch(() => undefined);
    }
    void e;
    emitCaptureAttempt(
      "picture_in_picture",
      "Picture-in-Picture display mode was triggered and closed during the examination.",
    );
  };

  // Intercept in-page getDisplayMedia calls while exam is active
  let originalGetDisplayMedia: MediaDevices["getDisplayMedia"] | null = null;
  if (navigator.mediaDevices && typeof navigator.mediaDevices.getDisplayMedia === "function") {
    originalGetDisplayMedia = navigator.mediaDevices.getDisplayMedia;
    navigator.mediaDevices.getDisplayMedia = (async () => {
      emitCaptureAttempt(
        "getDisplayMedia",
        "In-page screen sharing / display capture request (getDisplayMedia) was blocked during active examination.",
      );
      throw new DOMException("Screen capture is disabled during active examinations.", "NotAllowedError");
    }) as MediaDevices["getDisplayMedia"];
  }

  window.addEventListener("keydown", handleKeyDown, true);
  window.addEventListener("keyup", handleKeyUp, true);
  window.addEventListener("beforeprint", handleBeforePrint);
  document.addEventListener("contextmenu", handleContextMenu);
  document.addEventListener("dragstart", handleDragStart);
  document.addEventListener("enterpictureinpicture", handleEnterPiP, true);

  return () => {
    window.removeEventListener("keydown", handleKeyDown, true);
    window.removeEventListener("keyup", handleKeyUp, true);
    window.removeEventListener("beforeprint", handleBeforePrint);
    document.removeEventListener("contextmenu", handleContextMenu);
    document.removeEventListener("dragstart", handleDragStart);
    document.removeEventListener("enterpictureinpicture", handleEnterPiP, true);
    if (originalGetDisplayMedia && navigator.mediaDevices) {
      navigator.mediaDevices.getDisplayMedia = originalGetDisplayMedia;
    }
  };
}
