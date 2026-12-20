import type {
  ProctoringDisplaySeverity,
  ProctoringEventCategory,
  ProctoringResponsePolicy,
} from "./types";

export const SUSPICIOUS_BEHAVIOR_STUDENT_WARNING =
  "Please maintain proper exam conditions and follow the examination rules. Suspicious behavior has been detected.";

export const BROWSER_SCREEN_PROTECTION_LIMITATION_NOTICE =
  "Browser Protection Notice: Copying, pasting, printing, tab switches, fullscreen exits, and supported capture shortcuts are actively monitored and restricted. Standard web browsers cannot block all operating-system screenshot shortcuts, external cameras, or OS-level screen recording software, and Learnix never terminates an exam on an unverified screenshot assumption.";

export const DEFAULT_MAX_WARNINGS = 5;

export interface ProctoringConfig {
  /** Default maximum distinct warnings before locking/pausing the exam with WARNING_LIMIT_REACHED */
  maxWarnings: number;
  /** Whether microphone multiple-human-voice detection is required for the session */
  voiceMonitoringEnabled: boolean;
  /** Visual inference loop interval in milliseconds (~5 FPS keeps CPU low on mobile & low-end laptops) */
  visualInferenceIntervalMs: number;
  /** Fast confirmation re-sample interval when a candidate phone/person frame is observed */
  fastConfirmationIntervalMs: number;
  /** Downscaled canvas dimensions used for visual object/face inference */
  captureWidth: number;
  captureHeight: number;

  phone: {
    minModelScore: number;
    /** Score range [uncertainMinScore, confirmThreshold) routes to Suspicious Behavior warning */
    uncertainMinScore: number;
    /** Minimum score required per frame for consecutive-frame phone confirmation */
    confirmThreshold: number;
    /** High-confidence threshold requiring minHighConfidenceConsecutiveFrames (always >= 2, never 1 frame) */
    highConfidenceThreshold: number;
    /** Required consecutive frames at confirmThreshold */
    minConsecutiveFrames: number;
    /** Required consecutive frames at highConfidenceThreshold */
    minHighConfidenceConsecutiveFrames: number;
    maxNumBoxes: number;
    cooldownMs: number;
  };

  multiplePeople: {
    minPersonScore: number;
    uncertainPersonMinScore: number;
    minPersonAreaRatio: number;
    maxOverlapIou: number;
    maxContainmentRatio: number;
    minHorizontalCenterDistanceRatio: number;
    minFaceConfidence: number;
    minFaceSizeRatio: number;
    /** Consecutive frames required to confirm > 1 person */
    minConsecutiveFrames: number;
    cooldownMs: number;
  };

  facePresence: {
    minFaceConfidence: number;
    /** Initial warmup grace after camera stream activates before absence tracking begins */
    startupWarmupMs: number;
    /** Continuous absence duration that triggers a temporary face-absence WARNING (without stopping) */
    temporaryAbsenceWarningMs: number;
    /** Configurable grace period: only if face remains continuously absent past this threshold does exam stop */
    gracePeriodMs: number;
    /** Consecutive visible frames required to clear an active absence timer */
    recoveryConsecutiveFrames: number;
    cooldownMs: number;
  };

