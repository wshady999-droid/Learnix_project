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

/**
 * Module 1: Independent Phone Detection Module.
 * Uses COCO-SSD object predictions and requires consistent detection across
 * consecutive frames (never a single isolated frame) before confirming PHONE_DETECTED.
 * Uncertain detections are routed as non-stopping signals to SuspiciousBehaviorModule.
 */
export class PhoneDetectionModule {
  private readonly cfg: ProctoringConfig["phone"];
  private consecutiveConfirm = 0;
  private consecutiveHigh = 0;
  private scoreSum = 0;
  private lastConfirmedAtMs = 0;
  private unconfirmedSpikeTimestamps: number[] = [];

  constructor(config: ProctoringConfig["phone"] = DEFAULT_PROCTORING_CONFIG.phone) {
    this.cfg = config;
  }

  reset(): void {
    this.consecutiveConfirm = 0;
    this.consecutiveHigh = 0;
    this.scoreSum = 0;
    this.unconfirmedSpikeTimestamps = [];
  }

  evaluateFrame(
    predictions: ReadonlyArray<RawObjectPrediction>,
    nowMs: number = performance.now(),
    nowIso: string = new Date().toISOString(),
  ): PhoneEvaluationResult {
    let bestPhoneScore = 0;
    for (const pred of predictions) {
      if (PHONE_CLASSES.has(pred.class.toLowerCase()) && pred.score > bestPhoneScore) {
        bestPhoneScore = pred.score;
      }
    }

    // Case 1: Strong enough for consecutive confirmation tracking
    if (bestPhoneScore >= this.cfg.confirmThreshold) {
      this.consecutiveConfirm += 1;
      this.scoreSum += bestPhoneScore;
      if (bestPhoneScore >= this.cfg.highConfidenceThreshold) {
        this.consecutiveHigh += 1;
      } else {
        this.consecutiveHigh = 0;
      }

      const cooledDown =
        this.lastConfirmedAtMs === 0 || nowMs - this.lastConfirmedAtMs >= this.cfg.cooldownMs;

      const meetsStandardConsecutive =
        this.consecutiveConfirm >= Math.max(2, this.cfg.minConsecutiveFrames);
      const meetsHighConsecutive =
        this.consecutiveHigh >= Math.max(2, this.cfg.minHighConfidenceConsecutiveFrames);

      if (cooledDown && (meetsStandardConsecutive || meetsHighConsecutive)) {
        const avgConfidence = Number((this.scoreSum / this.consecutiveConfirm).toFixed(3));
        const framesConfirmed = this.consecutiveConfirm;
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
            confidence: Math.max(avgConfidence, Number(bestPhoneScore.toFixed(3))),
            source: "coco-ssd:lite_mobilenet_v2",
            description: `Mobile phone confirmed across ${framesConfirmed} consecutive camera frames (peak confidence ${(bestPhoneScore * 100).toFixed(1)}%).`,
            studentMessage: "A mobile phone was detected in the camera frame.",
            occurredAtIso: nowIso,
            metadata: {
              consecutiveFrames: framesConfirmed,
              peakConfidence: Number(bestPhoneScore.toFixed(3)),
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

    // If a single isolated frame spiked above confirmThreshold and vanished immediately, track as uncertain
    let uncertainSignal: PhoneEvaluationResult["uncertainSignal"] = null;
    if (this.consecutiveConfirm === 1) {
      this.unconfirmedSpikeTimestamps.push(nowMs);
    }

    this.consecutiveConfirm = 0;
    this.consecutiveHigh = 0;
    this.scoreSum = 0;

    // Case 2: Uncertain low-to-moderate score [uncertainMinScore, confirmThreshold)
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
        description: `Uncertain handheld object / phone-like shape briefly observed without consecutive-frame confirmation (confidence ${(conf * 100).toFixed(1)}%).`,
      };
    }

    return {
      confirmedEvent: null,
      uncertainSignal,
      hasCandidateInFrame: bestPhoneScore >= this.cfg.uncertainMinScore,
    };
  }
}
