"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Edit3,
  Eye,
  FileText,
  Image as ImageIcon,
  Layers,
  Loader2,
  MessageSquare,
  Plus,
  RefreshCw,
  ShieldCheck,
  Shuffle,
  Sparkles,
  Trash2,
  Upload,
  UserCheck,
  UserX,
  Users,
  X,
} from "lucide-react";

import type {
  ExamGenerationStreamEvent,
  ExamLoadingStageId,
  GeneratedDraftQuestion,
} from "@/app/api/ai/teacher/route";
import { EmptyState } from "@/components/feedback/empty-state";
import { useLocale } from "@/components/i18n/locale-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input, Textarea, fieldBase } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { UploadProgress } from "@/components/ui/upload-progress";
import { getTeacherDictionary } from "@/i18n/teacher-dictionaries";
import { getWorkspaceDictionary } from "@/i18n/workspace-dictionaries";
import {
  dateTimeLocalToIso,
  getNowDateTimeLocalString,
  isoToDateTimeLocalString,
} from "@/lib/date-validation";
import {
  getOptionLetter,
  sanitizeQuizOptionText,
  sanitizeQuizQuestionPrompt,
} from "@/lib/quiz-format";
import { formatEventTypeTitle } from "@/lib/proctoring/config";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import type { TableRow as DbTableRow } from "@/services/db/utils";
import {
  teacherCancelExamAttemptAction,
  teacherDeleteExamAction,
  teacherDeleteQuestionAction,
  teacherReviewPausedExamAttemptAction,
  teacherSaveExamAction,
  teacherSaveGeneratedQuizAction,
  teacherSaveQuestionAction,
} from "@/services/teacher/actions";
import type { TeacherExamBuilderData } from "@/services/teacher/queries";

interface TeacherExamsClientProps {
  data: TeacherExamBuilderData;
}

interface ExternalSourceFile {
  id: string;
  name: string;
  size: number;
  mimeType: string;
  bucket: "course-pdfs" | "course-presentations" | "course-materials";
  storagePath: string;
}

const EXAM_LOADING_STAGES: ReadonlyArray<{
  id: ExamLoadingStageId;
  label: string;
}> = [
  { id: "reading_file", label: "Reading selected file" },
  { id: "extracting_content", label: "Extracting content" },
  { id: "analyzing_material", label: "Analyzing learning material" },
  { id: "generating_questions", label: "Generating questions" },
  { id: "preparing_questions", label: "Preparing questions" },
];

async function consumeTeacherAiStream(
  res: Response,
  onStage: (stage: ExamLoadingStageId, label: string, detail?: string) => void,
): Promise<{
  ok: boolean;
  error?: string;
  errorCode?: string;
  data?: {
    draftQuestions: GeneratedDraftQuestion[];
    sourceSummary?: {
      filesProcessed: string[];
      totalWords: number;
      usedOcr: boolean;
      filesFailed?: Array<{ name: string; errorCode: string; error: string }>;
    };
  };
}> {
  const contentType = (res.headers.get("content-type") ?? "").toLowerCase();
  if (!contentType.includes("application/x-ndjson") || !res.body) {
    try {
      const json = (await res.json()) as {
        ok: boolean;
        error?: string;
        errorCode?: string;
        data?: {
          draftQuestions: GeneratedDraftQuestion[];
          sourceSummary?: {
            filesProcessed: string[];
            totalWords: number;
            usedOcr: boolean;
            filesFailed?: Array<{ name: string; errorCode: string; error: string }>;
          };
        };
      };
      return json;
    } catch {
      return {
        ok: false,
        error: `Request failed (HTTP ${res.status}).`,
      };
    }
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let finalPayload: {
    ok: boolean;
    error?: string;
    errorCode?: string;
    data?: {
      draftQuestions: GeneratedDraftQuestion[];
      sourceSummary?: {
        filesProcessed: string[];
        totalWords: number;
        usedOcr: boolean;
        filesFailed?: Array<{ name: string; errorCode: string; error: string }>;
      };
    };
  } | null = null;

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";

    for (const rawLine of lines) {
      const trimmed = rawLine.trim();
      if (!trimmed) continue;
      try {
        const event = JSON.parse(trimmed) as ExamGenerationStreamEvent;
        if (event.type === "stage") {
          onStage(event.stage, event.label, event.detail);
        } else if (event.type === "result") {
          if (event.ok) {
            finalPayload = { ok: true, data: event.data };
          } else {
            finalPayload = {
              ok: false,
              error: event.error,
              errorCode: event.errorCode,
            };
          }
        }
      } catch {
        // Ignore partial / malformed stream line
      }
    }
  }

  if (buffer.trim()) {
    try {
      const event = JSON.parse(buffer.trim()) as ExamGenerationStreamEvent;
      if (event.type === "result") {
        finalPayload = event.ok
          ? { ok: true, data: event.data }
          : { ok: false, error: event.error, errorCode: event.errorCode };
      }
    } catch {
      // Ignore trailing fragment
    }
  }

  return (
    finalPayload ?? {
      ok: false,
      error: "Connection interrupted before AI question generation finished.",
    }
  );
}

function formatCleanFileLabel(storagePathOrName: string): string {
  const raw = storagePathOrName.split("/").pop() || storagePathOrName;
  return raw.replace(/^\d{10,15}_/, "");
}

function getFileExtensionBadge(fileName: string, fallback: string): string {
  const ext = fileName.includes(".") ? (fileName.split(".").pop() ?? "").toUpperCase() : "";
  if (["PDF", "DOCX", "PPTX", "TXT", "MD", "CSV", "XLSX"].includes(ext)) {
    return ext;
  }
  return fallback;
}

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="text-xs font-medium text-destructive">{message}</p>;
}

function currentEpochMs(): number {
  return Date.now();
}