  multipleVoices: {
    /** Hop interval for in-memory audio frame analysis */
    analysisIntervalMs: number;
    /** Minimum RMS amplitude above ambient noise floor to consider active acoustic signal */
    minSpeechRms: number;
    /** Human fundamental pitch bounds (Hz) */
    minPitchHz: number;
    maxPitchHz: number;
    /** Minimum normalized autocorrelation peak clarity for voiced human speech (rejects broadband noise) */
    minHarmonicity: number;
    /** Maximum spectral flatness for voiced speech (white/pink/fan noise has flatness > 0.42) */
    maxSpectralFlatness: number;
    /** Minimum speech-band (300-3400Hz) energy ratio */
    minSpeechBandRatio: number;
    /** Secondary harmonic comb ratio relative to primary speaker comb to detect simultaneous overlapping speakers */
    minSecondaryPitchSalienceRatio: number;
    /** Minimum utterance duration (ms) to register a speaker voiceprint segment */
    minUtteranceDurationMs: number;
    /** Echo suppression window (ms) after a loud utterance of similar F0 */
    echoGuardWindowMs: number;
    /** Sliding window (ms) for speaker cluster comparison and multi-voice confirmation */
    confirmationWindowMs: number;
    /** Minimum distinct multi-speaker evidence windows required before confirming MULTIPLE_VOICES_DETECTED */
    minConfirmationsRequired: number;
    /** Minimum speaker separation score combining pitch (octaves) and vocal-tract cepstral timbre distance */
    minSpeakerSeparationDistance: number;
    cooldownMs: number;
  };

  suspiciousBehavior: {
    /** Head yaw threshold (|yawRatio| > threshold = looking sideways away from screen) */
    lookingAwayYawThreshold: number;
    /** Head pitch threshold (|pitchRatio| > threshold = looking far up/down away from screen) */
    lookingAwayPitchThreshold: number;
    /** Continuous duration (ms) looking away before issuing a warning */
    sustainedLookingAwayMs: number;
    /** Number of distinct look-away glances inside glanceWindowMs that triggers a warning */
    repeatedGlanceCount: number;
    glanceWindowMs: number;
    /** Normalized nose displacement per frame considered a rapid head movement spike */
    rapidHeadDeltaThreshold: number;
    rapidHeadSpikesRequired: number;
    rapidHeadWindowMs: number;
    /** Frame-to-frame luminance motion threshold for repeated suspicious peripheral movement */
    frameMotionThreshold: number;
    frameMotionSpikesRequired: number;
    /** Cooldown per suspicious subtype to prevent repeated warnings for the same continuous behavior */
    perSubtypeCooldownMs: number;
    /** Minimum global cooldown between any two warnings */
    globalWarningCooldownMs: number;
  };

  clipboard: {
    cooldownMs: number;
  };

  screenCapture: {
    cooldownMs: number;
  };

  tabFullscreen: {
    /** Cooldown between distinct tab-switch / blur / fullscreen-exit warnings */
    cooldownMs: number;
    /** Continuous focus-restoration dwell time (ms) before a subsequent blur counts as a new incident */
    incidentResetFocusDwellMs: number;
  };
}

export const DEFAULT_PROCTORING_CONFIG: ProctoringConfig = {
  maxWarnings: DEFAULT_MAX_WARNINGS,
  voiceMonitoringEnabled: true,
  visualInferenceIntervalMs: 200,
  fastConfirmationIntervalMs: 120,
  captureWidth: 480,
  captureHeight: 360,

  phone: {
    minModelScore: 0.25,
    uncertainMinScore: 0.35,
    confirmThreshold: 0.48,
    highConfidenceThreshold: 0.68,
    minConsecutiveFrames: 3,
    minHighConfidenceConsecutiveFrames: 2,
    maxNumBoxes: 20,
    cooldownMs: 10_000,
  },

  multiplePeople: {
    minPersonScore: 0.48,
    uncertainPersonMinScore: 0.32,
    minPersonAreaRatio: 0.045,
    maxOverlapIou: 0.42,
    maxContainmentRatio: 0.7,
    minHorizontalCenterDistanceRatio: 0.18,
    minFaceConfidence: 0.55,
    minFaceSizeRatio: 0.03,
    minConsecutiveFrames: 4,
    cooldownMs: 10_000,
  },

  facePresence: {
    minFaceConfidence: 0.48,
    startupWarmupMs: 500,
    temporaryAbsenceWarningMs: 750,
    gracePeriodMs: 2_500,
    recoveryConsecutiveFrames: 2,
    cooldownMs: 12_000,
  },

  multipleVoices: {
    analysisIntervalMs: 120,
    minSpeechRms: 0.018,
    minPitchHz: 85,
    maxPitchHz: 350,
    minHarmonicity: 0.48,
    maxSpectralFlatness: 0.36,
    minSpeechBandRatio: 0.6,
    minSecondaryPitchSalienceRatio: 0.52,
    minUtteranceDurationMs: 400,
    echoGuardWindowMs: 280,
    confirmationWindowMs: 22_000,
    minConfirmationsRequired: 2,
    minSpeakerSeparationDistance: 1.0,
    cooldownMs: 15_000,
  },

  suspiciousBehavior: {
    lookingAwayYawThreshold: 0.29,
    lookingAwayPitchThreshold: 0.36,
    sustainedLookingAwayMs: 1_600,
    repeatedGlanceCount: 2,
    glanceWindowMs: 10_000,
    rapidHeadDeltaThreshold: 0.14,
    rapidHeadSpikesRequired: 4,
    rapidHeadWindowMs: 5_000,
    frameMotionThreshold: 26,
    frameMotionSpikesRequired: 6,
    perSubtypeCooldownMs: 15_000,
    globalWarningCooldownMs: 8_000,
  },

  clipboard: {
    cooldownMs: 6_000,
  },

  screenCapture: {
    cooldownMs: 8_000,
  },

  tabFullscreen: {
    cooldownMs: 10_000,
    incidentResetFocusDwellMs: 1_000,
  },
};

