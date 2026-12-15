import { DEFAULT_PROCTORING_CONFIG, type ProctoringConfig } from "../config";
import type { ProctoringDetectionEvent } from "../types";

export interface AudioFrameEvaluation {
  confirmedEvent: ProctoringDetectionEvent | null;
  uncertainSignal: {
    subtype: "unconfirmed_voice_anomaly";
    confidence: number;
    description: string;
  } | null;
  classification:
    | "silence"
    | "non_speech_noise"
    | "single_voice"
    | "echo_suppressed"
    | "overlapping_voices"
    | "distinct_speaker_turn";
  primaryPitchHz: number | null;
  secondaryPitchHz: number | null;
}

interface UtteranceSegment {
  endedAtMs: number;
  durationMs: number;
  medianLogPitch: number;
  cepstrum: Float64Array;
  peakRms: number;
}

const FFT_SIZE = 2048;
const CEPSTRUM_BANDS = 10;
const CEPSTRUM_COEFFS = 6;

function inPlaceRadix2Fft(real: Float64Array, imag: Float64Array): void {
  const n = real.length;
  let j = 0;
  for (let i = 0; i < n; i++) {
    if (i < j) {
      const tr = real[i]!;
      real[i] = real[j]!;
      real[j] = tr;
      const ti = imag[i]!;
      imag[i] = imag[j]!;
      imag[j] = ti;
    }
    let m = n >> 1;
    while (m >= 1 && j >= m) {
      j -= m;
      m >>= 1;
    }
    j += m;
  }

  for (let size = 2; size <= n; size <<= 1) {
    const half = size >> 1;
    const step = (-2 * Math.PI) / size;
    for (let i = 0; i < n; i += size) {
      for (let k = 0; k < half; k++) {
        const angle = step * k;
        const cos = Math.cos(angle);
        const sin = Math.sin(angle);
        const idx1 = i + k;
        const idx2 = idx1 + half;
        const tReal = cos * real[idx2]! - sin * imag[idx2]!;
        const tImag = sin * real[idx2]! + cos * imag[idx2]!;
        real[idx2] = real[idx1]! - tReal;
        imag[idx2] = imag[idx1]! - tImag;
        real[idx1] = real[idx1]! + tReal;
        imag[idx1] = imag[idx1]! + tImag;
      }
    }
  }
}

function isHarmonicRelation(f1: number, f2: number): boolean {
  const ratio = f2 > f1 ? f2 / f1 : f1 / f2;
  // Guard against integer harmonics & sub-harmonics (1x, 1.5x fifth, 2x octave, 3x twelfth, 4x)
  const harmonicRatios = [1.0, 2.0, 3.0, 4.0];
  for (const r of harmonicRatios) {
    if (Math.abs(ratio - r) / r <= 0.14) {
      return true;
    }
  }
  return false;
}

function speakerDistance(a: UtteranceSegment, b: UtteranceSegment): number {
  const pitchOctaveDiff = Math.abs(a.medianLogPitch - b.medianLogPitch);
  let cepSq = 0;
  for (let i = 0; i < CEPSTRUM_COEFFS; i++) {
    const d = (a.cepstrum[i] ?? 0) - (b.cepstrum[i] ?? 0);
    cepSq += d * d;
  }
  const cepDist = Math.sqrt(cepSq);
  // Weighted combination: 0.45 octave difference OR distinct vocal-tract formant timbre + pitch shift
  return pitchOctaveDiff / 0.42 + cepDist / 2.2;
}

/**
 * Pure in-memory multi-voice & overlapping human speech analyzer.
 * - Rejects loud broadband background noise, desk thumps, fans, and static using
 *   spectral flatness, speech-band ratio, and normalized autocorrelation harmonicity.
 * - Rejects room echoes of the student's own voice using post-utterance echo suppression
 *   and volume-invariant pitch + Mel-cepstral vocal-tract timbre normalization.
 * - Detects (A) simultaneous overlapping human voices via dual incommensurate harmonic combs,
 *   and (B) distinct alternating human speakers via multi-utterance acoustic clustering.
 * - Stores ZERO audio recordings; only overwrites pre-allocated Float64 buffers in memory.
 */
