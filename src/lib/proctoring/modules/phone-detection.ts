import { DEFAULT_PROCTORING_CONFIG, type ProctoringConfig } from "../config";
import type { ProctoringDetectionEvent } from "../types";

export interface RawObjectPrediction {
  class: string;
  score: number;
  bbox: [number, number, number, number];
}

export interface PhoneEvaluationResult {
  confirmedEvent: ProctoringDetectionEvent | null;
  uncertainSignal: {
    subtype: "uncertain_phone_detection";
    confidence: number;
    description: string;
  } | null;
  hasCandidateInFrame: boolean;
}

const PHONE_CLASSES = new Set(["cell phone", "mobile phone", "phone"]);
const SECONDARY_HANDHELD_CLASSES = new Set(["remote"]);

/**
 * Module 1: Independent Phone Detection Module.
 * Uses MediaPipe EfficientDet (or COCO-SSD fallback) object predictions and requires
 * multi-frame confirmation across a rolling window (never a single isolated frame)
 * before confirming PHONE_DETECTED.
 */
export class PhoneDetectionModule {
  private readonly cfg: ProctoringConfig["phone"];
  private recentFrames: Array<{ ts: number; score: number }> = [];
  private consecutiveHigh = 0;
  private highScoreSum = 0;
  private lastConfirmedAtMs = 0;
  private unconfirmedSpikeTimestamps: number[] = [];

  constructor(config: ProctoringConfig["phone"] = DEFAULT_PROCTORING_CONFIG.phone) {
    this.cfg = config;
  }

  reset(): void {
    this.recentFrames = [];
    this.consecutiveHigh = 0;
    this.highScoreSum = 0;
    this.unconfirmedSpikeTimestamps = [];
  }

  evaluateFrame(
    predictions: ReadonlyArray<RawObjectPrediction>,
    nowMs: number = performance.now(),
    nowIso: string = new Date().toISOString(),
    modelSource: string = "mediapipe:efficientdet_lite2",
    frameWidth?: number,
    frameHeight?: number,
  ): PhoneEvaluationResult {
    let bestPhoneScore = 0;
    const frameArea =
      frameWidth && frameHeight && frameWidth > 0 && frameHeight > 0
        ? frameWidth * frameHeight
        : 0;

    for (const pred of predictions) {
      const cls = pred.class.toLowerCase();
      if (PHONE_CLASSES.has(cls)) {
        if (pred.score > bestPhoneScore) {
          bestPhoneScore = pred.score;
        }
      } else if (SECONDARY_HANDHELD_CLASSES.has(cls)) {
        // Back-facing smartphones with large camera bumps or dark cases are often
        // classified as "remote" by COCO-trained models. Require a phone-like size
        // and slightly stricter confidence to avoid false positives on pens/cables.
        const [, , bw, bh] = pred.bbox;
        const areaRatio = frameArea > 0 ? (bw * bh) / frameArea : 0.05;
        const isPhoneSized = areaRatio >= 0.012 && areaRatio <= 0.45;
        if (isPhoneSized && pred.score >= Math.max(0.46, this.cfg.confirmThreshold + 0.1)) {
          const normalizedScore = Math.max(this.cfg.confirmThreshold, pred.score - 0.08);
          if (normalizedScore > bestPhoneScore) {
            bestPhoneScore = normalizedScore;
          }
        }
      }
    }

    const windowSize = Math.max(5, this.cfg.minConsecutiveFrames + 2);
    this.recentFrames.push({ ts: nowMs, score: bestPhoneScore });
    this.recentFrames = this.recentFrames
      .filter((entry) => nowMs - entry.ts <= 2_500)
      .slice(-windowSize);

    if (bestPhoneScore >= this.cfg.highConfidenceThreshold) {
      this.consecutiveHigh += 1;
      this.highScoreSum += bestPhoneScore;
    } else {
      this.consecutiveHigh = 0;
      this.highScoreSum = 0;
    }

    const confirmHits = this.recentFrames.filter(
      (entry) => entry.score >= this.cfg.confirmThreshold,
    );
    const minStandardHits = Math.max(2, this.cfg.minConsecutiveFrames);
    const minHighHits = Math.max(2, this.cfg.minHighConfidenceConsecutiveFrames);

    // Case 1: Strong enough for multi-frame confirmation (rolling window tolerates 1-2 brief dips)
    if (bestPhoneScore >= this.cfg.confirmThreshold) {
      const cooledDown =
        this.lastConfirmedAtMs === 0 || nowMs - this.lastConfirmedAtMs >= this.cfg.cooldownMs;

      const meetsStandardWindow = confirmHits.length >= minStandardHits;
      const meetsHighConsecutive = this.consecutiveHigh >= minHighHits;

      if (cooledDown && (meetsStandardWindow || meetsHighConsecutive)) {
        const framesConfirmed = meetsHighConsecutive ? this.consecutiveHigh : confirmHits.length;
        const avgConfidence = meetsHighConsecutive
          ? Number((this.highScoreSum / this.consecutiveHigh).toFixed(3))
          : Number(
              (
                confirmHits.reduce((sum, entry) => sum + entry.score, 0) / confirmHits.length
              ).toFixed(3),
            );
        const peakConfidence = Number(
          Math.max(bestPhoneScore, ...confirmHits.map((entry) => entry.score)).toFixed(3),
        );
        this.lastConfirmedAtMs = nowMs;
        this.reset();

        return {
          confirmedEvent: {
            moduleId: "phone_detection",
            eventType: "PHONE_DETECTED",
            policy: "CRITICAL_PAUSE",
            severity: "critical",
            displaySeverity: "CRITICAL",
            category: "CRITICAL_VIOLATION",
            confidence: Math.max(avgConfidence, peakConfidence),
            source: modelSource,
            description: `Mobile phone confirmed across ${framesConfirmed} camera frames (peak confidence ${(peakConfidence * 100).toFixed(1)}%).`,
            studentMessage: "A mobile phone was detected in the camera frame.",
            occurredAtIso: nowIso,
            metadata: {
              consecutiveFrames: framesConfirmed,
              peakConfidence,
              averageConfidence: avgConfidence,
            },
          },
          uncertainSignal: null,
          hasCandidateInFrame: true,
        };
      }

      return {
        confirmedEvent: null,
        uncertainSignal: null,
        hasCandidateInFrame: true,
      };
    }

    // Case 2: Uncertain low-to-moderate score [uncertainMinScore, confirmThreshold)
    let uncertainSignal: PhoneEvaluationResult["uncertainSignal"] = null;
    if (bestPhoneScore >= this.cfg.uncertainMinScore) {
      this.unconfirmedSpikeTimestamps.push(nowMs);
    }

    // Prune spikes older than 12s; emit uncertain signal only if >= 2 unconfirmed spikes occur
    this.unconfirmedSpikeTimestamps = this.unconfirmedSpikeTimestamps.filter(
      (ts) => nowMs - ts <= 12_000,
    );

    if (this.unconfirmedSpikeTimestamps.length >= 2) {
      this.unconfirmedSpikeTimestamps = [];
      const conf = Number(Math.max(bestPhoneScore, this.cfg.uncertainMinScore).toFixed(3));
      uncertainSignal = {
        subtype: "uncertain_phone_detection",
        confidence: conf,
        description: `Uncertain handheld object / phone-like shape briefly observed without multi-frame confirmation (confidence ${(conf * 100).toFixed(1)}%).`,
      };
    }

    return {
      confirmedEvent: null,
      uncertainSignal,
      hasCandidateInFrame:
        bestPhoneScore >= this.cfg.uncertainMinScore || confirmHits.length > 0,
    };
  }
}