const CRITICAL_VIOLATION_SET = new Set<string>([
  "PHONE_DETECTED",
  "MULTIPLE_PEOPLE_DETECTED",
  "FACE_NOT_DETECTED",
  "MULTIPLE_VOICES_DETECTED",
]);

const TECHNICAL_EVENT_SET = new Set<string>([
  "CAMERA_PERMISSION_REVOKED",
  "CAMERA_DISCONNECTED",
  "CAMERA_STREAM_INTERRUPTED",
  "CAMERA_DISABLED",
  "CAMERA_PERMISSION_DENIED",
  "MICROPHONE_PERMISSION_REVOKED",
  "MICROPHONE_DISCONNECTED",
  "camera_permission_revoked",
  "camera_disconnected",
  "microphone_permission_revoked",
  "microphone_disconnected",
]);

const SESSION_EXIT_EVENT_SET = new Set<string>([
  "PAGE_EXIT",
  "NAVIGATION_EXIT",
  "BROWSER_BACK_NAVIGATION",
  "SESSION_INTERRUPTED",
  "page_exit",
  "navigation_exit",
  "browser_back_navigation",
  "session_interrupted",
]);

const WARNING_EVENT_SET = new Set<string>([
  "SUSPICIOUS_BEHAVIOR",
  "COPY_ATTEMPT",
  "PASTE_ATTEMPT",
  "CUT_ATTEMPT",
  "TAB_SWITCH",
  "WINDOW_BLUR",
  "FULLSCREEN_EXIT",
  "SCREEN_CAPTURE_ATTEMPT",
  "PRINT_ATTEMPT",
  "copy_attempt",
  "paste_attempt",
  "cut_attempt",
  "tab_switch",
  "window_focus_lost",
  "fullscreen_exit",
  "prohibited_shortcut",
  "screenshot_printscreen",
]);

/**
 * Resolves the effective configurable warning limit for an exam.
 * Legacy exams created before the 5-warning upgrade had `max_violations_allowed = 3` by default;
 * unless configured to >= 5 (or explicitly customized via proctoring settings), default is 5.
 */
export function resolveExamMaxWarnings(rawMaxViolationsAllowed?: number | null): number {
  if (
    typeof rawMaxViolationsAllowed !== "number" ||
    !Number.isFinite(rawMaxViolationsAllowed) ||
    rawMaxViolationsAllowed <= 0 ||
    rawMaxViolationsAllowed === 3
  ) {
    return DEFAULT_MAX_WARNINGS;
  }
  return Math.max(1, Math.min(25, Math.floor(rawMaxViolationsAllowed)));
}

