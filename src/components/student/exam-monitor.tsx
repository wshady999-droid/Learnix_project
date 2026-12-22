"use client";

import { useEffect, useRef } from "react";

import {
  computeSparseFrameMotion,
  DEFAULT_PROCTORING_CONFIG,
  FacePresenceDetectionModule,
  MultiplePeopleDetectionModule,
  MultipleVoicesMonitor,
  PhoneDetectionModule,
  preloadExamFaceVisionEngine,
  preloadExamObjectEngine,
  preloadExamPoseEngine,
  SuspiciousBehaviorModule,
  type ExternalSuspiciousSignal,
  type FaceVisionEngine,
  type ObjectVisionEngine,
  type PoseVisionEngine,
  type ProctoringConfig,
  type ProctoringDetectionEvent,
} from "@/lib/proctoring";

export type MonitorStatus = "initializing" | "active" | "temporarily_unavailable" | "error";

export interface PhoneDetectionPayload {
  confidence: number;
  source: string;
  detectedAtIso: string;
}

export interface ProctoringEngineDiagnostics {
  objectModelReady: boolean;
  faceEngineMode: "face_landmarker" | "face_detector" | "unavailable";
  audioMonitorActive: boolean;
  faceVisible: boolean;
  faceAbsenceMs: number;
  phoneCandidateInFrame: boolean;
  multiplePeopleCandidateInFrame: boolean;
  visionFrameEvaluated: boolean;
}

interface ExamMonitorProps {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  mediaStream?: MediaStream | null;
  enabled: boolean;
  voiceMonitoringEnabled?: boolean;
  config?: Partial<ProctoringConfig>;
  /** Unified callback for confirmed critical violations (PHONE_DETECTED, MULTIPLE_PEOPLE_DETECTED, FACE_NOT_DETECTED, MULTIPLE_VOICES_DETECTED). */
  onCriticalViolation?: (event: ProctoringDetectionEvent) => void;
  /** Unified callback for non-stopping warning events (SUSPICIOUS_BEHAVIOR). */
  onWarningViolation?: (event: ProctoringDetectionEvent) => void;
  /** Legacy phone-specific callback kept for backwards compatibility if onCriticalViolation is omitted. */
  onPhoneDetected?: (payload: PhoneDetectionPayload) => void;
  /** Optional status callback so the parent can display live monitoring health. */
  onStatusChange?: (status: MonitorStatus) => void;
  /** Optional live diagnostics callback for UI telemetry indicators. */
  onDiagnosticsChange?: (diag: ProctoringEngineDiagnostics) => void;
}

/**
 * Loads and warms up the singleton object detector (MediaPipe EfficientDet-Lite2 with
 * EfficientDet-Lite0 / COCO-SSD fallback) and multi-person PoseLandmarker once per tab.
 */
export async function preloadExamPhoneDetector(): Promise<ObjectVisionEngine> {
  const [objectEngine] = await Promise.all([
    preloadExamObjectEngine(),
    preloadExamPoseEngine().catch(() => null),
  ]);
  return objectEngine;
}

/**
 * Preloads all singleton AI vision engines (MediaPipe EfficientDet ObjectDetector +
 * FaceLandmarker + PoseLandmarker) during pre-exam verification so exam start/resumption
 * has zero cold-start lag.
 */
export async function preloadExamProctoringModels(): Promise<{
  objectEngine: ObjectVisionEngine;
  faceEngine: FaceVisionEngine;
  poseEngine: PoseVisionEngine;
}> {
  const [objectEngine, faceEngine, poseEngine] = await Promise.all([
    preloadExamObjectEngine(),
    preloadExamFaceVisionEngine(),
    preloadExamPoseEngine(),
  ]);
  return {
    objectEngine,
    faceEngine,
    poseEngine,
  };
}

