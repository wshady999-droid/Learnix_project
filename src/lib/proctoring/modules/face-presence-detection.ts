import { DEFAULT_PROCTORING_CONFIG, type ProctoringConfig } from "../config";
import type { NormalizedFaceObservation, ProctoringDetectionEvent } from "../types";
import { runWithTfliteInfoFilter } from "./tflite-log-filter";

export interface FacePresenceEvaluationResult {
  confirmedEvent: ProctoringDetectionEvent | null;
  temporaryAbsenceSignal: {
    subtype: "temporary_face_absence";
    absenceDurationMs: number;
    description: string;
  } | null;
  isFacePresent: boolean;
  absenceDurationMs: number;
}

export interface FaceVisionEngine {
  mode: "face_landmarker" | "face_detector" | "unavailable";
  detectFaces: (
    source: HTMLVideoElement | HTMLCanvasElement,
    timestampMs: number,
  ) => NormalizedFaceObservation[];
}

const FACE_LANDMARKER_MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";
const FACE_DETECTOR_MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite";
const MODEL_CACHE_NAME = "learnix-proctoring-models-v1";

let sharedFaceEngineInstance: FaceVisionEngine | null = null;
let sharedFaceEnginePromise: Promise<FaceVisionEngine> | null = null;
let lastMonotonicVideoTs = 0;

