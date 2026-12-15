"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import { toast } from "sonner";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Award,
  Camera,
  CheckCircle2,
  Clock,
  Lock,
  Mic,
  MessageSquare,
  RefreshCw,
  Save,
  Send,
  ShieldCheck,
  XCircle,
} from "lucide-react";

import { useLocale } from "@/components/i18n/locale-provider";
import {
  preloadExamPhoneDetector,
  type MonitorStatus,
  type PhoneDetectionPayload,
  type ProctoringEngineDiagnostics,
} from "@/components/student/exam-monitor";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/input";
import { getStudentDictionary } from "@/i18n/student-dictionaries";
import {
  getOptionLetter,
  sanitizeQuizOptionText,
  sanitizeQuizQuestionPrompt,
} from "@/lib/quiz-format";
import {
  attachClipboardProtection,
  type ProctoringDetectionEvent,
} from "@/lib/proctoring";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import {
  studentConfirmExamResumeAction,
  studentLogExamViolationAction,
  studentLogPhoneDetectionAction,
  studentSaveExamAnswerAction,
  studentStartExamAttemptAction,
  studentSubmitExamAttemptAction,
} from "@/services/student/actions";
import type { StudentExamRunnerData } from "@/services/student/queries";

const ExamAiMonitor = dynamic(() => import("./exam-monitor"), { ssr: false });

interface StudentExamRunnerClientProps {
  data: StudentExamRunnerData;
}

interface LocalAnswerState {
  selectedOptionId: string | null;
  selectedOptionIds: string[];
  answerText: string;
}

type PreflightCheckState =
  | "waiting"
  | "audio_unavailable"
  | "face_missing"
  | "phone_candidate"
  | "multiple_people"
  | "ready"
  | "unavailable";

type PreflightDiagnosticSnapshot = ProctoringEngineDiagnostics & {
  evaluatedAt: number;
};

function isClearPreflightVision(
  diagnostics: ProctoringEngineDiagnostics,
  requireAudio: boolean,
): boolean {
  return (
    diagnostics.visionFrameEvaluated &&
    diagnostics.objectModelReady &&
    diagnostics.faceEngineMode !== "unavailable" &&
    diagnostics.faceVisible &&
    !diagnostics.phoneCandidateInFrame &&
    !diagnostics.multiplePeopleCandidateInFrame &&
    (!requireAudio || diagnostics.audioMonitorActive)
  );
}

function hasCurrentClearPreflight(
  diagnostics: PreflightDiagnosticSnapshot | null,
  requireAudio: boolean,
  now: number = Date.now(),
): boolean {
  return Boolean(
    diagnostics &&
      now - diagnostics.evaluatedAt <= 1500 &&
      isClearPreflightVision(diagnostics, requireAudio),
  );
}

function formatSecondsToClock(totalSec: number): string {
  const safe = Math.max(0, Math.floor(totalSec));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, "0")}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function describeMediaAccessError(err: unknown, microphoneRequested: boolean): string {
  const devices = microphoneRequested ? "camera or microphone" : "camera";
  if (!(err instanceof Error)) {
    return `The ${devices} could not be started. Please check your device and browser settings.`;
  }
  const name = err.name || "";
  const msg = err.message || "";
  if (name === "NotAllowedError" || /permission|denied/i.test(msg)) {
    return `${microphoneRequested ? "Camera or microphone" : "Camera"} permission was denied. Allow access for this site in your browser's address bar or site settings, then retry.`;
  }
  if (name === "NotFoundError" || /no.*(device|camera|microphone)/i.test(msg)) {
    return `No required ${devices} device was detected. Connect the required device and retry.`;
  }
  if (name === "NotReadableError" || /in use|could not start/i.test(msg)) {
    return `The ${devices} is unavailable or in use by another application. Close other camera or audio apps and retry.`;
  }
  if (name === "OverconstrainedError") {
    return "Your camera does not support the requested video settings. Retry or select a different camera.";
  }
  if (name === "SecurityError") {
    return "Media access is blocked on insecure pages. Use HTTPS (or localhost) to take this exam.";
  }
  return msg || `The ${devices} could not be started. Please check your device and browser settings.`;
}

function isLiveCameraStreamHealthy(
  stream: MediaStream | null,
  video: HTMLVideoElement | null,
  requireVideoFrames: boolean,
): boolean {
  if (!stream || !stream.active) return false;
  const videoTracks = stream.getVideoTracks();
  if (videoTracks.length === 0) return false;
  const allTracksLive = videoTracks.every(
    (track) => track.readyState === "live" && track.enabled && !track.muted,
  );
  if (!allTracksLive) return false;

  if (requireVideoFrames) {
    if (!video) return false;
    if (video.ended || video.readyState < 2 || video.videoWidth <= 0 || video.videoHeight <= 0) {
      return false;
    }
  }

  return true;
}

function isLiveMicrophoneStreamHealthy(stream: MediaStream | null): boolean {
  if (!stream || !stream.active) return false;
  const audioTracks = stream.getAudioTracks();
  return (
    audioTracks.length > 0 &&
    audioTracks.every((track) => track.readyState === "live" && track.enabled)
  );
}

function formatViolationLabel(reason: string | null): string {
  if (!reason) return "proctoring monitoring event";
  switch (reason) {
    case "PHONE_DETECTED":
      return "mobile phone detected on camera";
    case "MULTIPLE_PEOPLE_DETECTED":
      return "multiple people detected on camera";
    case "FACE_NOT_DETECTED":
      return "face absent beyond the allowed grace period";
    case "MULTIPLE_VOICES_DETECTED":
      return "multiple human voices detected";
    case "WARNING_LIMIT_REACHED":
      return "maximum warning limit reached";
    case "SUSPICIOUS_BEHAVIOR":
      return "suspicious behavior warning";
    case "CAMERA_PERMISSION_REVOKED":
      return "camera permission revoked";
    case "CAMERA_DISCONNECTED":
      return "camera disconnected";
    case "CAMERA_STREAM_INTERRUPTED":
      return "camera stream interrupted";
    case "MICROPHONE_PERMISSION_REVOKED":
      return "microphone permission revoked";
    case "MICROPHONE_DISCONNECTED":
      return "microphone disconnected";
    case "FULLSCREEN_EXIT":
      return "fullscreen examination mode exited";
    case "TAB_SWITCH":
      return "browser tab switched";
    case "WINDOW_BLUR":
      return "browser window lost focus";
    case "PAGE_EXIT":
      return "refreshing or closing the examination page";
    case "NAVIGATION_EXIT":
      return "leaving the examination page";
    case "camera_permission_revoked":
      return "camera permission removed during exam";
    case "camera_disconnected":
      return "camera stream interrupted or disconnected";
    case "navigation_exit":
      return "leaving the examination page";
    case "browser_back_navigation":
      return "browser back navigation attempt";
    case "page_exit":
      return "refreshing or closing the examination page";
    case "session_interrupted":
      return "examination session interrupted";
    default:
      return reason.replace(/_/g, " ");
  }
}