export function isCriticalViolationType(eventType: string): boolean {
  return CRITICAL_VIOLATION_SET.has(eventType.toUpperCase());
}

export function isTechnicalFailureType(eventType: string): boolean {
  return TECHNICAL_EVENT_SET.has(eventType) || TECHNICAL_EVENT_SET.has(eventType.toUpperCase());
}

export function isSessionExitPauseType(eventType: string): boolean {
  return (
    SESSION_EXIT_EVENT_SET.has(eventType) || SESSION_EXIT_EVENT_SET.has(eventType.toUpperCase())
  );
}

export function isWarningEventType(eventType: string): boolean {
  return WARNING_EVENT_SET.has(eventType) || WARNING_EVENT_SET.has(eventType.toUpperCase());
}

export function getEventResponsePolicy(eventType: string): ProctoringResponsePolicy {
  const upper = eventType.toUpperCase();
  if (upper === "WARNING_LIMIT_REACHED" || CRITICAL_VIOLATION_SET.has(upper)) {
    return "CRITICAL_PAUSE";
  }
  if (isTechnicalFailureType(eventType) || isSessionExitPauseType(eventType)) {
    return "TECHNICAL_PAUSE";
  }
  return "WARNING";
}

/**
 * Classifies any proctoring record for the teacher dashboard and notifications so instructors
 * clearly distinguish ordinary warnings, confirmed critical violations, 5-warning stops, and
 * technical camera/microphone failures.
 */
export function classifyProctoringEvent(params: {
  violationType: string;
  triggeredPause?: boolean;
  severity?: string | null;
  maxWarnings?: number;
}): {
  category: ProctoringEventCategory;
  categoryLabel: string;
  displaySeverity: ProctoringDisplaySeverity;
  humanLabel: string;
  isTechnical: boolean;
} {
  const raw = params.violationType || "PROCTORING_EVENT";
  const upper = raw.toUpperCase();
  const limit = params.maxWarnings ?? DEFAULT_MAX_WARNINGS;

  if (upper === "WARNING_LIMIT_REACHED") {
    return {
      category: "WARNING_LIMIT_STOP",
      categoryLabel: `Stopped: ${limit} Warnings Reached`,
      displaySeverity: "CRITICAL",
      humanLabel: `Maximum Warning Limit (${limit}) Reached`,
      isTechnical: false,
    };
  }

  if (isTechnicalFailureType(raw)) {
    const labelMap: Record<string, string> = {
      CAMERA_PERMISSION_REVOKED: "Technical: Camera Permission Revoked",
      CAMERA_PERMISSION_DENIED: "Technical: Camera Permission Denied",
      CAMERA_DISCONNECTED: "Technical: Camera Disconnected",
      CAMERA_STREAM_INTERRUPTED: "Technical: Camera Stream Interrupted",
      CAMERA_DISABLED: "Technical: Camera Disabled",
      MICROPHONE_PERMISSION_REVOKED: "Technical: Microphone Permission Revoked",
      MICROPHONE_DISCONNECTED: "Technical: Microphone Disconnected",
    };
    return {
      category: "TECHNICAL_FAILURE",
      categoryLabel: "Technical Failure (Camera / Mic)",
      displaySeverity: "CRITICAL",
      humanLabel: labelMap[upper] ?? "Technical Monitoring Interruption",
      isTechnical: true,
    };
  }

  if (CRITICAL_VIOLATION_SET.has(upper)) {
    const labelMap: Record<string, string> = {
      PHONE_DETECTED: "Mobile Phone Detected",
      MULTIPLE_PEOPLE_DETECTED: "Multiple People Detected",
      FACE_NOT_DETECTED: "Face Absent Beyond Grace Period",
      MULTIPLE_VOICES_DETECTED: "Multiple Human Voices Detected",
    };
    return {
      category: "CRITICAL_VIOLATION",
      categoryLabel: "Confirmed Critical Violation",
      displaySeverity: "CRITICAL",
      humanLabel: labelMap[upper] ?? upper.replace(/_/g, " "),
      isTechnical: false,
    };
  }

  if (isSessionExitPauseType(raw) && params.triggeredPause) {
    const labelMap: Record<string, string> = {
      PAGE_EXIT: "Left or Refreshed Exam Page",
      NAVIGATION_EXIT: "Navigated Away From Exam Page",
      BROWSER_BACK_NAVIGATION: "Browser Back/Forward Navigation",
      SESSION_INTERRUPTED: "Exam Session Disconnected",
    };
    return {
      category: "SESSION_EXIT_PAUSE",
      categoryLabel: "Session Exit / Page Interruption",
      displaySeverity: "CRITICAL",
      humanLabel: labelMap[upper] ?? "Exam Session Interrupted",
      isTechnical: true,
    };
  }

  if (params.triggeredPause) {
    return {
      category: "CRITICAL_VIOLATION",
      categoryLabel: "Paused for Instructor Review",
      displaySeverity: "CRITICAL",
      humanLabel: formatEventTypeTitle(raw),
      isTechnical: false,
    };
  }

  return {
    category: "ORDINARY_WARNING",
    categoryLabel: "Ordinary Warning",
    displaySeverity: "WARNING",
    humanLabel: formatEventTypeTitle(raw),
    isTechnical: false,
  };
}

