"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  Edit3,
  Eye,
  EyeOff,
  FileText,
  Film,
  HelpCircle,
  ImagePlus,
  Layers,
  MessageSquare,
  Plus,
  Presentation,
  Search,
  Trash2,
  Upload,
  Users,
  X,
} from "lucide-react";

import { EmptyState } from "@/components/feedback/empty-state";
import { useLocale } from "@/components/i18n/locale-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { LearnixFilePreview } from "@/components/ui/file-preview";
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
import { COURSE_CATEGORIES } from "@/lib/constants/categories";
import { getNowDateTimeLocalString } from "@/lib/date-validation";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import {
  uploadCourseThumbnail,
  validateCourseThumbnailFile,
} from "@/lib/supabase/course-storage";
import { cn } from "@/lib/utils";
import type { TableRow as DbTableRow } from "@/services/db/utils";
import {
  teacherDeleteChapterAction,
  teacherDeleteLessonAction,
  teacherReorderChapterAction,
  teacherReorderLessonAction,
  teacherSaveChapterAction,
  teacherSaveCourseAction,
  teacherSaveLessonAction,
  teacherToggleCourseStatusAction,
  teacherToggleLessonPublishedAction,
} from "@/services/teacher/actions";
import type { TeacherCoursesData } from "@/services/teacher/queries";

interface TeacherCoursesClientProps {
  data: TeacherCoursesData;
}

type LessonType = "video" | "pdf" | "presentation" | "article" | "quiz";

const LESSON_FILE_ACCEPT: Record<LessonType, string> = {
  video: ".mp4,.webm,.mov,.m4v",
  pdf: ".pdf",
  presentation: ".ppt,.pptx",
  article: ".txt,.md,.pdf,.doc,.docx",
  quiz: "",
};

const LESSON_FILE_ACCEPT_LABELS: Record<LessonType, string> = {
  video: "MP4, WebM, MOV",
  pdf: "PDF only",
  presentation: "PPT, PPTX",
  article: "TXT, Markdown, PDF, DOC, DOCX",
  quiz: "",
};

const LESSON_FILE_EXTENSIONS: Record<LessonType, string[]> = {
  video: ["mp4", "webm", "mov", "m4v"],
  pdf: ["pdf"],
  presentation: ["ppt", "pptx"],
  article: ["txt", "md", "pdf", "doc", "docx"],
  quiz: [],
};

