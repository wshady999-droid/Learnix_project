"use client";

import { useEffect, useRef, useState } from "react";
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

export default function ExamMonitor({
  videoRef,
  enabled,
  onPhoneDetected,
  onStatusChange,
}: ExamMonitorProps) {
  const detectorRef = useRef<cocoSsd.ObjectDetection | null>(null);
  const [status, setStatus] = useState<MonitorStatus>("initializing");

  // Detection state machine refs (avoid re-renders during inference).
  const consecutiveRef = useRef(0);
  const firstSeenAtRef = useRef<number | null>(null);
  const lastIncidentAtRef = useRef(0);
  const isInferencingRef = useRef(false);
  const mountedRef = useRef(true);

  // Keep status readable inside the loop without making it a dependency.
  const statusRef = useRef<MonitorStatus>("initializing");

  // Keep latest callbacks in refs so the inference loop is stable.
  const onPhoneDetectedRef = useRef(onPhoneDetected);
  const onStatusChangeRef = useRef(onStatusChange);
  useEffect(() => {
    onPhoneDetectedRef.current = onPhoneDetected;
    onStatusChangeRef.current = onStatusChange;
  }, [onPhoneDetected, onStatusChange]);

  const setStatusSafe = (next: MonitorStatus) => {
    if (!mountedRef.current) return;
    statusRef.current = next;
    setStatus(next);
    onStatusChangeRef.current?.(next);
  };

  // 1. Load the model once when enabled.
  useEffect(() => {
    if (!enabled) return;
    mountedRef.current = true;
    setStatusSafe("initializing");

    const initDetector = async () => {
      try {
        // نتحقق من دعم WebGL، لو مش مدعوم نستخدم CPU
        try {
          await tf.setBackend("webgl");
          await tf.ready();
          console.log("[AI monitor] using webgl backend");
        } catch {
          console.log("[AI monitor] webgl not available, falling back to cpu");
          await tf.setBackend("cpu");
          await tf.ready();
        }

        const model = await cocoSsd.load({ base: "lite_mobilenet_v2" });
        if (!mountedRef.current) return;
        
        detectorRef.current = model;
        setStatusSafe("active");
      } catch (error) {
        console.error("[AI monitor] model initialization failed:", error);
        if (mountedRef.current) setStatusSafe("error");
      }
    };
    void initDetector();

    return () => {
      mountedRef.current = false;
      detectorRef.current = null;
      consecutiveRef.current = 0;
      firstSeenAtRef.current = null;
      isInferencingRef.current = false;
    };
  }, [enabled]);

  // 2. Controlled detection loop.
  useEffect(() => {
    if (!enabled) return;

    const video = videoRef.current;
    if (!video) return;

    let timer: ReturnType<typeof setTimeout> | null = null;
    let cancelled = false;
    let firstRun = true;

    const runInference = async () => {
      if (cancelled) return;
      const model = detectorRef.current;

      // Skip while the model is not ready, the video is not playing, or
      // another inference is already running.
      if (
        !model ||
        statusRef.current !== "active" ||
        isInferencingRef.current ||
        video.readyState < 2 ||
        video.paused ||
        !video.videoWidth ||
        !video.videoHeight
      ) {
        if (firstRun) {
          console.log("[AI monitor] waiting for prerequisites:", {
            hasModel: !!model,
            status: statusRef.current,
            isInferencing: isInferencingRef.current,
            readyState: video.readyState,
            paused: video.paused,
            vw: video.videoWidth,
            vh: video.videoHeight,
          });
          firstRun = false;
        }
        scheduleNext();
        return;
      }

      isInferencingRef.current = true;
      try {
        const results = await model.detect(video);

        if (cancelled) return;

        const now = performance.now();
        const phone = results.find(
          (r) =>
            r.class === "cell phone" &&
            r.score >= PHONE_DETECTION_CONFIG.confidenceThreshold,
        );

        if (phone) {
          consecutiveRef.current += 1;
          if (firstSeenAtRef.current === null) firstSeenAtRef.current = now;
          const duration = now - (firstSeenAtRef.current ?? now);
          const cooledDown =
            now - lastIncidentAtRef.current >= PHONE_DETECTION_CONFIG.cooldownMs;

          if (
            consecutiveRef.current >= PHONE_DETECTION_CONFIG.minConsecutiveDetections &&
            duration >= PHONE_DETECTION_CONFIG.minDetectionDurationMs &&
            cooledDown
          ) {
            lastIncidentAtRef.current = now;
            consecutiveRef.current = 0;
            firstSeenAtRef.current = null;
            
            onPhoneDetectedRef.current({
              confidence: Number(phone.score.toFixed(3)),
              source: "coco-ssd",
              detectedAtIso: new Date().toISOString(),
            });
          }
        } else {
          consecutiveRef.current = 0;
          firstSeenAtRef.current = null;
        }
      } catch (error) {
        console.error("[AI monitor] inference error:", error);
        setStatusSafe("temporarily_unavailable");
      } finally {
        isInferencingRef.current = false;
        scheduleNext();
      }
    };

    const scheduleNext = () => {
      if (cancelled) return;
      timer = setTimeout(() => {
        void runInference();
      }, PHONE_DETECTION_CONFIG.inferenceIntervalMs);
    };

    scheduleNext();

    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [enabled, videoRef]);

  return null;
}