export function formatEventTypeTitle(eventType: string): string {
  const upper = (eventType || "").toUpperCase();
  switch (upper) {
    case "PHONE_DETECTED":
      return "Mobile Phone Detected";
    case "MULTIPLE_PEOPLE_DETECTED":
      return "Multiple People Detected";
    case "FACE_NOT_DETECTED":
      return "Face Left Camera Frame";
    case "MULTIPLE_VOICES_DETECTED":
      return "Multiple Human Voices Detected";
    case "WARNING_LIMIT_REACHED":
      return "Maximum Warning Limit Reached";
    case "SUSPICIOUS_BEHAVIOR":
      return "Suspicious Behavior Warning";
    case "COPY_ATTEMPT":
      return "Copy Attempt Blocked";
    case "PASTE_ATTEMPT":
      return "Paste Attempt Blocked";
    case "CUT_ATTEMPT":
      return "Cut Attempt Blocked";
    case "TAB_SWITCH":
      return "Browser Tab Switch";
    case "WINDOW_BLUR":
    case "WINDOW_FOCUS_LOST":
      return "Browser Window Lost Focus";
    case "FULLSCREEN_EXIT":
      return "Exited Fullscreen Mode";
    case "SCREEN_CAPTURE_ATTEMPT":
    case "SCREENSHOT_PRINTSCREEN":
      return "Screen Capture Shortcut Detected";
    case "PRINT_ATTEMPT":
    case "PROHIBITED_SHORTCUT":
      return "Print / Save Shortcut Blocked";
    case "CAMERA_PERMISSION_REVOKED":
      return "Technical: Camera Permission Revoked";
    case "CAMERA_DISCONNECTED":
      return "Technical: Camera Disconnected";
    case "CAMERA_STREAM_INTERRUPTED":
      return "Technical: Camera Stream Interrupted";
    case "MICROPHONE_PERMISSION_REVOKED":
      return "Technical: Microphone Permission Revoked";
    case "MICROPHONE_DISCONNECTED":
      return "Technical: Microphone Disconnected";
    case "PAGE_EXIT":
      return "Exam Page Closed or Refreshed";
    case "NAVIGATION_EXIT":
      return "Left Examination Page";
    case "BROWSER_BACK_NAVIGATION":
      return "Browser Back Navigation";
    case "SESSION_INTERRUPTED":
      return "Exam Session Disconnected";
    default:
      return eventType
        .replace(/_/g, " ")
        .toLowerCase()
        .replace(/\b\w/g, (ch) => ch.toUpperCase());
  }
}

/**
 * Produces the exact student-facing pause reason required on the
 * "Examination Paused — Instructor Authorization Required" screen.
 */
