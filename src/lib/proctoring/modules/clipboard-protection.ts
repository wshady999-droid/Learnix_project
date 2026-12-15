import { DEFAULT_PROCTORING_CONFIG, type ProctoringConfig } from "../config";
import type { ProctoringDetectionEvent } from "../types";

export type ClipboardViolationType = "COPY_ATTEMPT" | "PASTE_ATTEMPT" | "CUT_ATTEMPT";

/**
 * Module 7: Independent Copy, Paste, and Clipboard Protection Module.
 * - Blocks paste actions in all answer fields.
 * - Blocks copy and cut actions across exam questions, options, and answer fields.
 * - Preserves normal keyboard navigation (Tab, Shift+Tab, Arrows, Home/End), accessible
 *   text selection inside answer textareas/inputs, and standard typing/editing.
 * - Never stops the exam automatically on a single clipboard event; emits deduplicated
 *   warnings (COPY_ATTEMPT, PASTE_ATTEMPT, CUT_ATTEMPT).
 */
export class ClipboardProtectionTracker {
  private readonly cfg: ProctoringConfig["clipboard"];
  private readonly lastByType = new Map<ClipboardViolationType, number>();

  constructor(config: ProctoringConfig["clipboard"] = DEFAULT_PROCTORING_CONFIG.clipboard) {
    this.cfg = config;
  }

  recordAttempt(
    eventType: ClipboardViolationType,
    targetKind: "answer_field" | "exam_content",
    nowMs: number = performance.now(),
    nowIso: string = new Date().toISOString(),
  ): ProctoringDetectionEvent | null {
    const prevAt = this.lastByType.get(eventType) ?? 0;
    if (prevAt > 0 && nowMs - prevAt < this.cfg.cooldownMs) {
      return null;
    }
    this.lastByType.set(eventType, nowMs);

    const actionWord =
      eventType === "PASTE_ATTEMPT" ? "Pasting" : eventType === "CUT_ATTEMPT" ? "Cutting" : "Copying";

    const description =
      eventType === "PASTE_ATTEMPT"
        ? `Blocked paste attempt inside ${targetKind === "answer_field" ? "an examination answer field" : "the examination workspace"}.`
        : `Blocked ${actionWord.toLowerCase()} attempt on ${targetKind === "answer_field" ? "an answer field" : "examination question content"}.`;

    return {
      moduleId: "clipboard_protection",
      eventType,
      policy: "WARNING",
      severity: "medium",
      displaySeverity: "WARNING",
      category: "ORDINARY_WARNING",
      confidence: 1,
      source: "browser:clipboard_guard",
      description,
      studentMessage: `${actionWord} is disabled during active examinations. Please type your own work directly.`,
      occurredAtIso: nowIso,
      metadata: {
        clipboardAction: eventType,
        targetKind,
      },
    };
  }
}

function classifyClipboardTarget(target: EventTarget | null): "answer_field" | "exam_content" {
  if (target instanceof HTMLElement) {
    const tag = target.tagName.toLowerCase();
    if (tag === "textarea" || tag === "input" || target.isContentEditable) {
      return "answer_field";
    }
  }
  return "exam_content";
}

export function attachClipboardProtection(params: {
  onDetection: (event: ProctoringDetectionEvent) => void;
  config?: ProctoringConfig["clipboard"];
}): () => void {
  if (typeof document === "undefined") {
    return () => undefined;
  }

  const tracker = new ClipboardProtectionTracker(params.config);

  const handleCopy = (e: ClipboardEvent) => {
    e.preventDefault();
    const ev = tracker.recordAttempt("COPY_ATTEMPT", classifyClipboardTarget(e.target));
    if (ev) params.onDetection(ev);
  };

  const handleCut = (e: ClipboardEvent) => {
    e.preventDefault();
    const ev = tracker.recordAttempt("CUT_ATTEMPT", classifyClipboardTarget(e.target));
    if (ev) params.onDetection(ev);
  };

  const handlePaste = (e: ClipboardEvent) => {
    e.preventDefault();
    const ev = tracker.recordAttempt("PASTE_ATTEMPT", classifyClipboardTarget(e.target));
    if (ev) params.onDetection(ev);
  };

  // Also intercept beforeinput insertFromPaste / insertFromDrop on answer inputs
  const handleBeforeInput = (e: InputEvent) => {
    if (e.inputType === "insertFromPaste" || e.inputType === "insertFromPasteAsQuotation") {
      e.preventDefault();
      const ev = tracker.recordAttempt("PASTE_ATTEMPT", classifyClipboardTarget(e.target));
      if (ev) params.onDetection(ev);
    }
  };

  document.addEventListener("copy", handleCopy, true);
  document.addEventListener("cut", handleCut, true);
  document.addEventListener("paste", handlePaste, true);
  document.addEventListener("beforeinput", handleBeforeInput, true);

  return () => {
    document.removeEventListener("copy", handleCopy, true);
    document.removeEventListener("cut", handleCut, true);
    document.removeEventListener("paste", handlePaste, true);
    document.removeEventListener("beforeinput", handleBeforeInput, true);
  };
}
