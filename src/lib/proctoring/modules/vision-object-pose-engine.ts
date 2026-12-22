import type { NormalizedPoseObservation } from "../types";
import type { RawObjectPrediction } from "./phone-detection";
import { runWithTfliteInfoFilter } from "./tflite-log-filter";

export interface ObjectVisionEngine {
  mode:
    | "mediapipe_efficientdet_lite2"
    | "mediapipe_efficientdet_lite0"
    | "coco_ssd_mobilenet_v2"
    | "coco_ssd_lite_mobilenet_v2"
    | "unavailable";
  source: string;
  detectObjects: (
    source: HTMLVideoElement | HTMLCanvasElement,
    timestampMs: number,
    maxNumBoxes: number,
    minScore: number,
  ) => Promise<RawObjectPrediction[]>;
}

export interface PoseVisionEngine {
  mode: "pose_landmarker_lite" | "unavailable";
  source: string;
  detectPoses: (
    source: HTMLVideoElement | HTMLCanvasElement,
    timestampMs: number,
  ) => NormalizedPoseObservation[];
}

const EFFICIENTDET_LITE2_URL =
  "https://storage.googleapis.com/mediapipe-models/object_detector/efficientdet_lite2/float16/1/efficientdet_lite2.tflite";
const EFFICIENTDET_LITE0_URL =
  "https://storage.googleapis.com/mediapipe-models/object_detector/efficientdet_lite0/float16/1/efficientdet_lite0.tflite";
const POSE_LANDMARKER_LITE_URL =
  "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task";
const MODEL_CACHE_NAME = "learnix-proctoring-models-v1";

// Upper-body / torso pose landmark indices in MediaPipe Pose (33 landmarks):
// 11: left_shoulder, 12: right_shoulder, 13: left_elbow, 14: right_elbow,
// 15: left_wrist, 16: right_wrist, 23: left_hip, 24: right_hip
const UPPER_BODY_INDICES = [11, 12, 13, 14, 15, 16, 23, 24] as const;
const TORSO_CORE_INDICES = [11, 12, 23, 24] as const;

let sharedObjectEngine: ObjectVisionEngine | null = null;
let sharedObjectEnginePromise: Promise<ObjectVisionEngine> | null = null;
let lastObjectVideoTs = 0;

let sharedPoseEngine: PoseVisionEngine | null = null;
let sharedPoseEnginePromise: Promise<PoseVisionEngine> | null = null;
let lastPoseVideoTs = 0;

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
    throw new Error(`Failed to load MediaPipe vision model (${res.status})`);
  }
  return new Uint8Array(await res.arrayBuffer());
}

async function resolveVisionFileset() {
  const mp = await import("@mediapipe/tasks-vision");
  let fileset;
  try {
    fileset = await mp.FilesetResolver.forVisionTasks("/mediapipe/wasm");
  } catch {
    fileset = await mp.FilesetResolver.forVisionTasks(
      "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.35/wasm",
    );
  }
  return { mp, fileset };
}