export function TeacherExamsClient({ data }: TeacherExamsClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { locale } = useLocale();
  const t = getTeacherDictionary(locale);
  const workspaceUi = getWorkspaceDictionary(locale);
  const reviewUi = workspaceUi.teacherExamReview;
  const examUi = workspaceUi.teacherAi;
  const [isPending, startTransition] = useTransition();

  // Loading Global State
  const [loadingState, setLoadingState] = useState<{
    isOpen: boolean;
    progress: number;
    isCompleted: boolean;
    title: string;
    description: string;
  }>({
    isOpen: false,
    progress: 0,
    isCompleted: false,
    title: "",
    description: "",
  });

  const notificationExamId = searchParams.get("examId");
  const notificationAttemptId = searchParams.get("attemptId");
  const notificationViolationId = searchParams.get("violationId");
  const notificationViolationTypeFromUrl = searchParams.get("violationType");
  const [localActiveTab, setLocalActiveTab] = useState<
    "exams" | "ai-generator" | "builder" | "roster"
  >(
    () => (searchParams.get("tab") === "roster" ? "roster" : "exams"),
  );
  const activeTab = searchParams.get("tab") === "roster" ? "roster" : localActiveTab;
  const setActiveTab = (tab: "exams" | "ai-generator" | "builder" | "roster") => {
    setLocalActiveTab(tab);
    if (tab !== "roster" && searchParams.get("tab") === "roster") {
      const nextParams = new URLSearchParams(searchParams.toString());
      nextParams.delete("tab");
      nextParams.delete("examId");
      nextParams.delete("attemptId");
      nextParams.delete("violationId");
      nextParams.delete("violationType");
      const query = nextParams.toString();
      router.replace(`/teacher/exams${query ? `?${query}` : ""}`, { scroll: false });
    }
  };
  const [selectedExamId, setSelectedExamId] = useState<string>(() =>
    data.exams.some((exam) => exam.id === notificationExamId)
      ? notificationExamId!
      : (data.exams[0]?.id ?? ""),
  );
  const [proctoringEventFilterSelection, setProctoringEventFilterSelection] = useState<{
    notificationKey: string | null;
    type: string;
  }>({ notificationKey: null, type: "all" });
  const detectionEventsRef = useRef<HTMLElement | null>(null);
  const [genCourseId, setGenCourseId] = useState<string>(data.courses[0]?.id ?? "");
  const [genTitle, setGenTitle] = useState("");
  const [genQuestionCount, setGenQuestionCount] = useState("5");
  const [genTotalMarks, setGenTotalMarks] = useState("50");
  const [genDifficulty, setGenDifficulty] = useState<"balanced" | "easy" | "medium" | "hard">(
    "balanced",
  );
  const [genLanguage, setGenLanguage] = useState<"auto" | "en" | "ar" | "fr" | "de" | "it">("auto");
  const [genTypes, setGenTypes] = useState<
    Array<"single_choice" | "multiple_choice" | "true_false" | "short_answer" | "essay">
  >(["single_choice", "true_false"]);
  const [genDeadline, setGenDeadline] = useState("");
  const [genDurationMinutes, setGenDurationMinutes] = useState("30");
  const [genMaxAttempts, setGenMaxAttempts] = useState("1");
  const [genTopicFocus, setGenTopicFocus] = useState("");
  const [selectedMaterialIds, setSelectedMaterialIds] = useState<string[]>([]);
  const [externalSourceFiles, setExternalSourceFiles] = useState<ExternalSourceFile[]>([]);
  const [selectedExternalFileIds, setSelectedExternalFileIds] = useState<string[]>([]);
  const [generatingAiQuiz, setGeneratingAiQuiz] = useState(false);
  const [replacingIndex, setReplacingIndex] = useState<number | null>(null);
  const [activeLoadingStage, setActiveLoadingStage] = useState<ExamLoadingStageId | null>(null);
  const [loadingStageDetail, setLoadingStageDetail] = useState<string>("");
  const [completedStages, setCompletedStages] = useState<ExamLoadingStageId[]>([]);
  const [aiGenError, setAiGenError] = useState<string | null>(null);
  const [sourceSummary, setSourceSummary] = useState<{
    filesProcessed: string[];
    totalWords: number;
    usedOcr: boolean;
    filesFailed?: Array<{ name: string; errorCode: string; error: string }>;
  } | null>(null);
  const [uploadingSourceFile, setUploadingSourceFile] = useState(false);
  const generationLockRef = useRef(false);
  const [draftQuestions, setDraftQuestions] = useState<GeneratedDraftQuestion[]>([]);
  const [previewQuizOpen, setPreviewQuizOpen] = useState(false);

  const [examDialogOpen, setExamDialogOpen] = useState(false);
  const [editingExamId, setEditingExamId] = useState<string | undefined>(undefined);
  const [examCourseId, setExamCourseId] = useState<string>(data.courses[0]?.id ?? "");
  const [examChapterId, setExamChapterId] = useState<string>("none");
  const [examClassId, setExamClassId] = useState<string>("none");
  const [assignedStudentIds, setAssignedStudentIds] = useState<string[]>([]);
  const [examTitle, setExamTitle] = useState("");
  const [examDescription, setExamDescription] = useState("");
  const [examInstructions, setExamInstructions] = useState("");
  const [examDuration, setExamDuration] = useState("45");
  const [examTotalPoints, setExamTotalPoints] = useState("100");
  const [examPassingScore, setExamPassingScore] = useState("60");
  const [examMaxAttempts, setExamMaxAttempts] = useState("1");
  const [examRandomCount, setExamRandomCount] = useState("0");
  const [examVersionCount, setExamVersionCount] = useState("1");
  const [examAvailableUntil, setExamAvailableUntil] = useState("");
  const [examEffectiveStartIso, setExamEffectiveStartIso] = useState<string | null>(null);
  const [examFieldErrors, setExamFieldErrors] = useState<Record<string, string>>({});
  const [shuffleQuestions, setShuffleQuestions] = useState(true);
  const [shuffleOptions, setShuffleOptions] = useState(true);
  const [strictProctoring, setStrictProctoring] = useState(true);
  const [cameraMonitoringEnabled, setCameraMonitoringEnabled] = useState(true);
  const [allowAnswerReview, setAllowAnswerReview] = useState(true);
  const [retentionDays, setRetentionDays] = useState("30");
  const [showResultsImmediately, setShowResultsImmediately] = useState(true);
  const [examStatus, setExamStatus] = useState<"draft" | "published" | "closed" | "archived">(
    "draft",
  );

  const [handledReviewAttemptId, setHandledReviewAttemptId] = useState<string | null>(null);
  const [cancelConfirmOpen, setCancelConfirmOpen] = useState(false);
  const [cancelAttemptId, setCancelAttemptId] = useState<string | null>(null);
  const [cancelReason, setCancelReason] = useState("");

  const [questionDialogOpen, setQuestionDialogOpen] = useState(false);
  const [editingQuestionId, setEditingQuestionId] = useState<string | undefined>(undefined);
  const [questionType, setQuestionType] = useState<
    "single_choice" | "multiple_choice" | "true_false" | "short_answer" | "essay"
  >("single_choice");
  const [questionDifficulty, setQuestionDifficulty] = useState<"easy" | "medium" | "hard">(
    "medium",
  );
  const [questionPoints, setQuestionPoints] = useState("5");
  const [questionOrder, setQuestionOrder] = useState("1");
  const [questionPrompt, setQuestionPrompt] = useState("");
  const [questionExplanation, setQuestionExplanation] = useState("");
  const [questionMediaUrl, setQuestionMediaUrl] = useState("");
  const [uploadingDiagram, setUploadingDiagram] = useState(false);
  const [questionOptions, setQuestionOptions] = useState<
    Array<{ optionText: string; isCorrect: boolean }>
  >([
    { optionText: "Option A", isCorrect: false },
    { optionText: "Option B", isCorrect: false },
    { optionText: "Option C", isCorrect: false },
    { optionText: "Option D", isCorrect: false },
  ]);

  const activeExamId =
    data.exams.some((exam) => exam.id === notificationExamId) && notificationExamId
      ? notificationExamId
      : selectedExamId || data.exams[0]?.id || "";
  const activeExam = data.exams.find((e) => e.id === activeExamId);
  const teacherProctoringEvents = data.proctoringEvents;
  const proctoringEventTypes = useMemo(
    () =>
      Array.from(new Set(teacherProctoringEvents.map((event) => event.violationType))).sort(),
    [teacherProctoringEvents],
  );
  const notificationViolationType =
    teacherProctoringEvents.find((event) => event.violationId === notificationViolationId)
      ?.violationType ?? notificationViolationTypeFromUrl;
  const notificationFilterType =
    notificationViolationType && proctoringEventTypes.includes(notificationViolationType)
      ? notificationViolationType
      : null;
  const notificationFilterKey =
    notificationViolationId ?? (notificationFilterType ? `type:${notificationFilterType}` : null);
  const proctoringEventFilter =
    notificationFilterType &&
    notificationFilterKey !== proctoringEventFilterSelection.notificationKey
      ? notificationFilterType
      : proctoringEventFilterSelection.type;
  const linkedEventMissing =
    notificationAttemptId &&
    notificationViolationId &&
    notificationExamId === activeExamId &&
    !data.proctoringEvents.some(
      (event) =>
        event.attemptId === notificationAttemptId &&
        event.violationId === notificationViolationId,
    );
  const currentProctoringLoadError = linkedEventMissing
    ? reviewUi.linkedEventError
    : teacherProctoringEvents.length === 0
      ? data.proctoringEventsError
      : null;
  useEffect(() => {
    if (!notificationAttemptId || activeTab !== "roster") return;

    const frame = window.requestAnimationFrame(() => {
      const eventTarget = notificationViolationId
        ? document.getElementById(`proctoring-event-${notificationViolationId}`)
        : null;
      (eventTarget ?? detectionEventsRef.current)?.scrollIntoView({
        behavior: "smooth",
        block: eventTarget ? "center" : "start",
      });
    });

    return () => window.cancelAnimationFrame(frame);
  }, [
    activeExamId,
    activeTab,
    notificationAttemptId,
    notificationViolationId,
  ]);

  function selectRosterExam(examId: string) {
    setSelectedExamId(examId);
    if (notificationAttemptId || notificationViolationId || notificationExamId) {
      const nextParams = new URLSearchParams(searchParams.toString());
      nextParams.delete("examId");
      nextParams.delete("attemptId");
      nextParams.delete("violationId");
      nextParams.delete("violationType");
      const query = nextParams.toString();
      router.replace(`/teacher/exams${query ? `?${query}` : ""}`, { scroll: false });
    }
  }

  const examQuestions = useMemo(
    () => data.questions.filter((q) => q.exam_id === activeExamId),
    [data.questions, activeExamId],
  );

  const examStudentRoster = useMemo(() => {
    if (!activeExam) return { completed: [], notAttempted: [] };
    const enrolled = data.enrollments.filter((e) => e.courseId === activeExam.course_id);
    const attemptsForExam = data.examAttemptsSummary.filter((a) => a.examId === activeExam.id);
    const enrolledByStudentId = new Map(enrolled.map((student) => [student.studentId, student]));
    const assignedByStudentId = new Map(
      data.assignedStudents.map((student) => [student.id, student]),
    );
    const latestAttemptByStudentId = new Map<string, (typeof attemptsForExam)[number]>();

    for (const attempt of attemptsForExam) {
      const current = latestAttemptByStudentId.get(attempt.studentId);
      if (
        !current ||
        (attempt.submittedAt && current.submittedAt
          ? attempt.submittedAt > current.submittedAt
          : Boolean(attempt.submittedAt))
      ) {
        latestAttemptByStudentId.set(attempt.studentId, attempt);
      }
    }

    const completed: Array<{
      studentId: string;
      fullName: string;
      email: string;
      status: string;
      submittedAt: string | null;
      scorePercent: number | null;
    }> = [];
    const notAttempted: Array<{
      studentId: string;
      fullName: string;
      email: string;
    }> = [];

    for (const [studentId, latest] of latestAttemptByStudentId) {
      const enrolledStudent = enrolledByStudentId.get(studentId);
      const assignedStudent = assignedByStudentId.get(studentId);
      completed.push({
        studentId,
        fullName: enrolledStudent?.fullName ?? assignedStudent?.fullName ?? "Student",
        email: enrolledStudent?.email ?? assignedStudent?.email ?? "",
        status: latest.status,
        submittedAt: latest.submittedAt,
        scorePercent: latest.scorePercent,
      });
    }

    for (const stu of enrolled) {
      if (!latestAttemptByStudentId.has(stu.studentId)) {
        notAttempted.push({
          studentId: stu.studentId,
          fullName: stu.fullName,
          email: stu.email,
        });
      }
    }

    return { completed, notAttempted };
  }, [activeExam, data.assignedStudents, data.enrollments, data.examAttemptsSummary]);

  const reviewRequiredAttempts = useMemo(() => {
    const attempts = data.examAttemptsSummary.filter(
      (a) =>
        a.isPaused &&
        a.resumeStatus !== "approved" &&
        a.resumeStatus !== "rejected" &&
        a.attemptId !== handledReviewAttemptId,
    );
    if (!notificationAttemptId) return attempts;
    return [...attempts].sort((a, b) => {
      if (a.attemptId === notificationAttemptId) return -1;
      if (b.attemptId === notificationAttemptId) return 1;
      return 0;
    });
  }, [
    data.examAttemptsSummary,
    handledReviewAttemptId,
    notificationAttemptId,
  ]);

  const filteredReviewRequiredAttempts = useMemo(
    () =>
      reviewRequiredAttempts.filter((attempt) => {
        if (proctoringEventFilter === "all") return true;
        return data.proctoringEvents.some(
          (event) =>
            event.attemptId === attempt.attemptId &&
            event.violationType === proctoringEventFilter,
        );
      }),
    [data.proctoringEvents, proctoringEventFilter, reviewRequiredAttempts],
  );

  useEffect(() => {
    const supabase = createSupabaseBrowserClient();
    const channel = supabase
      .channel(`teacher-exam-review-${data.teacherId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "exam_attempts" },
        () => router.refresh(),
      )
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "exam_violations" },
        () => router.refresh(),
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [data.teacherId, router]);

  function openCancelDialog(attemptId: string | null) {
    setCancelAttemptId(attemptId);
    setCancelReason("");
    setCancelConfirmOpen(true);
  }

  async function handleApproveResume(attemptId: string) {
    startTransition(async () => {
      const res = await teacherReviewPausedExamAttemptAction({
        attemptId,
        decision: "approved",
        reviewNotes: "Resumed after teacher review.",
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      setHandledReviewAttemptId(attemptId);
      toast.success(reviewUi.approvedToast);
      router.refresh();
    });
  }

  async function handleKeepPaused(attemptId: string) {
    startTransition(async () => {
      const res = await teacherReviewPausedExamAttemptAction({
        attemptId,
        decision: "kept_paused",
        reviewNotes: "Violation reviewed. The instructor kept the examination paused.",
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      setHandledReviewAttemptId(attemptId);
      toast.success(reviewUi.keptPausedToast);
      router.refresh();
    });
  }

  async function handleCancelExam() {
    if (!cancelAttemptId || !cancelReason.trim()) return;
    startTransition(async () => {
      const res = await teacherCancelExamAttemptAction({
        attemptId: cancelAttemptId,
        cancellationReason: cancelReason.trim(),
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      setHandledReviewAttemptId(cancelAttemptId);
      setCancelConfirmOpen(false);
      setCancelAttemptId(null);
      setCancelReason("");
      toast.success(reviewUi.cancelledToast);
      router.refresh();
    });
  }

  const selectableCourseMaterials = useMemo(() => {
    const lessonIdsWithDocs = new Set<string>();
    const items: Array<{
      id: string;
      title: string;
      subtitle?: string;
      kindLabel: string;
      supported: boolean;
      uploadedAt?: string | null;
    }> = [];

    for (const l of data.lessons) {
      if (l.course_id !== genCourseId) continue;
      const hasAttachment = Boolean(l.attachment_storage_path);
      const hasNotes = Boolean(l.content_markdown && l.content_markdown.trim().length > 0);
      if (!hasAttachment && !hasNotes) continue;

      lessonIdsWithDocs.add(l.id);
      const cleanFile = l.attachment_storage_path
        ? formatCleanFileLabel(l.attachment_storage_path)
        : "";
      const extLabel = cleanFile
        ? getFileExtensionBadge(cleanFile, l.content_type.toUpperCase())
        : "NOTES";
      items.push({
        id: l.id,
        title: l.title,
        subtitle: cleanFile && cleanFile !== l.title ? cleanFile : undefined,
        kindLabel: hasAttachment ? `Lesson (${extLabel})` : "Lesson Notes",
        supported: true,
        uploadedAt: l.created_at ?? null,
      });
    }

    for (const r of data.learningResources) {
      if (r.course_id !== genCourseId) continue;
      const isExternalOnly = !r.storage_path && Boolean(r.external_url);
      const fileLabel = r.file_name || (r.storage_path ? formatCleanFileLabel(r.storage_path) : "");
      const extLabel = isExternalOnly
        ? "LINK (UNSUPPORTED)"
        : getFileExtensionBadge(fileLabel || r.title, r.resource_type.toUpperCase());
      items.push({
        id: r.id,
        title: r.title,
        subtitle: fileLabel && fileLabel !== r.title ? fileLabel : undefined,
        kindLabel: extLabel,
        supported: !isExternalOnly,
        uploadedAt: r.created_at ?? null,
      });
    }

    for (const m of data.assignmentMaterials) {
      if (m.course_id !== genCourseId) continue;
      const extLabel = getFileExtensionBadge(m.file_name, "FILE");
      items.push({
        id: m.id,
        title: m.file_name,
        kindLabel: `Assignment (${extLabel})`,
        supported: true,
        uploadedAt: m.created_at ?? null,
      });
    }

    const existingNames = new Set(
      items
        .flatMap((it) => [it.title.toLowerCase(), (it.subtitle ?? "").toLowerCase()])
        .filter(Boolean),
    );
    for (const doc of data.ingestedDocuments ?? []) {
      if (doc.courseId !== genCourseId) continue;
      if (doc.lessonId && lessonIdsWithDocs.has(doc.lessonId)) continue;
      if (existingNames.has(doc.sourceTitle.toLowerCase())) continue;
      const extLabel = getFileExtensionBadge(doc.sourceTitle, doc.sourceType.toUpperCase());
      items.push({
        id: doc.materialKey,
        title: doc.sourceTitle,
        subtitle: `${doc.chunkCount} indexed section(s)`,
        kindLabel: `AI Material (${extLabel})`,
        supported: true,
      });
    }

    return items;
  }, [
    data.lessons,
    data.learningResources,
    data.assignmentMaterials,
    data.ingestedDocuments,
    genCourseId,
  ]);

  const selectedExternalFiles = useMemo(
    () => externalSourceFiles.filter((f) => selectedExternalFileIds.includes(f.id)),
    [externalSourceFiles, selectedExternalFileIds],
  );

  function toggleGenType(
    type: "single_choice" | "multiple_choice" | "true_false" | "short_answer" | "essay",
  ) {
    setGenTypes((prev) => (prev.includes(type) ? prev.filter((t) => t !== type) : [...prev, type]));
  }

  async function handleQuickUploadSourceFile(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    for (const file of files) {
      await addExternalSourceFile(file);
    }
  }

  async function addExternalSourceFile(file: File): Promise<boolean> {
    if (!genCourseId) {
      const msg = "Select a course first before uploading a file.";
      setAiGenError(msg);
      toast.error(msg);
      return false;
    }

    const ext = (file.name.split(".").pop() ?? "").toLowerCase();
    const supportedMap: Record<
      string,
      {
        mime: string;
        bucket: ExternalSourceFile["bucket"];
      }
    > = {
      pdf: { mime: "application/pdf", bucket: "course-pdfs" },
      docx: {
        mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        bucket: "course-materials",
      },
      pptx: {
        mime: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
        bucket: "course-presentations",
      },
      txt: { mime: "text/plain", bucket: "course-materials" },
    };

    const meta = supportedMap[ext];
    if (!meta) {
      const msg =
        ext === "doc" || ext === "ppt"
          ? `Legacy .${ext} format is not supported. Please convert "${file.name}" to .${ext}x or .pdf.`
          : `Unsupported file type (.${ext || "unknown"}). Please upload a PDF, DOCX, PPTX, or TXT file.`;
      setAiGenError(msg);
      toast.error(msg);
      return false;
    }

    const supportedMimes = new Set([
      "application/pdf",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "application/vnd.openxmlformats-officedocument.presentationml.presentation",
      "text/plain",
    ]);
    if (file.type && !supportedMimes.has(file.type)) {
      const msg = `Unsupported MIME type ("${file.type}") for "${file.name}".`;
      setAiGenError(msg);
      toast.error(msg);
      return false;
    }

    if (file.size <= 0) {
      const msg = `The file "${file.name}" is empty (0 bytes).`;
      setAiGenError(msg);
      toast.error(msg);
      return false;
    }

    if (file.size > 50 * 1024 * 1024) {
      const msg = "File size exceeds 50 MB limit.";
      setAiGenError(msg);
      toast.error(msg);
      return false;
    }

    setLoadingState({
      isOpen: true,
      progress: 0,
      isCompleted: false,
      title: "Uploading Source File",
      description: `Please wait while we upload ${file.name}...`,
    });

    const interval = setInterval(() => {
      setLoadingState((prev) => ({
        ...prev,
        progress: prev.progress >= 90 ? 90 : prev.progress + 10,
      }));
    }, 300);

    setUploadingSourceFile(true);
    setAiGenError(null);
    try {
      const supabase = createSupabaseBrowserClient();
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const storagePath = `${genCourseId}/external-uploads/${Date.now()}_${safeName}`;

      const { error: uploadErr } = await supabase.storage
        .from(meta.bucket)
        .upload(storagePath, file, {
          upsert: false,
          contentType: meta.mime,
        });

      if (uploadErr) {
        setAiGenError(uploadErr.message);
        toast.error(uploadErr.message);
        return false;
      }

      // Temporary external upload: stored in Supabase Storage for this quiz
      // generation only. It is intentionally NOT added to the course library.
      const entry: ExternalSourceFile = {
        id: storagePath,
        name: file.name,
        size: file.size,
        mimeType: meta.mime,
        bucket: meta.bucket,
        storagePath,
      };
      setExternalSourceFiles((prev) => [...prev, entry]);
      toast.success(`Uploaded "${file.name}". It is available for this quiz generation only.`);
      return true;
    } catch {
      const msg = "Network error while uploading file.";
      setAiGenError(msg);
      toast.error(msg);
      return false;
    } finally {
      clearInterval(interval);
      setLoadingState((prev) => ({ ...prev, progress: 100, isCompleted: true }));
      setTimeout(() => setLoadingState((prev) => ({ ...prev, isOpen: false })), 1000);
      setUploadingSourceFile(false);
    }
  }

  function removeExternalSourceFile(id: string) {
    setExternalSourceFiles((prev) => prev.filter((f) => f.id !== id));
    setSelectedExternalFileIds((prev) => prev.filter((fid) => fid !== id));
  }

  function recordLiveStage(stage: ExamLoadingStageId, _label: string, detail?: string) {
    setActiveLoadingStage((prevStage) => {
      if (prevStage && prevStage !== stage) {
        setCompletedStages((done) => (done.includes(prevStage) ? done : [...done, prevStage]));
      }
      return stage;
    });
    if (detail) {
      setLoadingStageDetail(detail);
    }
  }

  async function handleGenerateAiQuiz() {
    if (generationLockRef.current || generatingAiQuiz || replacingIndex !== null) {
      return;
    }
    if (!genCourseId) {
      const msg = "Please select a course first.";
      setAiGenError(msg);
      toast.error(msg);
      return;
    }
    if (selectedMaterialIds.length === 0 && selectedExternalFileIds.length === 0) {
      const msg =
        "Please select at least one source file: an existing course material or an external file upload.";
      setAiGenError(msg);
      toast.error(msg);
      return;
    }
    if (genTypes.length === 0) {
      const msg = "Please select at least one question type.";
      setAiGenError(msg);
      toast.error(msg);
      return;
    }

    generationLockRef.current = true;
    setGeneratingAiQuiz(true);
    setAiGenError(null);
    setCompletedStages([]);
    setActiveLoadingStage("reading_file");
    setLoadingStageDetail("Connecting to server to read selected file...");

    try {
      const res = await fetch("/api/ai/teacher", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          courseId: genCourseId,
          mode: "exam_generator",
          prompt:
            genTopicFocus.trim() ||
            `Generate a ${genDifficulty} quiz grounded strictly in the selected lesson materials.`,
          questionCount: Math.max(1, Math.min(30, Number(genQuestionCount) || 5)),
          totalMarks: Math.max(1, Number(genTotalMarks) || 50),
          difficultyMix: genDifficulty,
          questionTypes: genTypes,
          examLanguage: genLanguage,
          materialIds: selectedMaterialIds,
          externalFiles: selectedExternalFiles.map((f) => ({
            name: f.name,
            mimeType: f.mimeType,
            storagePath: f.storagePath,
          })),
          streamStages: true,
        }),
      });

      const outcome = await consumeTeacherAiStream(res, recordLiveStage);

      if (!outcome.ok || !outcome.data) {
        const errMsg = outcome.error ?? "AI exam generation failed.";
        setAiGenError(errMsg);
        toast.error(errMsg);
        return;
      }

      setDraftQuestions(
        outcome.data.draftQuestions.map((dq) => ({
          ...dq,
          prompt: dq.prompt.replace(/^\[Draft for Teacher Review\]\s*/i, ""),
        })),
      );
      setGenDeadline(
        (current) =>
          current ||
          isoToDateTimeLocalString(new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()),
      );
      setSourceSummary(outcome.data.sourceSummary ?? null);
      const failedExternal = outcome.data.sourceSummary?.filesFailed ?? [];
      if (failedExternal.length > 0) {
        toast.warning(
          `Some selected files could not be processed: ${failedExternal
            .map((f) => f.name)
            .join(", ")}.`,
        );
      }

      if (!genTitle.trim()) {
        const fileBase = outcome.data.sourceSummary?.filesProcessed?.[0]
          ?.replace(/\.[^.]+$/, "")
          .trim();
        const derived =
          genTopicFocus.trim() ||
          (fileBase ? `Exam — ${fileBase}` : `AI Quiz — ${new Date().toLocaleDateString()}`);
        setGenTitle(derived.slice(0, 150));
      }
      toast.success(
        `Generated ${outcome.data.draftQuestions.length} grounded question(s) from selected file.`,
      );
    } catch {
      const msg =
        "Network error: Could not connect to the AI Exam Generator. Check your connection and retry.";
      setAiGenError(msg);
      toast.error(msg);
    } finally {
      generationLockRef.current = false;
      setGeneratingAiQuiz(false);
      setActiveLoadingStage(null);
      setLoadingStageDetail("");
      setCompletedStages([]);
    }
  }

  async function handleReplaceDraftQuestionWithAi(index: number) {
    if (generationLockRef.current || generatingAiQuiz || replacingIndex !== null) {
      return;
    }
    const current = draftQuestions[index];
    if (!current || !genCourseId) return;

    if (selectedMaterialIds.length === 0 && selectedExternalFileIds.length === 0) {
      const msg =
        "Select at least one source file above so the regenerated question stays grounded in your document.";
      setAiGenError(msg);
      toast.error(msg);
      return;
    }

    generationLockRef.current = true;
    setReplacingIndex(index);
    setAiGenError(null);
    try {
      const res = await fetch("/api/ai/teacher", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          courseId: genCourseId,
          mode: "question_replacement",
          prompt:
            genTopicFocus.trim() ||
            `Generate a fresh ${current.difficulty} ${current.questionType} question grounded strictly in the selected file.`,
          questionCount: 1,
          totalMarks: current.points,
          difficultyMix: current.difficulty,
          questionTypes: [current.questionType],
          examLanguage: genLanguage,
          materialIds: selectedMaterialIds,
          externalFiles: selectedExternalFiles.map((f) => ({
            name: f.name,
            mimeType: f.mimeType,
            storagePath: f.storagePath,
          })),
          existingQuestionPrompt: current.prompt,
          avoidPrompts: draftQuestions.map((q) => q.prompt),
          streamStages: false,
        }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        error?: string;
        data?: { draftQuestions: GeneratedDraftQuestion[] };
      };
      const replacement = json.data?.draftQuestions?.[0];
      if (!res.ok || !json.ok || !replacement) {
        const msg = json.error ?? "Failed to regenerate question from selected file.";
        setAiGenError(msg);
        toast.error(msg);
        return;
      }
      setDraftQuestions((prev) =>
        prev.map((item, i) =>
          i === index
            ? {
                ...replacement,
                points: current.points,
                prompt: replacement.prompt.replace(/^\[Draft for Teacher Review\]\s*/i, ""),
              }
            : item,
        ),
      );
      toast.success(`Question ${index + 1} regenerated from selected file.`);
    } catch {
      const msg = "Network error while regenerating question.";
      setAiGenError(msg);
      toast.error(msg);
    } finally {
      generationLockRef.current = false;
      setReplacingIndex(null);
    }
  }

  function handleAddBlankDraftQuestion() {
    setDraftQuestions((prev) => [
      ...prev,
      {
        prompt: "New question prompt...",
        questionType: "single_choice",
        difficulty: "medium",
        points: 5,
        explanation: "",
        options: [
          { optionText: "Option A", isCorrect: false },
          { optionText: "Option B", isCorrect: false },
          { optionText: "Option C", isCorrect: false },
          { optionText: "Option D", isCorrect: false },
        ],
      },
    ]);
  }

  function handleSaveGeneratedQuiz(status: "draft" | "published") {
    if (!genCourseId) {
      toast.error("Select a course first.");
      return;
    }
    if (draftQuestions.length === 0) {
      toast.error("Generate or add at least one question before saving.");
      return;
    }

    const finalTitle =
      genTitle.trim() || genTopicFocus.trim() || `AI Quiz — ${new Date().toLocaleDateString()}`;

    startTransition(async () => {
      const res = await teacherSaveGeneratedQuizAction({
        courseId: genCourseId,
        title: finalTitle,
        description: genTopicFocus || undefined,
        durationMinutes: Number(genDurationMinutes) || 30,
        totalPoints: Number(genTotalMarks) || 50,
        passingScore: 60,
        maxAttempts: Number(genMaxAttempts) || 1,
        availableUntil: genDeadline ? new Date(genDeadline).toISOString() : null,
        status,
        materialIds: selectedMaterialIds,
        questions: draftQuestions,
      });

      if (!res.ok) {
        toast.error(res.error);
        return;
      }

      toast.success(
        status === "published"
          ? `Quiz "${finalTitle}" published (${res.data.questionCount} questions)!`
          : `Quiz "${finalTitle}" saved as draft.`,
      );
      setSelectedExamId(res.data.examId);
      setDraftQuestions([]);
      setGenTitle("");
      setActiveTab("exams");
      router.refresh();
    });
  }

  function openNewExamModal() {
    if (data.courses.length === 0) {
      toast.error("Create a course first before creating a quiz.");
      return;
    }
    setEditingExamId(undefined);
    setExamCourseId(data.courses[0]!.id);
    setExamChapterId("none");
    setExamClassId("none");
    setAssignedStudentIds([]);
    setExamTitle("");
    setExamDescription("");
    setExamInstructions(
      "Answer all questions carefully. Focus loss and tab switching are logged during timed attempts.",
    );
    setExamDuration("45");
    setExamTotalPoints("100");
    setExamPassingScore("60");
    setExamMaxAttempts("1");
    setExamRandomCount("0");
    setExamVersionCount("1");
    setExamAvailableUntil(
      isoToDateTimeLocalString(new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()),
    );
    setExamEffectiveStartIso(null);
    setExamFieldErrors({});
    setShuffleQuestions(true);
    setShuffleOptions(true);
    setStrictProctoring(true);
    setCameraMonitoringEnabled(true);
    setAllowAnswerReview(true);
    setRetentionDays("30");
    setShowResultsImmediately(true);
    setExamStatus("draft");
    setExamDialogOpen(true);
  }

  function openEditExamModal(exam: DbTableRow<"exams">) {
    setEditingExamId(exam.id);
    setExamCourseId(exam.course_id);
    setExamChapterId(exam.chapter_id ?? "none");
    setExamClassId(exam.class_id ?? "none");
    setAssignedStudentIds(exam.assigned_student_ids ?? []);
    setExamTitle(exam.title);
    setExamDescription(exam.description ?? "");
    setExamInstructions(exam.instructions ?? "");
    setExamDuration(String(exam.duration_minutes));
    setExamTotalPoints(String(exam.total_points));
    setExamPassingScore(String(exam.passing_score));
    setExamMaxAttempts(String(exam.max_attempts));
    setExamRandomCount(String(exam.random_question_count ?? 0));
    setExamVersionCount(String(exam.version_count ?? 1));
    setExamAvailableUntil(
      exam.available_until ? isoToDateTimeLocalString(exam.available_until) : "",
    );
    setExamEffectiveStartIso(exam.available_from ?? exam.created_at ?? null);
    setShuffleQuestions(exam.shuffle_questions);
    setShuffleOptions(exam.shuffle_options);
    setStrictProctoring(exam.strict_proctoring);
    setCameraMonitoringEnabled(true);
    setAllowAnswerReview(exam.allow_answer_review);
    setRetentionDays(String(exam.retention_days ?? 30));
    setShowResultsImmediately(exam.show_results_immediately);
    setExamStatus(exam.status);
    setExamFieldErrors({});
    setExamDialogOpen(true);
  }

  function toggleAssignedStudent(studentId: string) {
    setAssignedStudentIds((prev) =>
      prev.includes(studentId) ? prev.filter((id) => id !== studentId) : [...prev, studentId],
    );
  }

  function handleSaveExam() {
    const errors: Record<string, string> = {};

    const title = examTitle.trim();
    if (title.length < 3) {
      errors.title = "Title must be at least 3 characters.";
    } else if (title.length > 160) {
      errors.title = "Title must be 160 characters or fewer.";
    }

    if (examDescription.trim().length > 4000) {
      errors.description = "Description must be 4000 characters or fewer.";
    }

    const duration = Number(examDuration);
    if (!Number.isFinite(duration) || duration < 1 || duration > 360) {
      errors.duration = "Duration must be between 1 and 360 minutes.";
    }

    const totalPoints = Number(examTotalPoints);
    if (!Number.isFinite(totalPoints) || totalPoints < 1 || totalPoints > 1000) {
      errors.totalPoints = "Total points must be between 1 and 1000.";
    }

    const passingScore = Number(examPassingScore);
    if (!Number.isFinite(passingScore) || passingScore < 1 || passingScore > 100) {
      errors.passingScore = "Passing score must be between 1 and 100.";
    }

    const maxAttempts = Number(examMaxAttempts);
    if (!Number.isFinite(maxAttempts) || maxAttempts < 1 || maxAttempts > 10) {
      errors.maxAttempts = "Max attempts must be between 1 and 10.";
    }

    const untilIso = examAvailableUntil ? dateTimeLocalToIso(examAvailableUntil) : null;

    if (examAvailableUntil && !untilIso) {
      errors.deadline = "Enter a valid deadline.";
    } else if (untilIso) {
      const untilMs = new Date(untilIso).getTime();
      const startMs = examEffectiveStartIso
        ? new Date(examEffectiveStartIso).getTime()
        : currentEpochMs();
      if (untilMs < currentEpochMs() - 2 * 60 * 1000) {
        errors.deadline = "Deadline cannot be in the past.";
      } else if (untilMs <= startMs) {
        errors.deadline = "Deadline must be later than the availability start time.";
      }
    }

    setExamFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      toast.error(Object.values(errors)[0]!);
      return;
    }

    startTransition(async () => {
      const res = await teacherSaveExamAction({
        id: editingExamId,
        courseId: examCourseId,
        chapterId: examChapterId === "none" ? null : examChapterId,
        classId: examClassId === "none" ? null : examClassId,
        assignedStudentIds,
        title: examTitle,
        description: examDescription,
        instructions: examInstructions,
        durationMinutes: Number(examDuration),
        totalPoints: Number(examTotalPoints),
        passingScore: Number(examPassingScore),
        maxAttempts: Number(examMaxAttempts),
        randomQuestionCount: Number(examRandomCount) || null,
        versionCount: Number(examVersionCount) || 1,
        availableUntil: untilIso,
        shuffleQuestions,
        shuffleOptions,
        strictProctoring,
        cameraMonitoringEnabled,
        allowAnswerReview,
        retentionDays: Number(retentionDays) || 30,
        showResultsImmediately,
        status: examStatus,
      });

      if (!res.ok) {
        toast.error(res.error);
        return;
      }

      toast.success(t.exams.examSavedToast);
      setExamDialogOpen(false);
      setSelectedExamId(res.data.id);
      router.refresh();
    });
  }

  function applyQuestionTypeDefaults(
    type: "single_choice" | "multiple_choice" | "true_false" | "short_answer" | "essay",
  ) {
    setQuestionType(type);
    if (type === "true_false") {
      setQuestionOptions([
        { optionText: "True", isCorrect: true },
        { optionText: "False", isCorrect: false },
      ]);
    } else if (type === "single_choice" || type === "multiple_choice") {
      setQuestionOptions([
        { optionText: "Option A", isCorrect: false },
        { optionText: "Option B", isCorrect: false },
        { optionText: "Option C", isCorrect: false },
        { optionText: "Option D", isCorrect: false },
      ]);
    } else {
      setQuestionOptions([]);
    }
  }

  function openNewQuestionModal() {
    if (!activeExam) {
      toast.error("Select or create a quiz first.");
      return;
    }
    setEditingQuestionId(undefined);
    applyQuestionTypeDefaults("single_choice");
    setQuestionDifficulty("medium");
    setQuestionPoints("5");
    setQuestionOrder(String(examQuestions.length + 1));
    setQuestionPrompt("");
    setQuestionExplanation("");
    setQuestionMediaUrl("");
    setQuestionDialogOpen(true);
  }

  function openEditQuestionModal(q: DbTableRow<"questions">) {
    setEditingQuestionId(q.id);
    setQuestionType(q.question_type);
    setQuestionDifficulty(q.difficulty);
    setQuestionPoints(String(q.points));
    setQuestionOrder(String(q.position));
    setQuestionPrompt(q.prompt);
    setQuestionExplanation(q.explanation ?? "");
    setQuestionMediaUrl(q.media_url ?? "");
    const existingOpts = data.questionOptions
      .filter((o) => o.question_id === q.id)
      .map((o) => ({
        optionText: o.option_text,
        isCorrect: o.is_correct,
      }));

    setQuestionOptions(existingOpts);
    setQuestionDialogOpen(true);
  }

  async function handleDiagramUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !activeExam) return;
    if (!["image/jpeg", "image/png", "image/webp", "image/avif"].includes(file.type)) {
      toast.error("Only JPG, PNG, WEBP, or AVIF diagram images are supported.");
      return;
    }

    setUploadingDiagram(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const storagePath = `${activeExam.course_id}/exam_diagrams_${Date.now()}_${safeName}`;
      const { error } = await supabase.storage
        .from("course-thumbnails")
        .upload(storagePath, file, { upsert: false });

      if (error) {
        toast.error(error.message);
        return;
      }

      const { data: pub } = supabase.storage.from("course-thumbnails").getPublicUrl(storagePath);

      setQuestionMediaUrl(pub.publicUrl);
      toast.success("Diagram uploaded.");
    } finally {
      setUploadingDiagram(false);
    }
  }

  function handleSaveQuestion() {
    if (!activeExam) return;
    startTransition(async () => {
      const res = await teacherSaveQuestionAction({
        id: editingQuestionId,
        examId: activeExam.id,
        courseId: activeExam.course_id,
        questionType,
        difficulty: questionDifficulty,
        prompt: questionPrompt,
        explanation: questionExplanation,
        points: Number(questionPoints),
        positionOrder: Number(questionOrder),
        mediaUrl: questionMediaUrl || null,
        isInBank:
          data.questions.find((question) => question.id === editingQuestionId)?.is_in_bank ?? false,
        options: questionType === "essay" || questionType === "short_answer" ? [] : questionOptions,
      });

      if (!res.ok) {
        toast.error(res.error);
        return;
      }

      toast.success(t.exams.questionSavedToast);
      setQuestionDialogOpen(false);
      router.refresh();
    });
  }

  function handleDeleteQuestion(questionId: string) {
    if (!activeExam) return;
    startTransition(async () => {
      const res = await teacherDeleteQuestionAction({
        questionId,
        courseId: activeExam.course_id,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(t.exams.questionDeletedToast);
      router.refresh();
    });
  }

  function handleDeleteExam(exam: { id: string; course_id: string; title: string }) {
    const confirmed = window.confirm(
      `Delete quiz "${exam.title}"? This permanently removes the quiz and all of its questions, student attempts, and results. This cannot be undone.`,
    );
    if (!confirmed) return;
    startTransition(async () => {
      const res = await teacherDeleteExamAction({
        examId: exam.id,
        courseId: exam.course_id,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(`Quiz "${exam.title}" deleted.`);
      if (selectedExamId === exam.id) {
        setSelectedExamId(data.exams.find((e) => e.id !== exam.id)?.id ?? "");
      }
      router.refresh();
    });
  }

  const reviewRequiredAttemptsPanel = reviewRequiredAttempts.length > 0 && (
    <div className="space-y-3 rounded-xl border border-destructive/40 bg-destructive/5 p-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <AlertTriangle className="size-4 text-destructive" />
            {reviewUi.panelTitle}
          </h3>
          <p className="mt-1 text-xs text-muted-foreground">
            {reviewUi.panelDescription}
          </p>
        </div>
        <Badge variant="destructive">{filteredReviewRequiredAttempts.length}</Badge>
      </div>
      {filteredReviewRequiredAttempts.length === 0 ? (
        <p className="rounded-lg border border-border/70 p-3 text-xs text-muted-foreground">
          {reviewUi.noMatches}
        </p>
      ) : (
        filteredReviewRequiredAttempts.map((att) => {
          const exam = data.exams.find((e) => e.id === att.examId);
          const student = data.assignedStudents.find((s) => s.id === att.studentId);
          const latestViolation = data.proctoringEvents.find(
            (event) =>
              event.attemptId === att.attemptId &&
              (proctoringEventFilter === "all" ||
                event.violationType === proctoringEventFilter),
          );
          return (
            <div
              key={att.attemptId}
              className={cn(
                "flex flex-col justify-between gap-3 rounded-lg border bg-background/50 p-3 sm:flex-row sm:items-center",
                att.attemptId === notificationAttemptId
                  ? "border-emerald-500/60 ring-1 ring-emerald-500/30"
                  : "border-destructive/30",
              )}
            >
              <div className="flex min-w-0 flex-col gap-1">
                <p className="truncate font-semibold text-foreground">
                  {student?.fullName ?? reviewUi.student}
                </p>
                <p className="truncate text-[11px] text-muted-foreground">
                  {exam?.title ?? reviewUi.examination} • {att.pausedReason ?? reviewUi.proctoringEvent}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  {reviewUi.violations}: {att.violationsCount} • {reviewUi.warnings}: {att.warningCount}/5
                </p>
                {latestViolation && (
                  <p className="text-[11px] text-muted-foreground">
                    {reviewUi.latest}: {latestViolation.violationType.replace(/_/g, " ")} •{" "}
                    {latestViolation.severity} •{" "}
                    {latestViolation.occurredAt.replace("T", " ").slice(0, 19)} UTC
                    {typeof latestViolation.confidence === "number"
                      ? ` • ${reviewUi.confidence} ${(latestViolation.confidence * 100).toFixed(1)}%`
                      : ""}
                  </p>
                )}
              </div>
              <div className="flex shrink-0 flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setSelectedExamId(att.examId);
                    toast.info(
                      `Review ${att.pausedReason ?? "the proctoring violation"} for attempt ${att.attemptId}.`,
                    );
                  }}
                >
                  <Eye className="mr-1 size-3" />
                  <span>{reviewUi.reviewViolation}</span>
                </Button>
                <Button
                  type="button"
                  variant="gold"
                  size="sm"
                  disabled={isPending}
                  onClick={() => void handleApproveResume(att.attemptId)}
                >
                  <UserCheck className="mr-1 size-3" />
                  <span>{reviewUi.allowContinue}</span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isPending}
                  onClick={() => void handleKeepPaused(att.attemptId)}
                >
                  <ShieldCheck className="mr-1 size-3" />
                  <span>{reviewUi.keepPaused}</span>
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  onClick={() => openCancelDialog(att.attemptId)}
                >
                  <UserX className="mr-1 size-3" />
                  <span>{reviewUi.cancelZero}</span>
                </Button>
              </div>
            </div>
          );
        })
      )}
    </div>
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">{t.exams.title}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{t.exams.subtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="gold" size="sm" onClick={() => setActiveTab("ai-generator")}>
            <Sparkles className="size-4" />
            <span>{t.aiAssistant.tabExamGenerator}</span>
          </Button>
          <Button variant="outline" size="sm" onClick={openNewExamModal}>
            <Plus className="size-4" />
            <span>{t.exams.createExam}</span>
          </Button>
        </div>
      </div>

      {data.expirationFailures.length > 0 && (
        <div className="rounded-xl border border-destructive/50 bg-destructive/10 p-3.5 text-xs text-destructive">
          <p className="font-semibold">
            Some expired examinations could not be finalized automatically.
          </p>
          <p className="mt-1 text-muted-foreground">
            The following exams failed to expire and may show incomplete results. Refresh to retry.
          </p>
          <ul className="mt-1.5 list-inside list-disc">
            {data.expirationFailures.map((f) => (
              <li key={f.examId}>{f.examTitle}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <Button
          variant={activeTab === "exams" ? "gold" : "outline"}
          size="sm"
          onClick={() => setActiveTab("exams")}
        >
          {t.exams.tabExams} ({data.exams.length})
        </Button>
        <Button
          variant={activeTab === "ai-generator" ? "gold" : "outline"}
          size="sm"
          onClick={() => setActiveTab("ai-generator")}
        >
          <Sparkles className="size-3.5" />
          <span>{t.aiAssistant.tabExamGenerator}</span>
        </Button>
        <Button
          variant={activeTab === "builder" ? "gold" : "outline"}
          size="sm"
          onClick={() => setActiveTab("builder")}
        >
          {t.exams.tabBuilder}
        </Button>
        <Button
          variant={activeTab === "roster" ? "gold" : "outline"}
          size="sm"
          onClick={() => setActiveTab("roster")}
        >
          <Users className="size-3.5" />
          <span>{t.students.tabRoster}</span>
        </Button>
      </div>

      {activeTab === "exams" && (
        <div>
          {data.exams.length === 0 ? (
            <EmptyState
              icon={ClipboardCheck}
              title={t.common.noRecordsTitle}
              description={t.common.noRecordsDescription}
              actions={
                <div className="flex gap-2">
                  <Button variant="gold" size="sm" onClick={() => setActiveTab("ai-generator")}>
                    <Sparkles className="size-4" />
                    <span>{t.aiAssistant.tabExamGenerator}</span>
                  </Button>
                  <Button variant="outline" size="sm" onClick={openNewExamModal}>
                    <Plus className="size-4" />
                    <span>{t.exams.createExam}</span>
                  </Button>
                </div>
              }
            />
          ) : (
            <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
              {data.exams.map((exam) => {
                const course = data.courses.find((c) => c.id === exam.course_id);
                const qCount = data.questions.filter((q) => q.exam_id === exam.id).length;
                const completedCount = new Set(
                  data.examAttemptsSummary
                    .filter((a) => a.examId === exam.id)
                    .map((a) => a.studentId),
                ).size;
                const enrolledCount = data.enrollments.filter(
                  (e) => e.courseId === exam.course_id,
                ).length;
                const isSelected = exam.id === activeExamId;

                return (
                  <Card
                    key={exam.id}
                    className={isSelected ? "border-emerald-500/60 shadow-md" : "border-border/80"}
                  >
                    <CardHeader className="pb-3">
                      <div className="flex items-center justify-between gap-2">
                        <Badge variant="outline" className="max-w-44 truncate text-xs">
                          {course?.title ?? "Course"}
                        </Badge>
                        <Badge variant={exam.status === "published" ? "gold" : "outline"}>
                          {exam.status}
                        </Badge>
                      </div>
                      <CardTitle className="mt-2 text-base">{exam.title}</CardTitle>
                      <CardDescription className="line-clamp-2">
                        {exam.instructions || "Standard timed quiz."}
                      </CardDescription>
                    </CardHeader>

                    <CardContent className="space-y-2.5 text-xs text-muted-foreground">
                      <div className="grid grid-cols-4 gap-2 rounded-lg border border-border/70 bg-muted/40 p-2.5 text-center">
                        <div>
                          <p className="font-semibold text-foreground">{qCount}</p>
                          <p className="text-[11px]">{t.aiAssistant.questionCountLabel}</p>
                        </div>
                        <div>
                          <p className="font-semibold text-foreground">{exam.duration_minutes}m</p>
                          <p className="text-[11px]">{t.exams.durationMinutesLabel}</p>
                        </div>
                        <div>
                          <p className="font-semibold text-foreground">
                            {Number(exam.total_points)}
                          </p>
                          <p className="text-[11px]">{t.exams.totalPointsLabel}</p>
                        </div>
                        <div>
                          <p className="font-semibold text-foreground">
                            {completedCount}/{enrolledCount}
                          </p>
                          <p className="text-[11px]">{t.exams.attemptsTakenLabel}</p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant="outline">
                          {t.exams.maxAttemptsLabel}: {exam.max_attempts}
                        </Badge>
                        {exam.available_until && (
                          <Badge variant="outline">Due {exam.available_until.slice(0, 10)}</Badge>
                        )}
                        {exam.shuffle_questions && (
                          <Badge variant="outline">
                            <Shuffle className="mr-1 size-3" />
                            Randomized
                          </Badge>
                        )}
                        {exam.strict_proctoring && (
                          <Badge variant="gold">
                            <ShieldCheck className="mr-1 size-3" />
                            Focus Log
                          </Badge>
                        )}
                      </div>
                    </CardContent>

                    <CardFooter className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-3">
                      <div className="flex gap-1.5">
                        <Button
                          variant={isSelected ? "gold" : "outline"}
                          size="sm"
                          onClick={() => {
                            setSelectedExamId(exam.id);
                            setActiveTab("builder");
                          }}
                        >
                          <Layers className="size-3.5" />
                          <span>Questions</span>
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setSelectedExamId(exam.id);
                            setActiveTab("roster");
                          }}
                        >
                          <Users className="size-3.5" />
                          <span>Students</span>
                        </Button>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Button variant="ghost" size="sm" onClick={() => openEditExamModal(exam)}>
                          <Edit3 className="size-3.5" />
                          <span>{t.common.edit}</span>
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-destructive hover:text-destructive"
                          onClick={() => handleDeleteExam(exam)}
                        >
                          <Trash2 className="size-3.5" />
                          <span>{t.common.delete}</span>
                        </Button>
                      </div>
                    </CardFooter>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {activeTab === "ai-generator" && (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Sparkles className="size-4 text-emerald-500" />
                <span>{t.aiAssistant.tabExamGenerator}</span>
              </CardTitle>
              <CardDescription>
                Generate course-grounded quizzes with Learnix AI, edit or replace any question,
                preview, and save as Draft or Publish.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 text-xs">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="space-y-1.5 sm:col-span-2">
                  <Label>Course *</Label>
                  <select
                    className={cn(fieldBase, "h-9 w-full")}
                    value={genCourseId}
                    onChange={(e) => {
                      setGenCourseId(e.target.value);
                      setSelectedMaterialIds([]);
                      setAiGenError(null);
                    }}
                  >
                    {data.courses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <Label>{t.exams.examTitleLabel}</Label>
                  <Input
                    value={genTitle}
                    onChange={(e) => setGenTitle(e.target.value)}
                    placeholder="Leave blank to auto-name from the selected materials"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label>{t.aiAssistant.questionCountLabel}</Label>
                  <Input
                    type="number"
                    min={1}
                    max={30}
                    value={genQuestionCount}
                    onChange={(e) => setGenQuestionCount(e.target.value)}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label>
                    Total Marks{" "}
                    <span className="font-normal text-muted-foreground">
                      (
                      {(
                        Math.max(1, Number(genTotalMarks) || 50) /
                        Math.max(1, Math.min(30, Number(genQuestionCount) || 5))
                      ).toFixed(1)}{" "}
                      pts/q)
                    </span>
                  </Label>
                  <Input
                    type="number"
                    min={1}
                    max={1000}
                    value={genTotalMarks}
                    onChange={(e) => setGenTotalMarks(e.target.value)}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label>{t.aiAssistant.difficultyMixLabel}</Label>
                  <select
                    className={cn(fieldBase, "h-9 w-full")}
                    value={genDifficulty}
                    onChange={(e) =>
                      setGenDifficulty(e.target.value as "balanced" | "easy" | "medium" | "hard")
                    }
                  >
                    <option value="balanced">{t.common.balanced}</option>
                    <option value="easy">{t.common.easy}</option>
                    <option value="medium">{t.common.medium}</option>
                    <option value="hard">{t.common.hard}</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <Label>{t.courses.languageLabel}</Label>
                  <select
                    className={cn(fieldBase, "h-9 w-full")}
                    value={genLanguage}
                    onChange={(e) =>
                      setGenLanguage(e.target.value as "auto" | "en" | "ar" | "fr" | "de" | "it")
                    }
                  >
                    <option value="auto">{examUi.examLanguages.auto}</option>
                    <option value="en">{examUi.examLanguages.en}</option>
                    <option value="ar">{examUi.examLanguages.ar}</option>
                    <option value="fr">{examUi.examLanguages.fr}</option>
                    <option value="de">{examUi.examLanguages.de}</option>
                    <option value="it">{examUi.examLanguages.it}</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <Label>{t.exams.durationMinutesLabel}</Label>
                  <Input
                    type="number"
                    min={5}
                    max={360}
                    value={genDurationMinutes}
                    onChange={(e) => setGenDurationMinutes(e.target.value)}
                  />
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <Label>{t.exams.availableUntilLabel}</Label>
                  <Input
                    type="datetime-local"
                    min={getNowDateTimeLocalString()}
                    value={genDeadline}
                    onChange={(e) => setGenDeadline(e.target.value)}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label>{t.exams.maxAttemptsLabel}</Label>
                  <Input
                    type="number"
                    min={1}
                    max={10}
                    value={genMaxAttempts}
                    onChange={(e) => setGenMaxAttempts(e.target.value)}
                  />
                </div>

                <div className="space-y-1.5 sm:col-span-4">
                  <Label>{t.exams.questionTypeLabel}</Label>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {(
                      [
                        ["single_choice", t.exams.typeSingleChoice],
                        ["multiple_choice", t.exams.typeMultipleChoice],
                        ["true_false", t.exams.typeTrueFalse],
                        ["short_answer", t.exams.typeShortAnswer],
                        ["essay", t.exams.typeEssay],
                      ] as const
                    ).map(([typeKey, label]) => {
                      const active = genTypes.includes(typeKey);
                      return (
                        <Button
                          key={typeKey}
                          type="button"
                          size="sm"
                          variant={active ? "gold" : "outline"}
                          onClick={() => toggleGenType(typeKey)}
                        >
                          {label}
                        </Button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-1.5 sm:col-span-4">
                  <Label>{t.aiAssistant.topicPromptLabel}</Label>
                  <Textarea
                    rows={2}
                    value={genTopicFocus}
                    onChange={(e) => setGenTopicFocus(e.target.value)}
                    placeholder="Optional: specify sections, concepts, or formulas within the selected file to emphasize..."
                  />
                </div>
              </div>

              <div className="space-y-4">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <Label>Select Uploaded Course Materials *</Label>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        Select one or more files. Questions are generated strictly from the actual
                        text inside each selected file.
                      </p>
                    </div>
                    <label
                      className={cn(
                        "inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-border px-3 text-xs font-medium text-foreground transition-colors hover:border-emerald-500/50 hover:bg-emerald-500/5",
                        (uploadingSourceFile || generatingAiQuiz) &&
                          "pointer-events-none opacity-50",
                      )}
                    >
                      {uploadingSourceFile ? (
                        <Loader2 className="size-3.5 animate-spin text-emerald-500" />
                      ) : (
                        <Upload className="size-3.5 text-emerald-500" />
                      )}
                      Upload File (PDF/DOCX/PPTX/TXT)
                      <input
                        type="file"
                        multiple
                        accept=".pdf,.docx,.pptx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.presentationml.presentation,text/plain"
                        className="sr-only"
                        disabled={uploadingSourceFile || generatingAiQuiz}
                        onChange={(e) => void handleQuickUploadSourceFile(e)}
                      />
                    </label>
                  </div>
                  <div className="max-h-56 min-h-20 space-y-1 overflow-y-auto rounded-lg border border-border bg-muted/30 p-2">
                    {selectableCourseMaterials.map((item) => {
                      const isSelected = selectedMaterialIds.includes(item.id);
                      return (
                        <label
                          key={item.id}
                          className={cn(
                            "flex items-center justify-between gap-2 rounded-md p-2 transition select-none",
                            item.supported
                              ? "cursor-pointer hover:bg-emerald-500/10"
                              : "cursor-not-allowed opacity-60",
                            isSelected && "bg-emerald-500/10 ring-1 ring-emerald-500/40",
                          )}
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <input
                              type="checkbox"
                              disabled={!item.supported || generatingAiQuiz}
                              checked={isSelected}
                              onChange={(e) => {
                                setAiGenError(null);
                                if (e.target.checked) {
                                  setSelectedMaterialIds((prev) =>
                                    prev.includes(item.id) ? prev : [...prev, item.id],
                                  );
                                } else {
                                  setSelectedMaterialIds((prev) =>
                                    prev.filter((id) => id !== item.id),
                                  );
                                }
                              }}
                              className="size-4 accent-emerald-500"
                            />
                            <FileText className="size-3.5 shrink-0 text-emerald-500" />
                            <div className="min-w-0">
                              <p className="truncate text-xs font-medium text-foreground">
                                {item.title}
                              </p>
                              {item.subtitle && (
                                <p className="truncate text-[11px] text-muted-foreground">
                                  {item.subtitle}
                                </p>
                              )}
                              {item.uploadedAt && (
                                <p className="truncate text-[11px] text-muted-foreground">
                                  Uploaded: {new Date(item.uploadedAt).toLocaleDateString()}
                                </p>
                              )}
                            </div>
                          </div>
                          <div className="flex shrink-0 items-center gap-2">
                            <Badge variant="outline" className="text-[10px]">
                              {item.kindLabel}
                            </Badge>
                            {isSelected && (
                              <button
                                type="button"
                                aria-label={`Remove ${item.title}`}
                                onClick={(e) => {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  setSelectedMaterialIds((prev) =>
                                    prev.filter((id) => id !== item.id),
                                  );
                                }}
                                className="rounded p-0.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                              >
                                <X className="size-3.5" />
                              </button>
                            )}
                          </div>
                        </label>
                      );
                    })}
                    {externalSourceFiles.map((file) => {
                      const isSelected = selectedExternalFileIds.includes(file.id);
                      return (
                        <div
                          key={file.id}
                          className={cn(
                            "flex items-center justify-between gap-2 rounded-md p-2",
                            isSelected && "bg-emerald-500/10 ring-1 ring-emerald-500/40",
                          )}
                        >
                          <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5">
                            <input
                              type="checkbox"
                              disabled={generatingAiQuiz}
                              checked={isSelected}
                              onChange={(e) => {
                                setAiGenError(null);
                                setSelectedExternalFileIds((prev) =>
                                  e.target.checked
                                    ? prev.includes(file.id)
                                      ? prev
                                      : [...prev, file.id]
                                    : prev.filter((id) => id !== file.id),
                                );
                              }}
                              className="size-4 accent-emerald-500"
                            />
                            <FileText className="size-3.5 shrink-0 text-emerald-500" />
                            <span className="truncate text-xs font-medium text-foreground">
                              {file.name}
                            </span>
                            <Badge variant="outline" className="shrink-0 text-[10px]">
                              {file.bucket === "course-pdfs"
                                ? "PDF"
                                : file.bucket === "course-presentations"
                                  ? "PPTX"
                                  : file.mimeType.includes("wordprocessingml")
                                    ? "DOCX"
                                    : "TXT"}
                            </Badge>
                          </label>
                          <button
                            type="button"
                            aria-label={`Remove ${file.name}`}
                            onClick={() => removeExternalSourceFile(file.id)}
                            className="rounded p-0.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                          >
                            <X className="size-3.5" />
                          </button>
                        </div>
                      );
                    })}
                    {selectableCourseMaterials.length === 0 && externalSourceFiles.length === 0 && (
                      <p className="py-5 text-center text-xs text-muted-foreground">
                        No course files uploaded for this course yet. Click{" "}
                        <span className="font-semibold text-foreground">
                          {t.aiAssistant.uploadPdfSourceLabel}
                        </span>{" "}
                        above or
                        add files inside your course lessons.
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {aiGenError && (
                <div
                  role="alert"
                  className="flex items-start justify-between gap-3 rounded-xl border border-destructive/50 bg-destructive/10 p-3 text-xs text-destructive"
                >
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                    <p className="leading-relaxed font-medium">{aiGenError}</p>
                  </div>
                  <button
                    type="button"
                    aria-label="Dismiss error"
                    onClick={() => setAiGenError(null)}
                    className="rounded p-0.5 text-destructive/80 hover:bg-destructive/15 hover:text-destructive"
                  >
                    <X className="size-3.5" />
                  </button>
                </div>
              )}

              {generatingAiQuiz && (
                <div
                  aria-live="polite"
                  className="space-y-2.5 rounded-xl border border-emerald-500/40 bg-emerald-500/5 p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
                      <Loader2 className="size-4 animate-spin text-emerald-500" />
                      <span>
                        {EXAM_LOADING_STAGES.find((s) => s.id === activeLoadingStage)?.label ??
                          "Processing selected file"}
                        ...
                      </span>
                    </div>
                    {loadingStageDetail && (
                      <span className="truncate text-[11px] text-muted-foreground">
                        {loadingStageDetail}
                      </span>
                    )}
                  </div>
                  <div className="grid gap-1.5 sm:grid-cols-5">
                    {EXAM_LOADING_STAGES.map((stage) => {
                      const isDone = completedStages.includes(stage.id);
                      const isCurrent = activeLoadingStage === stage.id;
                      return (
                        <div
                          key={stage.id}
                          className={cn(
                            "flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] transition-colors",
                            isCurrent
                              ? "border-emerald-500/60 bg-emerald-500/15 font-semibold text-foreground"
                              : isDone
                                ? "border-emerald-500/30 bg-emerald-500/5 text-emerald-600 dark:text-emerald-400"
                                : "border-border/60 bg-background/40 text-muted-foreground",
                          )}
                        >
                          {isDone ? (
                            <CheckCircle2 className="size-3.5 shrink-0 text-emerald-500" />
                          ) : isCurrent ? (
                            <Loader2 className="size-3.5 shrink-0 animate-spin text-emerald-500" />
                          ) : (
                            <span className="size-2 shrink-0 rounded-full bg-muted-foreground/40" />
                          )}
                          <span className="truncate">{stage.label}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <Button
                  variant="gold"
                  disabled={generatingAiQuiz || replacingIndex !== null || uploadingSourceFile}
                  onClick={() => void handleGenerateAiQuiz()}
                >
                  {generatingAiQuiz ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <Sparkles className="size-4" />
                  )}
                  <span>
                    {generatingAiQuiz
                      ? "Generating from Selected File..."
                      : t.aiAssistant.tabExamGenerator}
                  </span>
                </Button>
                <Button
                  variant="outline"
                  type="button"
                  disabled={generatingAiQuiz}
                  onClick={handleAddBlankDraftQuestion}
                >
                  <Plus className="size-4" />
                  <span>{t.exams.addQuestion}</span>
                </Button>
              </div>
            </CardContent>
          </Card>

          {draftQuestions.length > 0 && (
            <Card className="border-emerald-500/40">
              <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1">
                  <CardTitle className="text-base">
                    Editable Quiz Questions ({draftQuestions.length})
                  </CardTitle>
                  <CardDescription>
                    Total Marks:{" "}
                    {draftQuestions.reduce((s, q) => s + Number(q.points || 0), 0).toFixed(1)} •
                    Review, edit, add, delete, or regenerate questions before saving.
                  </CardDescription>
                  {sourceSummary && sourceSummary.filesProcessed.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5 text-[11px] text-emerald-600 dark:text-emerald-400">
                      <BookOpen className="size-3.5 shrink-0" />
                      <span>
                        Grounded in: {sourceSummary.filesProcessed.join(", ")} (
                        {sourceSummary.totalWords.toLocaleString()} words
                        {sourceSummary.usedOcr ? " • OCR applied" : ""})
                      </span>
                    </div>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={generatingAiQuiz || replacingIndex !== null || isPending}
                    onClick={() => void handleGenerateAiQuiz()}
                  >
                    {generatingAiQuiz ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <RefreshCw className="size-3.5 text-emerald-500" />
                    )}
                    <span>{t.exams.tabBuilder}</span>
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => setPreviewQuizOpen(true)}>
                    <Eye className="size-3.5" />
                    <span>{t.exams.selectExamPrompt}</span>
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={isPending || generatingAiQuiz}
                    onClick={() => handleSaveGeneratedQuiz("draft")}
                  >
                    Save Draft
                  </Button>
                  <Button
                    variant="gold"
                    size="sm"
                    disabled={isPending || generatingAiQuiz}
                    onClick={() => handleSaveGeneratedQuiz("published")}
                  >
                    Publish Quiz
                  </Button>
                </div>
              </CardHeader>

              <CardContent className="space-y-4 text-xs">
                {draftQuestions.map((dq, idx) => (
                  <div
                    key={idx}
                    className="space-y-3 rounded-xl border border-border/80 bg-background/80 p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="outline" className="font-mono">
                          Q{idx + 1}
                        </Badge>
                        <select
                          aria-label={`Question ${idx + 1} type`}
                          className={cn(fieldBase, "h-7 w-40 text-xs")}
                          value={dq.questionType}
                          onChange={(e) => {
                            const nextType = e.target
                              .value as GeneratedDraftQuestion["questionType"];
                            setDraftQuestions((prev) =>
                              prev.map((q, i) => {
                                if (i !== idx) return q;
                                let nextOpts = q.options;
                                if (nextType === "true_false") {
                                  nextOpts = [
                                    { optionText: "True", isCorrect: true },
                                    { optionText: "False", isCorrect: false },
                                  ];
                                } else if (nextType === "short_answer" || nextType === "essay") {
                                  nextOpts = [];
                                } else if (q.options.length < 2) {
                                  nextOpts = [
                                    { optionText: "Option A", isCorrect: true },
                                    { optionText: "Option B", isCorrect: false },
                                    { optionText: "Option C", isCorrect: false },
                                    { optionText: "Option D", isCorrect: false },
                                  ];
                                } else if (
                                  nextType === "single_choice" &&
                                  q.options.filter((o) => o.isCorrect).length > 1
                                ) {
                                  let firstMarked = false;
                                  nextOpts = q.options.map((o) => {
                                    if (o.isCorrect && !firstMarked) {
                                      firstMarked = true;
                                      return o;
                                    }
                                    return { ...o, isCorrect: false };
                                  });
                                }
                                return { ...q, questionType: nextType, options: nextOpts };
                              }),
                            );
                          }}
                        >
                          <option value="single_choice">{t.exams.typeSingleChoice}</option>
                          <option value="multiple_choice">{t.exams.typeMultipleChoice}</option>
                          <option value="true_false">{t.exams.typeTrueFalse}</option>
                          <option value="short_answer">{t.exams.typeShortAnswer}</option>
                          <option value="essay">{t.exams.typeEssay}</option>
                        </select>
                        <select
                          aria-label={`Question ${idx + 1} difficulty`}
                          className={cn(fieldBase, "h-7 w-28 text-xs")}
                          value={dq.difficulty}
                          onChange={(e) => {
                            const nextDiff = e.target.value as "easy" | "medium" | "hard";
                            setDraftQuestions((prev) =>
                              prev.map((q, i) => (i === idx ? { ...q, difficulty: nextDiff } : q)),
                            );
                          }}
                        >
                          <option value="easy">{t.common.easy}</option>
                          <option value="medium">{t.common.medium}</option>
                          <option value="hard">{t.common.hard}</option>
                        </select>
                        <div className="flex items-center gap-1">
                          <Input
                            type="number"
                            className="h-7 w-20 text-xs"
                            value={dq.points}
                            onChange={(e) => {
                              const pts = Number(e.target.value) || 1;
                              setDraftQuestions((prev) =>
                                prev.map((q, i) => (i === idx ? { ...q, points: pts } : q)),
                              );
                            }}
                          />
                          <span className="text-muted-foreground">pts</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={replacingIndex !== null || generatingAiQuiz}
                          onClick={() => void handleReplaceDraftQuestionWithAi(idx)}
                        >
                          {replacingIndex === idx ? (
                            <Loader2 className="size-3.5 animate-spin" />
                          ) : (
                            <RefreshCw className="size-3.5 text-emerald-500" />
                          )}
                          <span>Replace with AI</span>
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            setDraftQuestions((prev) => prev.filter((_, i) => i !== idx))
                          }
                        >
                          <Trash2 className="size-3.5 text-destructive" />
                        </Button>
                      </div>
                    </div>

                    {dq.sourceReference && (
                      <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/5 px-3 py-2 text-[11px]">
                        <p className="flex items-center gap-1.5 font-medium text-emerald-700 dark:text-emerald-300">
                          <BookOpen className="size-3.5 shrink-0" />
                          <span>Source: {dq.sourceReference}</span>
                        </p>
                        {dq.sourceExcerpt && (
                          <p className="mt-1 line-clamp-2 text-muted-foreground italic">
                            &ldquo;{dq.sourceExcerpt}&rdquo;
                          </p>
                        )}
                      </div>
                    )}

                    <div className="space-y-1">
                      <Label>Question Prompt</Label>
                      <Textarea
                        rows={2}
                        dir="auto"
                        value={dq.prompt}
                        onChange={(e) => {
                          const val = e.target.value;
                          setDraftQuestions((prev) =>
                            prev.map((q, i) => (i === idx ? { ...q, prompt: val } : q)),
                          );
                        }}
                      />
                    </div>

                    {dq.questionType !== "short_answer" && dq.questionType !== "essay" && (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <Label>Answer Options (Check Correct)</Label>
                          {dq.questionType !== "true_false" && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              className="h-6 px-2 text-[11px]"
                              onClick={() =>
                                setDraftQuestions((prev) =>
                                  prev.map((q, i) =>
                                    i === idx
                                      ? {
                                          ...q,
                                          options: [
                                            ...q.options,
                                            {
                                              optionText: `Option ${q.options.length + 1}`,
                                              isCorrect: false,
                                            },
                                          ],
                                        }
                                      : q,
                                  ),
                                )
                              }
                            >
                              <Plus className="size-3" />
                              <span>Add Option</span>
                            </Button>
                          )}
                        </div>
                        <div className="grid gap-2 sm:grid-cols-2">
                          {dq.options.map((opt, oIdx) => (
                            <div key={oIdx} className="flex items-center gap-2">
                              <Input
                                dir="auto"
                                value={opt.optionText}
                                disabled={dq.questionType === "true_false"}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setDraftQuestions((prev) =>
                                    prev.map((q, i) =>
                                      i === idx
                                        ? {
                                            ...q,
                                            options: q.options.map((o, j) =>
                                              j === oIdx ? { ...o, optionText: val } : o,
                                            ),
                                          }
                                        : q,
                                    ),
                                  );
                                }}
                              />
                              <label className="flex shrink-0 cursor-pointer items-center gap-1 rounded border border-border px-2 py-1.5">
                                <input
                                  type="checkbox"
                                  checked={opt.isCorrect}
                                  onChange={(e) => {
                                    const checked = e.target.checked;
                                    setDraftQuestions((prev) =>
                                      prev.map((q, i) => {
                                        if (i !== idx) return q;
                                        return {
                                          ...q,
                                          options: q.options.map((o, j) => {
                                            if (
                                              q.questionType === "single_choice" ||
                                              q.questionType === "true_false"
                                            ) {
                                              return {
                                                ...o,
                                                isCorrect: j === oIdx ? checked : false,
                                              };
                                            }
                                            return j === oIdx ? { ...o, isCorrect: checked } : o;
                                          }),
                                        };
                                      }),
                                    );
                                  }}
                                />
                                <span>✓</span>
                              </label>
                              {dq.questionType !== "true_false" && dq.options.length > 2 && (
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  className="h-8 px-1.5 text-muted-foreground hover:text-destructive"
                                  onClick={() =>
                                    setDraftQuestions((prev) =>
                                      prev.map((q, i) =>
                                        i === idx
                                          ? {
                                              ...q,
                                              options: q.options.filter((_, j) => j !== oIdx),
                                            }
                                          : q,
                                      ),
                                    )
                                  }
                                >
                                  <X className="size-3.5" />
                                </Button>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="space-y-1">
                      <Label>
                        {dq.questionType === "short_answer" || dq.questionType === "essay"
                          ? "Expected Answer & Answer Key (Teacher Review & Grading)"
                          : "Answer Key Explanation / Grading Guide"}
                      </Label>
                      <Textarea
                        rows={
                          dq.questionType === "short_answer" || dq.questionType === "essay" ? 3 : 2
                        }
                        dir="auto"
                        value={dq.explanation}
                        placeholder={
                          dq.questionType === "short_answer" || dq.questionType === "essay"
                            ? "Expected model answer and grading rubric points..."
                            : "Optional explanation supporting the correct answer..."
                        }
                        onChange={(e) => {
                          const val = e.target.value;
                          setDraftQuestions((prev) =>
                            prev.map((q, i) => (i === idx ? { ...q, explanation: val } : q)),
                          );
                        }}
                      />
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {activeTab === "builder" && (
        <Card>
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="text-base">{t.exams.selectExamPrompt}</CardTitle>
              <CardDescription>
                Create or edit MCQ, Multiple-Correct, True/False, Short-Answer, and Essay items.
              </CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                className={cn(fieldBase, "h-9 w-72")}
                value={activeExamId}
                onChange={(e) => selectRosterExam(e.target.value)}
              >
                {data.exams.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.title} ({e.duration_minutes}m)
                  </option>
                ))}
              </select>

              <Button
                variant="gold"
                size="sm"
                disabled={!activeExamId}
                onClick={openNewQuestionModal}
              >
                <Plus className="size-4" />
                <span>{t.exams.addQuestion}</span>
              </Button>
            </div>
          </CardHeader>

          <CardContent className="space-y-4">
            {examQuestions.length === 0 ? (
              <EmptyState
                icon={ClipboardCheck}
                title={t.common.noRecordsTitle}
                description="Add questions manually or generate them with AI Quiz Generator."
              />
            ) : (
              examQuestions.map((q) => {
                const opts = data.questionOptions.filter((o) => o.question_id === q.id);
                const qSources = (data.examQuestionMaterials ?? []).filter(
                  (m) => m.question_id === q.id,
                );

                return (
                  <div
                    key={q.id}
                    className="rounded-xl border border-border/80 bg-card/60 p-4 text-xs"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant="outline" className="font-mono">
                            Q{q.position}
                          </Badge>
                          <Badge variant="outline" className="uppercase">
                            {q.question_type.replace("_", " ")}
                          </Badge>
                          <Badge
                            variant={
                              q.difficulty === "hard"
                                ? "destructive"
                                : q.difficulty === "medium"
                                  ? "gold"
                                  : "outline"
                            }
                            className="uppercase"
                          >
                            {q.difficulty}
                          </Badge>
                          <Badge variant="outline">{Number(q.points)} Marks</Badge>
                        </div>
                        <p className="mt-1.5 text-sm font-semibold text-foreground" dir="auto">
                          {q.prompt}
                        </p>
                      </div>

                      <div className="flex items-center gap-1">
                        <Button variant="ghost" size="sm" onClick={() => openEditQuestionModal(q)}>
                          <Edit3 className="size-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={isPending}
                          onClick={() => handleDeleteQuestion(q.id)}
                        >
                          <Trash2 className="size-3.5 text-destructive" />
                        </Button>
                      </div>
                    </div>

                    {qSources.length > 0 && (
                      <div className="mt-2 rounded-lg border border-emerald-500/30 bg-emerald-500/5 px-2.5 py-1.5 text-[11px] text-emerald-700 dark:text-emerald-300">
                        <span className="inline-flex items-center gap-1.5 font-medium">
                          <BookOpen className="size-3.5 shrink-0" />
                          <span>
                            {qSources
                              .map((s) =>
                                s.excerpt
                                  ? s.excerpt
                                  : s.page_number
                                    ? `Source: ${s.material_name} (Page ${s.page_number})`
                                    : `Source: ${s.material_name}`,
                              )
                              .join(" • ")}
                          </span>
                        </span>
                      </div>
                    )}

                    {q.media_url && (
                      <div className="mt-2">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={q.media_url}
                          alt="Question diagram"
                          className="max-h-48 rounded-lg border border-border object-contain"
                        />
                      </div>
                    )}

                    {opts.length > 0 && (
                      <div className="mt-3 grid gap-2 sm:grid-cols-2">
                        {opts.map((opt) => (
                          <div
                            key={opt.id}
                            dir="auto"
                            className={
                              opt.is_correct
                                ? "rounded-lg border border-emerald-500/60 bg-emerald-500/10 p-2 font-medium text-foreground"
                                : "rounded-lg border border-border/70 bg-background/60 p-2 text-muted-foreground"
                            }
                          >
                            {opt.option_text}{" "}
                            {opt.is_correct && (
                              <span className="ml-1 font-mono text-[10px] text-emerald-600 dark:text-emerald-400">
                                ✓ Correct
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                    {q.explanation && (
                      <div
                        dir="auto"
                        className="mt-2.5 rounded-lg border border-border/60 bg-muted/30 px-3 py-2 text-[11px] text-muted-foreground"
                      >
                        <span className="font-semibold text-foreground">
                          {q.question_type === "short_answer" || q.question_type === "essay"
                            ? "Expected Answer / Rubric: "
                            : "Explanation: "}
                        </span>
                        {q.explanation}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>
      )}

      {activeTab === "roster" && (
        <Card>
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="text-base">Quiz Student Participation & Grades</CardTitle>
              <CardDescription>
                Track students who completed the quiz and students who have not attempted it yet.
              </CardDescription>
            </div>
            <select
              className={cn(fieldBase, "h-9 w-72")}
              value={activeExamId}
              onChange={(e) => setSelectedExamId(e.target.value)}
            >
              {data.exams.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.title}
                </option>
              ))}
            </select>
          </CardHeader>

          <CardContent className="space-y-6 text-xs">
            <div className="space-y-2">
              <h4 className="font-semibold tracking-wide text-foreground uppercase">
                Students Who Attempted / Completed ({examStudentRoster.completed.length})
              </h4>
              {examStudentRoster.completed.length === 0 ? (
                <p className="rounded-lg border border-border/70 p-4 text-muted-foreground">
                  No enrolled students have attempted this quiz yet.
                </p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Student</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Score</TableHead>
                      <TableHead>Attempt Date</TableHead>
                      <TableHead className="text-right">Chat</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {examStudentRoster.completed.map((stu) => (
                      <TableRow key={stu.studentId}>
                        <TableCell>
                          <p className="font-semibold text-foreground">{stu.fullName}</p>
                          <p className="font-mono text-xs text-muted-foreground">{stu.email}</p>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">{stu.status}</Badge>
                        </TableCell>
                        <TableCell className="font-mono">
                          {stu.scorePercent !== null
                            ? `${stu.scorePercent.toFixed(1)}%`
                            : "Pending"}
                        </TableCell>
                        <TableCell className="font-mono text-muted-foreground">
                          {stu.submittedAt ? stu.submittedAt.slice(0, 16).replace("T", " ") : "—"}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button asChild variant="gold" size="sm">
                            <Link
                              href={`/messages?userId=${stu.studentId}${
                                activeExam ? `&courseId=${activeExam.course_id}` : ""
                              }`}
                            >
                              <MessageSquare className="size-3.5" />
                              <span>Chat</span>
                            </Link>
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </div>

            <div className="space-y-2 border-t border-border/60 pt-4">
              <h4 className="font-semibold tracking-wide text-foreground uppercase">
                Students Who Did Not Attempt ({examStudentRoster.notAttempted.length})
              </h4>
              {examStudentRoster.notAttempted.length === 0 ? (
                <p className="text-muted-foreground">
                  All enrolled students in this course have attempted this quiz.
                </p>
              ) : (
                <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  {examStudentRoster.notAttempted.map((stu) => (
                    <div
                      key={stu.studentId}
                      className="flex items-center justify-between gap-2 rounded-lg border border-border/70 bg-muted/20 p-2.5"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-foreground">{stu.fullName}</p>
                        <p className="truncate font-mono text-[11px] text-muted-foreground">
                          {stu.email}
                        </p>
                      </div>
                      <Button asChild variant="outline" size="sm">
                        <Link
                          href={`/messages?userId=${stu.studentId}${
                            activeExam ? `&courseId=${activeExam.course_id}` : ""
                          }`}
                        >
                          <MessageSquare className="size-3.5" />
                          <span>Chat</span>
                        </Link>
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <section
              ref={detectionEventsRef}
              id="exam-detection-events"
              className="scroll-mt-24 space-y-3 border-t border-border/60 pt-5"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <h4 className="font-semibold tracking-wide text-foreground uppercase">
                    {reviewUi.filterTitle}
                  </h4>
                  <p className="mt-1 text-muted-foreground">
                    {reviewUi.filterDescription}
                  </p>
                </div>
                <select
                  aria-label={reviewUi.filterAriaLabel}
                  className={cn(fieldBase, "h-9 w-full sm:w-72")}
                  value={proctoringEventFilter}
                  onChange={(event) =>
                    setProctoringEventFilterSelection({
                      notificationKey: notificationFilterKey,
                      type: event.target.value,
                    })
                  }
                >
                  <option value="all">
                    {reviewUi.allEventTypes}
                  </option>
                  {proctoringEventTypes.map((type) => (
                    <option key={type} value={type}>
                      {formatEventTypeTitle(type)}
                    </option>
                  ))}
                </select>
              </div>

              {currentProctoringLoadError && (
                <p
                  role="alert"
                  className="rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-destructive"
                >
                  {currentProctoringLoadError}
                </p>
              )}
            </section>
            {reviewRequiredAttemptsPanel}
          </CardContent>
        </Card>
      )}

      {/* QUIZ PREVIEW DIALOG */}
      <Dialog open={previewQuizOpen} onOpenChange={setPreviewQuizOpen}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Quiz Preview: {genTitle || "Untitled Quiz"}</DialogTitle>
            <DialogDescription>
              Time Limit: {genDurationMinutes} min • Attempts: {genMaxAttempts} • Questions &
              Options Randomized per Student
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2 text-xs">
            {draftQuestions.map((q, i) => (
              <div key={i} className="space-y-2 rounded-xl border border-border/80 p-3.5">
                <p className="font-semibold text-foreground">Question {i + 1}:</p>
                <p className="text-foreground">{sanitizeQuizQuestionPrompt(q.prompt)}</p>
                {q.options.length > 0 ? (
                  <div className="space-y-1.5 pt-1">
                    {q.options.map((opt, j) => (
                      <div
                        key={j}
                        className="rounded-lg border border-border/70 px-3 py-2 text-muted-foreground"
                      >
                        <span className="mr-1.5 font-semibold text-foreground">
                          {getOptionLetter(j)}.
                        </span>
                        {sanitizeQuizOptionText(opt.optionText)}
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="rounded-lg border border-dashed border-border p-3 text-muted-foreground">
                    [Student short-answer text input box]
                  </div>
                )}
              </div>
            ))}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPreviewQuizOpen(false)}>
              Close Preview
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* CREATE/EDIT EXAM DIALOG */}
      <Dialog open={examDialogOpen} onOpenChange={setExamDialogOpen}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>{editingExamId ? t.exams.editExam : t.exams.createExam}</DialogTitle>
            <DialogDescription>{t.exams.subtitle}</DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 py-2 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label>{t.exams.examTitleLabel} *</Label>
              <Input
                value={examTitle}
                onChange={(e) => {
                  setExamTitle(e.target.value);
                  if (examFieldErrors.title) {
                    setExamFieldErrors((prev) => {
                      const next = { ...prev };
                      delete next.title;
                      return next;
                    });
                  }
                }}
                placeholder="Midterm Quiz — Deep Learning Architectures"
                className={cn(examFieldErrors.title && "border-destructive")}
              />
              <FieldError message={examFieldErrors.title} />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <Label>{t.exams.courseLabel}</Label>
              <select
                className={cn(fieldBase, "h-9 w-full")}
                value={examCourseId}
                onChange={(e) => setExamCourseId(e.target.value)}
              >
                {data.courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label>{t.exams.durationMinutesLabel}</Label>
              <Input
                type="number"
                value={examDuration}
                onChange={(e) => setExamDuration(e.target.value)}
              />
              <FieldError message={examFieldErrors.duration} />
            </div>

            <div className="space-y-1.5">
              <Label>{t.exams.totalPointsLabel}</Label>
              <Input
                type="number"
                value={examTotalPoints}
                onChange={(e) => setExamTotalPoints(e.target.value)}
              />
              <FieldError message={examFieldErrors.totalPoints} />
            </div>

            <div className="space-y-1.5">
              <Label>{t.exams.passingScoreLabel}</Label>
              <Input
                type="number"
                value={examPassingScore}
                onChange={(e) => setExamPassingScore(e.target.value)}
              />
              <FieldError message={examFieldErrors.passingScore} />
            </div>

            <div className="space-y-1.5">
              <Label>{t.exams.maxAttemptsLabel}</Label>
              <Input
                type="number"
                value={examMaxAttempts}
                onChange={(e) => setExamMaxAttempts(e.target.value)}
              />
              <FieldError message={examFieldErrors.maxAttempts} />
            </div>

            <div className="space-y-1.5">
              <Label>{t.exams.randomQuestionCountLabel}</Label>
              <Input
                type="number"
                value={examRandomCount}
                onChange={(e) => setExamRandomCount(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label>{t.exams.statusLabel}</Label>
              <select
                className={cn(fieldBase, "h-9 w-full")}
                value={examStatus}
                onChange={(e) =>
                  setExamStatus(e.target.value as "draft" | "published" | "closed" | "archived")
                }
              >
                <option value="draft">{t.common.draft}</option>
                <option value="published">{t.common.published}</option>
                <option value="closed">Closed</option>
                <option value="archived">{t.common.archived}</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <Label>{t.exams.availableUntilLabel} *</Label>
              <Input
                type="datetime-local"
                min={
                  examEffectiveStartIso
                    ? isoToDateTimeLocalString(examEffectiveStartIso)
                    : getNowDateTimeLocalString()
                }
                value={examAvailableUntil}
                onChange={(e) => {
                  setExamAvailableUntil(e.target.value);
                  if (examFieldErrors.deadline) {
                    setExamFieldErrors((prev) => {
                      const next = { ...prev };
                      delete next.deadline;
                      return next;
                    });
                  }
                }}
                className={cn(examFieldErrors.deadline && "border-destructive")}
              />
              <FieldError message={examFieldErrors.deadline} />
            </div>

            {data.assignedStudents.length > 0 && (
              <div className="space-y-1.5 sm:col-span-2">
                <Label>{t.exams.assignedStudentsLabel}</Label>
                <div className="flex max-h-28 flex-wrap gap-1.5 overflow-y-auto rounded-lg border border-border p-2.5">
                  {data.assignedStudents.map((stu) => {
                    const selected = assignedStudentIds.includes(stu.id);
                    return (
                      <Button
                        key={stu.id}
                        type="button"
                        size="sm"
                        variant={selected ? "gold" : "outline"}
                        onClick={() => toggleAssignedStudent(stu.id)}
                      >
                        {stu.fullName}
                      </Button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="space-y-1.5 sm:col-span-2">
              <Label>Summary / Description</Label>
              <Input
                value={examDescription}
                onChange={(e) => setExamDescription(e.target.value)}
                placeholder="Comprehensive quiz covering modules 1–4"
              />
              <FieldError message={examFieldErrors.description} />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <Label>{t.exams.instructionsLabel}</Label>
              <Textarea
                rows={3}
                value={examInstructions}
                onChange={(e) => setExamInstructions(e.target.value)}
              />
            </div>

            <label className="flex cursor-pointer items-center justify-between rounded-lg border border-border p-3 text-xs font-medium">
              <span>{t.exams.shuffleQuestionsLabel}</span>
              <input
                type="checkbox"
                checked={shuffleQuestions}
                onChange={(e) => setShuffleQuestions(e.target.checked)}
              />
            </label>

            <label className="flex cursor-pointer items-center justify-between rounded-lg border border-border p-3 text-xs font-medium">
              <span>{t.exams.shuffleOptionsLabel}</span>
              <input
                type="checkbox"
                checked={shuffleOptions}
                onChange={(e) => setShuffleOptions(e.target.checked)}
              />
            </label>

            <label className="flex cursor-pointer items-center justify-between rounded-lg border border-border p-3 text-xs font-medium">
              <span>Log Suspicious Focus & Tab Switching</span>
              <input
                type="checkbox"
                checked={strictProctoring}
                onChange={(e) => setStrictProctoring(e.target.checked)}
              />
            </label>

            <label className="flex cursor-pointer items-center justify-between rounded-lg border border-border p-3 text-xs font-medium">
              <span>{t.exams.showResultsImmediatelyLabel}</span>
              <input
                type="checkbox"
                checked={showResultsImmediately}
                onChange={(e) => setShowResultsImmediately(e.target.checked)}
              />
            </label>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setExamDialogOpen(false)}>
              {t.common.cancel}
            </Button>
            <Button variant="gold" disabled={isPending} onClick={handleSaveExam}>
              {t.common.save}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* QUESTION AUTHORING DIALOG */}
      <Dialog open={questionDialogOpen} onOpenChange={setQuestionDialogOpen}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{t.exams.addQuestion}</DialogTitle>
          </DialogHeader>

          <div className="grid gap-4 py-2 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label>{t.exams.questionTypeLabel}</Label>
              <select
                className={cn(fieldBase, "h-9 w-full")}
                value={questionType}
                onChange={(e) =>
                  applyQuestionTypeDefaults(
                    e.target.value as
                      "single_choice" | "multiple_choice" | "true_false" | "short_answer" | "essay",
                  )
                }
              >
                <option value="single_choice">{t.exams.typeSingleChoice}</option>
                <option value="multiple_choice">{t.exams.typeMultipleChoice}</option>
                <option value="true_false">{t.exams.typeTrueFalse}</option>
                <option value="short_answer">Short Answer</option>
                <option value="essay">{t.exams.typeEssay}</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <Label>{t.exams.difficultyLabel}</Label>
              <select
                className={cn(fieldBase, "h-9 w-full")}
                value={questionDifficulty}
                onChange={(e) =>
                  setQuestionDifficulty(e.target.value as "easy" | "medium" | "hard")
                }
              >
                <option value="easy">{t.common.easy}</option>
                <option value="medium">{t.common.medium}</option>
                <option value="hard">{t.common.hard}</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <Label>{t.exams.pointsLabel}</Label>
              <Input
                type="number"
                value={questionPoints}
                onChange={(e) => setQuestionPoints(e.target.value)}
              />
            </div>

            <div className="space-y-1.5 sm:col-span-3">
              <Label>{t.exams.promptLabel}</Label>
              <Textarea
                rows={3}
                value={questionPrompt}
                onChange={(e) => setQuestionPrompt(e.target.value)}
                placeholder="Write the question prompt clearly..."
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <Label className="flex items-center gap-1.5">
                <ImageIcon className="size-3.5 text-emerald-500" />
                <span>{t.exams.mediaUrlLabel}</span>
              </Label>
              <Input
                value={questionMediaUrl}
                onChange={(e) => setQuestionMediaUrl(e.target.value)}
                placeholder="https://... or upload below"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="flex items-center gap-1.5">
                <Upload className="size-3.5 text-emerald-500" />
                <span>{t.exams.uploadDiagramLabel}</span>
              </Label>
              <Input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/avif"
                disabled={uploadingDiagram}
                onChange={handleDiagramUpload}
              />
            </div>

            {questionType !== "essay" && questionType !== "short_answer" && (
              <div className="space-y-2.5 sm:col-span-3">
                <div className="flex items-center justify-between">
                  <Label>{t.exams.optionsHeading}</Label>
                  {questionType !== "true_false" && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        setQuestionOptions((prev) => [
                          ...prev,
                          { optionText: "", isCorrect: false },
                        ])
                      }
                    >
                      <Plus className="size-3.5" />
                      <span>{t.exams.addOptionButton}</span>
                    </Button>
                  )}
                </div>

                {questionOptions.map((opt, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <Input
                      value={opt.optionText}
                      disabled={questionType === "true_false"}
                      onChange={(e) => {
                        const val = e.target.value;
                        setQuestionOptions((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, optionText: val } : item)),
                        );
                      }}
                      placeholder={`Option ${idx + 1}`}
                    />
                    <label className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-border px-2.5 py-1.5 text-xs">
                      <input
                        type="checkbox"
                        checked={opt.isCorrect}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          setQuestionOptions((prev) =>
                            prev.map((item, i) => {
                              if (
                                questionType === "single_choice" ||
                                questionType === "true_false"
                              ) {
                                return {
                                  ...item,
                                  isCorrect: i === idx ? checked : false,
                                };
                              }
                              return i === idx ? { ...item, isCorrect: checked } : item;
                            }),
                          );
                        }}
                      />
                      <span>{t.exams.correctOptionLabel}</span>
                    </label>
                  </div>
                ))}
              </div>
            )}

            <div className="space-y-1.5 sm:col-span-3">
              <Label>{t.exams.explanationLabel}</Label>
              <Textarea
                rows={2}
                value={questionExplanation}
                onChange={(e) => setQuestionExplanation(e.target.value)}
              />
            </div>

          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setQuestionDialogOpen(false)}>
              {t.common.cancel}
            </Button>
            <Button variant="gold" disabled={isPending} onClick={handleSaveQuestion}>
              {t.common.save}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Cancel confirmation dialog: Cancel Exam – Assign Zero */}
      <Dialog open={cancelConfirmOpen} onOpenChange={setCancelConfirmOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Cancel Exam – Assign Zero</DialogTitle>
            <DialogDescription>
              Confirm cancelling the attempt for {cancelAttemptId ? "this student" : ""}. A score of
              0 will be assigned and the attempt cannot be resumed.
            </DialogDescription>
          </DialogHeader>
          <Textarea
            rows={3}
            value={cancelReason}
            onChange={(e) => setCancelReason(e.target.value)}
            placeholder="Enter cancellation reason (required)..."
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setCancelConfirmOpen(false)}>
              Keep Attempt
            </Button>
            <Button
              variant="destructive"
              disabled={isPending || !cancelReason.trim()}
              onClick={handleCancelExam}
            >
              Confirm Cancel – Assign Zero
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* GLOBAL LOADING DIALOG */}
      <Dialog
        open={loadingState.isOpen}
        onOpenChange={(open) => !open && setLoadingState((prev) => ({ ...prev, isOpen: false }))}
      >
        <DialogContent className="border-border/50 bg-background/95 backdrop-blur-sm sm:max-w-md">
          <UploadProgress
            progress={loadingState.progress}
            isCompleted={loadingState.isCompleted}
            title={loadingState.title}
            description={loadingState.description}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}
