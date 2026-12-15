import {
  DEFAULT_PROCTORING_CONFIG,
  SUSPICIOUS_BEHAVIOR_STUDENT_WARNING,
  type ProctoringConfig,
} from "../config";
import type {
  NormalizedFaceObservation,
  ProctoringDetectionEvent,
  SuspiciousBehaviorSubtype,
} from "../types";

export interface ExternalSuspiciousSignal {
  subtype: SuspiciousBehaviorSubtype;
  confidence?: number | null;
  description: string;
  source?: string;
}

/**
 * Module 5: Independent Suspicious Behavior Monitoring Module.
 * Evaluates non-critical anomalies (repeatedly looking away, sustained off-screen gaze,
 * unusual rapid head movements, repeated peripheral movement with gaze shifts, temporary
 * face absences, and uncertain phone/person/voice signals).
 *
 * Policy: WARNING ONLY (never stops the exam directly; increments warning counter only
 * for distinct deduplicated incidents subject to per-subtype and global cooldowns).
 */
export class SuspiciousBehaviorModule {
  private readonly cfg: ProctoringConfig["suspiciousBehavior"];

  private lookingAwaySinceMs: number | null = null;
  private lookingAwayLatched = false;
  private wasLookingAwayPrevFrame = false;
  private glanceTimestampsMs: number[] = [];

  private prevNose: { x: number; y: number; atMs: number } | null = null;
  private rapidHeadTimestampsMs: number[] = [];

  private motionSpikeTimestampsMs: number[] = [];

  private lastWarningAtMs = 0;
  private lastSubtypeWarningAtMs = new Map<SuspiciousBehaviorSubtype, number>();

  constructor(
    config: ProctoringConfig["suspiciousBehavior"] = DEFAULT_PROCTORING_CONFIG.suspiciousBehavior,
  ) {
    this.cfg = config;
  }

  reset(): void {
    this.lookingAwaySinceMs = null;
    this.lookingAwayLatched = false;
    this.wasLookingAwayPrevFrame = false;
    this.glanceTimestampsMs = [];
    this.prevNose = null;
    this.rapidHeadTimestampsMs = [];
    this.motionSpikeTimestampsMs = [];
  }

  /**
   * Evaluates head pose, gaze orientation, frame motion, and any delegated uncertain signals.
   * Note: Raising one or both hands while facing the screen keeps yaw/pitch centered and
   * nose stationary, so hand gestures alone do not trigger suspicious behavior warnings.
   */
  evaluateFrame(params: {
    primaryFace: NormalizedFaceObservation | null;
    frameMotionScore?: number;
    externalSignals?: ReadonlyArray<ExternalSuspiciousSignal>;
    nowMs?: number;
    nowIso?: string;
    modelSource?: string;
  }): ProctoringDetectionEvent | null {
    const nowMs = params.nowMs ?? performance.now();
    const nowIso = params.nowIso ?? new Date().toISOString();
    const source = params.modelSource ?? "mediapipe:face_landmarker";

    // 1. Prioritize explicit uncertain / temporary-absence signals from Modules 1-4
    if (params.externalSignals && params.externalSignals.length > 0) {
      for (const sig of params.externalSignals) {
        const emitted = this.tryEmitWarning({
          subtype: sig.subtype,
          confidence: sig.confidence ?? null,
          description: sig.description,
          source: sig.source ?? source,
          nowMs,
          nowIso,
        });
        if (emitted) return emitted;
      }
    }

    const face = params.primaryFace;
    if (!face) {
      this.prevNose = null;
      this.wasLookingAwayPrevFrame = false;
      return null;
    }

    // 2. Looking away detection (sustained off-screen gaze OR repeated look-away glances)
    const isLookingAway =
      Math.abs(face.yawRatio) > this.cfg.lookingAwayYawThreshold ||
      Math.abs(face.pitchRatio) > this.cfg.lookingAwayPitchThreshold;

    if (isLookingAway) {
      if (!this.wasLookingAwayPrevFrame) {
        this.glanceTimestampsMs.push(nowMs);
      }
      if (this.lookingAwaySinceMs === null) {
        this.lookingAwaySinceMs = nowMs;
      }

      const lookAwayDuration = nowMs - this.lookingAwaySinceMs;
      this.glanceTimestampsMs = this.glanceTimestampsMs.filter(
        (ts) => nowMs - ts <= this.cfg.glanceWindowMs,
      );

      if (!this.lookingAwayLatched && lookAwayDuration >= this.cfg.sustainedLookingAwayMs) {
        const emitted = this.tryEmitWarning({
          subtype: "repeated_looking_away",
          confidence: 0.78,
          description: `Sustained off-screen gaze detected for ${(lookAwayDuration / 1000).toFixed(1)}s (yaw ${face.yawRatio.toFixed(2)}, pitch ${face.pitchRatio.toFixed(2)}).`,
          source,
          nowMs,
          nowIso,
        });
        if (emitted) {
          this.lookingAwayLatched = true;
          this.glanceTimestampsMs = [];
          this.wasLookingAwayPrevFrame = true;
          return emitted;
        }
      }

      if (
        !this.lookingAwayLatched &&
        this.glanceTimestampsMs.length >= this.cfg.repeatedGlanceCount
      ) {
        const count = this.glanceTimestampsMs.length;
        const emitted = this.tryEmitWarning({
          subtype: "repeated_looking_away",
          confidence: 0.74,
          description: `Repeatedly looking away from the screen (${count} off-screen glances within ${(this.cfg.glanceWindowMs / 1000).toFixed(0)}s).`,
          source,
          nowMs,
          nowIso,
        });
        if (emitted) {
          this.glanceTimestampsMs = [];
          this.lookingAwayLatched = true;
          this.wasLookingAwayPrevFrame = true;
          return emitted;
        }
      }
    } else {
      this.lookingAwaySinceMs = null;
      this.lookingAwayLatched = false;
    }
    this.wasLookingAwayPrevFrame = isLookingAway;

    // 3. Unusual rapid head movements
    if (this.prevNose && nowMs - this.prevNose.atMs <= 1_200) {
      const headDelta = Math.hypot(face.noseX - this.prevNose.x, face.noseY - this.prevNose.y);
      if (headDelta >= this.cfg.rapidHeadDeltaThreshold) {
        this.rapidHeadTimestampsMs.push(nowMs);
      }
    }
    this.prevNose = { x: face.noseX, y: face.noseY, atMs: nowMs };

    this.rapidHeadTimestampsMs = this.rapidHeadTimestampsMs.filter(
      (ts) => nowMs - ts <= this.cfg.rapidHeadWindowMs,
    );

    if (this.rapidHeadTimestampsMs.length >= this.cfg.rapidHeadSpikesRequired) {
      const spikes = this.rapidHeadTimestampsMs.length;
      const emitted = this.tryEmitWarning({
        subtype: "unusual_head_movement",
        confidence: 0.72,
        description: `Unusual rapid head movements detected (${spikes} sudden head shifts in ${(this.cfg.rapidHeadWindowMs / 1000).toFixed(0)}s).`,
        source,
        nowMs,
        nowIso,
      });
      if (emitted) {
        this.rapidHeadTimestampsMs = [];
        return emitted;
      }
    }

    // 4. Repeated suspicious movements (high frame motion coupled with off-center head gaze)
    if (
      typeof params.frameMotionScore === "number" &&
      params.frameMotionScore >= this.cfg.frameMotionThreshold &&
      (Math.abs(face.yawRatio) > this.cfg.lookingAwayYawThreshold * 0.7 ||
        Math.abs(face.pitchRatio) > this.cfg.lookingAwayPitchThreshold * 0.7)
    ) {
      this.motionSpikeTimestampsMs.push(nowMs);
    }

    this.motionSpikeTimestampsMs = this.motionSpikeTimestampsMs.filter(
      (ts) => nowMs - ts <= 8_000,
    );

    if (this.motionSpikeTimestampsMs.length >= this.cfg.frameMotionSpikesRequired) {
      this.motionSpikeTimestampsMs = [];
      const emitted = this.tryEmitWarning({
        subtype: "repeated_suspicious_movement",
        confidence: 0.68,
        description:
          "Repeated suspicious off-axis movements detected during active examination monitoring.",
        source,
        nowMs,
        nowIso,
      });
      if (emitted) return emitted;
    }

    return null;
  }