function poseLandmarksToObservation(
  landmarks: ReadonlyArray<{ x: number; y: number; visibility?: number; presence?: number }>,
): NormalizedPoseObservation | null {
  if (landmarks.length < 25) return null;

  let minX = 1;
  let minY = 1;
  let maxX = 0;
  let maxY = 0;
  let visibleUpperCount = 0;
  let visibilitySum = 0;

  for (const idx of UPPER_BODY_INDICES) {
    const pt = landmarks[idx];
    if (!pt) continue;
    const vis = Math.max(pt.visibility ?? 0, pt.presence ?? 0);
    if (vis < 0.4) continue;
    if (pt.x < -0.05 || pt.x > 1.05 || pt.y < -0.05 || pt.y > 1.05) continue;

    const clampedX = Math.max(0, Math.min(1, pt.x));
    const clampedY = Math.max(0, Math.min(1, pt.y));
    if (clampedX < minX) minX = clampedX;
    if (clampedY < minY) minY = clampedY;
    if (clampedX > maxX) maxX = clampedX;
    if (clampedY > maxY) maxY = clampedY;
    visibleUpperCount += 1;
    visibilitySum += vis;
  }

  if (visibleUpperCount < 3 || maxX <= minX || maxY <= minY) {
    return null;
  }

  // Compute torso center from visible shoulders/hips (fallback to upper-body box center)
  let torsoXSum = 0;
  let torsoYSum = 0;
  let torsoCount = 0;
  for (const idx of TORSO_CORE_INDICES) {
    const pt = landmarks[idx];
    if (!pt) continue;
    const vis = Math.max(pt.visibility ?? 0, pt.presence ?? 0);
    if (vis < 0.4) continue;
    torsoXSum += Math.max(0, Math.min(1, pt.x));
    torsoYSum += Math.max(0, Math.min(1, pt.y));
    torsoCount += 1;
  }

  const width = Math.max(0.001, maxX - minX);
  const height = Math.max(0.001, maxY - minY);
  const torsoCenterX = torsoCount > 0 ? torsoXSum / torsoCount : minX + width / 2;
  const torsoCenterY = torsoCount > 0 ? torsoYSum / torsoCount : minY + height / 2;

  return {
    bbox: {
      x: minX,
      y: minY,
      width,
      height,
      score: Math.min(1, visibilitySum / visibleUpperCount),
    },
    torsoCenterX,
    torsoCenterY,
    visibleUpperBodyLandmarks: visibleUpperCount,
  };
}

/**
 * Loads the primary singleton object detector using MediaPipe EfficientDet-Lite2
 * (much higher accuracy on modern phones and partial people than COCO-SSD MobileNetV2),
 * falling back to EfficientDet-Lite0 and then TensorFlow.js COCO-SSD if unavailable.
 */
export async function preloadExamObjectEngine(): Promise<ObjectVisionEngine> {
  if (sharedObjectEngine) return sharedObjectEngine;
  if (sharedObjectEnginePromise) return sharedObjectEnginePromise;

  sharedObjectEnginePromise = (async (): Promise<ObjectVisionEngine> => {
    try {
      const { mp, fileset } = await resolveVisionFileset();

      const tryCreateEfficientDet = async (
        url: string,
        mode: "mediapipe_efficientdet_lite2" | "mediapipe_efficientdet_lite0",
        source: string,
      ): Promise<ObjectVisionEngine> => {
        const modelBuffer = await fetchModelBufferCached(url);
        const detector = await mp.ObjectDetector.createFromOptions(fileset, {
          baseOptions: {
            modelAssetBuffer: modelBuffer,
          },
          runningMode: "VIDEO",
          scoreThreshold: 0.22,
          maxResults: 15,
          categoryAllowlist: ["person", "cell phone"],
        });

        return {
          mode,
          source,
          detectObjects: async (frameSource, timestampMs, maxNumBoxes, minScore) => {
            const safeTs = Math.max(lastObjectVideoTs + 1, Math.floor(timestampMs));
            lastObjectVideoTs = safeTs;
            const res = runWithTfliteInfoFilter(() =>
              detector.detectForVideo(frameSource, safeTs),
            );
            const predictions: RawObjectPrediction[] = [];
            for (const det of res.detections ?? []) {
              const box = det.boundingBox;
              const cat = det.categories?.[0];
              if (!box || !cat || !cat.categoryName) continue;
              if (cat.score < minScore) continue;
              predictions.push({
                class: cat.categoryName.toLowerCase(),
                score: cat.score,
                bbox: [box.originX, box.originY, box.width, box.height],
              });
              if (predictions.length >= maxNumBoxes) break;
            }
            return predictions;
          },
        };
      };

      try {
        const engine = await tryCreateEfficientDet(
          EFFICIENTDET_LITE2_URL,
          "mediapipe_efficientdet_lite2",
          "mediapipe:efficientdet_lite2",
        );
        sharedObjectEngine = engine;
        return engine;
      } catch {
        const engine = await tryCreateEfficientDet(
          EFFICIENTDET_LITE0_URL,
          "mediapipe_efficientdet_lite0",
          "mediapipe:efficientdet_lite0",
        );
        sharedObjectEngine = engine;
        return engine;
      }
    } catch {
      // Fallback to TensorFlow.js COCO-SSD if MediaPipe ObjectDetector fails
      try {
        const [tf, cocoSsd] = await Promise.all([
          import("@tensorflow/tfjs"),
          import("@tensorflow-models/coco-ssd"),
        ]);
        try {
          if (tf.getBackend() !== "webgl") {
            await tf.setBackend("webgl");
          }
          await tf.ready();
        } catch {
          await tf.setBackend("cpu");
          await tf.ready();
        }

        let model;
        let mode: "coco_ssd_mobilenet_v2" | "coco_ssd_lite_mobilenet_v2" =
          "coco_ssd_mobilenet_v2";
        let source = "coco-ssd:mobilenet_v2";
        try {
          model = await cocoSsd.load({ base: "mobilenet_v2" });
        } catch {
          model = await cocoSsd.load({ base: "lite_mobilenet_v2" });
          mode = "coco_ssd_lite_mobilenet_v2";
          source = "coco-ssd:lite_mobilenet_v2";
        }

        const engine: ObjectVisionEngine = {
          mode,
          source,
          detectObjects: async (frameSource, _ts, maxNumBoxes, minScore) => {
            const preds = await model.detect(frameSource, maxNumBoxes, minScore);
            return preds.map((p) => ({
              class: p.class,
              score: p.score,
              bbox: p.bbox,
            }));
          },
        };
        sharedObjectEngine = engine;
        return engine;
      } catch {
        sharedObjectEnginePromise = null;
        return {
          mode: "unavailable",
          source: "unavailable",
          detectObjects: async () => [],
        };
      }
    }
  })().catch(() => {
    sharedObjectEnginePromise = null;
    return {
      mode: "unavailable" as const,
      source: "unavailable",
      detectObjects: async () => [],
    };
  });

  return sharedObjectEnginePromise;
}