export default function ExamMonitor({
  videoRef,
  mediaStream = null,
  enabled,
  voiceMonitoringEnabled = DEFAULT_PROCTORING_CONFIG.voiceMonitoringEnabled,
  config,
  onCriticalViolation,
  onWarningViolation,
  onPhoneDetected,
  onStatusChange,
  onDiagnosticsChange,
}: ExamMonitorProps) {
  const mergedConfig: ProctoringConfig = {
    ...DEFAULT_PROCTORING_CONFIG,
    ...config,
    phone: { ...DEFAULT_PROCTORING_CONFIG.phone, ...config?.phone },
    multiplePeople: { ...DEFAULT_PROCTORING_CONFIG.multiplePeople, ...config?.multiplePeople },
    facePresence: { ...DEFAULT_PROCTORING_CONFIG.facePresence, ...config?.facePresence },
    multipleVoices: { ...DEFAULT_PROCTORING_CONFIG.multipleVoices, ...config?.multipleVoices },
    suspiciousBehavior: {
      ...DEFAULT_PROCTORING_CONFIG.suspiciousBehavior,
      ...config?.suspiciousBehavior,
    },
    clipboard: { ...DEFAULT_PROCTORING_CONFIG.clipboard, ...config?.clipboard },
    screenCapture: { ...DEFAULT_PROCTORING_CONFIG.screenCapture, ...config?.screenCapture },
    tabFullscreen: { ...DEFAULT_PROCTORING_CONFIG.tabFullscreen, ...config?.tabFullscreen },
  };

  const objectEngineRef = useRef<ObjectVisionEngine | null>(null);
  const faceEngineRef = useRef<FaceVisionEngine | null>(null);
  const poseEngineRef = useRef<PoseVisionEngine | null>(null);
  const captureCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const prevLumaRef = useRef<Uint8Array | null>(null);
  const pendingAudioSignalsRef = useRef<ExternalSuspiciousSignal[]>([]);

  const isInferencingRef = useRef(false);
  const mountedRef = useRef(true);
  const statusRef = useRef<MonitorStatus>("initializing");
  const audioActiveRef = useRef(false);

  const onCriticalRef = useRef(onCriticalViolation);
  const onWarningRef = useRef(onWarningViolation);
  const onPhoneDetectedRef = useRef(onPhoneDetected);
  const onStatusChangeRef = useRef(onStatusChange);
  const onDiagnosticsRef = useRef(onDiagnosticsChange);

  useEffect(() => {
    onCriticalRef.current = onCriticalViolation;
    onWarningRef.current = onWarningViolation;
    onPhoneDetectedRef.current = onPhoneDetected;
    onStatusChangeRef.current = onStatusChange;
    onDiagnosticsRef.current = onDiagnosticsChange;
  }, [
    onCriticalViolation,
    onWarningViolation,
    onPhoneDetected,
    onStatusChange,
    onDiagnosticsChange,
  ]);

  const setStatusSafe = (next: MonitorStatus) => {
    if (!mountedRef.current) return;
    if (statusRef.current === next) return;
    statusRef.current = next;
    onStatusChangeRef.current?.(next);
  };

  // 1. Acquire singleton vision models without reloading on re-renders
  useEffect(() => {
    if (!enabled) return;
    mountedRef.current = true;
    setStatusSafe(
      objectEngineRef.current && objectEngineRef.current.mode !== "unavailable"
        ? "active"
        : "initializing",
    );

    let cancelled = false;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    const loadModels = async () => {
      try {
        const { objectEngine, faceEngine, poseEngine } = await preloadExamProctoringModels();
        if (cancelled || !mountedRef.current) return;
        objectEngineRef.current = objectEngine;
        faceEngineRef.current = faceEngine;
        poseEngineRef.current = poseEngine;
        const objectReady = objectEngine.mode !== "unavailable";
        if (objectReady || faceEngine.mode !== "unavailable") {
          setStatusSafe("active");
        } else {
          setStatusSafe("error");
        }
        onDiagnosticsRef.current?.({
          objectModelReady: objectReady,
          faceEngineMode: faceEngine.mode,
          audioMonitorActive: audioActiveRef.current,
          faceVisible: false,
          faceAbsenceMs: 0,
          phoneCandidateInFrame: false,
          multiplePeopleCandidateInFrame: false,
          visionFrameEvaluated: false,
        });
        if (!objectReady || faceEngine.mode === "unavailable") {
          retryTimer = setTimeout(() => void loadModels(), 5000);
        }
      } catch {
        if (cancelled || !mountedRef.current) return;
        setStatusSafe("error");
        retryTimer = setTimeout(() => void loadModels(), 5000);
      }
    };

    void loadModels();

    return () => {
      cancelled = true;
      if (retryTimer) clearTimeout(retryTimer);
      mountedRef.current = false;
      isInferencingRef.current = false;
    };
  }, [enabled]);

  // 2. Attach in-memory Multiple Human Voices audio monitor on the shared MediaStream
  useEffect(() => {
    if (!enabled || !voiceMonitoringEnabled || !mediaStream) {
      audioActiveRef.current = false;
      return;
    }

    const voiceMonitor = new MultipleVoicesMonitor(mergedConfig.multipleVoices);
    const reportAudioState = (active: boolean) => {
      if (!mountedRef.current) return;
      audioActiveRef.current = active;
      // Avoid emitting false "unavailable" diagnostics before loadModels() completes
      if (!objectEngineRef.current && !faceEngineRef.current) {
        return;
      }
      onDiagnosticsRef.current?.({
        objectModelReady: Boolean(
          objectEngineRef.current && objectEngineRef.current.mode !== "unavailable",
        ),
        faceEngineMode: faceEngineRef.current?.mode ?? "unavailable",
        audioMonitorActive: active,
        faceVisible: false,
        faceAbsenceMs: 0,
        phoneCandidateInFrame: false,
        multiplePeopleCandidateInFrame: false,
        visionFrameEvaluated: false,
      });
    };
    const started = voiceMonitor.start(mediaStream, {
      onMultipleVoicesConfirmed: (ev) => {
        if (!mountedRef.current) return;
        onCriticalRef.current?.(ev);
      },
      onUncertainVoiceAnomaly: (sig) => {
        if (!mountedRef.current) return;
        pendingAudioSignalsRef.current.push({
          subtype: sig.subtype,
          confidence: sig.confidence,
          description: sig.description,
          source: "webaudio:multi-pitch-cepstral-clustering",
        });
      },
      onMonitoringStateChange: reportAudioState,
    });

    if (!started) reportAudioState(false);

    return () => {
      audioActiveRef.current = false;
      voiceMonitor.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, mediaStream, voiceMonitoringEnabled]);

  // 3. Non-blocking downscaled visual inference loop reusing the single camera video stream
  useEffect(() => {
    if (!enabled) return;

    const phoneModule = new PhoneDetectionModule(mergedConfig.phone);
    const peopleModule = new MultiplePeopleDetectionModule(mergedConfig.multiplePeople);
    const faceModule = new FacePresenceDetectionModule(mergedConfig.facePresence);
    const suspiciousModule = new SuspiciousBehaviorModule(mergedConfig.suspiciousBehavior);

    let timer: ReturnType<typeof setTimeout> | null = null;
    let cancelled = false;

    if (typeof document !== "undefined" && !captureCanvasRef.current) {
      const canvas = document.createElement("canvas");
      canvas.width = mergedConfig.captureWidth;
      canvas.height = mergedConfig.captureHeight;
      captureCanvasRef.current = canvas;
    }

    const scheduleNext = (delayMs: number = mergedConfig.visualInferenceIntervalMs) => {
      if (cancelled) return;
      timer = setTimeout(() => {
        void runVisualCycle();
      }, delayMs);
    };

    const hasCriticalHandler = () =>
      Boolean(onCriticalRef.current || onPhoneDetectedRef.current);

    const emitCritical = (ev: ProctoringDetectionEvent) => {
      if (onCriticalRef.current) {
        onCriticalRef.current(ev);
      } else if (ev.eventType === "PHONE_DETECTED" && onPhoneDetectedRef.current) {
        onPhoneDetectedRef.current({
          confidence: ev.confidence ?? 0.5,
          source: ev.source,
          detectedAtIso: ev.occurredAtIso,
        });
      }
    };

    const runVisualCycle = async () => {
      if (cancelled) return;

      const objectEngine = objectEngineRef.current;
      const faceEngine = faceEngineRef.current;
      const poseEngine = poseEngineRef.current;
      const video = videoRef.current;
      const objectAvailable = Boolean(objectEngine && objectEngine.mode !== "unavailable");

      if (
        statusRef.current === "initializing" ||
        statusRef.current === "error" ||
        isInferencingRef.current ||
        !video ||
        video.readyState < 2 ||
        video.paused ||
        video.ended ||
        !video.videoWidth ||
        !video.videoHeight ||
        (!objectAvailable && (!faceEngine || faceEngine.mode === "unavailable"))
      ) {
        scheduleNext();
        return;
      }

      isInferencingRef.current = true;
      let nextDelay = mergedConfig.visualInferenceIntervalMs;

      try {
        const canvas = captureCanvasRef.current;
        let inferenceInput: HTMLCanvasElement | HTMLVideoElement = video;
        let frameMotionScore = 0;

        if (canvas) {
          const videoW = Math.max(1, video.videoWidth);
          const videoH = Math.max(1, video.videoHeight);
          const scale = Math.min(
            1,
            mergedConfig.captureWidth / videoW,
            mergedConfig.captureHeight / videoH,
          );
          const targetW = Math.max(160, Math.round(videoW * scale));
          const targetH = Math.max(120, Math.round(videoH * scale));
          if (canvas.width !== targetW || canvas.height !== targetH) {
            canvas.width = targetW;
            canvas.height = targetH;
            prevLumaRef.current = null;
          }

          const ctx = canvas.getContext("2d", { alpha: false, willReadFrequently: true });
          if (ctx) {
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            inferenceInput = canvas;
            try {
              const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
              const motionRes = computeSparseFrameMotion(imgData.data, prevLumaRef.current);
              prevLumaRef.current = motionRes.nextLuma;
              frameMotionScore = motionRes.motionScore;
            } catch {
              // Ignore canvas readback error if cross-origin tainted
            }
          }
        }

        const nowMs = performance.now();
        const nowIso = new Date().toISOString();
        const objectModelSource = objectEngine?.source ?? "mediapipe:efficientdet_lite2";
        const minObjectScore = Math.min(
          mergedConfig.phone.minModelScore,
          mergedConfig.multiplePeople.uncertainPersonMinScore,
        );

        // A. Run object detection (MediaPipe EfficientDet-Lite2 -> EfficientDet-Lite0 -> COCO-SSD fallback)
        const predictions = objectAvailable
          ? await objectEngine!.detectObjects(
              inferenceInput,
              nowMs,
              mergedConfig.phone.maxNumBoxes,
              minObjectScore,
            )
          : [];

        if (cancelled) return;

        // B. Run independent MediaPipe FaceLandmarker / FaceDetector (face presence + multi-face + head pose)
        const faceAvailable = Boolean(faceEngine && faceEngine.mode !== "unavailable");
        const faces = faceAvailable ? faceEngine!.detectFaces(inferenceInput, nowMs) : [];
        const faceSource =
          faceEngine?.mode === "face_detector"
            ? "mediapipe:blaze_face_short_range"
            : "mediapipe:face_landmarker";

        // C. Run MediaPipe PoseLandmarker (multi-body detection even when a second person's face is out of frame)
        const poseAvailable = Boolean(poseEngine && poseEngine.mode !== "unavailable");
        const poses = poseAvailable ? poseEngine!.detectPoses(inferenceInput, nowMs) : [];

        const frameW =
          inferenceInput instanceof HTMLCanvasElement
            ? inferenceInput.width
            : Math.max(1, video.videoWidth);
        const frameH =
          inferenceInput instanceof HTMLCanvasElement
            ? inferenceInput.height
            : Math.max(1, video.videoHeight);

        // Module 1: Phone Detection
        const phoneRes = phoneModule.evaluateFrame(
          predictions,
          nowMs,
          nowIso,
          objectModelSource,
          frameW,
          frameH,
        );

        // Module 2: Multiple People Detection (faces + multi-person poses + spatially separated bodies)
        const peopleRes = peopleModule.evaluateFrame({
          faces,
          poses,
          objectPredictions: predictions,
          frameWidth: frameW,
          frameHeight: frameH,
          nowMs,
          nowIso,
          objectModelSource,
        });

        // Module 3: Face Presence Detection (independent of hands; respects configurable grace period)
        const faceRes = faceModule.evaluateFrame({
          faces,
          faceEngineAvailable: faceAvailable,
          nowMs,
          nowIso,
          modelSource: faceSource,
        });

        setStatusSafe("active");
        onDiagnosticsRef.current?.({
          objectModelReady: objectAvailable,
          faceEngineMode: faceEngine?.mode ?? "unavailable",
          audioMonitorActive: audioActiveRef.current,
          faceVisible: faceRes.isFacePresent,
          faceAbsenceMs: Math.round(faceRes.absenceDurationMs),
          phoneCandidateInFrame: phoneRes.hasCandidateInFrame,
          multiplePeopleCandidateInFrame:
            peopleRes.estimatedPeopleCount > 1 || peopleRes.hasMultipleCandidates,
          visionFrameEvaluated: true,
        });

        // Only halt the visual loop when a critical-violation handler is attached
        // (active exam). In preflight/diagnostic mode, keep polling so the UI recovers
        // as soon as the object/extra person leaves or the face returns.
        if (hasCriticalHandler()) {
          if (phoneRes.confirmedEvent) {
            emitCritical(phoneRes.confirmedEvent);
            return;
          }
          if (peopleRes.confirmedEvent) {
            emitCritical(peopleRes.confirmedEvent);
            return;
          }
          if (faceRes.confirmedEvent) {
            emitCritical(faceRes.confirmedEvent);
            return;
          }
        }

        // Module 5: Suspicious Behavior Monitoring (warnings only, deduplicated with cooldowns)
        const externalSignals: ExternalSuspiciousSignal[] = [];
        if (phoneRes.uncertainSignal) {
          externalSignals.push({
            subtype: phoneRes.uncertainSignal.subtype,
            confidence: phoneRes.uncertainSignal.confidence,
            description: phoneRes.uncertainSignal.description,
            source: objectModelSource,
          });
        }
        if (peopleRes.uncertainSignal) {
          externalSignals.push({
            subtype: peopleRes.uncertainSignal.subtype,
            confidence: peopleRes.uncertainSignal.confidence,
            description: peopleRes.uncertainSignal.description,
            source: objectModelSource,
          });
        }
        if (faceRes.temporaryAbsenceSignal) {
          externalSignals.push({
            subtype: faceRes.temporaryAbsenceSignal.subtype,
            confidence: 0.82,
            description: faceRes.temporaryAbsenceSignal.description,
            source: faceSource,
          });
        }
        if (pendingAudioSignalsRef.current.length > 0) {
          externalSignals.push(...pendingAudioSignalsRef.current.splice(0));
        }

        const primaryFace = faces.length > 0 ? faces[0]! : null;
        const warningEv = suspiciousModule.evaluateFrame({
          primaryFace,
          frameMotionScore,
          externalSignals,
          nowMs,
          nowIso,
          modelSource: faceSource,
        });

        if (warningEv) {
          onWarningRef.current?.(warningEv);
        }

        // Re-sample faster when confirming an active candidate frame
        if (phoneRes.hasCandidateInFrame || peopleRes.hasMultipleCandidates) {
          nextDelay = mergedConfig.fastConfirmationIntervalMs;
        }
      } catch (err) {
        console.warn("[ExamMonitor] visual inference cycle error:", err);
        setStatusSafe("temporarily_unavailable");
        nextDelay = Math.max(1000, mergedConfig.visualInferenceIntervalMs);
      } finally {
        isInferencingRef.current = false;
      }

      scheduleNext(nextDelay);
    };

    scheduleNext(100);

    return () => {
      cancelled = true;
      prevLumaRef.current = null;
      pendingAudioSignalsRef.current = [];
      if (timer) clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, videoRef]);

  return null;
}