  private tryEmitWarning(params: {
    subtype: SuspiciousBehaviorSubtype;
    confidence: number | null;
    description: string;
    source: string;
    nowMs: number;
    nowIso: string;
  }): ProctoringDetectionEvent | null {
    if (
      this.lastWarningAtMs > 0 &&
      params.nowMs - this.lastWarningAtMs < this.cfg.globalWarningCooldownMs
    ) {
      return null;
    }

    const lastSubtypeAt = this.lastSubtypeWarningAtMs.get(params.subtype) ?? 0;
    if (lastSubtypeAt > 0 && params.nowMs - lastSubtypeAt < this.cfg.perSubtypeCooldownMs) {
      return null;
    }

    this.lastWarningAtMs = params.nowMs;
    this.lastSubtypeWarningAtMs.set(params.subtype, params.nowMs);

    return {
      moduleId: "suspicious_behavior",
      eventType: "SUSPICIOUS_BEHAVIOR",
      policy: "WARNING",
      severity: "medium",
      displaySeverity: "WARNING",
      category: "ORDINARY_WARNING",
      confidence: params.confidence,
      source: params.source,
      description: params.description,
      studentMessage:
        params.subtype === "repeated_looking_away"
          ? "Please keep your attention on the examination screen. Repeated looking away was detected."
          : SUSPICIOUS_BEHAVIOR_STUDENT_WARNING,
      occurredAtIso: params.nowIso,
      subtype: params.subtype,
      metadata: {
        behaviorSubtype: params.subtype,
      },
    };
  }
}

/**
 * Computes average downscaled luminance difference (0..255) on a sparse grid to keep CPU cost negligible.
 */
export function computeSparseFrameMotion(
  currentRgba: Uint8ClampedArray,
  previousLuma: Uint8Array | null,
): { motionScore: number; nextLuma: Uint8Array } {
  const step = 16; // sample 1 out of every 4x4 pixels
  const sampleCount = Math.max(1, Math.floor(currentRgba.length / (4 * step)));
  const nextLuma =
    previousLuma && previousLuma.length === sampleCount
      ? new Uint8Array(sampleCount)
      : new Uint8Array(sampleCount);

  let diffSum = 0;
  let idx = 0;
  for (let p = 0; p + 2 < currentRgba.length && idx < sampleCount; p += 4 * step) {
    const r = currentRgba[p]!;
    const g = currentRgba[p + 1]!;
    const b = currentRgba[p + 2]!;
    const luma = (r * 77 + g * 150 + b * 29) >> 8;
    nextLuma[idx] = luma;
    if (previousLuma && previousLuma.length === sampleCount) {
      diffSum += Math.abs(luma - previousLuma[idx]!);
    }
    idx += 1;
  }

  const motionScore = previousLuma && previousLuma.length === sampleCount ? diffSum / idx : 0;
  return { motionScore, nextLuma };
}
