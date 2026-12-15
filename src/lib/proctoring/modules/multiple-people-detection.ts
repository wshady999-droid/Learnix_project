import { DEFAULT_PROCTORING_CONFIG, type ProctoringConfig } from "../config";
import type { BoundingBox2D, NormalizedFaceObservation, ProctoringDetectionEvent } from "../types";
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
  private consecutiveFaceMultiFrames = 0;
  private faceConfidenceSum = 0;
  private consecutiveBodyMultiFrames = 0;
  private bodyConfidenceSum = 0;
  private lastConfirmedAtMs = 0;
  private uncertainTimestamps: number[] = [];

  constructor(
    config: ProctoringConfig["multiplePeople"] = DEFAULT_PROCTORING_CONFIG.multiplePeople,
  ) {
    this.cfg = config;
  }

  reset(): void {
    this.consecutiveFaceMultiFrames = 0;
    this.faceConfidenceSum = 0;
    this.consecutiveBodyMultiFrames = 0;
    this.bodyConfidenceSum = 0;
    this.uncertainTimestamps = [];
  }

  evaluateFrame(params: {
    faces: ReadonlyArray<NormalizedFaceObservation>;
    objectPredictions: ReadonlyArray<RawObjectPrediction>;
    frameWidth: number;
    frameHeight: number;
    nowMs?: number;
    nowIso?: string;
  }): MultiplePeopleEvaluationResult {
    const nowMs = params.nowMs ?? performance.now();
    const nowIso = params.nowIso ?? new Date().toISOString();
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
    //    Guarded against raised-arm / torso sub-boxes of the same student.
    const personCandidates: BoundingBox2D[] = [];
    let uncertainSecondaryPersonScore = 0;

    for (const pred of params.objectPredictions) {
      if (pred.class.toLowerCase() !== "person") continue;
      const [px, py, pw, ph] = pred.bbox;
      const normBox: BoundingBox2D = {
        x: px / frameW,
        y: py / frameH,
        width: pw / frameW,
        height: ph / frameH,
        score: pred.score,
      };
      const areaRatio = normBox.width * normBox.height;
      if (areaRatio < this.cfg.minPersonAreaRatio) continue;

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

    const multiByFaces = distinctFaces.length >= 2;
    const multiByBodies = distinctPersons.length >= 2;
    const estimatedPeopleCount = Math.max(distinctFaces.length, distinctPersons.length);
    const previousMultiFrames = Math.max(
      this.consecutiveFaceMultiFrames,
      this.consecutiveBodyMultiFrames,
    );

    if (multiByFaces) {
      this.consecutiveFaceMultiFrames += 1;
      this.faceConfidenceSum += distinctFaces[1]!.score;
    } else {
      this.consecutiveFaceMultiFrames = 0;
      this.faceConfidenceSum = 0;
    }

    if (multiByBodies) {
      this.consecutiveBodyMultiFrames += 1;
      this.bodyConfidenceSum += distinctPersons[1]!.score;
    } else {
      this.consecutiveBodyMultiFrames = 0;
      this.bodyConfidenceSum = 0;
    }

    if (multiByFaces || multiByBodies) {
      const cooledDown =
        this.lastConfirmedAtMs === 0 || nowMs - this.lastConfirmedAtMs >= this.cfg.cooldownMs;
      const minimumFrames = Math.max(2, this.cfg.minConsecutiveFrames);
      const confirmByFaces = this.consecutiveFaceMultiFrames >= minimumFrames;
      const confirmByBodies = this.consecutiveBodyMultiFrames >= minimumFrames;

      if (cooledDown && (confirmByFaces || confirmByBodies)) {
        const confirmedByFaces = confirmByFaces;
        const confidenceSum = confirmedByFaces
          ? this.faceConfidenceSum
          : this.bodyConfidenceSum;
        const confirmedFrames = confirmedByFaces
          ? this.consecutiveFaceMultiFrames
          : this.consecutiveBodyMultiFrames;
        const avgConfidence = Number((confidenceSum / confirmedFrames).toFixed(3));
        const source = confirmedByFaces
          ? "mediapipe:face_landmarker"
          : "coco-ssd:lite_mobilenet_v2";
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
            description: `${estimatedPeopleCount} distinct people confirmed across ${confirmedFrames} consecutive frames (${confirmedByFaces ? `${distinctFaces.length} faces` : `${distinctPersons.length} spatially separated people`}).`,
            studentMessage: "More than one person was detected.",
            occurredAtIso: nowIso,
            metadata: {
              estimatedPeopleCount,
              distinctFacesCount: distinctFaces.length,
              distinctPersonsCount: distinctPersons.length,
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

    // Track uncertain brief appearances that did not confirm across consecutive frames
    let uncertainSignal: MultiplePeopleEvaluationResult["uncertainSignal"] = null;
    if (previousMultiFrames > 0 && previousMultiFrames <= 2) {
      this.uncertainTimestamps.push(nowMs);
    } else if (distinctPersons.length === 1 && uncertainSecondaryPersonScore > 0) {
      this.uncertainTimestamps.push(nowMs);
    }

    this.consecutiveFaceMultiFrames = 0;
    this.faceConfidenceSum = 0;
    this.consecutiveBodyMultiFrames = 0;
    this.bodyConfidenceSum = 0;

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
      estimatedPeopleCount: Math.max(distinctFaces.length, distinctPersons.length),
      hasMultipleCandidates: false,
    };
  }
}
