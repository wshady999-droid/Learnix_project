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
  MessageSquare,
  RefreshCw,
  Save,
  Send,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from "lucide-react";

import { useLocale } from "@/components/i18n/locale-provider";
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
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import {
  studentLogExamViolationAction,
  studentLogPhoneDetectionAction,
  studentSaveExamAnswerAction,
  studentStartExamAttemptAction,
  studentSubmitExamAttemptAction,
} from "@/services/student/actions";
import type { StudentExamRunnerData } from "@/services/student/queries";
import type { MonitorStatus, PhoneDetectionPayload } from "@/components/student/exam-monitor";

const ExamAiMonitor = dynamic(() => import("./exam-monitor"), { ssr: false });

interface StudentExamRunnerClientProps {
  data: StudentExamRunnerData;
}

interface LocalAnswerState {
  selectedOptionId: string | null;
  selectedOptionIds: string[];
  answerText: string;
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

function describeCameraError(err: unknown): string {
  if (!(err instanceof Error)) {
    return "Camera could not be started. Please check your device and browser settings.";
  }
  const name = err.name || "";
  const msg = err.message || "";
  if (name === "NotAllowedError" || /permission/i.test(msg)) {
    return "Camera permission was denied. Click the camera icon in your browser's address bar, allow camera access for this site, then press Retry.";
  }
  if (name === "NotFoundError" || /no.*(device|camera)/i.test(msg)) {
    return "No camera was detected on this device. Please connect a webcam and press Retry.";
  }
  if (name === "NotReadableError" || /in use/i.test(msg)) {
    return "The camera is currently in use by another application (Zoom, Teams, another browser tab). Close those apps, then press Retry.";
  }
  if (name === "OverconstrainedError") {
    return "Your camera does not support the required video settings. Please press Retry or use a different camera.";
  }
  if (name === "SecurityError") {
    return "Camera access is blocked on insecure pages. Please use HTTPS (or localhost) to take this exam.";
  }
  return msg || "Camera could not be started. Please check your device and browser settings.";
}

export function StudentExamRunnerClient({ data }: StudentExamRunnerClientProps) {
  const router = useRouter();
  const { locale } = useLocale();
  const t = getStudentDictionary(locale);
  const [isPending, startTransition] = useTransition();

  const [cameraConsent, setCameraConsent] = useState(false);
  const [guardianConsent, setGuardianConsent] = useState(false);
  const [cameraVerified, setCameraVerified] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isRequestingCamera, setIsRequestingCamera] = useState(false);
  const [monitorStatus, setMonitorStatus] = useState<MonitorStatus>("initializing");
  const [videoReady, setVideoReady] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);

  const [awaitingCameraReVerify, setAwaitingCameraReVerify] = useState(false);
  const resumeHandledRef = useRef(false);

  const stopCameraStream = useCallback(() => {
    if (mediaStreamRef.current) {
      for (const track of mediaStreamRef.current.getTracks()) {
        track.stop();
      }
      mediaStreamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
    setVideoReady(false);
  }, []);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [isSavingAnswer, setIsSavingAnswer] = useState(false);
  const [lastSavedIso, setLastSavedIso] = useState<string | null>(null);
  const [submitDialogOpen, setSubmitDialogOpen] = useState(false);
  const [isPaused, setIsPaused] = useState<boolean>(Boolean(data.activeAttempt?.is_paused));
  const [pausedReason, setPausedReason] = useState<string | null>(
    data.activeAttempt?.paused_reason ?? null,
  );
  const [pausedAtIso, setPausedAtIso] = useState<string | null>(
    data.activeAttempt?.paused_at ?? null,
  );
  const [localViolationCount, setLocalViolationCount] = useState(
    data.activeAttempt?.violations_count ?? 0,
  );
  const [remainingSeconds, setRemainingSeconds] = useState<number>(() => {
    if (data.activeAttempt?.is_paused && typeof data.activeAttempt.remaining_seconds === "number") {
      return Math.max(0, data.activeAttempt.remaining_seconds);
    }
    return data.exam.duration_minutes * 60;
  });

  const autoSubmitTriggeredRef = useRef(false);
  const pauseInFlightRef = useRef(false);
  const hadFullscreenRef = useRef(false);
  const remainingSecondsRef = useRef<number>(remainingSeconds);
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

  const activeAttempt = data.activeAttempt;
  const currentQuestion = data.questions[currentIndex] ?? null;
  const answersMapRef = useRef(answersMap);
  const currentQuestionRef = useRef(currentQuestion);
  useEffect(() => {
    answersMapRef.current = answersMap;
  }, [answersMap]);
  useEffect(() => {
    currentQuestionRef.current = currentQuestion;
  }, [currentQuestion]);

  // ===== DEBUG: log the flags ONCE per mount =====
  useEffect(() => {
    // eslint-disable-next-line no-console
    console.log("[DEBUG exam-runner] flags:", {
      examId: data.exam.id,
      camera_monitoring_enabled: data.exam.camera_monitoring_enabled,
      activeAttempt_id: activeAttempt?.id ?? null,
      camera_consent_granted: activeAttempt?.camera_consent_granted ?? null,
      isPaused,
      videosInDom: document.querySelectorAll("video").length,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const attemptSyncKey = activeAttempt
    ? `${activeAttempt.id}:${Boolean(activeAttempt.is_paused)}:${activeAttempt.paused_at ?? ""}:${activeAttempt.remaining_seconds ?? ""}`
    : "none";
  const [prevAttemptSyncKey, setPrevAttemptSyncKey] = useState(attemptSyncKey);
  if (prevAttemptSyncKey !== attemptSyncKey && !awaitingCameraReVerify) {
    setPrevAttemptSyncKey(attemptSyncKey);
    if (activeAttempt) {
      setIsPaused(Boolean(activeAttempt.is_paused));
      setPausedReason(activeAttempt.paused_reason ?? null);
      setPausedAtIso(activeAttempt.paused_at ?? null);
      if (activeAttempt.is_paused && typeof activeAttempt.remaining_seconds === "number") {
        setRemainingSeconds(Math.max(0, activeAttempt.remaining_seconds));
      }
    }
  }

  useEffect(() => {
    if (!isPaused) {
      pauseInFlightRef.current = false;
    }
  }, [isPaused]);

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
          };
          if (updated.is_paused === false && updated.resume_status === "approved") {
            toast.success("Your instructor approved resuming your examination!");
            setAwaitingCameraReVerify(true);
            setIsPaused(true);
            pauseInFlightRef.current = false;
            router.refresh();
          } else if (updated.status === "invalidated") {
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

  useEffect(() => {
    if (
      activeAttempt &&
      activeAttempt.resume_status === "approved" &&
      !activeAttempt.is_paused &&
      !resumeHandledRef.current &&
      !awaitingCameraReVerify
    ) {
      resumeHandledRef.current = true;
      setAwaitingCameraReVerify(true);
      setIsPaused(true);
      toast.success("Your instructor approved resuming your examination!");
    }
  }, [activeAttempt, awaitingCameraReVerify]);

  const requestCameraStream = useCallback(async (): Promise<boolean> => {
    setCameraError(null);
    setIsRequestingCamera(true);

    if (mediaStreamRef.current) {
      for (const track of mediaStreamRef.current.getTracks()) {
        track.stop();
      }
      mediaStreamRef.current = null;
    }

    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setCameraError(
        "Your browser does not support camera access, or the page is not served over HTTPS. Please use a modern browser over HTTPS (or localhost).",
      );
      setIsRequestingCamera(false);
      return false;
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
        audio: false,
      });
    } catch (err) {
      setCameraError(describeCameraError(err));
      setIsRequestingCamera(false);
      return false;
    }

    mediaStreamRef.current = stream;
    setCameraActive(true);

    const video = videoRef.current;
    if (video) {
      video.srcObject = stream;
      try {
        await video.play();
        setVideoReady(true);
      } catch (err) {
        // eslint-disable-next-line no-console
        console.warn("[camera] initial play() failed, will retry on mount:", err);
      }
    }

    setCameraVerified(true);
    setIsRequestingCamera(false);
    return true;
  }, []);

// Create a ref to track video readiness without adding it to useEffect deps
const videoReadyRef = useRef(videoReady);
useEffect(() => {
  videoReadyRef.current = videoReady;
}, [videoReady]);

useEffect(() => {
  const interval = setInterval(() => {
    const video = videoRef.current;
    const stream = mediaStreamRef.current;
    
    if (video && stream) {
      if (video.srcObject !== stream) {
        video.srcObject = stream;
      }
      if (video.paused) {
        video.play().catch(() => {});
      }
      if (!videoReadyRef.current && video.readyState >= 2) {
        setVideoReady(true);
        clearInterval(interval); // Stop trying once video is ready
      }
    }
  }, 500);

  return () => clearInterval(interval);
}, [cameraActive, awaitingCameraReVerify, isPaused]); // نرجعهم 3 بس زي الأول


  useEffect(() => {
    if (isPaused) return;
    if (
       activeAttempt &&
       data.exam.camera_monitoring_enabled &&
       !mediaStreamRef.current
      ) {
     void requestCameraStream();
      }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeAttempt, data.exam.camera_monitoring_enabled, isPaused]);

 useEffect(() => {
   // We intentionally do NOT stop the camera when the pause reason is
   // window_focus_lost or tab_switch — the AI needs the stream to stay
   // alive so it can still detect a phone and hard-terminate the attempt.
   if (isPaused && pausedReason !== "window_focus_lost" && pausedReason !== "tab_switch") {
     // eslint-disable-next-line react-hooks/set-state-in-effect
     stopCameraStream();
   }
 }, [isPaused, pausedReason, stopCameraStream]);
 useEffect(() => {
     if (isPaused) {
       // eslint-disable-next-line no-console
       console.log("[camera] paused → stopping stream");
       // eslint-disable-next-line react-hooks/set-state-in-effect
       stopCameraStream();
     }
   }, [isPaused, stopCameraStream]);

  useEffect(() => {
    return () => {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      stopCameraStream();
    };
  }, [stopCameraStream]);

  useEffect(() => {
    const releaseCameraOnLifecycle = () => {
      if (mediaStreamRef.current) {
        for (const track of mediaStreamRef.current.getTracks()) {
          track.stop();
        }
        mediaStreamRef.current = null;
      }
    };
    window.addEventListener("pagehide", releaseCameraOnLifecycle);
    window.addEventListener("beforeunload", releaseCameraOnLifecycle);
    return () => {
      window.removeEventListener("pagehide", releaseCameraOnLifecycle);
      window.removeEventListener("beforeunload", releaseCameraOnLifecycle);
    };
  }, []);

  const recordViolation = useCallback(
    async (
      violationType: string,
      severity: "low" | "medium" | "high" | "critical",
      details: Record<string, unknown> = {},
      pauseExam = false,
    ) => {
      if (!activeAttempt) return;
      if (pauseExam && (isPaused || pauseInFlightRef.current)) return;

      const timestampIso = new Date().toISOString();
      const snapshotRemaining = remainingSecondsRef.current;

      if (pauseExam) {
        pauseInFlightRef.current = true;
        const q = currentQuestionRef.current;
        const curAns = q ? answersMapRef.current[q.id] : undefined;
        if (
          q &&
          curAns &&
          (Boolean(curAns.selectedOptionId) ||
            curAns.selectedOptionIds.length > 0 ||
            curAns.answerText.trim().length > 0)
        ) {
          await studentSaveExamAnswerAction({
            examId: data.exam.id,
            attemptId: activeAttempt.id,
            questionId: q.id,
            selectedOptionId: curAns.selectedOptionId,
            selectedOptionIds: curAns.selectedOptionIds,
            answerText: curAns.answerText || null,
          });
          setLastSavedIso(timestampIso);
        }

        setIsPaused(true);
        setPausedReason(violationType);
        setPausedAtIso(timestampIso);
      }

      setLocalViolationCount((c) => c + 1);
      await studentLogExamViolationAction({
        attemptId: activeAttempt.id,
        violationType,
        severity,
        pauseExam,
        remainingSeconds: snapshotRemaining,
        details: {
          ...details,
          clientTimestamp: timestampIso,
        },
      });
    },
    [activeAttempt, data.exam.id, isPaused],
  );

  const handleAiPhoneDetected = useCallback(
  async (payload: PhoneDetectionPayload) => {
    if (!activeAttempt || isPaused || pauseInFlightRef.current) return;
    if (pausedReason === "PHONE_DETECTED") return;

    const timestampIso = payload.detectedAtIso || new Date().toISOString();
    const snapshotRemaining = remainingSecondsRef.current;

    setIsPaused(true);
    setPausedReason("PHONE_DETECTED");
    setPausedAtIso(timestampIso);
    setLocalViolationCount((c) => c + 1);
    pauseInFlightRef.current = true;

    stopCameraStream();

    try {
      const res = await studentLogPhoneDetectionAction({
        attemptId: activeAttempt.id,
        confidence: payload.confidence,
        source: payload.source,
        remainingSeconds: snapshotRemaining,
        details: { clientTimestamp: timestampIso, detectionSource: payload.source },
      });

      if (!res.ok) {
        toast.error(`Error: ${res.error}`);
        setIsPaused(false); // نرجع الطالب لو السيرفر رفض
        pauseInFlightRef.current = false;
      } else {
        toast.warning("A phone was detected. Exam paused for instructor review.");
      }
      router.refresh();
    } catch (e) {
      console.error("[AI monitor] threw:", e);
      toast.error("Network error during phone detection.");
      setIsPaused(false);
      pauseInFlightRef.current = false;
    }
  },
  [activeAttempt, pausedReason, router, stopCameraStream, isPaused],
);

  const handleFinalSubmit = useCallback(
    async (dueToExpiration = false) => {
      if (!activeAttempt || isPaused) return;
      stopCameraStream();
      startTransition(async () => {
        const res = await studentSubmitExamAttemptAction({
          examId: data.exam.id,
          attemptId: activeAttempt.id,
        });
        if (!res.ok) {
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
      data.exam.id,
      isPaused,
      router,
      stopCameraStream,
      t.exams.submittedSuccessToast,
      t.exams.timeExpiredToast,
    ],
  );

  useEffect(() => {
    if (!activeAttempt || isPaused) return;
    const updateRemaining = () => {
      const diffMs = new Date(activeAttempt.expires_at).getTime() - Date.now();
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
  }, [activeAttempt, isPaused, handleFinalSubmit]);

  useEffect(() => {
    if (!activeAttempt || isPaused) return;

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

    const handleCopyOrCut = (e: ClipboardEvent) => {
      e.preventDefault();
      toast.warning("Copying examination content is disabled.");
      void recordViolation("copy_attempt", "medium", { eventType: e.type }, false);
    };

    const handleContextMenu = (e: MouseEvent) => {
      e.preventDefault();
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && ["p", "c", "s"].includes(e.key.toLowerCase())) {
        e.preventDefault();
        toast.warning("Printing and copying shortcuts are disabled during active examinations.");
        void recordViolation("prohibited_shortcut", "medium", { key: e.key }, false);
      }
      if (e.key === "PrintScreen") {
        e.preventDefault();
        void recordViolation("screenshot_printscreen", "high", { eventType: "keydown" }, true);
      }
    };

    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };

    const tracks = mediaStreamRef.current?.getVideoTracks() ?? [];
    const handleCameraEnded = () => {
      if (data.exam.camera_monitoring_enabled) {
        void recordViolation("camera_disconnected", "high", {}, true);
      }
    };
    tracks.forEach((tr) => tr.addEventListener("ended", handleCameraEnded));

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("blur", handleWindowBlur);
    document.addEventListener("fullscreenchange", handleFullscreenChange);
    document.addEventListener("copy", handleCopyOrCut);
    document.addEventListener("cut", handleCopyOrCut);
    document.addEventListener("contextmenu", handleContextMenu);
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("beforeunload", handleBeforeUnload);

    return () => {
      tracks.forEach((tr) => tr.removeEventListener("ended", handleCameraEnded));
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("blur", handleWindowBlur);
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
      document.removeEventListener("copy", handleCopyOrCut);
      document.removeEventListener("cut", handleCopyOrCut);
      document.removeEventListener("contextmenu", handleContextMenu);
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, [activeAttempt, isPaused, data.exam.camera_monitoring_enabled, recordViolation]);

  const persistAnswer = useCallback(
    async (questionId: string, nextAnswer: LocalAnswerState) => {
      if (!activeAttempt) return;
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

  function handleStartExam() {
    if (data.exam.camera_monitoring_enabled) {
      if (!cameraVerified) {
        toast.error("Please verify your camera before starting the examination.");
        return;
      }
      if (!cameraConsent || !guardianConsent) {
        toast.error(
          "Please confirm both camera monitoring and student/guardian privacy consent checkboxes.",
        );
        return;
      }
    }

    startTransition(async () => {
      const res = await studentStartExamAttemptAction({
        examId: data.exam.id,
        cameraConsentGranted: cameraConsent,
        guardianConsentConfirmed: guardianConsent,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      router.refresh();
    });
  }

  function handleResumeAfterCameraVerify() {
    if (!cameraVerified || !cameraConsent) {
      toast.error("Please verify your camera and confirm consent before resuming.");
      return;
    }
    setAwaitingCameraReVerify(false);
    setIsPaused(false);
    pauseInFlightRef.current = false;
    toast.success("Camera verified. Examination resumed.");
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
                Your instructor approved resuming &quot;{data.exam.title}&quot;. Before monitoring
                resumes, please re-initialize your camera and confirm consent again. Your saved
                answers and remaining timer are preserved.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 text-xs">
              <div className="rounded-xl border border-border bg-muted p-3.5 text-muted-foreground">
                Your examination remains paused until camera verification is completed. The camera
                will only run during your active examination session.
              </div>

              <video
              key={cameraActive ? "cam-on" : "cam-off"}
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

              {cameraError && <p className="text-xs text-destructive">{cameraError}</p>}

              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isRequestingCamera || cameraVerified}
                  onClick={() => void requestCameraStream()}
                >
                  <Camera className="size-3.5" />
                  <span>
                    {cameraVerified
                      ? t.exams.cameraVerifiedBadge
                      : isRequestingCamera
                        ? "Starting camera..."
                        : cameraError
                          ? "Retry Camera"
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
                  disabled={!cameraVerified || !cameraConsent}
                  onClick={handleResumeAfterCameraVerify}
                >
                  <ShieldCheck className="size-3.5" />
                  <span>Resume Examination</span>
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      );
    }

        if (isPaused) {
      const isPhoneTerminated = pausedReason === "PHONE_DETECTED";
      return (
        <div className="mx-auto max-w-xl py-10">
          <Card
            className={
              isPhoneTerminated
                ? "border-destructive/50 bg-card text-foreground shadow-xl backdrop-blur-xl"
                : "border-destructive/50 bg-card text-foreground shadow-xl backdrop-blur-xl"
            }
          >
            <CardHeader className="text-center">
              <div className="mx-auto flex size-14 items-center justify-center rounded-2xl border border-destructive/40 bg-destructive/15 text-destructive">
                <Lock className="size-7" />
              </div>
              <CardTitle className="mt-3 text-xl">
                {isPhoneTerminated
                  ? "Examination Terminated — Phone Detected"
                  : "Examination Paused — Instructor Approval Required"}
              </CardTitle>
              <CardDescription className="text-xs leading-relaxed">
                {isPhoneTerminated ? (
                  <>
                    A cell phone was detected on your camera. Per examination policy, your attempt
                    was terminated automatically and cannot be resumed. Your instructor has been
                    notified and may grant you a new attempt from their review queue.
                  </>
                ) : (
                  <>
                    A browser monitoring event (
                    <strong className="text-foreground">
                      {(pausedReason || "focus_change").replace(/_/g, " ")}
                    </strong>
                    ) was recorded
                    {pausedAtIso ? ` at ${pausedAtIso.slice(11, 19)} UTC` : ""}. Your current
                    answers ({answeredCount} / {data.questions.length}) and remaining timer (
                    {formatSecondsToClock(remainingSeconds)}) have been saved, and your instructor
                    has been notified.
                  </>
                )}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 text-xs">
              <div className="rounded-xl border border-border bg-muted p-3.5 text-muted-foreground">
                {isPhoneTerminated
                  ? "You cannot resume this attempt. Contact your instructor if you believe this was a mistake."
                  : "You cannot resume this examination until your instructor reviews and approves your attempt. This page updates automatically in real time as soon as approval is granted."}
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                {!isPhoneTerminated && (
                  <Button type="button" variant="gold" size="sm" onClick={() => router.refresh()}>
                    <RefreshCw className="size-3.5" />
                    <span>Check Approval Status</span>
                  </Button>
                )}
                <Button asChild variant="outline" size="sm">
                  <Link
                    href={`/messages?userId=${data.course.teacher_id}&courseId=${data.course.id}`}
                  >
                    <MessageSquare className="size-3.5" />
                    <span>Message Instructor</span>
                  </Link>
                </Button>
                {isPhoneTerminated && (
                  <Button asChild variant="outline" size="sm">
                    <Link href="/student/exams">
                      <ArrowLeft className="size-3.5" />
                      <span>Back to Examinations</span>
                    </Link>
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      );
    }

    // The video card should always be shown while monitoring is enabled —
    // whether or not the stream is currently attached.
      const shouldShowCameraCard =
        data.exam.camera_monitoring_enabled ||
        cameraActive; 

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

              <Button variant="gold" size="sm" onClick={() => setSubmitDialogOpen(true)}>
                <Send className="size-3.5" />
                <span>{t.exams.submitExamButton}</span>
              </Button>
            </div>
          </CardContent>
        </Card>

        <div className="relative z-20 grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-8">
            {currentQuestion && currentAnswer ? (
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

            {/* ============ CAMERA CARD (ALWAYS rendered in active exam) ============ */}
            {shouldShowCameraCard && (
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

                  {!cameraActive && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="w-full"
                      disabled={isRequestingCamera}
                      onClick={() => void requestCameraStream()}
                    >
                      <Camera className="size-3.5" />
                      <span>{isRequestingCamera ? "Starting camera..." : "Start Camera"}</span>
                    </Button>
                  )}

                  {cameraError && <p className="text-xs text-destructive">{cameraError}</p>}

                  {/* The AI monitor component runs silently in the background.
                      No visible status badge or notice is shown to the student. */}
                  {cameraActive && videoReady && (
                    <ExamAiMonitor
                      videoRef={videoRef}
                      enabled={data.exam.camera_monitoring_enabled}
                      onPhoneDetected={handleAiPhoneDetected}
                      onStatusChange={setMonitorStatus}
                    />
                  )}
                </CardContent>
              </Card>
            )}
        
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
  // VIEW 3: PRE-EXAM GATE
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
            <p className="mt-2 flex items-start gap-2 text-[11px] text-muted-foreground">
              <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-gold-foreground" />
              <span>{t.exams.browserLimitationNotice}</span>
            </p>
            <p className="mt-2 font-mono text-[11px] text-muted-foreground">
              Data Retention Policy: Session monitoring metadata is retained for{" "}
              {data.exam.retention_days} days and deleted per institutional policy.
            </p>
          </div>

          {data.exam.camera_monitoring_enabled && (
            <div className="space-y-3 rounded-xl border border-border p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="flex items-center gap-2 font-semibold text-foreground">
                  <Camera className="size-4 text-gold-foreground" />
                  <span>{t.exams.cameraRequiredBadge}</span>
                </span>
                {cameraVerified ? (
                  <Badge variant="gold">{t.exams.cameraVerifiedBadge}</Badge>
                ) : (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isRequestingCamera}
                    onClick={() => void requestCameraStream()}
                  >
                    <Camera className="size-3.5" />
                    <span>
                      {isRequestingCamera
                        ? "Starting camera..."
                        : cameraError
                          ? "Retry Camera"
                          : t.exams.verifyCameraButton}
                    </span>
                  </Button>
                )}
              </div>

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
          )}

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
                (data.exam.camera_monitoring_enabled &&
                  (!cameraVerified || !cameraConsent || !guardianConsent))
              }
              onClick={handleStartExam}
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