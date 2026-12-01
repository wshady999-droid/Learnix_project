export const PHONE_DETECTION_CONFIG = {
  /** نسبة الثقة (قللناها جداً عشان يكتشف التليفون حتى لو بعيد أو جودة الكاميرا وحشة) */
  confidenceThreshold: 0.15,
  /** عدد الفريمات المتتالية (خليها 2 بس عشان يمسك التليفون بسرعة) */
  minConsecutiveDetections: 2,
  /** المدة (خليها نص ثانية بس) */
  minDetectionDurationMs: 500,
  /** الوقت بين الإنذارات (قللناه لثانيتين) */
  cooldownMs: 2000,
  /** وقت الفحص (فحص كل ربع ثانية) */
  inferenceIntervalMs: 250,
} as const;

export const PHONE_DETECTED_EVENT = {
  violationType: "PHONE_DETECTED",
  reviewStatus: "PENDING_REVIEW",
  detectionSource: "coco-ssd",
} as const;