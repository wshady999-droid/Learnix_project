export const PHONE_DETECTION_CONFIG = {
  /** Minimum raw COCO-SSD box score returned by model.detect(input, maxNumBoxes, minModelScore) */
  minModelScore: 0.3,
  /** Standard confidence threshold confirmed across consecutive frames */
  confidenceThreshold: 0.36,
  /** High-confidence threshold triggering immediate pause on a single verified frame */
  instantHighConfidenceThreshold: 0.58,
  /** Consecutive detections required when score is between confidenceThreshold and instantHighConfidenceThreshold */
  minConsecutiveDetections: 2,
  /** Maximum bounding boxes evaluated per frame to keep NMS fast */
  maxNumBoxes: 8,
  /** Downscaled inference frame dimensions matching MobileNet SSD native resolution */
  captureWidth: 320,
  captureHeight: 240,
  /** Minimum cooldown between distinct violation incidents (prevents duplicate bursts) */
  cooldownMs: 8000,
  /** Non-blocking frame sampling interval (~5.5 FPS) */
  inferenceIntervalMs: 180,
} as const;

export const PHONE_DETECTED_EVENT = {
  violationType: "PHONE_DETECTED",
  reviewStatus: "pending",
  detectionSource: "coco-ssd",
} as const;