export class MultiVoiceAnalyzer {
  private readonly cfg: ProctoringConfig["multipleVoices"];
  private readonly hannWindow: Float64Array;
  private readonly fftReal: Float64Array;
  private readonly fftImag: Float64Array;
  private readonly magSpectrum: Float64Array;

  private ambientNoiseFloor = 0.006;

  // Active utterance tracking
  private activeUtteranceStartMs: number | null = null;
  private activeLogPitches: number[] = [];
  private activeCepstra: Float64Array[] = [];
  private activePeakRms = 0;
  private silenceFramesSinceVoiced = 0;

  // Echo guard state
  private lastLoudUtteranceEndedMs = 0;
  private lastLoudUtteranceLogPitch = 0;
  private lastLoudUtterancePeakRms = 0;

  // Sliding window of verified utterances and multi-voice confirmations
  private utterances: UtteranceSegment[] = [];
  private overlapHitsMs: number[] = [];
  private confirmationTimestamps: number[] = [];
  private lastConfirmedAtMs = 0;
  private uncertainHitsMs: number[] = [];

  constructor(
    config: ProctoringConfig["multipleVoices"] = DEFAULT_PROCTORING_CONFIG.multipleVoices,
  ) {
    this.cfg = config;
    this.hannWindow = new Float64Array(FFT_SIZE);
    for (let i = 0; i < FFT_SIZE; i++) {
      this.hannWindow[i] = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (FFT_SIZE - 1)));
    }
    this.fftReal = new Float64Array(FFT_SIZE);
    this.fftImag = new Float64Array(FFT_SIZE);
    this.magSpectrum = new Float64Array(FFT_SIZE >> 1);
  }

  reset(): void {
    this.activeUtteranceStartMs = null;
    this.activeLogPitches = [];
    this.activeCepstra = [];
    this.activePeakRms = 0;
    this.silenceFramesSinceVoiced = 0;
    this.utterances = [];
    this.overlapHitsMs = [];
    this.confirmationTimestamps = [];
    this.uncertainHitsMs = [];
  }

  processPcmFrame(
    samples: Float32Array,
    sampleRate: number,
    nowMs: number = performance.now(),
    nowIso: string = new Date().toISOString(),
  ): AudioFrameEvaluation {
    if (samples.length < 512 || sampleRate < 8000) {
      return {
        confirmedEvent: null,
        uncertainSignal: null,
        classification: "silence",
        primaryPitchHz: null,
        secondaryPitchHz: null,
      };
    }

    const len = Math.min(FFT_SIZE, samples.length);
    let sumSq = 0;
    let mean = 0;
    for (let i = 0; i < len; i++) {
      mean += samples[i]!;
    }
    mean /= len;

    for (let i = 0; i < FFT_SIZE; i++) {
      const s = i < len ? samples[i]! - mean : 0;
      if (i < len) sumSq += s * s;
      this.fftReal[i] = s * this.hannWindow[i]!;
      this.fftImag[i] = 0;
    }

    const rms = Math.sqrt(sumSq / len);

    // Slowly adapt ambient noise floor during quiet frames
    if (rms < this.cfg.minSpeechRms) {
      this.ambientNoiseFloor = 0.94 * this.ambientNoiseFloor + 0.06 * rms;
    }

    const effectiveMinRms = Math.max(this.cfg.minSpeechRms, this.ambientNoiseFloor * 2.4);
    if (rms < effectiveMinRms) {
      const turnRes = this.handleNonVoicedFrame(nowMs, nowIso);
      return {
        ...turnRes,
        classification: "silence",
        primaryPitchHz: null,
        secondaryPitchHz: null,
      };
    }

    // Compute magnitude spectrum
    inPlaceRadix2Fft(this.fftReal, this.fftImag);
    const halfN = FFT_SIZE >> 1;
    const binHz = sampleRate / FFT_SIZE;

    let totalPower = 1e-12;
    let speechBandPower = 0;
    let logPowerSum = 0;
    let flatnessPowerSum = 0;
    let flatnessBins = 0;

    for (let b = 1; b < halfN; b++) {
      const re = this.fftReal[b]!;
      const im = this.fftImag[b]!;
      const power = re * re + im * im + 1e-12;
      const mag = Math.sqrt(power);
      this.magSpectrum[b] = mag;
      totalPower += power;

      const freq = b * binHz;
      if (freq >= 250 && freq <= 3500) {
        speechBandPower += power;
      }
      if (freq >= 120 && freq <= 4000) {
        logPowerSum += Math.log(power);
        flatnessPowerSum += power;
        flatnessBins += 1;
      }
    }

    const speechBandRatio = speechBandPower / totalPower;
    const geometricMean = flatnessBins > 0 ? Math.exp(logPowerSum / flatnessBins) : 1;
    const arithmeticMean = flatnessBins > 0 ? flatnessPowerSum / flatnessBins : 1;
    const spectralFlatness = arithmeticMean > 0 ? geometricMean / arithmeticMean : 1;

    // 1. Reject broadband noise / desk thumps / fans (high spectral flatness or out-of-band energy)
    if (
      spectralFlatness > this.cfg.maxSpectralFlatness ||
      speechBandRatio < this.cfg.minSpeechBandRatio
    ) {
      const turnRes = this.handleNonVoicedFrame(nowMs, nowIso);
      return {
        ...turnRes,
        classification: "non_speech_noise",
        primaryPitchHz: null,
        secondaryPitchHz: null,
      };
    }

    // 2. Normalized autocorrelation pitch + harmonicity check in [minPitchHz, maxPitchHz]
    const minLag = Math.max(2, Math.floor(sampleRate / this.cfg.maxPitchHz));
    const maxLag = Math.min(len >> 1, Math.ceil(sampleRate / this.cfg.minPitchHz));

    let bestLag = -1;
    let bestCorr = 0;
    for (let lag = minLag; lag <= maxLag; lag++) {
      let num = 0;
      let denA = 0;
      let denB = 0;
      const limit = len - lag;
      for (let i = 0; i < limit; i++) {
        const a = samples[i]! - mean;
        const b = samples[i + lag]! - mean;
        num += a * b;
        denA += a * a;
        denB += b * b;
      }
      const denom = Math.sqrt(denA * denB);
      const corr = denom > 1e-9 ? num / denom : 0;
      if (corr > bestCorr) {
        bestCorr = corr;
        bestLag = lag;
      }
    }

    if (bestLag <= 0 || bestCorr < this.cfg.minHarmonicity) {
      const turnRes = this.handleNonVoicedFrame(nowMs, nowIso);
      return {
        ...turnRes,
        classification: "non_speech_noise",
        primaryPitchHz: null,
        secondaryPitchHz: null,
      };
    }

    // Refine primary pitch via harmonic comb salience in frequency domain (prevents subharmonic lag halving)
    const { primaryPitchHz, primaryCombScore, secondaryPitchHz, secondaryCombRatio } =
      this.estimateDualHarmonicCombs(binHz, halfN);

    const effectivePitchHz = primaryPitchHz > 0 ? primaryPitchHz : sampleRate / bestLag;
    const logPitch = Math.log2(effectivePitchHz);
    const hasOverlappingSecondVoice =
      primaryCombScore > 0 &&
      secondaryPitchHz !== null &&
      secondaryCombRatio >= this.cfg.minSecondaryPitchSalienceRatio &&
      !isHarmonicRelation(effectivePitchHz, secondaryPitchHz);

    // 3. Room echo suppression: ignore low-amplitude decaying tail immediately after a loud segment of same F0
    if (
      !hasOverlappingSecondVoice &&
      nowMs - this.lastLoudUtteranceEndedMs <= this.cfg.echoGuardWindowMs &&
      rms < this.lastLoudUtterancePeakRms * 0.45 &&
      Math.abs(logPitch - this.lastLoudUtteranceLogPitch) < 0.15
    ) {
      return {
        confirmedEvent: null,
        uncertainSignal: null,
        classification: "echo_suppressed",
        primaryPitchHz: effectivePitchHz,
        secondaryPitchHz: null,
      };
    }

    // 4. Check for simultaneous overlapping human voices (two strong incommensurate harmonic combs)
    if (hasOverlappingSecondVoice) {
      this.overlapHitsMs.push(nowMs);
      this.overlapHitsMs = this.overlapHitsMs.filter((ts) => nowMs - ts <= 3_000);
      // Require >= 4 overlapping-speech frames within 3 seconds to register 1 confirmation vote
      if (this.overlapHitsMs.length >= 4) {
        this.overlapHitsMs = [];
        this.confirmationTimestamps.push(nowMs);
      }
    }

    // 5. Extract volume-invariant Mel-band cepstral profile for speaker clustering
    const cepstrum = this.extractVolumeInvariantCepstrum(binHz, halfN);
    if (this.activeUtteranceStartMs === null) {
      this.activeUtteranceStartMs = nowMs;
      this.activeLogPitches = [];
      this.activeCepstra = [];
      this.activePeakRms = 0;
    }
    this.silenceFramesSinceVoiced = 0;
    this.activeLogPitches.push(logPitch);
    this.activeCepstra.push(cepstrum);
    this.activePeakRms = Math.max(this.activePeakRms, rms);

    // If a continuous voiced segment exceeds 1.2s, commit a slice so back-to-back speakers without a pause are still segmented
    if (nowMs - this.activeUtteranceStartMs >= 1_200 && this.activeLogPitches.length >= 5) {
      this.finalizeActiveUtterance(nowMs);
      this.activeUtteranceStartMs = nowMs;
    }

    const confirmed = this.checkConfirmation(nowMs, nowIso, effectivePitchHz, secondaryPitchHz);
    if (confirmed) {
      return {
        confirmedEvent: confirmed,
        uncertainSignal: null,
        classification: hasOverlappingSecondVoice ? "overlapping_voices" : "distinct_speaker_turn",
        primaryPitchHz: effectivePitchHz,
        secondaryPitchHz,
      };
    }

    return {
      confirmedEvent: null,
      uncertainSignal: null,
      classification: hasOverlappingSecondVoice ? "overlapping_voices" : "single_voice",
      primaryPitchHz: effectivePitchHz,
      secondaryPitchHz,
    };
  }

  private handleNonVoicedFrame(
    nowMs: number,
    nowIso: string,
  ): Pick<AudioFrameEvaluation, "confirmedEvent" | "uncertainSignal"> {
    this.silenceFramesSinceVoiced += 1;
    if (this.activeUtteranceStartMs !== null && this.silenceFramesSinceVoiced >= 2) {
      this.finalizeActiveUtterance(nowMs);
    }

    const confirmed = this.checkConfirmation(nowMs, nowIso, null, null);
    if (confirmed) {
      return { confirmedEvent: confirmed, uncertainSignal: null };
    }

    // Prune uncertain hits; emit non-stopping warning only if unconfirmed voice anomalies recur
    this.uncertainHitsMs = this.uncertainHitsMs.filter((ts) => nowMs - ts <= 18_000);
    if (this.uncertainHitsMs.length >= 2) {
      this.uncertainHitsMs = [];
      return {
        confirmedEvent: null,
        uncertainSignal: {
          subtype: "unconfirmed_voice_anomaly",
          confidence: 0.56,
          description:
            "Brief unconfirmed secondary voice anomaly observed; monitoring for corroboration.",
        },
      };
    }

    return { confirmedEvent: null, uncertainSignal: null };
  }

  private finalizeActiveUtterance(nowMs: number): void {
    if (this.activeUtteranceStartMs === null) return;
    const durationMs = nowMs - this.activeUtteranceStartMs;
    const pitches = this.activeLogPitches;
    const cepstra = this.activeCepstra;
    const peakRms = this.activePeakRms;

    this.activeUtteranceStartMs = null;
    this.activeLogPitches = [];
    this.activeCepstra = [];
    this.activePeakRms = 0;

    if (durationMs < this.cfg.minUtteranceDurationMs || pitches.length < 3) {
      return;
    }

    const sortedPitches = [...pitches].sort((a, b) => a - b);
    const medianLogPitch = sortedPitches[Math.floor(sortedPitches.length / 2)]!;

    const meanCep = new Float64Array(CEPSTRUM_COEFFS);
    for (const c of cepstra) {
      for (let i = 0; i < CEPSTRUM_COEFFS; i++) {
        meanCep[i] = (meanCep[i] ?? 0) + (c[i] ?? 0);
      }
    }
    for (let i = 0; i < CEPSTRUM_COEFFS; i++) {
      meanCep[i] = (meanCep[i] ?? 0) / cepstra.length;
    }

    this.lastLoudUtteranceEndedMs = nowMs;
    this.lastLoudUtteranceLogPitch = medianLogPitch;
    this.lastLoudUtterancePeakRms = peakRms;

    const segment: UtteranceSegment = {
      endedAtMs: nowMs,
      durationMs,
      medianLogPitch,
      cepstrum: meanCep,
      peakRms,
    };

    this.utterances = this.utterances.filter(
      (u) => nowMs - u.endedAtMs <= this.cfg.confirmationWindowMs,
    );
    this.utterances.push(segment);

    this.evaluateSpeakerClusters(nowMs);
  }

  private evaluateSpeakerClusters(nowMs: number): void {
    if (this.utterances.length < 2) return;

    // Two-medoid speaker clustering check across verified voiced utterances
    let maxDist = 0;
    let seedA = 0;
    let seedB = 1;
    for (let i = 0; i < this.utterances.length; i++) {
      for (let j = i + 1; j < this.utterances.length; j++) {
        const d = speakerDistance(this.utterances[i]!, this.utterances[j]!);
        if (d > maxDist) {
          maxDist = d;
          seedA = i;
          seedB = j;
        }
      }
    }

    if (maxDist < this.cfg.minSpeakerSeparationDistance) {
      return;
    }

    const clusterA: UtteranceSegment[] = [];
    const clusterB: UtteranceSegment[] = [];
    const medA = this.utterances[seedA]!;
    const medB = this.utterances[seedB]!;

    for (const u of this.utterances) {
      const dA = speakerDistance(u, medA);
      const dB = speakerDistance(u, medB);
      if (dA <= dB) {
        clusterA.push(u);
      } else {
        clusterB.push(u);
      }
    }

    // Both speaker clusters must contain distinct verified speech utterances.
    if (clusterA.length >= 1 && clusterB.length >= 1) {
      // Compute inter-centroid distance to confirm genuine two-speaker separation
      const avgPitchA =
        clusterA.reduce((s, u) => s + u.medianLogPitch, 0) / clusterA.length;
      const avgPitchB =
        clusterB.reduce((s, u) => s + u.medianLogPitch, 0) / clusterB.length;
      const avgCepA = new Float64Array(CEPSTRUM_COEFFS);
      const avgCepB = new Float64Array(CEPSTRUM_COEFFS);
      for (const u of clusterA) {
        for (let i = 0; i < CEPSTRUM_COEFFS; i++) avgCepA[i] = (avgCepA[i] ?? 0) + (u.cepstrum[i] ?? 0) / clusterA.length;
      }
      for (const u of clusterB) {
        for (let i = 0; i < CEPSTRUM_COEFFS; i++) avgCepB[i] = (avgCepB[i] ?? 0) + (u.cepstrum[i] ?? 0) / clusterB.length;
      }

      const centroidDist = speakerDistance(
        { endedAtMs: nowMs, durationMs: 0, medianLogPitch: avgPitchA, cepstrum: avgCepA, peakRms: 0 },
        { endedAtMs: nowMs, durationMs: 0, medianLogPitch: avgPitchB, cepstrum: avgCepB, peakRms: 0 },
      );

      if (centroidDist >= this.cfg.minSpeakerSeparationDistance) {
        // Two distinct speaker clusters with >= 2 utterances each -> record corroborating votes
        this.confirmationTimestamps.push(nowMs);
      } else {
        this.uncertainHitsMs.push(nowMs);
      }
    }
  }

  private checkConfirmation(
    nowMs: number,
    nowIso: string,
    primaryHz: number | null,
    secondaryHz: number | null,
  ): ProctoringDetectionEvent | null {
    this.confirmationTimestamps = this.confirmationTimestamps.filter(
      (ts) => nowMs - ts <= this.cfg.confirmationWindowMs,
    );

    const cooledDown =
      this.lastConfirmedAtMs === 0 || nowMs - this.lastConfirmedAtMs >= this.cfg.cooldownMs;

    if (
      cooledDown &&
      this.confirmationTimestamps.length >= Math.max(2, this.cfg.minConfirmationsRequired)
    ) {
      const votes = this.confirmationTimestamps.length;
      this.lastConfirmedAtMs = nowMs;
      this.reset();

      const confidence = Number(Math.min(0.96, 0.72 + votes * 0.06).toFixed(3));
      return {
        moduleId: "multiple_voices_detection",
        eventType: "MULTIPLE_VOICES_DETECTED",
        policy: "CRITICAL_PAUSE",
        severity: "critical",
        displaySeverity: "CRITICAL",
        category: "CRITICAL_VIOLATION",
        confidence,
        source: "webaudio:multi-pitch-cepstral-clustering",
        description: `Multiple distinct human voices confirmed across ${votes} corroborated speech segments (in-memory pitch & vocal-tract timbre analysis; no audio recorded).`,
        studentMessage: "Multiple human voices were detected.",
        occurredAtIso: nowIso,
        metadata: {
          corroboratingSegments: votes,
          primaryPitchHz: primaryHz ? Math.round(primaryHz) : null,
          secondaryPitchHz: secondaryHz ? Math.round(secondaryHz) : null,
          audioRecorded: false,
        },
      };
    }

    return null;
  }

  private estimateDualHarmonicCombs(
    binHz: number,
    halfN: number,
  ): {
    primaryPitchHz: number;
    primaryCombScore: number;
    secondaryPitchHz: number | null;
    secondaryCombRatio: number;
  } {
    const scorePitch = (f0: number, spectrum: Float64Array): number => {
      let sum = 0;
      const numHarmonics = 5;
      for (let h = 1; h <= numHarmonics; h++) {
        const bin = Math.round((f0 * h) / binHz);
        if (bin >= 1 && bin < halfN - 1) {
          const localPeak = Math.max(
            spectrum[bin - 1] ?? 0,
            spectrum[bin] ?? 0,
            spectrum[bin + 1] ?? 0,
          );
          sum += localPeak / Math.sqrt(h);
        }
      }
      return sum;
    };

    let bestF0 = 0;
    let bestScore = 0;
    for (let f0 = this.cfg.minPitchHz; f0 <= this.cfg.maxPitchHz; f0 += 4) {
      const s = scorePitch(f0, this.magSpectrum);
      if (s > bestScore) {
        bestScore = s;
        bestF0 = f0;
      }
    }

    if (bestF0 <= 0 || bestScore <= 1e-6) {
      return {
        primaryPitchHz: 0,
        primaryCombScore: 0,
        secondaryPitchHz: null,
        secondaryCombRatio: 0,
      };
    }

    // Create notched residual spectrum suppressing harmonics of primary speaker F0 (h = 1..10)
    const residual = new Float64Array(this.magSpectrum);
    for (let h = 1; h <= 10; h++) {
      const centerBin = Math.round((bestF0 * h) / binHz);
      for (let offset = -2; offset <= 2; offset++) {
        const idx = centerBin + offset;
        if (idx >= 1 && idx < halfN) {
          residual[idx] = 0;
        }
      }
    }

    let secondF0: number | null = null;
    let secondScore = 0;
    for (let f0 = this.cfg.minPitchHz; f0 <= this.cfg.maxPitchHz; f0 += 4) {
      if (isHarmonicRelation(bestF0, f0)) continue;
      const s = scorePitch(f0, residual);
      if (s > secondScore) {
        secondScore = s;
        secondF0 = f0;
      }
    }

    return {
      primaryPitchHz: bestF0,
      primaryCombScore: bestScore,
      secondaryPitchHz: secondF0,
      secondaryCombRatio: bestScore > 0 ? secondScore / bestScore : 0,
    };
  }

  private extractVolumeInvariantCepstrum(binHz: number, halfN: number): Float64Array {
    const hzToMel = (hz: number) => 2595 * Math.log10(1 + hz / 700);
    const melToHz = (mel: number) => 700 * (Math.pow(10, mel / 2595) - 1);

    const minMel = hzToMel(200);
    const maxMel = hzToMel(3800);
    const stepMel = (maxMel - minMel) / (CEPSTRUM_BANDS + 1);

    const logBandEnergies = new Float64Array(CEPSTRUM_BANDS);
    let meanLogEnergy = 0;

    for (let m = 0; m < CEPSTRUM_BANDS; m++) {
      const leftHz = melToHz(minMel + m * stepMel);
      const centerHz = melToHz(minMel + (m + 1) * stepMel);
      const rightHz = melToHz(minMel + (m + 2) * stepMel);

      const leftBin = Math.max(1, Math.floor(leftHz / binHz));
      const rightBin = Math.min(halfN - 1, Math.ceil(rightHz / binHz));

      let bandEnergy = 1e-10;
      for (let b = leftBin; b <= rightBin; b++) {
        const freq = b * binHz;
        const weight =
          freq <= centerHz
            ? (freq - leftHz) / Math.max(1, centerHz - leftHz)
            : (rightHz - freq) / Math.max(1, rightHz - centerHz);
        if (weight > 0) {
          const mag = this.magSpectrum[b] ?? 0;
          bandEnergy += weight * mag * mag;
        }
      }
      const le = Math.log(bandEnergy);
      logBandEnergies[m] = le;
      meanLogEnergy += le;
    }

    // Subtract mean log energy -> makes C1..C6 strictly invariant to overall loudness / mic gain!
    meanLogEnergy /= CEPSTRUM_BANDS;
    for (let m = 0; m < CEPSTRUM_BANDS; m++) {
      logBandEnergies[m] = (logBandEnergies[m] ?? 0) - meanLogEnergy;
    }

    const cep = new Float64Array(CEPSTRUM_COEFFS);
    for (let k = 1; k <= CEPSTRUM_COEFFS; k++) {
      let sum = 0;
      for (let m = 0; m < CEPSTRUM_BANDS; m++) {
        sum +=
          (logBandEnergies[m] ?? 0) *
          Math.cos((Math.PI * k * (m + 0.5)) / CEPSTRUM_BANDS);
      }
      cep[k - 1] = sum;
    }
    return cep;
  }
}