export function describeActualStudentPauseReason(
  reason: string | null | undefined,
  maxWarnings: number = DEFAULT_MAX_WARNINGS,
): {
  headlineReason: string;
  isTechnicalIncident: boolean;
} {
  const raw = (reason || "").trim();
  const upper = raw.toUpperCase();

  switch (upper) {
    case "PHONE_DETECTED":
      return {
        headlineReason: "A mobile phone was detected in the camera frame.",
        isTechnicalIncident: false,
      };
    case "MULTIPLE_PEOPLE_DETECTED":
      return {
        headlineReason: "More than one person was detected.",
        isTechnicalIncident: false,
      };
    case "FACE_NOT_DETECTED":
      return {
        headlineReason: "Your face was not visible in the camera frame.",
        isTechnicalIncident: false,
      };
    case "MULTIPLE_VOICES_DETECTED":
      return {
        headlineReason: "Multiple human voices were detected.",
        isTechnicalIncident: false,
      };
    case "WARNING_LIMIT_REACHED":
      return {
        headlineReason: `The maximum warning limit (${maxWarnings}) was reached.`,
        isTechnicalIncident: false,
      };
    case "CAMERA_PERMISSION_REVOKED":
    case "CAMERA_PERMISSION_DENIED":
      return {
        headlineReason:
          "Technical interruption: Camera permission was revoked or blocked during the examination (recorded as a technical failure, not confirmed cheating).",
        isTechnicalIncident: true,
      };
    case "CAMERA_DISCONNECTED":
    case "CAMERA_STREAM_INTERRUPTED":
    case "CAMERA_DISABLED":
      return {
        headlineReason:
          "Technical interruption: Your camera disconnected or stopped streaming during the examination (recorded as a technical failure, not confirmed cheating).",
        isTechnicalIncident: true,
      };
    case "MICROPHONE_PERMISSION_REVOKED":
      return {
        headlineReason:
          "Technical interruption: Microphone permission was revoked while audio monitoring was required (recorded as a technical failure, not confirmed cheating).",
        isTechnicalIncident: true,
      };
    case "MICROPHONE_DISCONNECTED":
      return {
        headlineReason:
          "Technical interruption: Your microphone disconnected during the examination (recorded as a technical failure, not confirmed cheating).",
        isTechnicalIncident: true,
      };
    case "TAB_SWITCH":
      return {
        headlineReason: "Switching browser tabs was detected during the examination.",
        isTechnicalIncident: false,
      };
    case "WINDOW_BLUR":
    case "WINDOW_FOCUS_LOST":
      return {
        headlineReason: "The examination browser window lost focus.",
        isTechnicalIncident: false,
      };
    case "FULLSCREEN_EXIT":
      return {
        headlineReason: "Exiting fullscreen examination mode was detected.",
        isTechnicalIncident: false,
      };
    case "PAGE_EXIT":
      return {
        headlineReason: "The examination page was refreshed or closed while an attempt was active.",
        isTechnicalIncident: true,
      };
    case "NAVIGATION_EXIT":
      return {
        headlineReason: "Leaving the active examination page was detected.",
        isTechnicalIncident: false,
      };
    case "BROWSER_BACK_NAVIGATION":
      return {
        headlineReason: "Browser Back/Forward navigation away from the examination was detected.",
        isTechnicalIncident: false,
      };
    case "SESSION_INTERRUPTED":
      return {
        headlineReason:
          "Technical interruption: Your examination session lost active connection and was safely paused to protect your saved answers.",
        isTechnicalIncident: true,
      };
    default:
      if (raw.length > 0) {
        return {
          headlineReason: `Monitoring event recorded: ${formatEventTypeTitle(raw)}.`,
          isTechnicalIncident: isTechnicalFailureType(raw),
        };
      }
      return {
        headlineReason: "Your examination was paused awaiting instructor authorization.",
        isTechnicalIncident: false,
      };
  }
}
