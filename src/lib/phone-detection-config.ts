import { DEFAULT_PROCTORING_CONFIG } from "@/lib/proctoring/config";

export const PHONE_DETECTION_CONFIG = {
  /** Minimum raw COCO-SSD box score returned by model.detect(input, maxNumBoxes, minModelScore) */
  minModelScore: DEFAULT_PROCTORING_CONFIG.phone.minModelScore,
  /** Uncertain detection lower bound routed to Suspicious Behavior warning if unconfirmed */
  uncertainMinScore: DEFAULT_PROCTORING_CONFIG.phone.uncertainMinScore,
  /** Standard confidence threshold confirmed across consecutive frames */
  confidenceThreshold: DEFAULT_PROCTORING_CONFIG.phone.confirmThreshold,
  /** High-confidence threshold still requiring multi-frame confirmation (min 2 consecutive frames) */
  highConfidenceThreshold: DEFAULT_PROCTORING_CONFIG.phone.highConfidenceThreshold,
  /** Consecutive detections required at standard confidenceThreshold */
  minConsecutiveDetections: DEFAULT_PROCTORING_CONFIG.phone.minConsecutiveFrames,
  /** Consecutive detections required at highConfidenceThreshold */
  minHighConfidenceConsecutiveDetections:
    DEFAULT_PROCTORING_CONFIG.phone.minHighConfidenceConsecutiveFrames,
  /** Maximum bounding boxes evaluated per frame to keep NMS fast */
  maxNumBoxes: DEFAULT_PROCTORING_CONFIG.phone.maxNumBoxes,
  /** Downscaled inference frame dimensions matching MobileNet SSD native resolution */
  captureWidth: DEFAULT_PROCTORING_CONFIG.captureWidth,
  captureHeight: DEFAULT_PROCTORING_CONFIG.captureHeight,
  /** Minimum cooldown between distinct violation incidents (prevents duplicate bursts) */
  cooldownMs: DEFAULT_PROCTORING_CONFIG.phone.cooldownMs,
  /** Non-blocking frame sampling interval (~5 FPS) */
  inferenceIntervalMs: DEFAULT_PROCTORING_CONFIG.visualInferenceIntervalMs,
} as const;

export const PHONE_DETECTED_EVENT = {
  violationType: "PHONE_DETECTED",
  reviewStatus: "PENDING_REVIEW",
  detectionSource: "mediapipe:efficientdet_lite2",
} as const;