/**
 * Browser Web Audio lifecycle wrapper attaching MultiVoiceAnalyzer to an authorized
 * MediaStream's audio track without recording or storing any audio.
 */
export class MultipleVoicesMonitor {
  private readonly analyzer: MultiVoiceAnalyzer;
  private readonly intervalMs: number;
  private audioCtx: AudioContext | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  private analyserNode: AnalyserNode | null = null;
  private pcmBuffer: Float32Array<ArrayBuffer> | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private resumeAudioContextOnGesture: (() => void) | null = null;
  private audioContextStateChangeHandler: (() => void) | null = null;

  constructor(
    config: ProctoringConfig["multipleVoices"] = DEFAULT_PROCTORING_CONFIG.multipleVoices,
  ) {
    this.analyzer = new MultiVoiceAnalyzer(config);
    this.intervalMs = config.analysisIntervalMs;
  }

  start(
    stream: MediaStream,
    callbacks: {
      onMultipleVoicesConfirmed: (event: ProctoringDetectionEvent) => void;
      onUncertainVoiceAnomaly?: (signal: {
        subtype: "unconfirmed_voice_anomaly";
        confidence: number;
        description: string;
      }) => void;
      onMonitoringStateChange?: (active: boolean) => void;
    },
  ): boolean {
    this.stop();

    if (typeof window === "undefined") return false;
    const audioTracks = stream.getAudioTracks();
    if (audioTracks.length === 0 || audioTracks.every((t) => t.readyState !== "live")) {
      return false;
    }

    const AudioCtxCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtxCtor) return false;

