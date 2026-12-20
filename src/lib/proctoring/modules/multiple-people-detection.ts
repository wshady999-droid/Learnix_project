import { DEFAULT_PROCTORING_CONFIG, type ProctoringConfig } from "../config";
import type {
  BoundingBox2D,
  NormalizedFaceObservation,
  NormalizedPoseObservation,
  ProctoringDetectionEvent,
} from "../types";
import type { RawObjectPrediction } from "./phone-detection";

export interface MultiplePeopleEvaluationResult {
  confirmedEvent: ProctoringDetectionEvent | null;
  uncertainSignal: {
    subtype: "uncertain_person_detection";
    confidence: number;
    description: string;
  } | null;
  estimatedPeopleCount: number;
  hasMultipleCandidates: boolean;
}

function computeIouAndContainment(a: BoundingBox2D, b: BoundingBox2D): {
  iou: number;
  containment: number;
} {
  const x1 = Math.max(a.x, b.x);
  const y1 = Math.max(a.y, b.y);
  const x2 = Math.min(a.x + a.width, b.x + b.width);
  const y2 = Math.min(a.y + a.height, b.y + b.height);

  if (x2 <= x1 || y2 <= y1) {
    return { iou: 0, containment: 0 };
  }

  const intersection = (x2 - x1) * (y2 - y1);
  const areaA = Math.max(1e-6, a.width * a.height);
  const areaB = Math.max(1e-6, b.width * b.height);
  const union = areaA + areaB - intersection;
  const minArea = Math.min(areaA, areaB);

  return {
    iou: union > 0 ? intersection / union : 0,
    containment: minArea > 0 ? intersection / minArea : 0,
  };
}

/**
 * Module 2: Independent Multiple People Detection Module.
 * Combines distinct face detections and spatially separated COCO-SSD person detections.
 * Uses IoU, containment, and horizontal center-distance guards so raising one or both
 * hands (which can create overlapping sub-boxes on the same person) is never miscounted
 * as a second person.
 */
export class MultiplePeopleDetectionModule {
  private readonly cfg: ProctoringConfig["multiplePeople"];
  private faceHistory: Array<{ ts: number; detected: boolean; score: number }> = [];
  private bodyHistory: Array<{ ts: number; detected: boolean; score: number }> = [];
  private poseHistory: Array<{ ts: number; detected: boolean; score: number }> = [];
  private lastConfirmedAtMs = 0;
  private uncertainTimestamps: number[] = [];

  constructor(
    config: ProctoringConfig["multiplePeople"] = DEFAULT_PROCTORING_CONFIG.multiplePeople,
  ) {
    this.cfg = config;
  }

  reset(): void {
    this.faceHistory = [];
    this.bodyHistory = [];
    this.poseHistory = [];
    this.uncertainTimestamps = [];
  }