export function StudentExamRunnerClient({ data }: StudentExamRunnerClientProps) {
  const router = useRouter();
  const { locale } = useLocale();
  const t = getStudentDictionary(locale);
  const preflightStatusMessages: Record<PreflightCheckState, string> = {
    waiting: t.exams.preflightWaitingMessage,
    audio_unavailable: t.exams.preflightAudioUnavailableMessage,
    face_missing: t.exams.preflightFaceMissingMessage,
    phone_candidate: t.exams.preflightPhoneDetectedMessage,
    multiple_people: t.exams.preflightMultiplePeopleMessage,
    ready: t.exams.preflightReadyMessage,
    unavailable: t.exams.preflightUnavailableMessage,
  };
  const [isPending, startTransition] = useTransition();

  const activeAttempt = data.activeAttempt;

  const [cameraConsent, setCameraConsent] = useState(
    Boolean(activeAttempt?.camera_consent_granted) &&
      (!(data.exam.voice_monitoring_enabled ?? true) ||
        Boolean(activeAttempt?.microphone_consent_granted)),
  );
  const [guardianConsent, setGuardianConsent] = useState(
    Boolean(activeAttempt?.guardian_consent_confirmed),
  );
  const [cameraVerified, setCameraVerified] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isRequestingCamera, setIsRequestingCamera] = useState(false);
  const [monitorStatus, setMonitorStatus] = useState<MonitorStatus>("initializing");
  const [videoReady, setVideoReady] = useState(false);
  const [activeMediaStream, setActiveMediaStream] = useState<MediaStream | null>(null);
  const [preflightCheckState, setPreflightCheckState] =
    useState<PreflightCheckState>("waiting");
  const [preflightReady, setPreflightReady] = useState(false);
  const [audioMonitorActive, setAudioMonitorActive] = useState(false);
  const audioMonitorActiveRef = useRef(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const trackCleanupRef = useRef<(() => void) | null>(null);
  const streamActivatedAtRef = useRef<number>(0);
  const preflightDiagnosticsRef = useRef<PreflightDiagnosticSnapshot | null>(null);

  const initialResumeApproved = Boolean(
    activeAttempt &&
    activeAttempt.status === "in_progress" &&
    activeAttempt.resume_status === "approved",
  );

  const [awaitingCameraReVerify, setAwaitingCameraReVerify] =
    useState<boolean>(initialResumeApproved);
  const [activeExpiresAtIso, setActiveExpiresAtIso] = useState<string>(
    () =>
      activeAttempt?.expires_at ??
      new Date(Date.now() + data.exam.duration_minutes * 60000).toISOString(),
  );

  const [currentIndex, setCurrentIndex] = useState(0);
  const [isSavingAnswer, setIsSavingAnswer] = useState(false);
  const [lastSavedIso, setLastSavedIso] = useState<string | null>(null);
  const [submitDialogOpen, setSubmitDialogOpen] = useState(false);
  const [exitWarningOpen, setExitWarningOpen] = useState(false);
  const [pendingExitHref, setPendingExitHref] = useState<string | null>(null);
  const [violationReportError, setViolationReportError] = useState<string | null>(null);
  const [violationReportStatus, setViolationReportStatus] = useState<
    "pending" | "sent" | "failed" | null
  >(null);

  const [isPaused, setIsPaused] = useState<boolean>(
    Boolean(activeAttempt?.is_paused) || initialResumeApproved,
  );
  const [pausedReason, setPausedReason] = useState<string | null>(
    activeAttempt?.paused_reason ?? null,
  );
  const [pausedAtIso, setPausedAtIso] = useState<string | null>(activeAttempt?.paused_at ?? null);
  const [, setLocalViolationCount] = useState(activeAttempt?.violations_count ?? 0);
  const [remainingSeconds, setRemainingSeconds] = useState<number>(() => {
    if (
      activeAttempt &&
      (activeAttempt.is_paused || activeAttempt.resume_status === "approved") &&
      typeof activeAttempt.remaining_seconds === "number"
    ) {
      return Math.max(0, activeAttempt.remaining_seconds);
    }
    if (activeAttempt) {
      return Math.max(
        0,
        Math.floor((new Date(activeAttempt.expires_at).getTime() - Date.now()) / 1000),
      );
    }
    return data.exam.duration_minutes * 60;
  });

  const autoSubmitTriggeredRef = useRef(false);
  const isSubmittingRef = useRef(false);
  const pauseInFlightRef = useRef(false);
  const exitBeaconSentRef = useRef(false);
  const hadFullscreenRef = useRef(false);
  const cameraLossStrikesRef = useRef(0);
  const isPausedRef = useRef(isPaused);
  const awaitingReVerifyRef = useRef(awaitingCameraReVerify);
  const activeAttemptRef = useRef(activeAttempt);
  const remainingSecondsRef = useRef<number>(remainingSeconds);

  useEffect(() => {
    isPausedRef.current = isPaused;
  }, [isPaused]);
  useEffect(() => {
    awaitingReVerifyRef.current = awaitingCameraReVerify;
  }, [awaitingCameraReVerify]);
  useEffect(() => {
    activeAttemptRef.current = activeAttempt;
  }, [activeAttempt]);
  useEffect(() => {
    remainingSecondsRef.current = remainingSeconds;
  }, [remainingSeconds]);

  const [answersMap, setAnswersMap] = useState<Record<string, LocalAnswerState>>(() => {
    const init: Record<string, LocalAnswerState> = {};
    for (const ans of data.savedAnswers) {
      init[ans.question_id] = {
        selectedOptionId: ans.selected_option_id,
        selectedOptionIds: ans.selected_option_ids ?? [],
        answerText: ans.answer_text ?? "",
      };
    }
    return init;
  });

  const currentQuestion = data.questions[currentIndex] ?? null;
  const answersMapRef = useRef(answersMap);
  const currentQuestionRef = useRef(currentQuestion);
  useEffect(() => {
    answersMapRef.current = answersMap;
  }, [answersMap]);
  useEffect(() => {
    currentQuestionRef.current = currentQuestion;
  }, [currentQuestion]);

  const stopCameraStream = useCallback(() => {
    if (trackCleanupRef.current) {
      trackCleanupRef.current();
      trackCleanupRef.current = null;
    }
    if (mediaStreamRef.current) {
      for (const track of mediaStreamRef.current.getTracks()) {
        track.stop();
      }
      mediaStreamRef.current = null;
    }
    setActiveMediaStream(null);
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
    setVideoReady(false);
    preflightDiagnosticsRef.current = null;
    audioMonitorActiveRef.current = false;
    setAudioMonitorActive(false);
    setPreflightCheckState("waiting");
    setPreflightReady(false);
  }, []);

  const resetPreflightChecks = useCallback(() => {
    preflightDiagnosticsRef.current = null;
    audioMonitorActiveRef.current = false;
    setAudioMonitorActive(false);
    setPreflightCheckState("waiting");
    setPreflightReady(false);
    setMonitorStatus("initializing");
  }, []);

  const handlePreflightDiagnostics = useCallback((diagnostics: ProctoringEngineDiagnostics) => {
    preflightDiagnosticsRef.current = { ...diagnostics, evaluatedAt: Date.now() };
    audioMonitorActiveRef.current = diagnostics.audioMonitorActive;
    setAudioMonitorActive(diagnostics.audioMonitorActive);
    if (!diagnostics.objectModelReady || diagnostics.faceEngineMode === "unavailable") {
      setPreflightReady(false);
      setPreflightCheckState("unavailable");
    } else if (!diagnostics.visionFrameEvaluated) {
      setPreflightReady(false);
      setPreflightCheckState("waiting");
    } else if (diagnostics.phoneCandidateInFrame) {
      setPreflightReady(false);
      setPreflightCheckState("phone_candidate");
    } else if (diagnostics.multiplePeopleCandidateInFrame) {
      setPreflightReady(false);
      setPreflightCheckState("multiple_people");
    } else if (!diagnostics.faceVisible) {
      setPreflightReady(false);
      setPreflightCheckState("face_missing");
    } else if (
      (data.exam.voice_monitoring_enabled ?? true) &&
      !diagnostics.audioMonitorActive
    ) {
      setPreflightReady(false);
      setPreflightCheckState("audio_unavailable");
    } else {
      setPreflightReady(true);
      setPreflightCheckState("ready");
    }
  }, [data.exam.voice_monitoring_enabled]);

  const handleActiveProctoringDiagnostics = useCallback(
    (diagnostics: ProctoringEngineDiagnostics) => {
      audioMonitorActiveRef.current = diagnostics.audioMonitorActive;
      setAudioMonitorActive(diagnostics.audioMonitorActive);
    },
    [],
  );

  const handlePreflightMonitorStatus = useCallback((status: MonitorStatus) => {
    setMonitorStatus(status);
    if (status === "error" || status === "temporarily_unavailable") {
      setPreflightReady(false);
      setPreflightCheckState("unavailable");
    }
  }, []);

  const ensureCameraVideoReady = useCallback(async (): Promise<boolean> => {
    const video = videoRef.current;
    const stream = mediaStreamRef.current;
    if (!video || !stream) {
      toast.error("No active camera stream was found. Please verify your camera again.");
      return false;
    }

    if (video.srcObject !== stream) {
      video.srcObject = stream;
    }
    if (video.paused) {
      try {
        await video.play();
      } catch (error) {
        console.error("Failed to play camera video:", error);
        toast.error("The camera could not be started. Please try again.");
        return false;
      }
    }

    const start = Date.now();
    while (Date.now() - start < 2000) {
      if (video.readyState >= 2 && video.videoWidth > 0) {
        return true;
      }
      await new Promise((resolve) => setTimeout(resolve, 100));
    }

    toast.error("The camera is not producing video. Check your camera and try again.");
    return false;
  }, []);

  const buildCurrentDraftAnswer = useCallback(() => {
    const q = currentQuestionRef.current;
    if (!q) return undefined;
    const curAns = answersMapRef.current[q.id];
    if (
      !curAns ||
      (!curAns.selectedOptionId &&
        curAns.selectedOptionIds.length === 0 &&
        curAns.answerText.trim().length === 0)
    ) {
      return undefined;
    }
    return {
      questionId: q.id,
      selectedOptionId: curAns.selectedOptionId,
      selectedOptionIds: curAns.selectedOptionIds,
      answerText: curAns.answerText || null,
    };
  }, []);

  // Synchronize server props when router.refresh() brings updated attempt state
  const attemptSyncKey = activeAttempt
    ? `${activeAttempt.id}:${Boolean(activeAttempt.is_paused)}:${activeAttempt.resume_status}:${activeAttempt.paused_at ?? ""}:${activeAttempt.remaining_seconds ?? ""}:${activeAttempt.expires_at}`
    : "none";
  const [prevAttemptSyncKey, setPrevAttemptSyncKey] = useState(attemptSyncKey);
  if (prevAttemptSyncKey !== attemptSyncKey) {
    setPrevAttemptSyncKey(attemptSyncKey);
    if (activeAttempt) {
      setActiveExpiresAtIso(activeAttempt.expires_at);
      if (activeAttempt.resume_status === "approved") {
        setAwaitingCameraReVerify(true);
        setIsPaused(true);
        if (typeof activeAttempt.remaining_seconds === "number") {
          setRemainingSeconds(Math.max(0, activeAttempt.remaining_seconds));
        }
      } else if (!awaitingCameraReVerify) {
        setIsPaused(Boolean(activeAttempt.is_paused));
        setPausedReason(activeAttempt.paused_reason ?? null);
        setPausedAtIso(activeAttempt.paused_at ?? null);
        if (activeAttempt.is_paused && typeof activeAttempt.remaining_seconds === "number") {
          setRemainingSeconds(Math.max(0, activeAttempt.remaining_seconds));
        }
      }
    }
  }

  useEffect(() => {
    if (!isPaused) {
      pauseInFlightRef.current = false;
      exitBeaconSentRef.current = false;
    }
  }, [isPaused]);

  const recordViolation = useCallback(
    async (
      violationType: string,
      severity: "low" | "medium" | "high" | "critical",
      details: Record<string, unknown> = {},
      pauseExam = false,
    ) => {
      const attempt = activeAttemptRef.current;
      if (!attempt) return;
      if (
        pauseExam &&
        (isPausedRef.current || pauseInFlightRef.current || isSubmittingRef.current)
      ) {
        return;
      }

      const timestampIso = new Date().toISOString();
      const snapshotRemaining = remainingSecondsRef.current;
      const draftAnswer = pauseExam ? buildCurrentDraftAnswer() : undefined;

      if (pauseExam) {
        setViolationReportStatus("pending");
        pauseInFlightRef.current = true;
        isPausedRef.current = true;
        setIsPaused(true);
        setPausedReason(violationType);
        setPausedAtIso(timestampIso);
        setCameraVerified(false);
        stopCameraStream();
      }

      setLocalViolationCount((c) => c + 1);
      const res = await studentLogExamViolationAction({
        attemptId: attempt.id,
        violationType,
        severity,
        pauseExam,
        remainingSeconds: snapshotRemaining,
        draftAnswer,
        details: {
          ...details,
          clientTimestamp: timestampIso,
        },
      });

      if (!res.ok) {
        setViolationReportStatus("failed");
        setViolationReportError(res.error);
        toast.error(`Your instructor could not be notified: ${res.error}`);
        return;
      }

      if (pauseExam) setViolationReportStatus("sent");
      setViolationReportError(null);
      if (pauseExam && draftAnswer && res.ok) {
        setLastSavedIso(timestampIso);
      }
    },
    [buildCurrentDraftAnswer, stopCameraStream],
  );

  const handleUnexpectedMediaLoss = useCallback(
    (
      reason:
        | "camera_permission_revoked"
        | "camera_disconnected"
        | "microphone_disconnected",
      message: string,
    ) => {
      if (reason === "camera_disconnected") {
        const stream = mediaStreamRef.current;
        const video = videoRef.current;
        if (isLiveCameraStreamHealthy(stream, video, Boolean(video))) {
          cameraLossStrikesRef.current = 0;
          return;
        }
      }
      if (
        reason === "microphone_disconnected" &&
        (!(data.exam.voice_monitoring_enabled ?? true) ||
          isLiveMicrophoneStreamHealthy(mediaStreamRef.current))
      ) {
        return;
      }
      stopCameraStream();
      setCameraVerified(false);
      setCameraError(message);

      const attempt = activeAttemptRef.current;
      if (
        attempt &&
        !isPausedRef.current &&
        !awaitingReVerifyRef.current &&
        !isSubmittingRef.current
      ) {
        toast.error(
          reason === "microphone_disconnected"
            ? "Microphone access is required during this examination. Your exam has been paused."
            : "Camera access is required during examinations. Your exam has been paused.",
        );
        void recordViolation(reason, "critical", { reason: message }, true);
      } else {
        toast.warning(message);
      }
    },
    [data.exam.voice_monitoring_enabled, recordViolation, stopCameraStream],
  );

  const requestCameraStream = useCallback(async (): Promise<boolean> => {
    const microphoneRequested = data.exam.voice_monitoring_enabled ?? true;
    setCameraError(null);
    setIsRequestingCamera(true);
    setCameraVerified(false);
    resetPreflightChecks();

    if (trackCleanupRef.current) {
      trackCleanupRef.current();
      trackCleanupRef.current = null;
    }
    if (mediaStreamRef.current) {
      for (const track of mediaStreamRef.current.getTracks()) {
        track.stop();
      }
      mediaStreamRef.current = null;
    }

    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setCameraError(
        `Your browser does not support ${microphoneRequested ? "camera and microphone" : "camera"} access, or the page is not served over HTTPS. Use a modern browser over HTTPS (or localhost).`,
      );
      setIsRequestingCamera(false);
      return false;
    }

    // Check explicit browser permission state first if Permissions API is supported
    if (navigator.permissions?.query) {
      try {
        const perm = await navigator.permissions.query({ name: "camera" as PermissionName });
        if (perm.state === "denied") {
          setCameraError(
            "Camera permission is blocked in your browser settings. Allow camera access in the address bar and click Retry.",
          );
          setIsRequestingCamera(false);
          return false;
        }
      } catch {
        // Permissions API for 'camera' not supported in all browsers; fall through to getUserMedia
      }
    }

    let stream: MediaStream | null = null;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: "user",
          width: { ideal: 640 },
          height: { ideal: 480 },
          frameRate: { ideal: 15, max: 30 },
        },
        audio: microphoneRequested
          ? {
              echoCancellation: true,
              noiseSuppression: true,
              autoGainControl: true,
            }
          : false,
      });
    } catch (err) {
      setCameraError(describeMediaAccessError(err, microphoneRequested));
      setIsRequestingCamera(false);
      return false;
    }

    if (
      !isLiveCameraStreamHealthy(stream, null, false) ||
      (microphoneRequested && !isLiveMicrophoneStreamHealthy(stream))
    ) {
      const microphoneUnavailable =
        microphoneRequested && !isLiveMicrophoneStreamHealthy(stream);
      for (const tr of stream.getTracks()) tr.stop();
      setCameraError(
        microphoneUnavailable
          ? "The microphone did not provide a live audio stream. Check its permission and device, then retry."
          : "Camera stream could not be activated. Ensure your camera is connected and not blocked by a hardware privacy shutter or another app.",
      );
      setIsRequestingCamera(false);
      return false;
    }

    mediaStreamRef.current = stream;
    setActiveMediaStream(stream);
    streamActivatedAtRef.current = Date.now();
    setCameraActive(true);

    const videoTracks = stream.getVideoTracks();
    const onVideoTrackEnded = () => {
      if (mediaStreamRef.current !== stream) return;
      handleUnexpectedMediaLoss(
        "camera_permission_revoked",
        "Camera stream ended or camera permission was revoked. Restore camera access to continue.",
      );
    };
    for (const track of videoTracks) {
      track.addEventListener("ended", onVideoTrackEnded);
    }
    const audioTracks = stream.getAudioTracks();
    const onAudioTrackEnded = () => {
      if (mediaStreamRef.current !== stream) return;
      handleUnexpectedMediaLoss(
        "microphone_disconnected",
        "Microphone stream ended or microphone permission was revoked. Restore microphone access to continue.",
      );
    };
    for (const track of audioTracks) {
      track.addEventListener("ended", onAudioTrackEnded);
    }
    trackCleanupRef.current = () => {
      for (const track of videoTracks) {
        track.removeEventListener("ended", onVideoTrackEnded);
      }
      for (const track of audioTracks) {
        track.removeEventListener("ended", onAudioTrackEnded);
      }
    };

    // Attach to video element and verify actual live video frames are produced
    let liveFramesConfirmed = false;
    const deadline = Date.now() + 3000;
    while (Date.now() < deadline) {
      const video = videoRef.current;
      if (video) {
        if (video.srcObject !== stream) {
          video.srcObject = stream;
        }
        if (video.paused) {
          try {
            await video.play();
          } catch {
            // Will retry on next poll tick
          }
        }
        if (video.readyState >= 2 && video.videoWidth > 0 && video.videoHeight > 0) {
          liveFramesConfirmed = true;
          break;
        }
      }
      if (!isLiveCameraStreamHealthy(stream, null, false)) {
        break;
      }
      await new Promise((resolve) => setTimeout(resolve, 120));
    }

    if (
      !isLiveCameraStreamHealthy(stream, videoRef.current, Boolean(videoRef.current)) ||
      (microphoneRequested && !isLiveMicrophoneStreamHealthy(stream))
    ) {
      const microphoneUnavailable =
        microphoneRequested && !isLiveMicrophoneStreamHealthy(stream);
      stopCameraStream();
      setCameraVerified(false);
      setCameraError(
        microphoneUnavailable
          ? "The microphone stopped before verification completed. Check its permission and retry."
          : "Camera did not produce an active video stream. Please verify your webcam is functioning and uncovered, then retry.",
      );
      setIsRequestingCamera(false);
      return false;
    }

    if (liveFramesConfirmed) {
      setVideoReady(true);
    }
    setCameraVerified(true);
    setIsRequestingCamera(false);

    // Preload and warm up the singleton AI phone detector while on the pre-exam / re-verify screen
    void preloadExamPhoneDetector().catch(() => undefined);

    return true;
  }, [
    data.exam.voice_monitoring_enabled,
    handleUnexpectedMediaLoss,
    resetPreflightChecks,
    stopCameraStream,
  ]);

  useEffect(() => {
    if (
      !cameraVerified ||
      !videoReady ||
      (activeAttempt && !awaitingCameraReVerify)
    ) {
      return;
    }

    const updatePreflightState = () => {
      const diagnostics = preflightDiagnosticsRef.current;
      const now = Date.now();

      if (monitorStatus === "error" || monitorStatus === "temporarily_unavailable") {
        setPreflightReady(false);
        setPreflightCheckState("unavailable");
        return;
      }

      if (!diagnostics) {
        setPreflightReady(false);
        setPreflightCheckState("waiting");
        return;
      }

      if (
        now - diagnostics.evaluatedAt > 1500 ||
        !diagnostics.objectModelReady ||
        diagnostics.faceEngineMode === "unavailable"
      ) {
        setPreflightReady(false);
        setPreflightCheckState(
          monitorStatus === "active" ? "unavailable" : "waiting",
        );
        return;
      }

      if (!diagnostics.visionFrameEvaluated) {
        setPreflightReady(false);
        setPreflightCheckState("waiting");
        return;
      }
      if (diagnostics.phoneCandidateInFrame) {
        setPreflightReady(false);
        setPreflightCheckState("phone_candidate");
        return;
      }
      if (diagnostics.multiplePeopleCandidateInFrame) {
        setPreflightReady(false);
        setPreflightCheckState("multiple_people");
        return;
      }
      if (!diagnostics.faceVisible) {
        setPreflightReady(false);
        setPreflightCheckState("face_missing");
        return;
      }
      if (
        (data.exam.voice_monitoring_enabled ?? true) &&
        !diagnostics.audioMonitorActive
      ) {
        setPreflightReady(false);
        setPreflightCheckState("audio_unavailable");
        return;
      }

      setPreflightReady(true);
      setPreflightCheckState("ready");
    };

    updatePreflightState();
    const interval = setInterval(updatePreflightState, 200);
    return () => clearInterval(interval);
  }, [
    activeAttempt,
    awaitingCameraReVerify,
    cameraVerified,
    data.exam.voice_monitoring_enabled,
    monitorStatus,
    videoReady,
  ]);

  // Realtime subscription for teacher resume approval or attempt cancellation
  useEffect(() => {
    if (!activeAttempt) return;
    const supabase = createSupabaseBrowserClient();
    const channel = supabase
      .channel(`learnix-exam-attempt-${activeAttempt.id}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "exam_attempts",
          filter: `id=eq.${activeAttempt.id}`,
        },
        (payload) => {
          const updated = payload.new as {
            is_paused?: boolean;
            status?: string;
            resume_status?: string;
            remaining_seconds?: number | null;
          };
          if (updated.status === "in_progress" && updated.resume_status === "approved") {
            toast.success(
              "Your instructor authorized resuming your examination! Please re-verify your camera.",
            );
            setAwaitingCameraReVerify(true);
            setIsPaused(true);
            setCameraVerified(false);
            if (typeof updated.remaining_seconds === "number") {
              setRemainingSeconds(Math.max(0, updated.remaining_seconds));
            }
            pauseInFlightRef.current = false;
            router.refresh();
          } else if (updated.status === "invalidated" || updated.status === "graded") {
            toast.error("Your examination attempt was closed by your instructor.");
            stopCameraStream();
            router.refresh();
          }
        },
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [activeAttempt, router, stopCameraStream]);

  // Browser Camera Permissions API monitoring (detects permission revocation both pre-exam and mid-exam)
  useEffect(() => {
    if (typeof navigator === "undefined" || !navigator.permissions?.query) return;
    let permStatus: PermissionStatus | null = null;
    let disposed = false;

    const handlePermChange = () => {
      if (disposed || !permStatus) return;
      if (permStatus.state !== "granted") {
        if (cameraVerified || cameraActive || (activeAttemptRef.current && !isPausedRef.current)) {
          handleUnexpectedMediaLoss(
            "camera_permission_revoked",
            "Camera permission was revoked in your browser. Restore camera permission to start or continue the examination.",
          );
        }
      }
    };

    void navigator.permissions
      .query({ name: "camera" as PermissionName })
      .then((status) => {
        if (disposed) return;
        permStatus = status;
        permStatus.addEventListener("change", handlePermChange);
      })
      .catch(() => undefined);

    return () => {
      disposed = true;
      if (permStatus) {
        permStatus.removeEventListener("change", handlePermChange);
      }
    };
  }, [cameraActive, cameraVerified, handleUnexpectedMediaLoss]);

  // Continuous stream-health watchdog (covers pre-exam verified stream AND active exam stream)
  useEffect(() => {
    const isActiveExamUnpaused = Boolean(activeAttempt && !isPaused && !awaitingCameraReVerify);
    if (!cameraVerified && !cameraActive && !isActiveExamUnpaused) return;

    const interval = setInterval(() => {
      const stream = mediaStreamRef.current;
      const video = videoRef.current;

      if (video && stream) {
        if (video.srcObject !== stream) {
          video.srcObject = stream;
        }
        if (video.paused) {
          video.play().catch(() => {});
        }
        if (!videoReady && video.readyState >= 2 && video.videoWidth > 0) {
          setVideoReady(true);
        }
      }

      const graceElapsed = Date.now() - streamActivatedAtRef.current > 3500;
      if (stream) {
        const cameraHealthy = isLiveCameraStreamHealthy(
          stream,
          video,
          graceElapsed && Boolean(video),
        );
        if (!cameraHealthy) {
          if (graceElapsed) {
            cameraLossStrikesRef.current += 1;
          }
          if (cameraLossStrikesRef.current >= 5) {
            cameraLossStrikesRef.current = 0;
            handleUnexpectedMediaLoss(
              "camera_disconnected",
              "Camera stream stopped or disconnected. Camera access is mandatory for examinations.",
            );
          }
        } else {
          cameraLossStrikesRef.current = 0;
          if (
            (data.exam.voice_monitoring_enabled ?? true) &&
            !isLiveMicrophoneStreamHealthy(stream)
          ) {
            handleUnexpectedMediaLoss(
              "microphone_disconnected",
              "Microphone stream stopped or disconnected. Microphone access is required for voice monitoring.",
            );
          }
        }
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [
    activeAttempt,
    awaitingCameraReVerify,
    cameraActive,
    cameraVerified,
    data.exam.voice_monitoring_enabled,
    handleUnexpectedMediaLoss,
    isPaused,
    videoReady,
  ]);

  // Auto-attach mandatory camera stream when entering an active, unpaused exam attempt.
  // If camera permission was revoked or webcam is unavailable, immediately pause the exam!
  useEffect(() => {
    if (!activeAttempt || isPaused || awaitingCameraReVerify) return;
    if (isLiveCameraStreamHealthy(mediaStreamRef.current, null, false)) return;

    let cancelled = false;
    void requestCameraStream().then((ok) => {
      if (cancelled) return;
      if (!ok && activeAttemptRef.current && !isPausedRef.current && !awaitingReVerifyRef.current) {
        void recordViolation(
          "camera_permission_revoked",
          "critical",
          { reason: "Camera unavailable or permission denied upon entering active examination" },
          true,
        );
      }
    });

    return () => {
      cancelled = true;
    };
  }, [activeAttempt, awaitingCameraReVerify, isPaused, recordViolation, requestCameraStream]);

  // Re-attach the existing live stream as soon as the active-exam video element mounts.
  // This avoids relying on the one-second watchdog after switching from pre-exam/re-verify UI.
  useEffect(() => {
    if (!activeAttempt || isPaused || awaitingCameraReVerify) return;

    const stream = mediaStreamRef.current;
    const video = videoRef.current;
    if (!stream || !video) return;

    if (video.srcObject !== stream) {
      video.srcObject = stream;
    }

    let cancelled = false;
    const verifyFrame = async () => {
      if (video.paused) {
        try {
          await video.play();
        } catch {
          // The watchdog will keep retrying if browser autoplay is still blocked.
        }
      }
      if (!cancelled && isLiveCameraStreamHealthy(stream, video, true)) {
        setVideoReady(true);
        setCameraVerified(true);
      }
    };

    void verifyFrame();
    const interval = window.setInterval(() => {
      void verifyFrame();
    }, 500);

    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [activeAttempt, awaitingCameraReVerify, isPaused]);

  useEffect(() => {
    if (isPaused && !awaitingCameraReVerify) {
      // Use setTimeout to avoid synchronous state update in effect
      const timer = setTimeout(() => {
        stopCameraStream();
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [awaitingCameraReVerify, isPaused, stopCameraStream]);

  useEffect(() => {
    return () => {
      stopCameraStream();
    };
  }, [stopCameraStream]);

  const handleAiPhoneDetected = useCallback(
    async (payload: PhoneDetectionPayload) => {
      const attempt = activeAttemptRef.current;
      if (!attempt || isPausedRef.current || pauseInFlightRef.current || isSubmittingRef.current) {
        return;
      }

      const timestampIso = payload.detectedAtIso || new Date().toISOString();
      const snapshotRemaining = remainingSecondsRef.current;
      const draftAnswer = buildCurrentDraftAnswer();

      pauseInFlightRef.current = true;
      isPausedRef.current = true;
      setIsPaused(true);
      setPausedReason("PHONE_DETECTED");
      setPausedAtIso(timestampIso);
      setLocalViolationCount((c) => c + 1);
      setCameraVerified(false);
      stopCameraStream();

      try {
        const res = await studentLogPhoneDetectionAction({
          attemptId: attempt.id,
          confidence: payload.confidence,
          source: payload.source,
          remainingSeconds: snapshotRemaining,
          draftAnswer,
          details: { clientTimestamp: timestampIso, detectionSource: payload.source },
        });

        if (!res.ok) {
          toast.error(`Proctoring pause notice: ${res.error}`);
        } else {
          if (draftAnswer) setLastSavedIso(timestampIso);
          toast.warning(
            "Mobile phone detected on camera. Your exam has been paused and your answers were saved awaiting instructor authorization.",
          );
        }
        router.refresh();
      } catch {
        toast.error("Connection issue while recording proctoring alert. Refreshing exam status...");
        router.refresh();
      }
    },
    [buildCurrentDraftAnswer, router, stopCameraStream],
  );

  const handleUnifiedCriticalViolation = useCallback(
    async (event: ProctoringDetectionEvent) => {
      await recordViolation(
        event.eventType,
        event.severity,
        {
          description: event.description,
          studentMessage: event.studentMessage,
          subtype: event.subtype,
          moduleId: event.moduleId,
          detectionSource: event.source,
          metadata: event.metadata,
        },
        true,
      );
    },
    [recordViolation],
  );

  const handleUnifiedWarningViolation = useCallback(
    async (event: ProctoringDetectionEvent) => {
      toast.warning(event.studentMessage, {
        position: "bottom-center",
        duration: 5000,
        className: "border-amber-400/50 bg-amber-950/95 text-amber-50 shadow-xl",
      });
      await recordViolation(
        event.eventType,
        event.severity === "critical" ? "high" : event.severity,
        {
          description: event.description,
          studentMessage: event.studentMessage,
          subtype: event.subtype,
          moduleId: event.moduleId,
          detectionSource: event.source,
          metadata: event.metadata,
        },
        false,
      );
    },
    [recordViolation],
  );

  useEffect(() => {
    if (
      !activeAttempt ||
      isPaused ||
      awaitingCameraReVerify ||
      !(data.exam.voice_monitoring_enabled ?? true) ||
      audioMonitorActive
    ) {
      return;
    }

    const timer = window.setTimeout(() => {
      if (audioMonitorActiveRef.current || isPausedRef.current) return;
      toast.warning(
        "Microphone voice analysis is unavailable. The exam will pause to protect exam integrity.",
        {
          position: "bottom-center",
          duration: 6000,
          className: "border-amber-400/50 bg-amber-950/95 text-amber-50 shadow-xl",
        },
      );
      void recordViolation(
        "microphone_disconnected",
        "critical",
        { reason: "Microphone voice-analysis engine remained inactive" },
        true,
      );
    }, 8000);

    return () => window.clearTimeout(timer);
  }, [
    activeAttempt,
    audioMonitorActive,
    awaitingCameraReVerify,
    data.exam.voice_monitoring_enabled,
    isPaused,
    recordViolation,
  ]);

  const handleFinalSubmit = useCallback(
    async (dueToExpiration = false) => {
      if (!activeAttempt || isPausedRef.current || isSubmittingRef.current) return;
      isSubmittingRef.current = true;
      stopCameraStream();
      startTransition(async () => {
        const draft = buildCurrentDraftAnswer();
        if (draft) {
          await studentSaveExamAnswerAction({
            examId: data.exam.id,
            attemptId: activeAttempt.id,
            questionId: draft.questionId,
            selectedOptionId: draft.selectedOptionId,
            selectedOptionIds: draft.selectedOptionIds,
            answerText: draft.answerText,
          });
        }

        const res = await studentSubmitExamAttemptAction({
          examId: data.exam.id,
          attemptId: activeAttempt.id,
        });
        if (!res.ok) {
          isSubmittingRef.current = false;
          toast.error(res.error);
          return;
        }
        toast.success(dueToExpiration ? t.exams.timeExpiredToast : t.exams.submittedSuccessToast);
        setSubmitDialogOpen(false);
        router.refresh();
      });
    },
    [
      activeAttempt,
      buildCurrentDraftAnswer,
      data.exam.id,
      router,
      stopCameraStream,
      t.exams.submittedSuccessToast,
      t.exams.timeExpiredToast,
    ],
  );

  // Exam countdown timer (strictly paused whenever isPaused or awaitingCameraReVerify is true)
  useEffect(() => {
    if (!activeAttempt || isPaused || awaitingCameraReVerify) return;
    const updateRemaining = () => {
      const diffMs = new Date(activeExpiresAtIso).getTime() - Date.now();
      const nextSec = Math.max(0, Math.floor(diffMs / 1000));
      setRemainingSeconds(nextSec);

      if (nextSec <= 0 && !autoSubmitTriggeredRef.current) {
        autoSubmitTriggeredRef.current = true;
        void handleFinalSubmit(true);
      }
    };

    updateRemaining();
    const interval = setInterval(updateRemaining, 1000);
    return () => clearInterval(interval);
  }, [activeAttempt, activeExpiresAtIso, awaitingCameraReVerify, handleFinalSubmit, isPaused]);

  // Server-authoritative 5-second heartbeat during active, unpaused exam attempts
  useEffect(() => {
    if (!activeAttempt || isPaused || awaitingCameraReVerify) return;

    const sendHeartbeat = async () => {
      if (isPausedRef.current || pauseInFlightRef.current || isSubmittingRef.current) return;
      try {
        const res = await fetch("/api/exams/lifecycle", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "heartbeat",
            attemptId: activeAttempt.id,
          }),
        });
        if (!res.ok) return;
        const json = (await res.json()) as {
          ok?: boolean;
          data?: {
            is_paused?: boolean;
            resume_status?: string;
            paused_reason?: string | null;
            remaining_seconds?: number;
          };
        };
        if (json.ok && json.data?.is_paused) {
          if (json.data.resume_status === "approved") {
            setAwaitingCameraReVerify(true);
          }
          setIsPaused(true);
          setPausedReason(json.data.paused_reason ?? "session_interrupted");
          if (typeof json.data.remaining_seconds === "number") {
            setRemainingSeconds(Math.max(0, json.data.remaining_seconds));
          }
          stopCameraStream();
          router.refresh();
        }
      } catch {
        // Transient network hiccup; server stale-heartbeat threshold handles real disconnects
      }
    };

    void sendHeartbeat();
    const interval = setInterval(() => {
      void sendHeartbeat();
    }, 5000);

    return () => clearInterval(interval);
  }, [activeAttempt, awaitingCameraReVerify, isPaused, router, stopCameraStream]);

  // Proctoring, Internal Navigation Interception, Back Button (popstate), and Page Refresh / Tab Close Pause
  useEffect(() => {
    if (!activeAttempt || isPaused || awaitingCameraReVerify) return;

    const sendExitPauseBeacon = (reason: string) => {
      if (
        exitBeaconSentRef.current ||
        isPausedRef.current ||
        pauseInFlightRef.current ||
        isSubmittingRef.current
      ) {
        return;
      }
      exitBeaconSentRef.current = true;

      const payload = JSON.stringify({
        action: "exit_pause",
        examId: data.exam.id,
        attemptId: activeAttempt.id,
        reason,
        remainingSeconds: remainingSecondsRef.current,
        draftAnswer: buildCurrentDraftAnswer(),
        details: {
          url: typeof window !== "undefined" ? window.location.pathname : "",
          triggeredAt: new Date().toISOString(),
        },
      });

      let queued = false;
      if (typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
        try {
          const blob = new Blob([payload], { type: "application/json" });
          queued = navigator.sendBeacon("/api/exams/lifecycle", blob);
        } catch {
          queued = false;
        }
      }

      if (!queued && typeof fetch === "function") {
        void fetch("/api/exams/lifecycle", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: payload,
          keepalive: true,
        }).catch(() => undefined);
      }
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        void recordViolation(
          "tab_switch",
          "high",
          { visibilityState: document.visibilityState },
          true,
        );
      }
    };

    const handleWindowBlur = () => {
      void recordViolation("window_focus_lost", "high", {}, true);
    };

    const handleFullscreenChange = () => {
      if (document.fullscreenElement) {
        hadFullscreenRef.current = true;
      } else if (hadFullscreenRef.current) {
        hadFullscreenRef.current = false;
        void recordViolation("fullscreen_exit", "high", {}, true);
      }
    };

    const handleContextMenu = (e: MouseEvent) => {
      e.preventDefault();
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && ["p", "s"].includes(e.key.toLowerCase())) {
        e.preventDefault();
        toast.warning("Printing and saving shortcuts are disabled during active examinations.");
        void recordViolation("prohibited_shortcut", "medium", { key: e.key }, false);
      }
      if (e.key === "PrintScreen") {
        e.preventDefault();
        void recordViolation("screenshot_printscreen", "high", { eventType: "keydown" }, true);
      }
    };

    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (isPausedRef.current || isSubmittingRef.current) return;
      e.preventDefault();
      e.returnValue = "";
    };

    const handlePageHide = () => {
      sendExitPauseBeacon("page_exit");
      if (mediaStreamRef.current) {
        for (const track of mediaStreamRef.current.getTracks()) {
          track.stop();
        }
        mediaStreamRef.current = null;
      }
    };

    // Intercept internal Learnix navigation links (sidebar, topbar, breadcrumbs, mobile nav)
    const handleDocumentLinkClick = (e: MouseEvent) => {
      if (isPausedRef.current || isSubmittingRef.current) return;
      if (
        e.defaultPrevented ||
        e.button !== 0 ||
        e.metaKey ||
        e.ctrlKey ||
        e.shiftKey ||
        e.altKey
      ) {
        return;
      }
      const target = e.target as HTMLElement | null;
      const anchor = target?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!anchor) return;
      const rawHref = anchor.getAttribute("href");
      if (!rawHref || rawHref.startsWith("#") || rawHref.startsWith("javascript:")) return;

      try {
        const resolved = new URL(anchor.href, window.location.origin);
        if (
          resolved.origin === window.location.origin &&
          resolved.pathname === window.location.pathname
        ) {
          return;
        }
        e.preventDefault();
        e.stopPropagation();
        setPendingExitHref(
          resolved.origin === window.location.origin
            ? `${resolved.pathname}${resolved.search}${resolved.hash}`
            : resolved.href,
        );
        setExitWarningOpen(true);
      } catch {
        // Ignore malformed anchor URLs
      }
    };

    // Guard browser Back / Forward button via History API
    const examGuardUrl = window.location.href;
    window.history.pushState({ learnixExamActiveGuard: activeAttempt.id }, "", examGuardUrl);
    const handlePopState = () => {
      if (isPausedRef.current || isSubmittingRef.current) return;
      window.history.pushState({ learnixExamActiveGuard: activeAttempt.id }, "", examGuardUrl);
      toast.warning(
        "Browser Back navigation detected. Your examination has been paused and your answers were saved.",
      );
      void recordViolation(
        "browser_back_navigation",
        "high",
        { reason: "Student pressed browser Back/Forward during active examination" },
        true,
      );
    };

    document.addEventListener("click", handleDocumentLinkClick, true);
    window.addEventListener("popstate", handlePopState);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("blur", handleWindowBlur);
    document.addEventListener("fullscreenchange", handleFullscreenChange);
    document.addEventListener("contextmenu", handleContextMenu);
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("beforeunload", handleBeforeUnload);
    window.addEventListener("pagehide", handlePageHide);
    const detachClipboardProtection = attachClipboardProtection({
      onDetection: (event) => {
        void handleUnifiedWarningViolation(event);
      },
    });

    return () => {
      detachClipboardProtection();
      document.removeEventListener("click", handleDocumentLinkClick, true);
      window.removeEventListener("popstate", handlePopState);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("blur", handleWindowBlur);
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
      document.removeEventListener("contextmenu", handleContextMenu);
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("beforeunload", handleBeforeUnload);
      window.removeEventListener("pagehide", handlePageHide);
    };
  }, [
    activeAttempt,
    awaitingCameraReVerify,
    buildCurrentDraftAnswer,
    data.exam.id,
    handleUnifiedWarningViolation,
    isPaused,
    recordViolation,
  ]);

  const handleConfirmPauseAndLeave = useCallback(async () => {
    const dest = pendingExitHref || "/student/exams";
    setExitWarningOpen(false);
    await recordViolation("navigation_exit", "high", { destination: dest }, true);
    router.push(dest);
  }, [pendingExitHref, recordViolation, router]);

  const persistAnswer = useCallback(
    async (questionId: string, nextAnswer: LocalAnswerState) => {
      if (!activeAttempt || isPausedRef.current) return;
      setIsSavingAnswer(true);
      const res = await studentSaveExamAnswerAction({
        examId: data.exam.id,
        attemptId: activeAttempt.id,
        questionId,
        selectedOptionId: nextAnswer.selectedOptionId,
        selectedOptionIds: nextAnswer.selectedOptionIds,
        answerText: nextAnswer.answerText || null,
      });
      setIsSavingAnswer(false);
      if (res.ok) {
        setLastSavedIso(res.data.savedAt);
      } else {
        toast.error(res.error);
      }
    },
    [activeAttempt, data.exam.id],
  );

  function handleSelectSingleOption(questionId: string, optionId: string) {
    const next: LocalAnswerState = {
      selectedOptionId: optionId,
      selectedOptionIds: [optionId],
      answerText: "",
    };
    setAnswersMap((prev) => ({ ...prev, [questionId]: next }));
    void persistAnswer(questionId, next);
  }

  function handleToggleMultipleOption(questionId: string, optionId: string) {
    const current = answersMap[questionId] ?? {
      selectedOptionId: null,
      selectedOptionIds: [],
      answerText: "",
    };
    const exists = current.selectedOptionIds.includes(optionId);
    const nextIds = exists
      ? current.selectedOptionIds.filter((id) => id !== optionId)
      : [...current.selectedOptionIds, optionId];

    const next: LocalAnswerState = {
      selectedOptionId: nextIds[0] ?? null,
      selectedOptionIds: nextIds,
      answerText: "",
    };
    setAnswersMap((prev) => ({ ...prev, [questionId]: next }));
    void persistAnswer(questionId, next);
  }

  function handleEssayTextChange(questionId: string, text: string) {
    const next: LocalAnswerState = {
      selectedOptionId: null,
      selectedOptionIds: [],
      answerText: text,
    };
    setAnswersMap((prev) => ({ ...prev, [questionId]: next }));
  }

  async function handleStartExam() {
    // Re-verify live camera stream AND permission state right before entering the exam
    const microphoneRequired = data.exam.voice_monitoring_enabled ?? true;
    const cameraUnavailable =
      !cameraVerified ||
      !isLiveCameraStreamHealthy(mediaStreamRef.current, videoRef.current, true);
    const microphoneUnavailable =
      microphoneRequired && !isLiveMicrophoneStreamHealthy(mediaStreamRef.current);
    if (cameraUnavailable || microphoneUnavailable) {
      stopCameraStream();
      setCameraVerified(false);
      const microphoneFailed = !cameraUnavailable && microphoneUnavailable;
      setCameraError(
        microphoneFailed
          ? "A live microphone stream is required for this exam. Allow microphone access and verify your devices again."
          : "Your camera stream is not active or permission was revoked. Please enable and verify your camera before starting the examination.",
      );
      toast.error(
        microphoneFailed
          ? "Camera and microphone verification are required before entering this examination."
          : "Active camera verification is mandatory before entering the examination.",
      );
      return;
    }

    if (
      !preflightReady ||
      !hasCurrentClearPreflight(
        preflightDiagnosticsRef.current,
        data.exam.voice_monitoring_enabled ?? true,
      )
    ) {
      toast.error(t.exams.preflightStartBlockedMessage);
      return;
    }

    if (typeof navigator !== "undefined" && navigator.permissions?.query) {
      try {
        const perm = await navigator.permissions.query({ name: "camera" as PermissionName });
        if (perm.state !== "granted") {
          stopCameraStream();
          setCameraVerified(false);
          setCameraError(
            "Camera permission was revoked. Please grant camera access and verify your camera again.",
          );
          toast.error("Camera permission is required to start the examination.");
          return;
        }
      } catch {
        // Fallback to verified live stream check above
      }
    }

    if (!cameraConsent || !guardianConsent) {
      toast.error(
        "Please confirm both camera monitoring and student/guardian privacy consent checkboxes.",
      );
      return;
    }

    if (!(await ensureCameraVideoReady())) return;
    if (
      !hasCurrentClearPreflight(
        preflightDiagnosticsRef.current,
        data.exam.voice_monitoring_enabled ?? true,
      )
    ) {
      toast.error(t.exams.preflightStartBlockedMessage);
      return;
    }

    startTransition(async () => {
      const res = await studentStartExamAttemptAction({
        examId: data.exam.id,
        cameraConsentGranted: cameraConsent,
        guardianConsentConfirmed: guardianConsent,
        cameraVerified: true,
        microphoneConsentGranted: microphoneRequired && cameraConsent,
        microphoneVerified: microphoneRequired
          ? isLiveMicrophoneStreamHealthy(mediaStreamRef.current)
          : true,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      router.refresh();
    });
  }

  async function handleResumeAfterCameraVerify() {
    if (!activeAttempt) return;
    const microphoneRequired = data.exam.voice_monitoring_enabled ?? true;
    const cameraUnavailable =
      !cameraVerified ||
      !isLiveCameraStreamHealthy(mediaStreamRef.current, videoRef.current, true);
    const microphoneUnavailable =
      microphoneRequired && !isLiveMicrophoneStreamHealthy(mediaStreamRef.current);
    if (
      !cameraConsent ||
      cameraUnavailable ||
      microphoneUnavailable
    ) {
      stopCameraStream();
      setCameraVerified(false);
      setCameraError(
        !cameraUnavailable && microphoneUnavailable
          ? "A live microphone stream is required for this exam. Allow microphone access and verify your devices again."
          : "A live, functioning camera stream and consent confirmation are required before resuming.",
      );
      toast.error("Please verify your live camera and confirm consent before resuming.");
      return;
    }

    if (
      !preflightReady ||
      !hasCurrentClearPreflight(
        preflightDiagnosticsRef.current,
        data.exam.voice_monitoring_enabled ?? true,
      )
    ) {
      toast.error(t.exams.preflightStartBlockedMessage);
      return;
    }

    if (!(await ensureCameraVideoReady())) return;
    if (
      !hasCurrentClearPreflight(
        preflightDiagnosticsRef.current,
        data.exam.voice_monitoring_enabled ?? true,
      )
    ) {
      toast.error(t.exams.preflightStartBlockedMessage);
      return;
    }

    startTransition(async () => {
      const res = await studentConfirmExamResumeAction({
        examId: data.exam.id,
        attemptId: activeAttempt.id,
        cameraVerified: true,
        cameraConsentGranted: cameraConsent,
        microphoneVerified: microphoneRequired
          ? isLiveMicrophoneStreamHealthy(mediaStreamRef.current)
          : true,
      });

      if (!res.ok) {
        toast.error(res.error);
        return;
      }

      setActiveExpiresAtIso(res.data.expiresAt);
      setRemainingSeconds(res.data.remainingSeconds);
      setAwaitingCameraReVerify(false);
      setIsPaused(false);
      pauseInFlightRef.current = false;
      exitBeaconSentRef.current = false;
      toast.success("Camera verified. Examination resumed from your saved progress.");
      router.refresh();
    });
  }

  const difficultyBreakdown = useMemo(() => {
    const levels: Array<"easy" | "medium" | "hard"> = ["easy", "medium", "hard"];
    return levels.map((lvl) => {
      const qs = data.questions.filter((q) => q.difficulty === lvl);
      const earned = qs.reduce((sum, q) => {
        const ans = data.savedAnswers.find((a) => a.question_id === q.id);
        return sum + Number(ans?.points_awarded ?? 0);
      }, 0);
      const max = qs.reduce((sum, q) => sum + q.points, 0);
      const pct = max > 0 ? Math.round((earned / max) * 100) : 0;
      return { difficulty: lvl, count: qs.length, earned, max, pct };
    });
  }, [data.questions, data.savedAnswers]);

  // =====================================================================
  // VIEW 1: ACTIVE EXAMINATION RUNNER
  // =====================================================================
  if (activeAttempt) {
    const answeredCount = Object.values(answersMap).filter(
      (a) =>
        Boolean(a.selectedOptionId) ||
        a.selectedOptionIds.length > 0 ||
        a.answerText.trim().length > 0,
    ).length;

    const currentAnswer = currentQuestion
      ? (answersMap[currentQuestion.id] ?? {
          selectedOptionId: null,
          selectedOptionIds: [],
          answerText: "",
        })
      : null;

    const watermarkText = `${data.studentName} • ${data.studentEmail}`;

    if (awaitingCameraReVerify) {
      return (
        <div className="mx-auto max-w-xl py-10">
          <Card className="border-gold-primary/50 bg-card text-foreground shadow-xl backdrop-blur-xl">
            <CardHeader className="text-center">
              <div className="mx-auto flex size-14 items-center justify-center rounded-2xl border border-gold-primary/40 bg-gold-primary/15 text-gold-foreground">
                <Camera className="size-7" />
              </div>
              <CardTitle className="mt-3 text-xl">Camera Re-Verification Required</CardTitle>
              <CardDescription className="text-xs leading-relaxed">
                Your instructor authorized resuming &quot;{data.exam.title}&quot;. Before your timer
                resumes ({formatSecondsToClock(remainingSeconds)} remaining), please allow and
                verify camera access
                {(data.exam.voice_monitoring_enabled ?? true) ? " and microphone access" : ""}. Your saved
                answers ({answeredCount} / {data.questions.length}) are preserved.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 text-xs">
              <div className="rounded-xl border border-border bg-muted p-3.5 text-muted-foreground">
                Your examination timer remains paused until live camera verification is completed.
              </div>

              {/* MODIFIED: Removed 'hidden' class to ensure video element is always rendered for play() */}
              <video
                key={cameraActive ? "cam-on" : "cam-off"}
                ref={videoRef}
                autoPlay
                muted
                playsInline
                className="aspect-video max-h-44 w-full rounded-lg border border-border bg-black object-cover"
              />

              {cameraActive && (
                <div
                  role="status"
                  aria-live="polite"
                  className={`rounded-lg border p-3 ${
                    preflightReady
                      ? "border-green-500/40 bg-green-500/10 text-green-700 dark:text-green-300"
                      : "border-border bg-muted/40 text-muted-foreground"
                  }`}
                >
                  {preflightStatusMessages[preflightCheckState]}
                </div>
              )}

              {cameraActive && videoReady && (
                <ExamAiMonitor
                  videoRef={videoRef}
                  enabled={true}
                  voiceMonitoringEnabled={data.exam.voice_monitoring_enabled ?? true}
                  mediaStream={activeMediaStream}
                  onDiagnosticsChange={handlePreflightDiagnostics}
                  onStatusChange={handlePreflightMonitorStatus}
                />
              )}

              <p className="text-xs leading-relaxed text-muted-foreground">
                {t.exams.mediaPermissionHint}
              </p>

              {cameraError && <p className="text-xs text-destructive">{cameraError}</p>}

              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isRequestingCamera || cameraVerified || !cameraConsent}
                  onClick={() => void requestCameraStream()}
                >
                  <Camera className="size-3.5" />
                  {(data.exam.voice_monitoring_enabled ?? true) && (
                    <Mic className="size-3.5" />
                  )}
                  <span>
                    {cameraVerified
                      ? (data.exam.voice_monitoring_enabled ?? true)
                        ? t.exams.cameraMicrophoneVerifiedBadge
                        : t.exams.cameraVerifiedBadge
                      : isRequestingCamera
                        ? (data.exam.voice_monitoring_enabled ?? true)
                          ? t.exams.startingCameraMicrophoneMessage
                          : t.exams.startingCameraMessage
                        : cameraError
                          ? (data.exam.voice_monitoring_enabled ?? true)
                            ? t.exams.retryCameraMicrophoneButton
                            : t.exams.retryCameraButton
                          : (data.exam.voice_monitoring_enabled ?? true)
                            ? t.exams.verifyCameraMicrophoneButton
                            : t.exams.verifyCameraButton}
                  </span>
                </Button>
                <label className="flex cursor-pointer items-start gap-2.5">
                  <input
                    type="checkbox"
                    className="mt-0.5"
                    checked={cameraConsent}
                    onChange={(e) => setCameraConsent(e.target.checked)}
                  />
                  <span className="text-foreground">{t.exams.cameraConsentCheckboxLabel}</span>
                </label>
              </div>
              <div className="flex justify-center">
                <Button
                  type="button"
                  variant="gold"
                  size="sm"
                  disabled={
                    isPending ||
                    !cameraVerified ||
                    !cameraConsent ||
                    !preflightReady
                  }
                  onClick={handleResumeAfterCameraVerify}
                >
                  <ShieldCheck className="size-3.5" />
                  <span>{isPending ? "Resuming..." : "Resume Examination"}</span>
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      );
    }

    if (isPaused) {
      const isPhonePaused = pausedReason === "PHONE_DETECTED";
      const isCameraPaused =
        pausedReason === "camera_permission_revoked" || pausedReason === "camera_disconnected";
      const isMicrophonePaused =
        pausedReason === "microphone_disconnected" ||
        pausedReason === "MICROPHONE_PERMISSION_REVOKED" ||
        pausedReason === "MICROPHONE_DISCONNECTED";
      return (
        <div className="mx-auto max-w-xl py-10">
          <Card className="border-destructive/50 bg-card text-foreground shadow-xl backdrop-blur-xl">
            <CardHeader className="text-center">
              <div className="mx-auto flex size-14 items-center justify-center rounded-2xl border border-destructive/40 bg-destructive/15 text-destructive">
                <Lock className="size-7" />
              </div>
              <CardTitle className="mt-3 text-xl">
                {isPhonePaused
                  ? "Examination Paused — Mobile Phone Detected"
                  : isCameraPaused
                    ? "Examination Paused — Camera Access Required"
                    : isMicrophonePaused
                      ? "Examination Paused — Microphone Access Required"
                    : "Examination Paused — Instructor Authorization Required"}
              </CardTitle>
              <CardDescription className="text-xs leading-relaxed">
                Examination Paused — Instructor Authorization Required. A proctoring security event (
                <strong className="text-foreground">{formatViolationLabel(pausedReason)}</strong>)
                was recorded
                {pausedAtIso ? ` at ${pausedAtIso.replace("T", " ").slice(0, 19)} UTC` : ""}. Your examination timer
                has been stopped at{" "}
                <strong className="text-foreground">
                  {formatSecondsToClock(remainingSeconds)}
                </strong>
                , your current answers ({answeredCount} / {data.questions.length}) have been saved.
                {violationReportStatus === "pending"
                  ? " Notifying your instructor..."
                  : violationReportStatus === "sent"
                    ? " Your instructor has been notified."
                    : violationReportStatus === "failed"
                      ? " Your instructor was not notified."
                      : ""}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 text-xs">
              {isCameraPaused && (
                <div className="rounded-xl border border-destructive/40 bg-destructive/10 p-3.5 text-destructive">
                  <strong>Camera Access Mandatory:</strong> Active camera monitoring is required
                  throughout the entire examination. Restore browser camera permission while waiting
                  for your instructor&apos;s authorization to resume.
                </div>
              )}
              {isMicrophonePaused && (
                <div className="rounded-xl border border-destructive/40 bg-destructive/10 p-3.5 text-destructive">
                  <strong>Microphone Access Required:</strong> Voice monitoring is enabled for this
                  examination. Restore browser microphone permission while waiting for your
                  instructor&apos;s authorization to resume.
                </div>
              )}
              <div className="rounded-xl border border-border bg-muted p-3.5 text-muted-foreground">
                You cannot continue this examination until your instructor authorizes resumption.
                This page updates automatically in real time as soon as authorization is granted.
                Current authorization status:{" "}
                <strong className="text-foreground">
                  {activeAttempt.resume_status === "approved"
                    ? "Authorized"
                    : activeAttempt.resume_status === "kept_paused"
                      ? "Kept paused by instructor"
                      : "Pending instructor review"}
                </strong>
              </div>
              {violationReportError && (
                <div
                  role="alert"
                  className="rounded-xl border border-destructive/40 bg-destructive/10 p-3.5 text-destructive"
                >
                  Your exam is paused, but the incident could not be sent to your instructor.
                  Please contact them directly and share this error: {violationReportError}
                </div>
              )}
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <Button type="button" variant="gold" size="sm" onClick={() => router.refresh()}>
                  <RefreshCw className="size-3.5" />
                  <span>Check Authorization Status</span>
                </Button>
                <Button asChild variant="outline" size="sm">
                  <Link
                    href={`/messages?userId=${data.course.teacher_id}&courseId=${data.course.id}`}
                  >
                    <MessageSquare className="size-3.5" />
                    <span>Message Instructor</span>
                  </Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      );
    }

    const cameraFeedReady = cameraActive && videoReady;

    return (
      <div className="relative space-y-6 select-none print:hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-10 overflow-hidden opacity-[0.06]"
        >
          <div className="grid h-full w-full -rotate-12 grid-cols-2 gap-16 p-12 text-center font-mono text-xs font-bold text-foreground">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="flex items-center justify-center">
                {watermarkText}
              </div>
            ))}
          </div>
        </div>

        <Card className="relative z-20 border-gold-primary/50 bg-card/95 backdrop-blur">
          <CardContent className="flex flex-wrap items-center justify-between gap-4 p-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant={isSavingAnswer ? "outline" : "gold"}>
                  <Save className="mr-1 size-3" />
                  {isSavingAnswer ? t.exams.savingBadge : t.exams.autoSavedBadge}
                </Badge>
              </div>
              <h1 className="mt-1 text-base font-bold text-foreground sm:text-lg">
                {data.exam.title}
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2 rounded-lg border border-gold-primary/50 bg-gold-primary/10 px-3 py-1.5 font-mono text-sm font-bold text-foreground">
                <Clock className="size-4 text-gold-foreground" />
                <span>{formatSecondsToClock(remainingSeconds)}</span>
              </div>

              <Button
                variant="gold"
                size="sm"
                disabled={!cameraFeedReady}
                onClick={() => setSubmitDialogOpen(true)}
              >
                <Send className="size-3.5" />
                <span>{t.exams.submitExamButton}</span>
              </Button>
            </div>
          </CardContent>
        </Card>

        <div className="relative z-20 grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-8">
            {!cameraFeedReady ? (
              <Card className="border-gold-primary/40">
                <CardContent className="flex flex-col items-center justify-center gap-3 p-10 text-center">
                  <Camera className="size-8 animate-pulse text-gold-foreground" />
                  <p className="text-sm font-semibold text-foreground">
                    Verifying Live Proctoring Camera Stream...
                  </p>
                  <p className="max-w-md text-xs text-muted-foreground">
                    Camera access is mandatory to view and answer examination questions. Keep your
                    camera enabled throughout the session.
                  </p>
                  {cameraError && <p className="text-xs text-destructive">{cameraError}</p>}
                </CardContent>
              </Card>
            ) : currentQuestion && currentAnswer ? (
              <Card>
                <CardHeader>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Badge variant="gold" className="font-mono">
                      Question {currentIndex + 1}:
                    </Badge>
                    {lastSavedIso && (
                      <span className="font-mono text-[11px] text-muted-foreground">
                        Saved {lastSavedIso.slice(11, 19)}
                      </span>
                    )}
                  </div>
                  <CardTitle className="mt-3 text-base leading-relaxed">
                    {sanitizeQuizQuestionPrompt(currentQuestion.prompt, {
                      courseCode: data.course.code,
                      courseTitle: data.course.title,
                      subjectName: data.course.category,
                    })}
                  </CardTitle>
                </CardHeader>

                <CardContent className="space-y-4">
                  {currentQuestion.mediaUrl && (
                    <div>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={currentQuestion.mediaUrl}
                        alt="Exam question diagram"
                        className="max-h-72 rounded-lg border border-border object-contain"
                      />
                    </div>
                  )}

                  {(currentQuestion.questionType === "single_choice" ||
                    currentQuestion.questionType === "true_false") && (
                    <div className="space-y-2.5">
                      {currentQuestion.options.map((opt, optIdx) => {
                        const selected = currentAnswer.selectedOptionId === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => handleSelectSingleOption(currentQuestion.id, opt.id)}
                            className={
                              selected
                                ? "flex w-full items-center gap-3 rounded-xl border-2 border-gold-primary bg-gold-primary/10 p-3.5 text-left text-sm font-medium text-foreground transition"
                                : "flex w-full items-center gap-3 rounded-xl border border-border/80 bg-background p-3.5 text-left text-sm text-foreground hover:border-gold-primary/50"
                            }
                          >
                            <span
                              className={
                                selected
                                  ? "size-4 shrink-0 rounded-full border-4 border-gold-primary bg-background"
                                  : "size-4 shrink-0 rounded-full border border-muted-foreground"
                              }
                            />
                            <span className="font-semibold text-gold-foreground">
                              {getOptionLetter(optIdx)}.
                            </span>
                            <span>{sanitizeQuizOptionText(opt.optionText)}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {currentQuestion.questionType === "multiple_choice" && (
                    <div className="space-y-2.5">
                      {currentQuestion.options.map((opt, optIdx) => {
                        const selected = currentAnswer.selectedOptionIds.includes(opt.id);
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => handleToggleMultipleOption(currentQuestion.id, opt.id)}
                            className={
                              selected
                                ? "flex w-full items-center gap-3 rounded-xl border-2 border-gold-primary bg-gold-primary/10 p-3.5 text-left text-sm font-medium text-foreground"
                                : "flex w-full items-center gap-3 rounded-xl border border-border/80 bg-background p-3.5 text-left text-sm text-foreground hover:border-gold-primary/50"
                            }
                          >
                            <input type="checkbox" readOnly checked={selected} />
                            <span className="font-semibold text-gold-foreground">
                              {getOptionLetter(optIdx)}.
                            </span>
                            <span>{sanitizeQuizOptionText(opt.optionText)}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {(currentQuestion.questionType === "essay" ||
                    currentQuestion.questionType === "short_answer") && (
                    <div className="space-y-2">
                      <Textarea
                        rows={7}
                        value={currentAnswer.answerText}
                        onChange={(e) => handleEssayTextChange(currentQuestion.id, e.target.value)}
                        onBlur={() => void persistAnswer(currentQuestion.id, currentAnswer)}
                        placeholder="Write your detailed response here. Your answer auto-saves when you move away or click Save..."
                      />
                      <div className="flex justify-end">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => void persistAnswer(currentQuestion.id, currentAnswer)}
                        >
                          <Save className="size-3.5" />
                          <span>Save Written Response</span>
                        </Button>
                      </div>
                    </div>
                  )}

                  <div className="flex items-center justify-between border-t border-border/70 pt-4">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={currentIndex === 0}
                      onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                    >
                      <ArrowLeft className="size-3.5" />
                      <span>Previous</span>
                    </Button>

                    {currentIndex < data.questions.length - 1 ? (
                      <Button
                        variant="gold"
                        size="sm"
                        onClick={() =>
                          setCurrentIndex((i) => Math.min(data.questions.length - 1, i + 1))
                        }
                      >
                        <span>Next Question</span>
                        <ArrowRight className="size-3.5" />
                      </Button>
                    ) : (
                      <Button variant="gold" size="sm" onClick={() => setSubmitDialogOpen(true)}>
                        <Send className="size-3.5" />
                        <span>{t.exams.submitExamButton}</span>
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            ) : (
              <Card>
                <CardContent className="p-6 text-center text-sm text-muted-foreground">
                  No questions found in this examination.
                </CardContent>
              </Card>
            )}
          </div>

          <div className="space-y-4 lg:col-span-4">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm">
                  Question Navigator ({answeredCount} / {data.questions.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-5 gap-2">
                {data.questions.map((q, idx) => {
                  const ans = answersMap[q.id];
                  const isAnswered =
                    Boolean(ans?.selectedOptionId) ||
                    (ans?.selectedOptionIds.length ?? 0) > 0 ||
                    (ans?.answerText.trim().length ?? 0) > 0;
                  const isCurrent = idx === currentIndex;

                  return (
                    <Button
                      key={q.id}
                      type="button"
                      size="sm"
                      disabled={!cameraFeedReady}
                      variant={isCurrent ? "gold" : isAnswered ? "secondary" : "outline"}
                      onClick={() => setCurrentIndex(idx)}
                      className="font-mono text-xs"
                    >
                      {idx + 1}
                    </Button>
                  );
                })}
              </CardContent>
            </Card>

            {/* Mandatory live proctoring camera feed */}
            <Card className="border-gold-primary/40">
              <CardContent className="space-y-3 pt-4">
                <div className="relative">
                  <video
                    ref={videoRef}
                    autoPlay
                    muted
                    playsInline
                    className="aspect-video w-full rounded-lg border border-border bg-black object-cover"
                  />
                  {!cameraActive && (
                    <div className="absolute inset-0 flex items-center justify-center rounded-lg bg-black/60 text-center text-[11px] text-white">
                      Camera is not active. {cameraError ? "See error below." : ""}
                    </div>
                  )}
                  {cameraActive && !videoReady && (
                    <div className="absolute inset-0 flex items-center justify-center rounded-lg bg-black/40 text-[11px] text-white">
                      Starting camera…
                    </div>
                  )}
                </div>

                {cameraError && <p className="text-xs text-destructive">{cameraError}</p>}

                {(data.exam.voice_monitoring_enabled ?? true) && (
                  <p
                    role="status"
                    aria-live="polite"
                    className={`rounded-lg border p-2 text-xs ${
                      audioMonitorActive
                        ? "border-green-500/40 bg-green-500/10 text-green-700 dark:text-green-300"
                        : "border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-200"
                    }`}
                  >
                    {audioMonitorActive
                      ? "Microphone voice monitoring is active."
                      : "Microphone voice monitoring is reconnecting. Click or tap the exam page to activate it."}
                  </p>
                )}

                {cameraActive && videoReady && (
                  <ExamAiMonitor
                    videoRef={videoRef}
                    enabled={true}
                    voiceMonitoringEnabled={data.exam.voice_monitoring_enabled ?? true}
                    mediaStream={activeMediaStream}
                    onCriticalViolation={handleUnifiedCriticalViolation}
                    onWarningViolation={handleUnifiedWarningViolation}
                    onPhoneDetected={handleAiPhoneDetected}
                    onStatusChange={setMonitorStatus}
                    onDiagnosticsChange={handleActiveProctoringDiagnostics}
                  />
                )}
              </CardContent>
            </Card>
          </div>
        </div>

        <Dialog open={submitDialogOpen} onOpenChange={setSubmitDialogOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>{t.exams.submitConfirmHeading}</DialogTitle>
              <DialogDescription>{t.exams.submitConfirmDescription}</DialogDescription>
            </DialogHeader>
            <p className="text-xs text-muted-foreground">
              Answered: <strong>{answeredCount}</strong> of <strong>{data.questions.length}</strong>{" "}
              questions.
            </p>
            <DialogFooter>
              <Button variant="outline" onClick={() => setSubmitDialogOpen(false)}>
                {t.common.cancel}
              </Button>
              <Button
                variant="gold"
                disabled={isPending}
                onClick={() => void handleFinalSubmit(false)}
              >
                {t.exams.submitExamButton}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog open={exitWarningOpen} onOpenChange={setExitWarningOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-destructive">
                <AlertTriangle className="size-5" />
                <span>Leave Active Examination?</span>
              </DialogTitle>
              <DialogDescription>
                Leaving this examination page will immediately pause your exam, stop your timer,
                save your current answers, record an exam exit event, and require instructor
                authorization before you can resume.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter className="gap-2 sm:justify-end">
              <Button
                type="button"
                variant="gold"
                onClick={() => {
                  setExitWarningOpen(false);
                  setPendingExitHref(null);
                }}
              >
                Stay in Examination
              </Button>
              <Button
                type="button"
                variant="destructive"
                onClick={() => void handleConfirmPauseAndLeave()}
              >
                Save, Pause &amp; Leave
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    );
  }

  // =====================================================================
  // VIEW 2: RESULTS & WEAK-TOPIC DIAGNOSTIC VIEW
  // =====================================================================
  const canStartAnotherAttempt = data.attemptsUsed < data.exam.max_attempts;

  if (data.latestCompletedAttempt && !canStartAnotherAttempt) {
    return (
      <div className="space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <Button asChild variant="ghost" size="sm" className="-ml-2">
              <Link href="/student/exams">
                <ArrowLeft className="size-4" />
                <span>Back to Examinations</span>
              </Link>
            </Button>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-foreground">
              {data.exam.title}
            </h1>
            <p className="text-sm text-muted-foreground">{t.exams.resultSummaryHeading}</p>
          </div>
        </div>

        {!data.publishedResult ? (
          <Card className="border-gold-primary/40 bg-gold-primary/5">
            <CardContent className="flex items-center gap-3 p-6 text-sm">
              <Lock className="size-5 shrink-0 text-gold-foreground" />
              <p className="text-foreground">{t.exams.resultPendingPublicationNotice}</p>
            </CardContent>
          </Card>
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-3">
              <Card className="border-gold-primary/60 bg-gold-primary/5">
                <CardContent className="p-5">
                  <p className="text-xs text-muted-foreground">Final Grade</p>
                  <p className="mt-1 text-3xl font-bold text-foreground">
                    {Number(data.publishedResult.score_percent).toFixed(1)}%
                  </p>
                  <Badge
                    variant={data.publishedResult.passed ? "gold" : "destructive"}
                    className="mt-2"
                  >
                    {data.publishedResult.passed ? "Passed" : "Needs Revision"}
                  </Badge>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-5">
                  <p className="text-xs text-muted-foreground">Earned Marks</p>
                  <p className="mt-1 text-3xl font-bold text-foreground">
                    {Number(data.publishedResult.earned_points)} /{" "}
                    {Number(data.publishedResult.total_points)}
                  </p>
                  <p className="mt-2 text-xs text-muted-foreground">
                    Passing Score: {Number(data.exam.passing_score)}%
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-5">
                  <p className="text-xs text-muted-foreground">Teacher Feedback</p>
                  <p className="mt-2 text-sm text-foreground">
                    {data.publishedResult.feedback || "Auto-graded upon submission."}
                  </p>
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">{t.exams.weakTopicsHeading}</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-4 sm:grid-cols-3">
                {difficultyBreakdown.map((item) => (
                  <div
                    key={item.difficulty}
                    className="rounded-xl border border-border/80 p-4 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <Badge variant="outline" className="uppercase">
                        {item.difficulty}
                      </Badge>
                      <span className="font-mono font-bold text-foreground">{item.pct}%</span>
                    </div>
                    <p className="mt-2 text-muted-foreground">
                      {item.earned} / {item.max} marks ({item.count} questions)
                    </p>
                    {item.count > 0 && item.pct < 70 && (
                      <p className="mt-1.5 text-destructive">Recommended for targeted revision.</p>
                    )}
                  </div>
                ))}
              </CardContent>
            </Card>

            {data.exam.allow_answer_review && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">{t.exams.answerBreakdownHeading}</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4 text-xs">
                  {data.questions.map((q, qIdx) => {
                    const ans = data.savedAnswers.find((a) => a.question_id === q.id);
                    const earned = Number(ans?.points_awarded ?? 0);
                    const isFull = earned >= q.points;

                    return (
                      <div key={q.id} className="rounded-xl border border-border/80 p-4">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="flex items-center gap-2">
                            {isFull ? (
                              <CheckCircle2 className="size-4 text-emerald-500" />
                            ) : (
                              <XCircle className="size-4 text-destructive" />
                            )}
                            <span className="font-semibold text-foreground">
                              Question {qIdx + 1}:{" "}
                              {sanitizeQuizQuestionPrompt(q.prompt, {
                                courseCode: data.course.code,
                                courseTitle: data.course.title,
                                subjectName: data.course.category,
                              })}
                            </span>
                          </div>
                          <Badge variant={isFull ? "gold" : "outline"}>
                            {earned} / {q.points} pts
                          </Badge>
                        </div>

                        {q.options.length > 0 && (
                          <div className="mt-2.5 grid gap-1.5 sm:grid-cols-2">
                            {q.options.map((opt, optIdx) => {
                              const picked =
                                ans?.selected_option_id === opt.id ||
                                (ans?.selected_option_ids ?? []).includes(opt.id);
                              return (
                                <div
                                  key={opt.id}
                                  className={
                                    opt.isCorrect
                                      ? "rounded-lg border border-emerald-500/60 bg-emerald-500/10 p-2 font-medium text-foreground"
                                      : picked
                                        ? "rounded-lg border border-destructive/60 bg-destructive/10 p-2 text-foreground"
                                        : "rounded-lg border border-border/60 p-2 text-muted-foreground"
                                  }
                                >
                                  {getOptionLetter(optIdx)}.{" "}
                                  {sanitizeQuizOptionText(opt.optionText)}{" "}
                                  {opt.isCorrect && (
                                    <span className="font-mono text-[10px] text-emerald-600 dark:text-gold-foreground">
                                      (Correct Answer)
                                    </span>
                                  )}
                                  {picked && !opt.isCorrect && (
                                    <span className="font-mono text-[10px] text-destructive">
                                      (Your Selection)
                                    </span>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}

                        {ans?.answer_text && (
                          <p className="mt-2 rounded-lg bg-muted/40 p-2.5 text-muted-foreground">
                            <strong className="text-foreground">Your Response: </strong>
                            {ans.answer_text}
                          </p>
                        )}

                        {ans?.teacher_feedback && (
                          <p className="mt-2 text-gold-foreground">
                            <strong>Teacher Feedback: </strong>
                            {ans.teacher_feedback}
                          </p>
                        )}

                        {q.explanation && (
                          <p className="mt-2 text-muted-foreground">
                            <strong className="text-foreground">Explanation: </strong>
                            {q.explanation}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </CardContent>
              </Card>
            )}
          </>
        )}
      </div>
    );
  }

  // =====================================================================
  // VIEW 3: PRE-EXAM GATE (Mandatory Live Camera Verification)
  // =====================================================================
  if (!activeAttempt && data.availabilityStatus === "expired") {
    return (
      <div className="mx-auto max-w-xl py-10">
        <Button asChild variant="ghost" size="sm" className="mb-4 -ml-2">
          <Link href="/student/exams">
            <ArrowLeft className="size-4" />
            <span>Back to Examinations</span>
          </Link>
        </Button>
        <Card className="border-destructive/50 bg-card text-foreground shadow-xl backdrop-blur-xl">
          <CardHeader className="text-center">
            <div className="mx-auto flex size-14 items-center justify-center rounded-2xl border border-destructive/40 bg-destructive/15 text-destructive">
              <AlertTriangle className="size-7" />
            </div>
            <CardTitle className="mt-3 text-xl">Exam Time Expired</CardTitle>
            <CardDescription className="text-xs leading-relaxed">
              The examination availability period for{" "}
              <strong className="text-foreground">{data.exam.title}</strong> has ended. You can no
              longer start or submit this examination.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-xs">
            <div className="rounded-xl border border-border bg-muted p-3.5 text-muted-foreground">
              If you did not submit before the deadline, your grade for this examination has been
              recorded as 0 per the examination policy.
            </div>
            {data.publishedResult && (
              <div className="flex items-center justify-center gap-2 text-muted-foreground">
                <Award className="size-4 text-gold-foreground" />
                <span>
                  Recorded Score:{" "}
                  <strong className="text-foreground">
                    {Number(data.publishedResult.score_percent).toFixed(1)}%
                  </strong>
                </span>
              </div>
            )}
            <div className="flex justify-center">
              <Button asChild variant="outline" size="sm">
                <Link href="/student/exams">
                  <ArrowLeft className="size-3.5" />
                  <span>Back to Examinations</span>
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Button asChild variant="ghost" size="sm" className="-ml-2">
        <Link href="/student/exams">
          <ArrowLeft className="size-4" />
          <span>Back to Examinations</span>
        </Link>
      </Button>

      <Card className="border-gold-primary/50">
        <CardHeader>
          <div className="flex flex-wrap items-center justify-end gap-2">
            <Badge variant="gold">
              Attempt {data.attemptsUsed + 1} of {data.exam.max_attempts}
            </Badge>
          </div>
          <CardTitle className="mt-2 text-2xl">{data.exam.title}</CardTitle>
          <CardDescription>{data.exam.description || t.exams.instructionsHeading}</CardDescription>
        </CardHeader>

        <CardContent className="space-y-6 text-xs">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-lg border border-border p-3 text-center">
              <p className="text-base font-bold text-foreground">
                {data.exam.duration_minutes} min
              </p>
              <p className="text-muted-foreground">{t.exams.durationLabel}</p>
            </div>
            <div className="rounded-lg border border-border p-3 text-center">
              <p className="text-base font-bold text-foreground">
                {Number(data.exam.total_points)}
              </p>
              <p className="text-muted-foreground">{t.exams.marksLabel}</p>
            </div>
            <div className="rounded-lg border border-border p-3 text-center">
              <p className="text-base font-bold text-foreground">
                {Number(data.exam.passing_score)}%
              </p>
              <p className="text-muted-foreground">{t.exams.passingScoreLabel}</p>
            </div>
            <div className="rounded-lg border border-border p-3 text-center">
              <p className="text-base font-bold text-foreground">{data.exam.version_count}</p>
              <p className="text-muted-foreground">Exam Versions</p>
            </div>
          </div>

          {data.exam.instructions && (
            <div className="rounded-xl border border-border/80 bg-muted/30 p-4">
              <p className="font-semibold text-foreground">{t.exams.instructionsHeading}</p>
              <p className="mt-1.5 whitespace-pre-wrap text-muted-foreground">
                {data.exam.instructions}
              </p>
            </div>
          )}

          <div className="rounded-xl border border-gold-primary/40 bg-gold-primary/5 p-4">
            <p className="flex items-center gap-2 font-semibold text-foreground">
              <ShieldCheck className="size-4 text-gold-foreground" />
              <span>{t.exams.privacyNoticeHeading}</span>
            </p>
            <p className="mt-1.5 leading-relaxed text-muted-foreground">
              {t.exams.privacyNoticeBody}
            </p>
            <p className="mt-2 leading-relaxed text-muted-foreground">
              {t.exams.monitoringSafeguardsNotice}
            </p>
            <p className="mt-2 flex items-start gap-2 text-[11px] text-muted-foreground">
              <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-gold-foreground" />
              <span>{t.exams.browserLimitationNotice}</span>
            </p>
            <p className="mt-2 font-mono text-[11px] text-muted-foreground">
              Data Retention Policy: Session monitoring metadata is retained for{" "}
              {data.exam.retention_days} days and deleted per institutional policy.
            </p>
          </div>

          {/* Mandatory Pre-Exam Live Camera Check */}
          <div className="space-y-3 rounded-xl border border-border p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="flex items-center gap-2 font-semibold text-foreground">
                <Camera className="size-4 text-gold-foreground" />
                {(data.exam.voice_monitoring_enabled ?? true) && (
                  <Mic className="size-4 text-gold-foreground" />
                )}
                <span>
                  {(data.exam.voice_monitoring_enabled ?? true)
                    ? t.exams.cameraMicrophoneRequiredBadge
                    : t.exams.cameraRequiredBadge}
                </span>
              </span>
              {cameraVerified ? (
                <Badge variant="gold">
                  {(data.exam.voice_monitoring_enabled ?? true)
                    ? t.exams.cameraMicrophoneVerifiedBadge
                    : t.exams.cameraVerifiedBadge}
                </Badge>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isRequestingCamera || !cameraConsent || !guardianConsent}
                  onClick={() => void requestCameraStream()}
                >
                  <Camera className="size-3.5" />
                  {(data.exam.voice_monitoring_enabled ?? true) && (
                    <Mic className="size-3.5" />
                  )}
                  <span>
                    {isRequestingCamera
                      ? (data.exam.voice_monitoring_enabled ?? true)
                        ? t.exams.startingCameraMicrophoneMessage
                        : t.exams.startingCameraMessage
                      : cameraError
                        ? (data.exam.voice_monitoring_enabled ?? true)
                          ? t.exams.retryCameraMicrophoneButton
                          : t.exams.retryCameraButton
                        : (data.exam.voice_monitoring_enabled ?? true)
                          ? t.exams.verifyCameraMicrophoneButton
                          : t.exams.verifyCameraButton}
                  </span>
                </Button>
              )}
            </div>

            <p className="text-xs leading-relaxed text-muted-foreground">
              {t.exams.mediaPermissionHint}
            </p>

            {cameraError && <p className="text-xs text-destructive">{cameraError}</p>}

            <video
              ref={videoRef}
              autoPlay
              muted
              playsInline
              className={
                cameraActive
                  ? "aspect-video max-h-44 w-full rounded-lg border border-border bg-black object-cover"
                  : "hidden"
              }
            />

            {cameraActive && (
              <div
                role="status"
                aria-live="polite"
                className={`rounded-lg border p-3 text-xs ${
                  preflightReady
                    ? "border-green-500/40 bg-green-500/10 text-green-700 dark:text-green-300"
                    : "border-border bg-muted/40 text-muted-foreground"
                }`}
              >
                {preflightStatusMessages[preflightCheckState]}
              </div>
            )}

            {cameraActive && videoReady && (
              <ExamAiMonitor
                videoRef={videoRef}
                enabled={true}
                voiceMonitoringEnabled={data.exam.voice_monitoring_enabled ?? true}
                mediaStream={activeMediaStream}
                onDiagnosticsChange={handlePreflightDiagnostics}
                onStatusChange={handlePreflightMonitorStatus}
              />
            )}

            <label className="flex cursor-pointer items-start gap-2.5">
              <input
                type="checkbox"
                className="mt-0.5"
                checked={cameraConsent}
                onChange={(e) => setCameraConsent(e.target.checked)}
              />
              <span className="text-foreground">{t.exams.cameraConsentCheckboxLabel}</span>
            </label>

            <label className="flex cursor-pointer items-start gap-2.5">
              <input
                type="checkbox"
                className="mt-0.5"
                checked={guardianConsent}
                onChange={(e) => setGuardianConsent(e.target.checked)}
              />
              <span className="text-foreground">{t.exams.guardianConsentCheckboxLabel}</span>
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            {data.latestCompletedAttempt && data.publishedResult ? (
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Award className="size-4 text-gold-foreground" />
                <span>
                  Previous Score:{" "}
                  <strong className="text-foreground">
                    {Number(data.publishedResult.score_percent).toFixed(1)}%
                  </strong>
                </span>
              </div>
            ) : (
              <div />
            )}

            <Button
              variant="gold"
              size="lg"
              disabled={
                isPending ||
                !cameraVerified ||
                !preflightReady ||
                !cameraConsent ||
                !guardianConsent
              }
              onClick={() => void handleStartExam()}
            >
              <ShieldCheck className="size-4" />
              <span>{t.exams.confirmStartExamButton}</span>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