/**
 * Loads the singleton MediaPipe PoseLandmarker (numPoses: 3) to detect multiple human
 * bodies/torsos even when a second person's face/head is completely outside the camera frame.
 */
export async function preloadExamPoseEngine(): Promise<PoseVisionEngine> {
  if (sharedPoseEngine) return sharedPoseEngine;
  if (sharedPoseEnginePromise) return sharedPoseEnginePromise;

  sharedPoseEnginePromise = (async (): Promise<PoseVisionEngine> => {
    try {
      const { mp, fileset } = await resolveVisionFileset();
      const modelBuffer = await fetchModelBufferCached(POSE_LANDMARKER_LITE_URL);
      const landmarker = await mp.PoseLandmarker.createFromOptions(fileset, {
        baseOptions: {
          modelAssetBuffer: modelBuffer,
        },
        runningMode: "VIDEO",
        numPoses: 3,
        minPoseDetectionConfidence: 0.45,
        minPosePresenceConfidence: 0.45,
        minTrackingConfidence: 0.45,
        outputSegmentationMasks: false,
      });

      const engine: PoseVisionEngine = {
        mode: "pose_landmarker_lite",
        source: "mediapipe:pose_landmarker_lite",
        detectPoses: (frameSource, timestampMs) => {
          const safeTs = Math.max(lastPoseVideoTs + 1, Math.floor(timestampMs));
          lastPoseVideoTs = safeTs;
          const res = runWithTfliteInfoFilter(() =>
            landmarker.detectForVideo(frameSource, safeTs),
          );
          const observations: NormalizedPoseObservation[] = [];
          for (const pose of res.landmarks ?? []) {
            const obs = poseLandmarksToObservation(pose);
            if (obs) observations.push(obs);
          }
          return observations;
        },
      };

      sharedPoseEngine = engine;
      return engine;
    } catch {
      sharedPoseEnginePromise = null;
      return {
        mode: "unavailable",
        source: "unavailable",
        detectPoses: () => [],
      };
    }
  })().catch(() => {
    sharedPoseEnginePromise = null;
    return {
      mode: "unavailable" as const,
      source: "unavailable",
      detectPoses: () => [],
    };
  });

  return sharedPoseEnginePromise;
}