  evaluateFrame(params: {
    faces: ReadonlyArray<NormalizedFaceObservation>;
    poses?: ReadonlyArray<NormalizedPoseObservation>;
    objectPredictions: ReadonlyArray<RawObjectPrediction>;
    frameWidth: number;
    frameHeight: number;
    nowMs?: number;
    nowIso?: string;
    objectModelSource?: string;
  }): MultiplePeopleEvaluationResult {
    const nowMs = params.nowMs ?? performance.now();
    const nowIso = params.nowIso ?? new Date().toISOString();
    const objectSource = params.objectModelSource ?? "mediapipe:efficientdet_lite2";
    const frameW = Math.max(1, params.frameWidth);
    const frameH = Math.max(1, params.frameHeight);

    // 1. Count distinct non-overlapping faces (normalized [0..1] coordinates)
    const distinctFaces: BoundingBox2D[] = [];
    const sortedFaces = [...params.faces]
      .filter(
        (f) =>
          f.bbox.score >= this.cfg.minFaceConfidence &&
          f.bbox.width >= this.cfg.minFaceSizeRatio &&
          f.bbox.height >= this.cfg.minFaceSizeRatio,
      )
      .sort((a, b) => b.bbox.score - a.bbox.score);

    for (const face of sortedFaces) {
      const overlapsExisting = distinctFaces.some((accepted) => {
        const { iou, containment } = computeIouAndContainment(accepted, face.bbox);
        const centerXDistance = Math.abs(
          accepted.x +
            accepted.width / 2 -
            (face.bbox.x + face.bbox.width / 2),
        );
        const centerYDistance = Math.abs(
          accepted.y +
            accepted.height / 2 -
            (face.bbox.y + face.bbox.height / 2),
        );
        const sameFaceCenter =
          centerXDistance < Math.min(accepted.width, face.bbox.width) * 0.45 &&
          centerYDistance < Math.min(accepted.height, face.bbox.height) * 0.45;
        return iou >= 0.3 || containment >= 0.6 || sameFaceCenter;
      });
      if (!overlapsExisting) {
        distinctFaces.push(face.bbox);
      }
    }

    // 2. Count spatially separated COCO-SSD "person" bodies (normalized to [0..1])
    //    Allows shoulder-to-shoulder or partial-body presence beside the student while
    //    filtering out tiny fragments or nested sub-boxes on the same person.
    const personCandidates: BoundingBox2D[] = [];
    let uncertainSecondaryPersonScore = 0;

    for (const pred of params.objectPredictions) {
      if (pred.class.toLowerCase() !== "person") continue;
      const [px, py, pw, ph] = pred.bbox;
      const normBox: BoundingBox2D = {
        x: Math.max(0, px / frameW),
        y: Math.max(0, py / frameH),
        width: Math.min(1, pw / frameW),
        height: Math.min(1, ph / frameH),
        score: pred.score,
      };
      const areaRatio = normBox.width * normBox.height;
      if (areaRatio < this.cfg.minPersonAreaRatio || normBox.height < 0.2) continue;

      if (pred.score >= this.cfg.minPersonScore) {
        personCandidates.push(normBox);
      } else if (pred.score >= this.cfg.uncertainPersonMinScore) {
        uncertainSecondaryPersonScore = Math.max(uncertainSecondaryPersonScore, pred.score);
      }
    }

    personCandidates.sort(
      (a, b) => b.width * b.height * b.score - a.width * a.height * a.score,
    );

    const distinctPersons: BoundingBox2D[] = [];
    for (const cand of personCandidates) {
      const candCenterX = cand.x + cand.width / 2;
      const isSamePersonSubBox = distinctPersons.some((accepted) => {
        const { iou, containment } = computeIouAndContainment(accepted, cand);
        const acceptedCenterX = accepted.x + accepted.width / 2;
        const horizontalDist = Math.abs(candCenterX - acceptedCenterX);
        return (
          iou >= this.cfg.maxOverlapIou ||
          containment >= this.cfg.maxContainmentRatio ||
          horizontalDist < this.cfg.minHorizontalCenterDistanceRatio
        );
      });

      if (!isSamePersonSubBox) {
        distinctPersons.push(cand);
      }
    }

    // 3. Deduplicate distinct upper-body poses from MediaPipe PoseLandmarker
    //    Detects a second person standing beside/behind the student even when their head/face
    //    is completely cropped out of the camera frame or touching the student's shoulder.
    const distinctPoses: NormalizedPoseObservation[] = [];
    const sortedPoses = [...(params.poses ?? [])]
      .filter(
        (p) =>
          p.visibleUpperBodyLandmarks >= 3 &&
          p.bbox.score >= 0.45 &&
          p.bbox.width >= 0.08 &&
          p.bbox.height >= 0.14,
      )
      .sort((a, b) => b.bbox.score - a.bbox.score);

    for (const pose of sortedPoses) {
      const overlapsExisting = distinctPoses.some((accepted) => {
        const { iou } = computeIouAndContainment(accepted.bbox, pose.bbox);
        const torsoDist = Math.hypot(
          accepted.torsoCenterX - pose.torsoCenterX,
          accepted.torsoCenterY - pose.torsoCenterY,
        );
        return torsoDist < 0.14 || iou >= 0.55;
      });
      if (!overlapsExisting) {
        distinctPoses.push(pose);
      }
    }

    // 4. Cross-check: if 1 student face is visible and 1 strong person body box is
    //    horizontally separated from that face (doesn't belong to the student), count as 2 people.
    let unmatchedSecondaryBodyScore = 0;
    if (distinctFaces.length === 1 && distinctPersons.length === 1) {
      const primaryFace = distinctFaces[0]!;
      const onlyPerson = distinctPersons[0]!;
      const faceCenterX = primaryFace.x + primaryFace.width / 2;
      const horizontallySeparated =
        faceCenterX < onlyPerson.x - 0.1 || faceCenterX > onlyPerson.x + onlyPerson.width + 0.1;
      const strongBodyBox =
        onlyPerson.score >= Math.max(0.5, this.cfg.minPersonScore) &&
        onlyPerson.width * onlyPerson.height >= 0.06 &&
        onlyPerson.height >= 0.25;
      if (horizontallySeparated && strongBodyBox) {
        unmatchedSecondaryBodyScore = onlyPerson.score;
      }
    }

    const multiByFaces = distinctFaces.length >= 2;
    const multiByPoses = distinctPoses.length >= 2;
    const multiByBodies = distinctPersons.length >= 2 || unmatchedSecondaryBodyScore > 0;
    const estimatedPeopleCount = Math.max(
      distinctFaces.length,
      distinctPoses.length,
      distinctPersons.length,
      unmatchedSecondaryBodyScore > 0 ? 2 : 0,
    );

    const windowSize = Math.max(5, this.cfg.minConsecutiveFrames + 2);
    const minimumHits = Math.max(2, this.cfg.minConsecutiveFrames);

    this.faceHistory.push({
      ts: nowMs,
      detected: multiByFaces,
      score: multiByFaces ? distinctFaces[1]!.score : 0,
    });
    this.faceHistory = this.faceHistory
      .filter((entry) => nowMs - entry.ts <= 3_000)
      .slice(-windowSize);

    this.poseHistory.push({
      ts: nowMs,
      detected: multiByPoses,
      score: multiByPoses ? distinctPoses[1]!.bbox.score : 0,
    });
    this.poseHistory = this.poseHistory
      .filter((entry) => nowMs - entry.ts <= 3_000)
      .slice(-windowSize);

    const bodyHitScore =
      distinctPersons.length >= 2 ? distinctPersons[1]!.score : unmatchedSecondaryBodyScore;
    this.bodyHistory.push({
      ts: nowMs,
      detected: multiByBodies,
      score: multiByBodies ? bodyHitScore : 0,
    });
    this.bodyHistory = this.bodyHistory
      .filter((entry) => nowMs - entry.ts <= 3_000)
      .slice(-windowSize);

    const faceHits = this.faceHistory.filter((entry) => entry.detected);
    const poseHits = this.poseHistory.filter((entry) => entry.detected);
    const bodyHits = this.bodyHistory.filter((entry) => entry.detected);

    if (multiByFaces || multiByPoses || multiByBodies) {
      const cooledDown =
        this.lastConfirmedAtMs === 0 || nowMs - this.lastConfirmedAtMs >= this.cfg.cooldownMs;
      const confirmByFaces = faceHits.length >= minimumHits;
      const confirmByPoses = poseHits.length >= minimumHits;
      const confirmByBodies = bodyHits.length >= minimumHits;

      if (cooledDown && (confirmByFaces || confirmByPoses || confirmByBodies)) {
        const activeHits = confirmByFaces ? faceHits : confirmByPoses ? poseHits : bodyHits;
        const confirmedFrames = activeHits.length;
        const avgConfidence = Number(
          (activeHits.reduce((sum, entry) => sum + entry.score, 0) / confirmedFrames).toFixed(3),
        );
        const source = confirmByFaces
          ? "mediapipe:face_landmarker"
          : confirmByPoses
            ? "mediapipe:pose_landmarker_lite"
            : objectSource;
        const reasonLabel = confirmByFaces
          ? `${distinctFaces.length} faces`
          : confirmByPoses
            ? `${distinctPoses.length} distinct human bodies/poses`
            : `${Math.max(2, distinctPersons.length)} spatially separated people`;
        this.lastConfirmedAtMs = nowMs;
        this.reset();

        return {
          confirmedEvent: {
            moduleId: "multiple_people_detection",
            eventType: "MULTIPLE_PEOPLE_DETECTED",
            policy: "CRITICAL_PAUSE",
            severity: "critical",
            displaySeverity: "CRITICAL",
            category: "CRITICAL_VIOLATION",
            confidence: avgConfidence,
            source,
            description: `${estimatedPeopleCount} distinct people confirmed across ${confirmedFrames} camera frames (${reasonLabel}).`,
            studentMessage: "More than one person was detected.",
            occurredAtIso: nowIso,
            metadata: {
              estimatedPeopleCount,
              distinctFacesCount: distinctFaces.length,
              distinctPosesCount: distinctPoses.length,
              distinctPersonsCount: Math.max(
                distinctPersons.length,
                unmatchedSecondaryBodyScore > 0 ? 2 : 0,
              ),
              consecutiveFrames: confirmedFrames,
              confirmationSource: source,
            },
          },
          uncertainSignal: null,
          estimatedPeopleCount,
          hasMultipleCandidates: true,
        };
      }

      return {
        confirmedEvent: null,
        uncertainSignal: null,
        estimatedPeopleCount,
        hasMultipleCandidates: true,
      };
    }

    // Track uncertain brief appearances that did not confirm across the rolling window
    let uncertainSignal: MultiplePeopleEvaluationResult["uncertainSignal"] = null;
    if (distinctPersons.length === 1 && uncertainSecondaryPersonScore > 0) {
      this.uncertainTimestamps.push(nowMs);
    }

    this.uncertainTimestamps = this.uncertainTimestamps.filter((ts) => nowMs - ts <= 14_000);
    if (this.uncertainTimestamps.length >= 3) {
      this.uncertainTimestamps = [];
      const conf = Number(
        Math.max(uncertainSecondaryPersonScore, this.cfg.uncertainPersonMinScore).toFixed(3),
      );
      uncertainSignal = {
        subtype: "uncertain_person_detection",
        confidence: conf,
        description:
          "Uncertain secondary person silhouette briefly observed in background without multi-frame confirmation.",
      };
    }

    return {
      confirmedEvent: null,
      uncertainSignal,
      estimatedPeopleCount,
      hasMultipleCandidates: faceHits.length > 0 || poseHits.length > 0 || bodyHits.length > 0,
    };
  }
}
