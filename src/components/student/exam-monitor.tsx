"use client";

import { useEffect, useRef } from "react";
import * as cocoSsd from "@tensorflow-models/coco-ssd";
import * as tf from "@tensorflow/tfjs";

import { PHONE_DETECTION_CONFIG } from "@/lib/phone-detection-config";

export type MonitorStatus = "initializing" | "active" | "temporarily_unavailable" | "error";

export interface PhoneDetectionPayload {
  confidence: number;
  source: string;
  detectedAtIso: string;
}

interface ExamMonitorProps {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  enabled: boolean;
  /** Fired once per qualifying detection incident (already deduped/cooled-down). */
  onPhoneDetected: (payload: PhoneDetectionPayload) => void;
  /** Optional status callback so the parent can show monitoring state. */
  onStatusChange?: (status: MonitorStatus) => void;
}

let sharedDetectorInstance: cocoSsd.ObjectDetection | null = null;
let sharedDetectorPromise: Promise<cocoSsd.ObjectDetection> | null = null;

/**
 * Loads and warms up the singleton `lite_mobilenet_v2` COCO-SSD phone detector once per tab.
 * Can be called during pre-exam camera verification so WebGL shaders are already compiled
 * before the exam timer begins.
 */
export async function preloadExamPhoneDetector(): Promise<cocoSsd.ObjectDetection> {
  if (sharedDetectorInstance) {
    return sharedDetectorInstance;
  }
  if (sharedDetectorPromise) {
    return sharedDetectorPromise;
  }

  sharedDetectorPromise = (async () => {
    try {
      if (tf.getBackend() !== "webgl") {
        await tf.setBackend("webgl");
      }
      await tf.ready();
    } catch {
      await tf.setBackend("cpu");
      await tf.ready();
    }

    const model = await cocoSsd.load({ base: "lite_mobilenet_v2" });

    // Compile WebGL inference shaders once on a tiny offscreen canvas so the first live frame has minimal latency
    if (typeof document !== "undefined") {
      try {
        const warmupCanvas = document.createElement("canvas");
        warmupCanvas.width = 64;
        warmupCanvas.height = 64;
        const ctx = warmupCanvas.getContext("2d");
        if (ctx) {
          ctx.fillStyle = "#000";
          ctx.fillRect(0, 0, 64, 64);
          await model.detect(warmupCanvas, 2, 0.5);
        }
      } catch {
        // Non-fatal shader warmup failure
      }
    }

    sharedDetectorInstance = model;
    return model;
  })().catch((err) => {
    sharedDetectorPromise = null;
    throw err;
  });

  return sharedDetectorPromise;
}

