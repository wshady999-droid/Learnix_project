export type ProctoringModuleId =
  | "phone_detection"
  | "multiple_people_detection"
  | "face_presence_detection"
  | "multiple_voices_detection"
  | "suspicious_behavior"
  | "screen_capture_protection"
  | "clipboard_protection"
  | "tab_fullscreen_monitoring"
  | "media_permissions";

export type ProctoringResponsePolicy = "CRITICAL_PAUSE" | "WARNING" | "TECHNICAL_PAUSE";

export type ProctoringDisplaySeverity = "WARNING" | "CRITICAL";

export type ProctoringEventCategory =
  | "ORDINARY_WARNING"
  | "CRITICAL_VIOLATION"
  | "WARNING_LIMIT_STOP"
  | "TECHNICAL_FAILURE"
  | "SESSION_EXIT_PAUSE";

export type CriticalViolationEventType =
  | "PHONE_DETECTED"
  | "MULTIPLE_PEOPLE_DETECTED"
  | "FACE_NOT_DETECTED"
  | "MULTIPLE_VOICES_DETECTED";

export type WarningLimitEventType = "WARNING_LIMIT_REACHED";

export type WarningViolationEventType =
  | "SUSPICIOUS_BEHAVIOR"
  | "COPY_ATTEMPT"
  | "PASTE_ATTEMPT"
  | "CUT_ATTEMPT"
  | "TAB_SWITCH"
  | "WINDOW_BLUR"
  | "FULLSCREEN_EXIT"
  | "SCREEN_CAPTURE_ATTEMPT"
  | "PRINT_ATTEMPT";

export type TechnicalProctoringEventType =
  | "CAMERA_PERMISSION_REVOKED"
  | "CAMERA_DISCONNECTED"
  | "CAMERA_STREAM_INTERRUPTED"
  | "MICROPHONE_PERMISSION_REVOKED"
  | "MICROPHONE_DISCONNECTED";

export type LifecyclePauseEventType =
  | "PAGE_EXIT"
  | "NAVIGATION_EXIT"
  | "BROWSER_BACK_NAVIGATION"
  | "SESSION_INTERRUPTED";

export type ProctoringEventType =
  | CriticalViolationEventType
  | WarningLimitEventType
  | WarningViolationEventType
  | TechnicalProctoringEventType
  | LifecyclePauseEventType;

export type SuspiciousBehaviorSubtype =
  | "repeated_looking_away"
  | "unusual_head_movement"
  | "repeated_suspicious_movement"
  | "temporary_face_absence"
  | "uncertain_phone_detection"
  | "uncertain_person_detection"
  | "unconfirmed_voice_anomaly";

export interface ProctoringDetectionEvent {
  moduleId: ProctoringModuleId;
  eventType: ProctoringEventType;
  policy: ProctoringResponsePolicy;
  severity: "low" | "medium" | "high" | "critical";
  displaySeverity: ProctoringDisplaySeverity;
  category: ProctoringEventCategory;
  confidence: number | null;
  source: string;
  description: string;
  studentMessage: string;
  occurredAtIso: string;
  subtype?: SuspiciousBehaviorSubtype | string;
  metadata?: Record<string, unknown>;
}

export interface BoundingBox2D {
  x: number;
  y: number;
  width: number;
  height: number;
  score: number;
}

export interface NormalizedFaceObservation {
  bbox: BoundingBox2D;
  /** Estimated horizontal head yaw ratio in [-1, 1]; 0 = centered facing screen */
  yawRatio: number;
  /** Estimated vertical head pitch ratio in [-1, 1]; 0 = level facing screen */
  pitchRatio: number;
  /** Estimated head roll in radians */
  rollRad: number;
  /** Normalized nose tip coordinates [0..1] */
  noseX: number;
  noseY: number;
}

export interface NormalizedPoseObservation {
  bbox: BoundingBox2D;
  /** Normalized torso/shoulder midpoint [0..1] */
  torsoCenterX: number;
  torsoCenterY: number;
  /** Count of visible upper-body/torso landmarks (shoulders, elbows, wrists, hips) */
  visibleUpperBodyLandmarks: number;
}