export function TeacherCoursesClient({ data }: TeacherCoursesClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { locale } = useLocale();
  const t = getTeacherDictionary(locale);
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

  const categoryOptions = useMemo(() => {
    if (data.categories.length > 0) {
      return data.categories.map((c) => ({ id: c.id, name: c.name }));
    }
    return COURSE_CATEGORIES.map((name) => ({ id: "", name }));
  }, [data.categories]);

  const [activeTab, setActiveTab] = useState<
    "courses" | "chapters" | "students"
  >("courses");
  const [search, setSearch] = useState("");
  const [selectedCourseId, setSelectedCourseId] = useState<string>(
    data.courses[0]?.id ?? "",
  );

  // Course modal state
  const [courseDialogOpen, setCourseDialogOpen] = useState(false);
  const [editingCourseId, setEditingCourseId] = useState<string | undefined>(
    undefined,
  );
  const [editingCourseCode, setEditingCourseCode] = useState("");
  const [courseTitle, setCourseTitle] = useState("");
  const [courseCategoryId, setCourseCategoryId] = useState<string>(
    categoryOptions[0]?.id ?? "",
  );
  const [courseCategoryName, setCourseCategoryName] = useState<string>(
    categoryOptions[0]?.name ?? COURSE_CATEGORIES[0],
  );
  const [courseSummary, setCourseSummary] = useState("");
  const [courseDescription, setCourseDescription] = useState("");
  const [departmentId, setDepartmentId] = useState<string>("none");
  const [levelId, setLevelId] = useState<string>("none");
  const [courseLanguage, setCourseLanguage] = useState<
    "en" | "ar" | "de" | "it" | "fr"
  >("en");
  const [estimatedHours, setEstimatedHours] = useState("12");
  const [durationUnit, setDurationUnit] = useState<"hours" | "days">("hours");
  const [passingScore, setPassingScore] = useState("60");
  const [completionRequirements, setCompletionRequirements] = useState("");
  const [thumbnailUrl, setThumbnailUrl] = useState("");
  const [thumbnailFile, setThumbnailFile] = useState<File | null>(null);
  const [thumbnailPreviewUrl, setThumbnailPreviewUrl] = useState<string | null>(
    null,
  );
  const [uploadingThumbnail, setUploadingThumbnail] = useState(false);

  // Course Form Error States
  const [courseTitleError, setCourseTitleError] = useState<string | null>(null);
  const [courseDescriptionError, setCourseDescriptionError] = useState<string | null>(null);
  const [courseCategoryError, setCourseCategoryError] = useState<string | null>(null);
  const [courseHoursError, setCourseHoursError] = useState<string | null>(null);
  const [courseThumbnailError, setCourseThumbnailError] = useState<string | null>(null);

  // Chapter modal state
  const [chapterDialogOpen, setChapterDialogOpen] = useState(false);
  const [editingChapterId, setEditingChapterId] = useState<string | undefined>(
    undefined,
  );
  const [chapterTitle, setChapterTitle] = useState("");
  const [chapterSummary, setChapterSummary] = useState("");
  const [chapterOrder, setChapterOrder] = useState("1");
  const [chapterPublished, setChapterPublished] = useState(true);

  // Lesson modal state
  const [lessonDialogOpen, setLessonDialogOpen] = useState(false);
  const [editingLessonId, setEditingLessonId] = useState<string | undefined>(
    undefined,
  );
  const [lessonChapterId, setLessonChapterId] = useState<string>("");
  const [lessonTitle, setLessonTitle] = useState("");
  const [lessonType, setLessonType] = useState<
    "video" | "pdf" | "presentation" | "article" | "quiz"
  >("video");
  const [lessonSummary, setLessonSummary] = useState("");
  const [lessonBody, setLessonBody] = useState("");
  const [lessonDuration, setLessonDuration] = useState("20");
  const [lessonOrder, setLessonOrder] = useState("1");
  const [videoStoragePath, setVideoStoragePath] = useState("");
  const [attachmentStoragePath, setAttachmentStoragePath] = useState("");
  const [scheduledPublishAt, setScheduledPublishAt] = useState("");
  const [isPreview, setIsPreview] = useState(false);
  const [isPublished, setIsPublished] = useState(true);
  const [uploadingLessonMedia, setUploadingLessonMedia] = useState(false);
  const [lessonFileError, setLessonFileError] = useState<string | null>(null);
  const [lessonTitleError, setLessonTitleError] = useState<string | null>(null);
  const [lessonFileRequiredError, setLessonFileRequiredError] = useState<string | null>(null);

  // Lesson preview modal state
  const [previewLessonMedia, setPreviewLessonMedia] = useState<{
    bucketId: string;
    storagePath: string;
    fileName: string;
    title: string;
  } | null>(null);

  useEffect(() => {
    if (searchParams.get("action") === "new") {
      openNewCourseModal();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  useEffect(() => {
    return () => {
      if (thumbnailPreviewUrl && thumbnailPreviewUrl.startsWith("blob:")) {
        URL.revokeObjectURL(thumbnailPreviewUrl);
      }
    };
  }, [thumbnailPreviewUrl]);

  const filteredCourses = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return data.courses;
    return data.courses.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        (c.category ?? "").toLowerCase().includes(q) ||
        (c.subtitle ?? "").toLowerCase().includes(q),
    );
  }, [data.courses, search]);

  const activeCourseId = selectedCourseId || data.courses[0]?.id || "";
  const activeCourse = useMemo(
    () => data.courses.find((c) => c.id === activeCourseId) ?? null,
    [data.courses, activeCourseId],
  );
  const courseChapters = useMemo(
    () => data.chapters.filter((ch) => ch.course_id === activeCourseId),
    [data.chapters, activeCourseId],
  );
  const courseLessons = useMemo(
    () => data.lessons.filter((l) => l.course_id === activeCourseId),
    [data.lessons, activeCourseId],
  );
  const courseEnrollments = useMemo(
    () => data.enrollments.filter((e) => e.course_id === activeCourseId),
    [data.enrollments, activeCourseId],
  );

  function clearCourseErrors() {
    setCourseTitleError(null);
    setCourseDescriptionError(null);
    setCourseCategoryError(null);
    setCourseHoursError(null);
    setCourseThumbnailError(null);
  }

  function openNewCourseModal() {
    setEditingCourseId(undefined);
    setEditingCourseCode("");
    setCourseTitle("");
    setCourseCategoryId(categoryOptions[0]?.id ?? "");
    setCourseCategoryName(categoryOptions[0]?.name ?? COURSE_CATEGORIES[0]);
    setCourseSummary("");
    setCourseDescription("");
    setDepartmentId("none");
    setLevelId("none");
    setCourseLanguage("en");
    setEstimatedHours("12");
    setDurationUnit("hours");
    setPassingScore("60");
    setCompletionRequirements(
      "Complete all sections, lessons, and pass the course assessments.",
    );
    setThumbnailUrl("");
    setThumbnailFile(null);
    setThumbnailPreviewUrl(null);
    clearCourseErrors();
    setCourseDialogOpen(true);
  }

  function openEditCourseModal(course: DbTableRow<"courses">) {
    setEditingCourseId(course.id);
    setEditingCourseCode(course.code);
    setCourseTitle(course.title);
    const matchingCat =
      categoryOptions.find(
        (c) =>
          (course.category_id && c.id === course.category_id) ||
          c.name.toLowerCase() === (course.category ?? "").toLowerCase(),
      ) ?? categoryOptions[0];
    setCourseCategoryId(matchingCat?.id ?? "");
    setCourseCategoryName(matchingCat?.name ?? course.category ?? "General");
    setCourseSummary(course.subtitle ?? "");
    setCourseDescription(course.description ?? "");
    setDepartmentId(course.department_id ?? "none");
    setLevelId(course.educational_level_id ?? "none");
    setCourseLanguage(
      (course.language as "en" | "ar" | "de" | "it" | "fr") || "en",
    );
    setEstimatedHours(String(course.estimated_hours ?? 12));
    setDurationUnit(course.duration_unit === "days" ? "days" : "hours");
    setPassingScore(String(course.passing_score ?? 60));
    setCompletionRequirements(course.completion_requirements ?? "");
    setThumbnailUrl(course.thumbnail_url ?? "");
    setThumbnailFile(null);
    setThumbnailPreviewUrl(course.thumbnail_url ?? null);
    clearCourseErrors();
    setCourseDialogOpen(true);
  }

  function handleThumbnailFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    const validationError = validateCourseThumbnailFile(file);
    if (validationError) {
      setCourseThumbnailError(validationError);
      e.target.value = "";
      return;
    }
    setCourseThumbnailError(null);

    if (thumbnailPreviewUrl && thumbnailPreviewUrl.startsWith("blob:")) {
      URL.revokeObjectURL(thumbnailPreviewUrl);
    }

    const localObjectUrl = URL.createObjectURL(file);
    setThumbnailFile(file);
    setThumbnailPreviewUrl(localObjectUrl);
  }

  function handleClearThumbnailSelection() {
    if (thumbnailPreviewUrl && thumbnailPreviewUrl.startsWith("blob:")) {
      URL.revokeObjectURL(thumbnailPreviewUrl);
    }
    setThumbnailFile(null);
    setThumbnailPreviewUrl(null);
    setThumbnailUrl("");
  }

  function handleSaveCourse(targetStatus: "draft" | "published") {
    clearCourseErrors();
    let hasErrors = false;

    if (courseTitle.trim().length < 3) {
      setCourseTitleError("Course Name must be at least 3 characters.");
      hasErrors = true;
    }

    if (!courseCategoryName.trim()) {
      setCourseCategoryError("Please select a Course Category.");
      hasErrors = true;
    }

    if (courseDescription.trim().length < 10) {
      setCourseDescriptionError("Course Description must be at least 10 characters.");
      hasErrors = true;
    }

    if (Number(estimatedHours) < 1) {
      setCourseHoursError("Duration must be at least 1.");
      hasErrors = true;
    }

    if (!editingCourseId && !thumbnailFile && !thumbnailUrl) {
      setCourseThumbnailError("Course Cover Image is mandatory when creating a course.");
      hasErrors = true;
    }

    if (hasErrors) {
      toast.error("Please fix the errors below.");
      return;
    }

    startTransition(async () => {
      let resolvedThumbnailUrl: string | null = thumbnailUrl || null;

      if (thumbnailFile) {
        setLoadingState({
          isOpen: true,
          progress: 0,
          isCompleted: false,
          title: "Uploading Course Cover",
          description: "Please wait while we upload your course image...",
        });

        const interval = setInterval(() => {
          setLoadingState((prev) => ({
            ...prev,
            progress: prev.progress >= 90 ? 90 : prev.progress + 15,
          }));
        }, 300);

        setUploadingThumbnail(true);
        try {
          const uploaded = await uploadCourseThumbnail({
            file: thumbnailFile,
            folderId: editingCourseId || data.teacherId,
          });
          resolvedThumbnailUrl = uploaded.publicUrl;
          setThumbnailUrl(uploaded.publicUrl);

          clearInterval(interval);
          setLoadingState((prev) => ({
            ...prev,
            progress: 100,
            isCompleted: true,
          }));

          await new Promise((resolve) => setTimeout(resolve, 1000));
          setLoadingState((prev) => ({ ...prev, isOpen: false }));
        } catch (err) {
          clearInterval(interval);
          setLoadingState((prev) => ({ ...prev, isOpen: false }));
          setUploadingThumbnail(false);
          toast.error(
            err instanceof Error
              ? err.message
              : "Failed to upload course cover image.",
          );
          return;
        }
        setUploadingThumbnail(false);
      }

      const res = await teacherSaveCourseAction({
        id: editingCourseId,
        title: courseTitle,
        categoryId: courseCategoryId || null,
        category: courseCategoryName,
        summary: courseSummary || courseDescription.slice(0, 140),
        description: courseDescription,
        departmentId: departmentId === "none" ? null : departmentId,
        educationalLevelId: levelId === "none" ? null : levelId,
        language: courseLanguage,
        status: targetStatus,
        estimatedHours: Number(estimatedHours),
        durationUnit,
        passingScore: Number(passingScore),
        completionRequirements,
        thumbnailUrl: resolvedThumbnailUrl,
      });

      if (!res.ok) {
        toast.error(res.error);
        return;
      }

      toast.success(
        targetStatus === "published"
          ? "Course published."
          : "Course draft saved.",
      );
      setCourseDialogOpen(false);
      setThumbnailFile(null);
      setSelectedCourseId(res.data.id);
      router.refresh();
    });
  }

  function handleQuickToggleCoursePublish(course: DbTableRow<"courses">) {
    const nextStatus = course.status === "published" ? "draft" : "published";
    startTransition(async () => {
      const res = await teacherToggleCourseStatusAction({
        courseId: course.id,
        status: nextStatus,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(
        nextStatus === "published"
          ? "Course published to students."
          : "Course unpublished to draft.",
      );
      router.refresh();
    });
  }

  function openNewChapterModal() {
    if (!activeCourseId) return;
    setEditingChapterId(undefined);
    setChapterTitle("");
    setChapterSummary("");
    setChapterOrder(String(courseChapters.length + 1));
    setChapterPublished(true);
    setChapterDialogOpen(true);
  }

  function openEditChapterModal(ch: DbTableRow<"chapters">) {
    setEditingChapterId(ch.id);
    setChapterTitle(ch.title);
    setChapterSummary(ch.description ?? "");
    setChapterOrder(String(ch.position));
    setChapterPublished(ch.is_published);
    setChapterDialogOpen(true);
  }

  function handleSaveChapter() {
    if (!activeCourseId) return;
    startTransition(async () => {
      const res = await teacherSaveChapterAction({
        id: editingChapterId,
        courseId: activeCourseId,
        title: chapterTitle,
        summary: chapterSummary,
        positionOrder: Number(chapterOrder),
        isPublished: chapterPublished,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(t.courses.chapterSavedToast);
      setChapterDialogOpen(false);
      router.refresh();
    });
  }

  function handleReorderChapter(chapterId: string, direction: "up" | "down") {
    if (!activeCourseId) return;
    startTransition(async () => {
      const res = await teacherReorderChapterAction({
        courseId: activeCourseId,
        chapterId,
        direction,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      router.refresh();
    });
  }

  function handleDeleteChapter(chapterId: string) {
    if (!activeCourseId) return;

    setLoadingState({
      isOpen: true,
      progress: 50,
      isCompleted: false,
      title: "Deleting Section",
      description: "Please wait while we delete this section...",
    });

    startTransition(async () => {
      const res = await teacherDeleteChapterAction({
        chapterId,
        courseId: activeCourseId,
      });

      if (!res.ok) {
        setLoadingState((prev) => ({ ...prev, isOpen: false }));
        toast.error(res.error);
        return;
      }

      setLoadingState((prev) => ({
        ...prev,
        progress: 100,
        isCompleted: true,
      }));
      toast.success(t.courses.chapterDeletedToast);

      setTimeout(() => {
        setLoadingState((prev) => ({ ...prev, isOpen: false }));
        router.refresh();
      }, 1000);
    });
  }

  function openNewLessonModal(defaultChapterId?: string) {
    const chId = defaultChapterId || courseChapters[0]?.id || "";
    if (!chId) {
      toast.error("Create a section first before adding lessons.");
      return;
    }
    setEditingLessonId(undefined);
    setLessonChapterId(chId);
    setLessonTitle("");
    setLessonType("video");
    setLessonSummary("");
    setLessonBody("");
    setLessonDuration("20");
    setLessonOrder(
      String(courseLessons.filter((l) => l.chapter_id === chId).length + 1),
    );
    setVideoStoragePath("");
    setAttachmentStoragePath("");
    setScheduledPublishAt("");
    setIsPreview(false);
    setIsPublished(true);
    setLessonFileError(null);
    setLessonTitleError(null);
    setLessonFileRequiredError(null);
    setLessonDialogOpen(true);
  }

  function openEditLessonModal(lesson: DbTableRow<"lessons">) {
    setEditingLessonId(lesson.id);
    setLessonChapterId(lesson.chapter_id);
    setLessonTitle(lesson.title);
    setLessonType(lesson.content_type);
    setLessonSummary(lesson.summary ?? "");
    setLessonBody(lesson.content_markdown ?? "");
    setLessonDuration(
      String(Math.max(1, Math.round(lesson.duration_seconds / 60))),
    );
    setLessonOrder(String(lesson.position));
    setVideoStoragePath(lesson.video_storage_path ?? "");
    setAttachmentStoragePath(lesson.attachment_storage_path ?? "");
    setScheduledPublishAt(
      lesson.scheduled_publish_at
        ? lesson.scheduled_publish_at.slice(0, 16)
        : "",
    );
    setIsPreview(lesson.is_preview);
    setIsPublished(lesson.is_published);
    setLessonFileRequiredError(null);
    setLessonDialogOpen(true);
  }

  async function handleLessonMediaUpload(
    e: React.ChangeEvent<HTMLInputElement>,
  ) {
    const file = e.target.files?.[0];
    if (!file || !activeCourseId) return;

    const extension = (file.name.split(".").pop() ?? "").toLowerCase();

    const allowedExts = LESSON_FILE_EXTENSIONS[lessonType];
    if (allowedExts.length > 0 && !allowedExts.includes(extension)) {
      setLessonFileError(
        `Invalid file format for ${lessonType}. Allowed: ${LESSON_FILE_ACCEPT_LABELS[lessonType]}.`,
      );
      e.target.value = "";
      return;
    }
    setLessonFileError(null);

    const isVideoFile =
      lessonType === "video" ||
      file.type.startsWith("video/") ||
      /\.(mp4|webm|mov|m4v)$/i.test(file.name);

    const contentTypeByExt: Record<string, string> = {
      mp4: "video/mp4",
      m4v: "video/mp4",
      webm: "video/webm",
      mov: "video/quicktime",
      pdf: "application/pdf",
      ppt: "application/vnd.ms-powerpoint",
      pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
      doc: "application/msword",
      docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      xls: "application/vnd.ms-excel",
      xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      csv: "text/csv",
      txt: "text/plain",
      md: "text/markdown",
      png: "image/png",
      jpg: "image/jpeg",
      jpeg: "image/jpeg",
      webp: "image/webp",
    };
    const resolvedType =
      contentTypeByExt[extension] ||
      (file.type && file.type !== "application/octet-stream"
        ? file.type
        : "application/octet-stream");

    if (
      isVideoFile &&
      resolvedType !== "video/mp4" &&
      resolvedType !== "video/webm"
    ) {
      toast.error(
        "Please upload a browser-compatible MP4 (H.264/AAC) or WebM video. Convert other formats (e.g. MOV/MKV/AVI) to MP4 first.",
      );
      e.target.value = "";
      return;
    }

    let bucketId:
      | "course-videos"
      | "course-pdfs"
      | "course-presentations"
      | "course-materials" = "course-materials";
    if (isVideoFile) {
      bucketId = "course-videos";
    } else if (lessonType === "pdf" && /\.pdf$/i.test(file.name)) {
      bucketId = "course-pdfs";
    } else if (
      lessonType === "presentation" &&
      /\.(ppt|pptx|pdf)$/i.test(file.name)
    ) {
      bucketId = "course-presentations";
    }

    setLoadingState({
      isOpen: true,
      progress: 0,
      isCompleted: false,
      title: "Uploading Lesson File",
      description: `Please wait while we upload ${file.name}...`,
    });

    const interval = setInterval(() => {
      setLoadingState((prev) => ({
        ...prev,
        progress: prev.progress >= 90 ? 90 : prev.progress + 10,
      }));
    }, 300);

    setUploadingLessonMedia(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const storagePath = `${activeCourseId}/${Date.now()}_${safeName}`;
      const { error } = await supabase.storage
        .from(bucketId)
        .upload(storagePath, file, {
          upsert: false,
          contentType: resolvedType,
        });

      if (error) throw error;

      if (bucketId === "course-videos") {
        setVideoStoragePath(storagePath);
      } else {
        setAttachmentStoragePath(storagePath);
      }

      clearInterval(interval);
      setLoadingState((prev) => ({
        ...prev,
        progress: 100,
        isCompleted: true,
      }));
      toast.success(t.courses.uploadSuccessToast);
      setLessonFileRequiredError(null);

      setTimeout(() => {
        setLoadingState((prev) => ({ ...prev, isOpen: false }));
      }, 1500);
    } catch (error: unknown) {
      clearInterval(interval);
      setLoadingState((prev) => ({ ...prev, isOpen: false }));
      toast.error(error instanceof Error ? error.message : "Failed to upload file.");
    } finally {
      setUploadingLessonMedia(false);
      e.target.value = "";
    }
  }

  function handleSaveLesson() {
    if (!activeCourseId || !lessonChapterId) return;
    
    let hasErrors = false;
    setLessonTitleError(null);
    setLessonFileRequiredError(null);

    if (!lessonTitle.trim()) {
      setLessonTitleError("Lesson Title is required.");
      hasErrors = true;
    }

    const isFileRequired = lessonType !== "quiz" && lessonType !== "article";
    if (isFileRequired && !videoStoragePath && !attachmentStoragePath) {
      setLessonFileRequiredError("Please upload a file for this lesson type.");
      hasErrors = true;
    }

    if (hasErrors) return;

    startTransition(async () => {
      const res = await teacherSaveLessonAction({
        id: editingLessonId,
        courseId: activeCourseId,
        chapterId: lessonChapterId,
        title: lessonTitle,
        contentType: lessonType,
        summary: lessonSummary,
        bodyMarkdown: lessonBody,
        durationMinutes: Number(lessonDuration),
        positionOrder: Number(lessonOrder),
        videoStoragePath: videoStoragePath || null,
        attachmentStoragePath: attachmentStoragePath || null,
        scheduledPublishAt: scheduledPublishAt
          ? new Date(scheduledPublishAt).toISOString()
          : null,
        isPreview,
        isPublished,
      });

      if (!res.ok) {
        toast.error(res.error);
        return;
      }

      toast.success(t.courses.lessonSavedToast);
      setLessonDialogOpen(false);
      router.refresh();
    });
  }

  function handleReorderLesson(
    chapterId: string,
    lessonId: string,
    direction: "up" | "down",
  ) {
    if (!activeCourseId) return;
    startTransition(async () => {
      const res = await teacherReorderLessonAction({
        courseId: activeCourseId,
        chapterId,
        lessonId,
        direction,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      router.refresh();
    });
  }

  function handleToggleLessonPublished(lesson: DbTableRow<"lessons">) {
    if (!activeCourseId) return;
    startTransition(async () => {
      const res = await teacherToggleLessonPublishedAction({
        courseId: activeCourseId,
        lessonId: lesson.id,
        isPublished: !lesson.is_published,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(
        lesson.is_published ? "Lesson hidden as draft." : "Lesson published.",
      );
      router.refresh();
    });
  }

  function handleDeleteLesson(lessonId: string) {
    if (!activeCourseId) return;

    setLoadingState({
      isOpen: true,
      progress: 50,
      isCompleted: false,
      title: "Deleting Lesson",
      description: "Please wait while we delete this lesson...",
    });

    startTransition(async () => {
      const res = await teacherDeleteLessonAction({
        lessonId,
        courseId: activeCourseId,
      });

      if (!res.ok) {
        setLoadingState((prev) => ({ ...prev, isOpen: false }));
        toast.error(res.error);
        return;
      }

      setLoadingState((prev) => ({
        ...prev,
        progress: 100,
        isCompleted: true,
      }));
      toast.success(t.courses.lessonDeletedToast);

      setTimeout(() => {
        setLoadingState((prev) => ({ ...prev, isOpen: false }));
        router.refresh();
      }, 1000);
    });
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            {t.courses.title}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {t.courses.subtitle}
          </p>
        </div>
        <Button variant="gold" size="sm" onClick={openNewCourseModal}>
          <Plus className="size-4" />
          <span>{t.courses.createCourse}</span>
        </Button>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button
          variant={activeTab === "courses" ? "gold" : "outline"}
          size="sm"
          onClick={() => setActiveTab("courses")}
        >
          {t.courses.tabCourses} ({data.courses.length})
        </Button>
        <Button
          variant={activeTab === "chapters" ? "gold" : "outline"}
          size="sm"
          onClick={() => setActiveTab("chapters")}
        >
          {t.courses.tabChaptersLessons}
        </Button>
        <Button
          variant={activeTab === "students" ? "gold" : "outline"}
          size="sm"
          onClick={() => setActiveTab("students")}
        >
          {t.courses.tabEnrolledStudents}
        </Button>
      </div>

      {activeTab === "courses" && (
        <div className="space-y-4">
          <div className="relative max-w-md">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t.common.searchPlaceholder}
              className="pl-9"
            />
          </div>

          {filteredCourses.length === 0 ? (
            <EmptyState
              icon={BookOpen}
              title={t.common.noRecordsTitle}
              description={t.common.noRecordsDescription}
              actions={
                <Button variant="gold" size="sm" onClick={openNewCourseModal}>
                  <Plus className="size-4" />
                  <span>{t.courses.createCourse}</span>
                </Button>
              }
            />
          ) : (
            <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
              {filteredCourses.map((course) => {
                const chaptersCount = data.chapters.filter(
                  (ch) => ch.course_id === course.id,
                ).length;
                const lessonsCount = data.lessons.filter(
                  (l) => l.course_id === course.id,
                ).length;
                const enrolledCount = data.enrollments.filter(
                  (e) => e.course_id === course.id,
                ).length;
                const isSelected = course.id === activeCourseId;

                return (
                  <Card
                    key={course.id}
                    className={cn(
                      "overflow-hidden",
                      isSelected
                        ? "border-emerald-500/60 shadow-md"
                        : "border-border/80",
                    )}
                  >
                    <div className="relative h-36 w-full overflow-hidden border-b border-border/60 bg-muted">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={course.thumbnail_url || "/learnix-hero.jpg"}
                        alt={course.title}
                        className="h-full w-full object-cover"
                      />
                      <div className="absolute top-2.5 right-2.5">
                        <Badge className="border border-emerald-500/60 bg-[#0a1f1d]/85 text-[10px] font-semibold text-emerald-300 backdrop-blur-md">
                          {course.category || "General"}
                        </Badge>
                      </div>
                    </div>
                    <CardHeader className="pb-3">
                      <div className="flex items-start justify-end gap-2">
                        <Badge
                          variant={
                            course.status === "published" ? "gold" : "outline"
                          }
                        >
                          {course.status}
                        </Badge>
                      </div>
                      <CardTitle className="mt-2 text-base">
                        {course.title}
                      </CardTitle>
                      <CardDescription className="line-clamp-2">
                        {course.description ||
                          course.subtitle ||
                          "No description provided."}
                      </CardDescription>
                    </CardHeader>

                    <CardContent className="space-y-3 text-xs text-muted-foreground">
                      <div className="grid grid-cols-4 gap-2 rounded-lg border border-border/70 bg-muted/40 p-2.5 text-center">
                        <div>
                          <p className="font-semibold text-foreground">
                            {chaptersCount}
                          </p>
                          <p className="text-[11px]">Sections</p>
                        </div>
                        <div>
                          <p className="font-semibold text-foreground">
                            {lessonsCount}
                          </p>
                          <p className="text-[11px]">Lessons</p>
                        </div>
                        <div>
                          <p className="font-semibold text-foreground">
                            {enrolledCount}
                          </p>
                          <p className="text-[11px]">Students</p>
                        </div>
                        <div>
                          <p className="font-semibold text-foreground">
                            {Number(course.estimated_hours ?? 10)}
                            {course.duration_unit === "days" ? "d" : "h"}
                          </p>
                          <p className="text-[11px]">Duration</p>
                        </div>
                      </div>
                    </CardContent>

                    <CardFooter className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-3">
                      <Button
                        variant={isSelected ? "gold" : "outline"}
                        size="sm"
                        onClick={() => {
                          setSelectedCourseId(course.id);
                          setActiveTab("chapters");
                        }}
                      >
                        <Layers className="size-3.5" />
                        <span>Manage Content</span>
                      </Button>
                      <div className="flex items-center gap-1">
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={isPending}
                          onClick={() => handleQuickToggleCoursePublish(course)}
                        >
                          {course.status === "published"
                            ? "Unpublish"
                            : "Publish"}
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => openEditCourseModal(course)}
                        >
                          <Edit3 className="size-3.5" />
                          <span>{t.common.edit}</span>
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

      {activeTab === "chapters" && (
        <Card>
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="text-base">
                {activeCourse
                  ? activeCourse.title
                  : t.courses.selectCoursePrompt}
              </CardTitle>
              <CardDescription>
                Organize sections, videos, PDFs, Word, PowerPoint, Excel, and text lessons with in-app previews.
              </CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                className={cn(fieldBase, "h-9 w-64")}
                value={activeCourseId}
                onChange={(e) => setSelectedCourseId(e.target.value)}
              >
                {data.courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>

              <Button
                variant="outline"
                size="sm"
                disabled={!activeCourseId}
                onClick={openNewChapterModal}
              >
                <Plus className="size-4" />
                <span>Add Section</span>
              </Button>
              <Button
                variant="gold"
                size="sm"
                disabled={!activeCourseId || courseChapters.length === 0}
                onClick={() => openNewLessonModal()}
              >
                <Plus className="size-4" />
                <span>{t.courses.addLesson}</span>
              </Button>
            </div>
          </CardHeader>

          <CardContent className="space-y-4">
            {courseChapters.length === 0 ? (
              <EmptyState
                icon={Layers}
                title={t.common.noRecordsTitle}
                description="Add your first section to organize videos, PDFs, text lessons, and learning resources."
              />
            ) : (
              courseChapters.map((chapter, chIdx) => {
                const lessonsInChapter = courseLessons.filter(
                  (l) => l.chapter_id === chapter.id,
                );

                return (
                  <div
                    key={chapter.id}
                    className="rounded-xl border border-border/80 bg-card/60 p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <Badge variant="outline" className="font-mono text-xs">
                            #{chIdx + 1}
                          </Badge>
                          <h3 className="font-semibold text-foreground">
                            {chapter.title}
                          </h3>
                          <Badge
                            variant={
                              chapter.is_published ? "gold" : "outline"
                            }
                          >
                            {chapter.is_published
                              ? t.common.published
                              : t.common.draft}
                          </Badge>
                        </div>
                        {chapter.description && (
                          <p className="mt-1 text-xs text-muted-foreground">
                            {chapter.description}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <Button
                          variant="ghost"
                          size="sm"
                          title="Move section up"
                          disabled={isPending || chIdx === 0}
                          onClick={() =>
                            handleReorderChapter(chapter.id, "up")
                          }
                          className="min-h-[44px] min-w-[44px]"
                        >
                          <ArrowUp className="size-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          title="Move section down"
                          disabled={
                            isPending || chIdx === courseChapters.length - 1
                          }
                          onClick={() =>
                            handleReorderChapter(chapter.id, "down")
                          }
                          className="min-h-[44px] min-w-[44px]"
                        >
                          <ArrowDown className="size-3.5" />
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openNewLessonModal(chapter.id)}
                        >
                          <Plus className="size-3.5" />
                          <span>{t.courses.addLesson}</span>
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => openEditChapterModal(chapter)}
                          className="min-h-[44px] min-w-[44px]"
                        >
                          <Edit3 className="size-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={isPending}
                          onClick={() => handleDeleteChapter(chapter.id)}
                          className="min-h-[44px] min-w-[44px]"
                        >
                          <Trash2 className="size-3.5 text-destructive" />
                        </Button>
                      </div>
                    </div>

                    {lessonsInChapter.length === 0 ? (
                      <p className="py-4 text-center text-xs text-muted-foreground">
                        No lessons in this section yet.
                      </p>
                    ) : (
                      <div className="mt-3 space-y-2">
                        {lessonsInChapter.map((lesson, lIdx) => (
                          <div
                            key={lesson.id}
                            className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border/70 bg-background/80 p-3 text-xs"
                          >
                            <div className="flex items-center gap-2.5">
                              {lesson.content_type === "video" && (
                                <Film className="size-4 text-emerald-500" />
                              )}
                              {lesson.content_type === "pdf" && (
                                <FileText className="size-4 text-emerald-500" />
                              )}
                              {lesson.content_type === "presentation" && (
                                <Presentation className="size-4 text-emerald-500" />
                              )}
                              {lesson.content_type === "article" && (
                                <BookOpen className="size-4 text-emerald-500" />
                              )}
                              {lesson.content_type === "quiz" && (
                                <HelpCircle className="size-4 text-emerald-500" />
                              )}
                              <div>
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-semibold text-foreground">
                                    {lIdx + 1}. {lesson.title}
                                  </span>
                                  <Badge variant="outline" className="uppercase">
                                    {lesson.content_type === "article"
                                      ? "TEXT"
                                      : lesson.content_type}
                                  </Badge>
                                  <Badge
                                    variant={
                                      lesson.is_published ? "gold" : "outline"
                                    }
                                  >
                                    {lesson.is_published
                                      ? "Published"
                                      : "Draft"}
                                  </Badge>
                                  {lesson.is_preview && (
                                    <Badge variant="outline">Preview</Badge>
                                  )}
                                </div>
                                <div className="mt-0.5 flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground">
                                  <span>
                                    {Math.max(
                                      1,
                                      Math.round(lesson.duration_seconds / 60),
                                    )}{" "}
                                    min
                                  </span>
                                  {lesson.scheduled_publish_at && (
                                    <span className="flex items-center gap-1">
                                      <CalendarClock className="size-3" />
                                      Scheduled:{" "}
                                      {lesson.scheduled_publish_at
                                        .slice(0, 16)
                                        .replace("T", " ")}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5">
                              {(lesson.video_storage_path ||
                                lesson.attachment_storage_path) && (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  title="Preview & download uploaded file"
                                  onClick={() => {
                                    const path =
                                      lesson.video_storage_path ||
                                      lesson.attachment_storage_path ||
                                      "";
                                    const bucket = lesson.video_storage_path
                                      ? "course-videos"
                                      : lesson.content_type === "presentation"
                                        ? "course-presentations"
                                        : lesson.content_type === "pdf" &&
                                            /\.pdf$/i.test(path)
                                          ? "course-pdfs"
                                          : "course-materials";
                                    setPreviewLessonMedia({
                                      bucketId: bucket,
                                      storagePath: path,
                                      fileName:
                                        path.split("/").pop() || lesson.title,
                                      title: lesson.title,
                                    });
                                  }}
                                >
                                  <Eye className="size-3.5 text-emerald-500" />
                                  <span>Preview</span>
                                </Button>
                              )}
                              <Button
                                variant="ghost"
                                size="sm"
                                title="Move lesson up"
                                disabled={isPending || lIdx === 0}
                                onClick={() =>
                                  handleReorderLesson(
                                    chapter.id,
                                    lesson.id,
                                    "up",
                                  )
                                }
                                className="min-h-[44px] min-w-[44px]"
                              >
                                <ArrowUp className="size-3.5" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                title="Move lesson down"
                                disabled={
                                  isPending ||
                                  lIdx === lessonsInChapter.length - 1
                                }
                                onClick={() =>
                                  handleReorderLesson(
                                    chapter.id,
                                    lesson.id,
                                    "down",
                                  )
                                }
                                className="min-h-[44px] min-w-[44px]"
                              >
                                <ArrowDown className="size-3.5" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                title={
                                  lesson.is_published
                                    ? "Unpublish lesson"
                                    : "Publish lesson"
                                }
                                disabled={isPending}
                                onClick={() =>
                                  handleToggleLessonPublished(lesson)
                                }
                                className="min-h-[44px] min-w-[44px]"
                              >
                                {lesson.is_published ? (
                                  <Eye className="size-3.5 text-emerald-500" />
                                ) : (
                                  <EyeOff className="size-3.5 text-muted-foreground" />
                                )}
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => openEditLessonModal(lesson)}
                                className="min-h-[44px] min-w-[44px]"
                              >
                                <Edit3 className="size-3.5" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                disabled={isPending}
                                onClick={() => handleDeleteLesson(lesson.id)}
                                className="min-h-[44px] min-w-[44px]"
                              >
                                <Trash2 className="size-3.5 text-destructive" />
                              </Button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>
      )}

      {activeTab === "students" && (
        <Card>
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="text-base">
                {t.courses.tabEnrolledStudents}
              </CardTitle>
              <CardDescription>
                Students enrolled in the selected course and their completion progress.
              </CardDescription>
            </div>
            <select
              className={cn(fieldBase, "h-9 w-64")}
              value={activeCourseId}
              onChange={(e) => setSelectedCourseId(e.target.value)}
            >
              {data.courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
          </CardHeader>

          <CardContent>
            {courseEnrollments.length === 0 ? (
              <EmptyState
                icon={Users}
                title={t.common.noRecordsTitle}
                description={t.common.noRecordsDescription}
              />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Student</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>{t.courses.progressLabel}</TableHead>
                    <TableHead>{t.courses.enrolledAtLabel}</TableHead>
                    <TableHead className="text-right">Chat</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {courseEnrollments.map((enr) => (
                    <TableRow key={enr.id}>
                      <TableCell>
                        <p className="font-semibold text-foreground">
                          {enr.studentName}
                        </p>
                        <p className="font-mono text-xs text-muted-foreground">
                          {enr.studentEmail}
                        </p>
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            enr.status === "completed" ? "gold" : "outline"
                          }
                        >
                          {enr.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="font-mono text-xs">
                        {Number(enr.progress_percent ?? 0).toFixed(1)}%
                      </TableCell>
                      <TableCell className="font-mono text-xs text-muted-foreground">
                        {enr.enrolled_at.slice(0, 10)}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button asChild variant="outline" size="sm">
                          <Link
                            href={`/messages?userId=${enr.student_id}&courseId=${enr.course_id}`}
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
          </CardContent>
        </Card>
      )}

      {/* CREATE / EDIT COURSE DIALOG */}
      <Dialog open={courseDialogOpen} onOpenChange={setCourseDialogOpen}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {editingCourseId
                ? t.courses.editCourse
                : t.courses.createCourse}
            </DialogTitle>
            <DialogDescription>
              Manage your course details, cover image, duration, and curriculum settings.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 py-2 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="teacher-course-category">Category *</Label>
              <select
                id="teacher-course-category"
                required
                className={cn(fieldBase, "h-9 w-full", courseCategoryError && "border-destructive")}
                value={courseCategoryName}
                onChange={(e) => {
                  const chosen = categoryOptions.find(
                    (c) => c.name === e.target.value,
                  );
                  setCourseCategoryName(e.target.value);
                  setCourseCategoryId(chosen?.id ?? "");
                  if (courseCategoryError) setCourseCategoryError(null);
                }}
              >
                {categoryOptions.map((cat) => (
                  <option key={cat.name} value={cat.name}>
                    {cat.name}
                  </option>
                ))}
              </select>
              {courseCategoryError && (
                <p className="text-[11px] font-medium text-destructive">
                  {courseCategoryError}
                </p>
              )}
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <Label>Course Name *</Label>
              <Input
                required
                value={courseTitle}
                onChange={(e) => {
                  setCourseTitle(e.target.value);
                  if (courseTitleError) setCourseTitleError(null);
                }}
                placeholder="Advanced Artificial Intelligence & Neural Systems"
                className={cn(courseTitleError && "border-destructive")}
              />
              {courseTitleError && (
                <p className="text-[11px] font-medium text-destructive">
                  {courseTitleError}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label>Duration *</Label>
              <div className="flex gap-2">
                <Input
                  type="number"
                  min={1}
                  required
                  value={estimatedHours}
                  onChange={(e) => {
                    setEstimatedHours(e.target.value);
                    if (courseHoursError) setCourseHoursError(null);
                  }}
                  className={cn(courseHoursError && "border-destructive")}
                />
                <select
                  className={cn(fieldBase, "h-9 w-28 shrink-0")}
                  value={durationUnit}
                  onChange={(e) =>
                    setDurationUnit(e.target.value as "hours" | "days")
                  }
                >
                  <option value="hours">Hours</option>
                  <option value="days">Days</option>
                </select>
              </div>
              {courseHoursError && (
                <p className="text-[11px] font-medium text-destructive">
                  {courseHoursError}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label>{t.courses.passingScoreLabel}</Label>
              <Input
                type="number"
                min={0}
                max={100}
                value={passingScore}
                onChange={(e) => setPassingScore(e.target.value)}
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <Label>Description *</Label>
              <Textarea
                rows={4}
                required
                value={courseDescription}
                onChange={(e) => {
                  setCourseDescription(e.target.value);
                  if (courseDescriptionError) setCourseDescriptionError(null);
                }}
                placeholder="Describe what students will learn, syllabus highlights, and outcomes..."
                className={cn(courseDescriptionError && "border-destructive")}
              />
              {courseDescriptionError && (
                <p className="text-[11px] font-medium text-destructive">
                  {courseDescriptionError}
                </p>
              )}
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <Label>{t.courses.courseSummaryLabel} (Optional)</Label>
              <Input
                value={courseSummary}
                onChange={(e) => setCourseSummary(e.target.value)}
                placeholder="Short tagline shown on catalog cards"
              />
            </div>

            <div className="space-y-2.5 sm:col-span-2">
              <div className="flex items-center justify-between">
                <Label
                  htmlFor="course-cover-image-input"
                  className="flex items-center gap-2"
                >
                  <ImagePlus className="size-4 text-emerald-500" />
                  <span>Course Image * (Mandatory)</span>
                </Label>
                <span className="text-[11px] text-muted-foreground">
                  JPG, PNG, WEBP • Max 5 MB
                </span>
              </div>

              <Input
                id="course-cover-image-input"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                disabled={uploadingThumbnail || isPending}
                onChange={handleThumbnailFileChange}
                className={cn(courseThumbnailError && "border-destructive")}
              />

              {courseThumbnailError && (
                <p className="text-[11px] font-medium text-destructive">
                  {courseThumbnailError}
                </p>
              )}

              {(thumbnailPreviewUrl || thumbnailUrl) && (
                <div className="relative overflow-hidden rounded-xl border border-emerald-500/40 bg-muted/40 p-2">
                  <div className="relative h-44 w-full overflow-hidden rounded-lg">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={thumbnailPreviewUrl || thumbnailUrl}
                      alt="Course cover preview"
                      className="h-full w-full object-cover"
                    />
                    <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-black/80 via-black/45 to-transparent px-3 py-2 text-xs text-white">
                      <span className="flex items-center gap-1.5 truncate font-medium">
                        <CheckCircle2 className="size-3.5 shrink-0 text-emerald-400" />
                        <span className="truncate">
                          {thumbnailFile
                            ? `Ready to upload: ${thumbnailFile.name} (${(thumbnailFile.size / (1024 * 1024)).toFixed(2)} MB)`
                            : "Current course cover image"}
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={handleClearThumbnailSelection}
                        className="inline-flex items-center gap-1 rounded-md bg-black/60 px-2 py-1 text-[11px] font-semibold text-white transition-colors hover:bg-destructive"
                      >
                        <X className="size-3" />
                        <span>Remove</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              onClick={() => setCourseDialogOpen(false)}
            >
              {t.common.cancel}
            </Button>
            <Button
              variant="outline"
              disabled={isPending || uploadingThumbnail}
              onClick={() => handleSaveCourse("draft")}
            >
              Save Draft
            </Button>
            <Button
              variant="gold"
              disabled={isPending || uploadingThumbnail}
              onClick={() => handleSaveCourse("published")}
            >
              Publish Course
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* SECTION DIALOG */}
      <Dialog open={chapterDialogOpen} onOpenChange={setChapterDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editingChapterId ? "Edit Section" : "Add Section"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label>{t.courses.chapterTitleLabel}</Label>
              <Input
                value={chapterTitle}
                onChange={(e) => setChapterTitle(e.target.value)}
                placeholder="Section 1: Core Foundations"
              />
            </div>
            <div className="space-y-1.5">
              <Label>{t.courses.chapterSummaryLabel}</Label>
              <Textarea
                rows={2}
                value={chapterSummary}
                onChange={(e) => setChapterSummary(e.target.value)}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>{t.courses.chapterOrderLabel}</Label>
                <Input
                  type="number"
                  value={chapterOrder}
                  onChange={(e) => setChapterOrder(e.target.value)}
                />
              </div>
              <label className="flex cursor-pointer items-center justify-between rounded-lg border border-border p-3 text-xs font-medium">
                <span>{t.courses.chapterPublishedLabel}</span>
                <input
                  type="checkbox"
                  checked={chapterPublished}
                  onChange={(e) => setChapterPublished(e.target.checked)}
                />
              </label>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setChapterDialogOpen(false)}
            >
              {t.common.cancel}
            </Button>
            <Button
              variant="gold"
              disabled={isPending}
              onClick={handleSaveChapter}
            >
              {t.common.save}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* LESSON DIALOG */}
      <Dialog open={lessonDialogOpen} onOpenChange={setLessonDialogOpen}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {editingLessonId ? "Edit Lesson" : t.courses.addLesson}
            </DialogTitle>
            <DialogDescription>
              Upload videos, PDFs, presentations, or write text lessons.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 py-2 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Section</Label>
              <select
                className={cn(fieldBase, "h-9 w-full")}
                value={lessonChapterId}
                onChange={(e) => setLessonChapterId(e.target.value)}
              >
                {courseChapters.map((ch) => (
                  <option key={ch.id} value={ch.id}>
                    #{ch.position} — {ch.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label>{t.courses.lessonTypeLabel}</Label>
              <select
                className={cn(fieldBase, "h-9 w-full")}
                value={lessonType}
                onChange={(e) =>
                  setLessonType(
                    e.target.value as
                      | "video"
                      | "pdf"
                      | "presentation"
                      | "article"
                      | "quiz",
                  )
                }
              >
                <option value="video">{t.courses.typeVideo}</option>
                <option value="pdf">{t.courses.typePdf}</option>
                <option value="article">Text Lesson (Article / Notes)</option>
                <option value="presentation">
                  {t.courses.typePresentation}
                </option>
                <option value="quiz">{t.courses.typeQuiz}</option>
              </select>
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <Label>{t.courses.lessonTitleLabel}</Label>
              <Input
                value={lessonTitle}
                onChange={(e) => {
                  setLessonTitle(e.target.value);
                  if (lessonTitleError && e.target.value.trim()) {
                    setLessonTitleError(null);
                  }
                }}
                placeholder="Lesson 1.1: Architecture Walkthrough"
                className={cn(lessonTitleError && "border-destructive")}
              />
              {lessonTitleError && (
                <p className="text-[11px] font-medium text-destructive">
                  {lessonTitleError}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label>{t.courses.durationMinutesLabel}</Label>
              <Input
                type="number"
                value={lessonDuration}
                onChange={(e) => setLessonDuration(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label>{t.courses.scheduledPublishAtLabel}</Label>
              <Input
                type="datetime-local"
                min={getNowDateTimeLocalString()}
                value={scheduledPublishAt}
                onChange={(e) => setScheduledPublishAt(e.target.value)}
              />
            </div>

            {lessonType !== "quiz" && (
              <div className="space-y-1.5 sm:col-span-2">
                <Label className="flex items-center gap-2">
                  <Upload className="size-3.5 text-emerald-500" />
                  <span>
                    Upload Lesson File ({LESSON_FILE_ACCEPT_LABELS[lessonType]})
                    {lessonType !== "article" && " *"}
                  </span>
                </Label>
                <Input
                  type="file"
                  accept={LESSON_FILE_ACCEPT[lessonType]}
                  disabled={uploadingLessonMedia}
                  onChange={(e) => {
                    handleLessonMediaUpload(e);
                    if (lessonFileRequiredError) setLessonFileRequiredError(null);
                  }}
                  className={cn(lessonFileRequiredError && "border-destructive")}
                />
                {lessonFileError && (
                  <p className="text-[11px] font-medium text-destructive">
                    {lessonFileError}
                  </p>
                )}
                {lessonFileRequiredError && (
                  <p className="text-[11px] font-medium text-destructive">
                    {lessonFileRequiredError}
                  </p>
                )}
                {(videoStoragePath || attachmentStoragePath) && (
                  <p className="font-mono text-[11px] text-emerald-600 dark:text-emerald-400">
                    Stored path: {videoStoragePath || attachmentStoragePath}
                  </p>
                )}
              </div>
            )}

            <div className="space-y-1.5 sm:col-span-2">
              <Label>{t.courses.lessonSummaryLabel}</Label>
              <Input
                value={lessonSummary}
                onChange={(e) => setLessonSummary(e.target.value)}
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <Label>{t.courses.lessonBodyLabel}</Label>
              <Textarea
                rows={5}
                value={lessonBody}
                onChange={(e) => setLessonBody(e.target.value)}
                placeholder="Write text lesson content, notes, formulas, or references..."
              />
            </div>

            <label className="flex cursor-pointer items-center justify-between rounded-lg border border-border p-3 text-xs font-medium sm:col-span-2">
              <span>{t.courses.isPublishedLabel}</span>
              <input
                type="checkbox"
                checked={isPublished}
                onChange={(e) => setIsPublished(e.target.checked)}
              />
            </label>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setLessonDialogOpen(false)}
            >
              {t.common.cancel}
            </Button>
            <Button
              variant="gold"
              disabled={isPending || uploadingLessonMedia}
              onClick={handleSaveLesson}
            >
              {t.common.save}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* IN-APP FILE PREVIEW & DOWNLOAD DIALOG */}
      <Dialog
        open={Boolean(previewLessonMedia)}
        onOpenChange={(open) => {
          if (!open) setPreviewLessonMedia(null);
        }}
      >
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-4xl">
          <DialogHeader>
            <DialogTitle>
              {previewLessonMedia?.title || "Lesson Material Preview"}
            </DialogTitle>
            <DialogDescription>
              In-app preview and download — original uploaded files are never modified.
            </DialogDescription>
          </DialogHeader>
          {previewLessonMedia && (
            <LearnixFilePreview
              bucketId={previewLessonMedia.bucketId}
              storagePath={previewLessonMedia.storagePath}
              fileName={previewLessonMedia.fileName}
            />
          )}
        </DialogContent>
      </Dialog>

      {/* GLOBAL LOADING DIALOG */}
      <Dialog
        open={loadingState.isOpen}
        onOpenChange={(open) =>
          !open && setLoadingState((prev) => ({ ...prev, isOpen: false }))
        }
      >
        <DialogContent className="sm:max-w-md border-border/50 bg-background/95 backdrop-blur-sm">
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