export default function ExamMonitor({
  videoRef,
  enabled,
  onPhoneDetected,
  onStatusChange,
}: ExamMonitorProps) {
  const detectorRef = useRef<cocoSsd.ObjectDetection | null>(sharedDetectorInstance);
  const captureCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Detection state machine refs (avoid React re-renders during inference).
  const consecutiveRef = useRef(0);
  const lastIncidentAtRef = useRef(0);
  const isInferencingRef = useRef(false);
  const mountedRef = useRef(true);
  const statusRef = useRef<MonitorStatus>(sharedDetectorInstance ? "active" : "initializing");

  const onPhoneDetectedRef = useRef(onPhoneDetected);
  const onStatusChangeRef = useRef(onStatusChange);
  useEffect(() => {
    onPhoneDetectedRef.current = onPhoneDetected;
    onStatusChangeRef.current = onStatusChange;
  }, [onPhoneDetected, onStatusChange]);

  const setStatusSafe = (next: MonitorStatus) => {
    if (!mountedRef.current) return;
    if (statusRef.current === next) return;
    statusRef.current = next;
    onStatusChangeRef.current?.(next);
  };

  // 1. Acquire singleton detector without re-initializing multiple models.
  useEffect(() => {
    if (!enabled) return;
    mountedRef.current = true;

    if (sharedDetectorInstance) {
      detectorRef.current = sharedDetectorInstance;
      statusRef.current = "active";
      onStatusChangeRef.current?.("active");
    } else {
      setStatusSafe("initializing");
      void preloadExamPhoneDetector()
        .then((model) => {
          if (!mountedRef.current) return;
          detectorRef.current = model;
          setStatusSafe("active");
        })
        .catch(() => {
          if (mountedRef.current) setStatusSafe("error");
        });
    }

    return () => {
      mountedRef.current = false;
      consecutiveRef.current = 0;
      isInferencingRef.current = false;
    };
  }, [enabled]);

  // 2. Non-blocking downscaled frame sampling & inference loop.
  useEffect(() => {
    if (!enabled) return;

    let timer: ReturnType<typeof setTimeout> | null = null;
    let cancelled = false;

    if (typeof document !== "undefined" && !captureCanvasRef.current) {
      const canvas = document.createElement("canvas");
      canvas.width = PHONE_DETECTION_CONFIG.captureWidth;
      canvas.height = PHONE_DETECTION_CONFIG.captureHeight;
      captureCanvasRef.current = canvas;
    }

    const scheduleNext = (delayMs: number = PHONE_DETECTION_CONFIG.inferenceIntervalMs) => {
      if (cancelled) return;
      timer = setTimeout(() => {
        void runInference();
      }, delayMs);
    };

    const runInference = async () => {
      if (cancelled) return;
      const model = detectorRef.current;
      const video = videoRef.current;

      if (
        !model ||
        statusRef.current !== "active" ||
        isInferencingRef.current ||
        !video ||
        video.readyState < 2 ||
        video.paused ||
        video.ended ||
        !video.videoWidth ||
        !video.videoHeight
      ) {
        scheduleNext();
        return;
      }

      isInferencingRef.current = true;
      try {
        let inferenceInput: HTMLCanvasElement | HTMLVideoElement = video;
        const canvas = captureCanvasRef.current;
        if (canvas) {
          const ctx = canvas.getContext("2d", { alpha: false });
          if (ctx) {
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            inferenceInput = canvas;
          }
        }

        // Explicitly pass maxNumBoxes & minModelScore so COCO-SSD does not discard 0.36-0.49 detections
        const predictions = await model.detect(
          inferenceInput,
          PHONE_DETECTION_CONFIG.maxNumBoxes,
          PHONE_DETECTION_CONFIG.minModelScore,
        );

        if (cancelled) return;

        let bestPhoneScore = 0;
        for (const pred of predictions) {
          if (pred.class === "cell phone" && pred.score > bestPhoneScore) {
            bestPhoneScore = pred.score;
          }
        }

        const now = performance.now();
        if (bestPhoneScore >= PHONE_DETECTION_CONFIG.confidenceThreshold) {
          consecutiveRef.current += 1;
          const cooledDown =
            lastIncidentAtRef.current === 0 ||
            now - lastIncidentAtRef.current >= PHONE_DETECTION_CONFIG.cooldownMs;

          const qualifiesInstant =
            bestPhoneScore >= PHONE_DETECTION_CONFIG.instantHighConfidenceThreshold;
          const qualifiesConsecutive =
            consecutiveRef.current >= PHONE_DETECTION_CONFIG.minConsecutiveDetections;

          if (cooledDown && (qualifiesInstant || qualifiesConsecutive)) {
            lastIncidentAtRef.current = now;
            consecutiveRef.current = 0;

            onPhoneDetectedRef.current({
              confidence: Number(bestPhoneScore.toFixed(3)),
              source: "coco-ssd:lite_mobilenet_v2",
              detectedAtIso: new Date().toISOString(),
            });
            return;
          }

          // Confirm second frame faster (110ms) when first frame hits moderate confidence
          scheduleNext(110);
          return;
        } else {
          consecutiveRef.current = 0;
        }
      } catch {
        setStatusSafe("temporarily_unavailable");
      } finally {
        isInferencingRef.current = false;
      }

      scheduleNext();
    };

    scheduleNext(80);

    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [enabled, videoRef]);

  return null;
}