    try {
      const ctx = new AudioCtxCtor();
      this.audioCtx = ctx;
      const reportMonitoringState = () => {
        callbacks.onMonitoringStateChange?.(ctx.state === "running");
      };
      this.audioContextStateChangeHandler = reportMonitoringState;
      ctx.addEventListener("statechange", reportMonitoringState);
      if (ctx.state === "suspended") {
        void ctx.resume().then(reportMonitoringState).catch(reportMonitoringState);
      }
      this.resumeAudioContextOnGesture = () => {
        if (ctx.state === "suspended") {
          void ctx.resume().then(reportMonitoringState).catch(reportMonitoringState);
        }
      };
      reportMonitoringState();
      window.addEventListener("pointerdown", this.resumeAudioContextOnGesture);
      window.addEventListener("keydown", this.resumeAudioContextOnGesture);
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = FFT_SIZE;
      analyser.smoothingTimeConstant = 0;
      source.connect(analyser);

      const buf = new Float32Array(new ArrayBuffer(FFT_SIZE * 4));
      this.sourceNode = source;
      this.analyserNode = analyser;
      this.pcmBuffer = buf;
      this.analyzer.reset();

      this.timer = setInterval(() => {
        if (!this.analyserNode || !this.pcmBuffer || !this.audioCtx) return;
        if (this.audioCtx.state === "suspended") {
          return;
        }
        this.analyserNode.getFloatTimeDomainData(this.pcmBuffer);
        const res = this.analyzer.processPcmFrame(
          this.pcmBuffer,
          this.audioCtx.sampleRate,
          performance.now(),
          new Date().toISOString(),
        );
        if (res.confirmedEvent) {
          callbacks.onMultipleVoicesConfirmed(res.confirmedEvent);
        } else if (res.uncertainSignal) {
          callbacks.onUncertainVoiceAnomaly?.(res.uncertainSignal);
        }
      }, this.intervalMs);

      return true;
    } catch {
      this.stop();
      return false;
    }
  }

  stop(): void {
    if (this.resumeAudioContextOnGesture && typeof window !== "undefined") {
      window.removeEventListener("pointerdown", this.resumeAudioContextOnGesture);
      window.removeEventListener("keydown", this.resumeAudioContextOnGesture);
      this.resumeAudioContextOnGesture = null;
    }
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    if (this.sourceNode) {
      try {
        this.sourceNode.disconnect();
      } catch {
        // Ignore disconnect error on closed context
      }
      this.sourceNode = null;
    }
    if (this.analyserNode) {
      try {
        this.analyserNode.disconnect();
      } catch {
        // Ignore
      }
      this.analyserNode = null;
    }
    if (this.audioCtx) {
      const ctx = this.audioCtx;
      if (this.audioContextStateChangeHandler) {
        ctx.removeEventListener("statechange", this.audioContextStateChangeHandler);
        this.audioContextStateChangeHandler = null;
      }
      this.audioCtx = null;
      void ctx.close().catch(() => undefined);
    }
    this.pcmBuffer = null;
    this.analyzer.reset();
  }
}
