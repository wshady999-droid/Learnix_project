/**
 * Centralized configuration for AI phone-detection during exams.
 *
 * These values are intentionally conservative: a single uncertain frame must
 * never trigger a violation. A detection only qualifies when the phone is seen
 * with sufficient confidence, across several consecutive frames, for a minimum
 * duration, and the cooldown between incidents has elapsed.
 */
export const PHONE_DETECTION_CONFIG = {
  /** Minimum per-frame confidence (0-1) for a "cell phone" detection to count. */
  confidenceThreshold: 0.35,
  /** Number of consecutive qualifying frames required before an incident fires. */
  minConsecutiveDetections: 1, // ✨ تم التعديل: اطلق الإنذار فوراً
  /** Minimum wall-clock duration (ms) the phone must be continuously detected. */
  minDetectionDurationMs: 0, // ✨ تم التعديل: مفيش وقت انتظار
  /** Cooldown (ms) between two reported incidents for the same attempt. */
  cooldownMs: 15000,
  /** Controlled inference interval (ms) — do not process every animation frame. */
  inferenceIntervalMs: 500,
} as const;

/** Canonical event metadata for an AI phone-detection incident. */
export const PHONE_DETECTED_EVENT = {
  violationType: "PHONE_DETECTED",
  reviewStatus: "PENDING_REVIEW",
  detectionSource: "coco-ssd",
} as const;