async function fetchModelBufferCached(url: string): Promise<Uint8Array> {
  if (typeof caches !== "undefined") {
    try {
      const cache = await caches.open(MODEL_CACHE_NAME);
      const cached = await cache.match(url);
      if (cached && cached.ok) {
        return new Uint8Array(await cached.arrayBuffer());
      }
      const fresh = await fetch(url);
      if (fresh.ok) {
        await cache.put(url, fresh.clone());
        return new Uint8Array(await fresh.arrayBuffer());
      }
    } catch {
      // Fall through to direct fetch when Cache Storage is unavailable
    }
  }
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Failed to load MediaPipe face model (${res.status})`);
  }
  return new Uint8Array(await res.arrayBuffer());
}

function landmarksToFaceObservation(
  landmarks: ReadonlyArray<{ x: number; y: number; z?: number }>,
): NormalizedFaceObservation | null {
  if (landmarks.length < 300) return null;

  let minX = 1;
  let minY = 1;
  let maxX = 0;
  let maxY = 0;
  for (const pt of landmarks) {
    if (pt.x < minX) minX = pt.x;
    if (pt.y < minY) minY = pt.y;
    if (pt.x > maxX) maxX = pt.x;
    if (pt.y > maxY) maxY = pt.y;
  }

  const width = Math.max(0.001, maxX - minX);
  const height = Math.max(0.001, maxY - minY);

  // Canonical MediaPipe FaceMesh indices (independent of hands):
  // 1: nose tip, 33: left eye outer, 263: right eye outer, 10: forehead, 152: chin
  const nose = landmarks[1] ?? { x: (minX + maxX) / 2, y: (minY + maxY) / 2 };
  const leftEye = landmarks[33] ?? { x: minX + width * 0.25, y: minY + height * 0.38 };
  const rightEye = landmarks[263] ?? { x: minX + width * 0.75, y: minY + height * 0.38 };
  const forehead = landmarks[10] ?? { x: (minX + maxX) / 2, y: minY };
  const chin = landmarks[152] ?? { x: (minX + maxX) / 2, y: maxY };

  const eyeMidX = (leftEye.x + rightEye.x) / 2;
  const eyeSpan = Math.max(0.02, Math.hypot(rightEye.x - leftEye.x, rightEye.y - leftEye.y));
  const yawRatio = Math.max(-1, Math.min(1, (nose.x - eyeMidX) / (eyeSpan * 0.65)));

  const faceVerticalSpan = Math.max(0.03, chin.y - forehead.y);
  const expectedNoseY = forehead.y + faceVerticalSpan * 0.56;
  const pitchRatio = Math.max(-1, Math.min(1, (nose.y - expectedNoseY) / (faceVerticalSpan * 0.35)));

  const rollRad = Math.atan2(rightEye.y - leftEye.y, rightEye.x - leftEye.x);

  return {
    bbox: {
      x: Math.max(0, minX),
      y: Math.max(0, minY),
      width: Math.min(1, width),
      height: Math.min(1, height),
      score: 0.9,
    },
    yawRatio,
    pitchRatio,
    rollRad,
    noseX: nose.x,
    noseY: nose.y,
  };
}

/**
 * Loads the singleton MediaPipe FaceLandmarker (with FaceDetector fallback) once per tab.
 * Works strictly on facial features, completely decoupled from hand movements.
 */
export async function preloadExamFaceVisionEngine(): Promise<FaceVisionEngine> {
  if (sharedFaceEngineInstance) return sharedFaceEngineInstance;
  if (sharedFaceEnginePromise) return sharedFaceEnginePromise;

  sharedFaceEnginePromise = (async (): Promise<FaceVisionEngine> => {
    try {
      const mp = await import("@mediapipe/tasks-vision");
      let fileset;
      try {
        fileset = await mp.FilesetResolver.forVisionTasks("/mediapipe/wasm");
      } catch {
        fileset = await mp.FilesetResolver.forVisionTasks(
          "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.35/wasm",
        );
      }

      try {
        const modelBuffer = await fetchModelBufferCached(FACE_LANDMARKER_MODEL_URL);
        const landmarker = await mp.FaceLandmarker.createFromOptions(fileset, {
          baseOptions: {
            modelAssetBuffer: modelBuffer,
          },
          runningMode: "VIDEO",
          numFaces: 4,
          minFaceDetectionConfidence: 0.48,
          minFacePresenceConfidence: 0.48,
          minTrackingConfidence: 0.45,
          outputFaceBlendshapes: false,
          outputFacialTransformationMatrixes: false,
        });

        const engine: FaceVisionEngine = {
          mode: "face_landmarker",
          detectFaces: (source, timestampMs) => {
            const safeTs = Math.max(lastMonotonicVideoTs + 1, Math.floor(timestampMs));
            lastMonotonicVideoTs = safeTs;
            const res = runWithTfliteInfoFilter(() =>
              landmarker.detectForVideo(source, safeTs),
            );
            const out: NormalizedFaceObservation[] = [];
            for (const lm of res.faceLandmarks ?? []) {
              const obs = landmarksToFaceObservation(lm);
              if (obs) out.push(obs);
            }
            return out;
          },
        };
        sharedFaceEngineInstance = engine;
        return engine;
      } catch {
        // Fallback to lightweight MediaPipe BlazeFace short-range detector
        const detBuffer = await fetchModelBufferCached(FACE_DETECTOR_MODEL_URL);
        const detector = await mp.FaceDetector.createFromOptions(fileset, {
          baseOptions: {
            modelAssetBuffer: detBuffer,
          },
          runningMode: "VIDEO",
          minDetectionConfidence: 0.48,
        });

        const engine: FaceVisionEngine = {
          mode: "face_detector",
          detectFaces: (source, timestampMs) => {
            const safeTs = Math.max(lastMonotonicVideoTs + 1, Math.floor(timestampMs));
            lastMonotonicVideoTs = safeTs;
            const srcW =
              source instanceof HTMLVideoElement
                ? Math.max(1, source.videoWidth)
                : Math.max(1, source.width);
            const srcH =
              source instanceof HTMLVideoElement
                ? Math.max(1, source.videoHeight)
                : Math.max(1, source.height);
            const res = runWithTfliteInfoFilter(() =>
              detector.detectForVideo(source, safeTs),
            );
            return (res.detections ?? [])
              .filter((d) => Boolean(d.boundingBox))
              .map((d) => {
                const bb = d.boundingBox!;
                const score = d.categories?.[0]?.score ?? 0.75;
                const kp = d.keypoints ?? [];
                // BlazeFace keypoints: 0 right eye, 1 left eye, 2 nose tip
                const rEye = kp[0];
                const lEye = kp[1];
                const nose = kp[2] ?? {
                  x: (bb.originX + bb.width / 2) / srcW,
                  y: (bb.originY + bb.height / 2) / srcH,
                };
                let yawRatio = 0;
                if (rEye && lEye) {
                  const midX = (rEye.x + lEye.x) / 2;
                  const span = Math.max(0.02, Math.abs(lEye.x - rEye.x));
                  yawRatio = Math.max(-1, Math.min(1, (nose.x - midX) / (span * 0.65)));
                }
                return {
                  bbox: {
                    x: Math.max(0, bb.originX / srcW),
                    y: Math.max(0, bb.originY / srcH),
                    width: Math.min(1, bb.width / srcW),
                    height: Math.min(1, bb.height / srcH),
                    score,
                  },
                  yawRatio,
                  pitchRatio: 0,
                  rollRad: 0,
                  noseX: nose.x,
                  noseY: nose.y,
                };
              });
          },
        };
        sharedFaceEngineInstance = engine;
        return engine;
      }
    } catch {
      sharedFaceEnginePromise = null;
      return {
        mode: "unavailable",
        detectFaces: () => [],
      };
    }
  })();

  return sharedFaceEnginePromise;
}

/**
 * Module 3: Independent Face Presence Detection Module.
 * Tracks student face visibility independently of any hand movements.
 * - Raising one hand or both hands does not affect face presence.
 * - Temporary detection drop (< gracePeriodMs) never stops the exam; if >= temporaryAbsenceWarningMs
 *   it emits at most one temporary_face_absence warning signal per absence episode.
 * - Only when the face remains continuously absent past gracePeriodMs does it emit FACE_NOT_DETECTED.
 */
export class FacePresenceDetectionModule {
  private readonly cfg: ProctoringConfig["facePresence"];
  private startedAtMs: number | null = null;
  private absenceStartedAtMs: number | null = null;
  private recoveryFrames = 0;
  private warnedCurrentAbsence = false;
  private lastCriticalAtMs = 0;

  constructor(config: ProctoringConfig["facePresence"] = DEFAULT_PROCTORING_CONFIG.facePresence) {
    this.cfg = config;
  }

  reset(): void {
    this.startedAtMs = null;
    this.absenceStartedAtMs = null;
    this.recoveryFrames = 0;
    this.warnedCurrentAbsence = false;
  }

  evaluateFrame(params: {
    faces: ReadonlyArray<NormalizedFaceObservation>;
    faceEngineAvailable: boolean;
    nowMs?: number;
    nowIso?: string;
    modelSource?: string;
  }): FacePresenceEvaluationResult {
    const nowMs = params.nowMs ?? performance.now();
    const nowIso = params.nowIso ?? new Date().toISOString();

    // Never pretend face detection works if the face model could not be loaded
    if (!params.faceEngineAvailable) {
      return {
        confirmedEvent: null,
        temporaryAbsenceSignal: null,
        isFacePresent: true,
        absenceDurationMs: 0,
      };
    }

    if (this.startedAtMs === null) {
      this.startedAtMs = nowMs;
    }

    const visibleFaces = params.faces.filter((f) => f.bbox.score >= this.cfg.minFaceConfidence);
    const hasFace = visibleFaces.length >= 1;

    if (hasFace) {
      if (this.absenceStartedAtMs !== null) {
        this.recoveryFrames += 1;
        if (this.recoveryFrames >= Math.max(1, this.cfg.recoveryConsecutiveFrames)) {
          this.absenceStartedAtMs = null;
          this.recoveryFrames = 0;
          this.warnedCurrentAbsence = false;
        }
      }
      return {
        confirmedEvent: null,
        temporaryAbsenceSignal: null,
        isFacePresent: true,
        absenceDurationMs: 0,
      };
    }

    // Face not visible in current frame
    this.recoveryFrames = 0;

    // Allow initial camera warmup / auto-exposure grace
    if (nowMs - this.startedAtMs < this.cfg.startupWarmupMs) {
      return {
        confirmedEvent: null,
        temporaryAbsenceSignal: null,
        isFacePresent: false,
        absenceDurationMs: 0,
      };
    }

    if (this.absenceStartedAtMs === null) {
      this.absenceStartedAtMs = nowMs;
      this.warnedCurrentAbsence = false;
    }

    const absenceDurationMs = Math.max(0, nowMs - this.absenceStartedAtMs);

    // Critical grace period exceeded -> confirm FACE_NOT_DETECTED and stop/pause exam
    const cooledDown =
      this.lastCriticalAtMs === 0 || nowMs - this.lastCriticalAtMs >= this.cfg.cooldownMs;

    if (absenceDurationMs >= this.cfg.gracePeriodMs && cooledDown) {
      this.lastCriticalAtMs = nowMs;
      const elapsedSec = Number((absenceDurationMs / 1000).toFixed(1));
      this.absenceStartedAtMs = null;
      this.warnedCurrentAbsence = false;

      return {
        confirmedEvent: {
          moduleId: "face_presence_detection",
          eventType: "FACE_NOT_DETECTED",
          policy: "CRITICAL_PAUSE",
          severity: "critical",
          displaySeverity: "CRITICAL",
          category: "CRITICAL_VIOLATION",
          confidence: 0.95,
          source: params.modelSource ?? "mediapipe:face_landmarker",
          description: `Student face remained absent from the camera frame for ${elapsedSec}s (exceeding the ${(this.cfg.gracePeriodMs / 1000).toFixed(0)}s grace period).`,
          studentMessage: "Your face was not visible in the camera frame.",
          occurredAtIso: nowIso,
          metadata: {
            absenceDurationMs: Math.round(absenceDurationMs),
            gracePeriodMs: this.cfg.gracePeriodMs,
          },
        },
        temporaryAbsenceSignal: null,
        isFacePresent: false,
        absenceDurationMs,
      };
    }

    // Temporary absence past warning threshold (but within grace period) -> single warning signal
    if (
      !this.warnedCurrentAbsence &&
      absenceDurationMs >= this.cfg.temporaryAbsenceWarningMs &&
      absenceDurationMs < this.cfg.gracePeriodMs
    ) {
      this.warnedCurrentAbsence = true;
      return {
        confirmedEvent: null,
        temporaryAbsenceSignal: {
          subtype: "temporary_face_absence",
          absenceDurationMs: Math.round(absenceDurationMs),
          description: `Temporary face absence detected for ${(absenceDurationMs / 1000).toFixed(1)}s (within ${(this.cfg.gracePeriodMs / 1000).toFixed(0)}s grace period).`,
        },
        isFacePresent: false,
        absenceDurationMs,
      };
    }

    return {
      confirmedEvent: null,
      temporaryAbsenceSignal: null,
      isFacePresent: false,
      absenceDurationMs,
    };
  }
}
