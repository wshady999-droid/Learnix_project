import { NextResponse } from "next/server";
import { z } from "zod";

import {
  buildLearnixScopeAndRedirectionPolicy,
  detectClearlyUnrelatedOffTopicPrompt,
} from "@/lib/ai-assistant-scope";
import {
  formatCleanQuizQuestionsText,
  sanitizeQuizOptionText,
  sanitizeQuizQuestionPrompt,
} from "@/lib/quiz-format";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  callServerAiProvider,
  checkAiRateLimit,
  getVerifiedPlatformHelpContext,
  logAiUsage,
  persistAiConversationTurn,
  retrieveGroundedCourseContext,
  type AiCitation,
  type AiInlineMediaPart,
} from "@/services/ai/engine";
import {
  buildContextPreservingChunks,
  extractStructuredDocumentContent,
  planExamGenerationBatches,
  verifyAndSanitizeSourceReference,
  type ExtractedDocumentSuccess,
} from "@/services/ai/file-extractor";
import { executeTeacherHybridRagPipeline } from "@/services/ai/teacher-rag";
import { requireRole } from "@/services/db/utils";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const teacherAiRequestSchema = z.object({
  conversationId: z.string().uuid().nullable().optional(),
  courseId: z.string().uuid(),
  lessonId: z.string().uuid().nullable().optional(),
  mode: z.enum([
    "question_generator",
    "question_replacement",
    "pdf_questions",
    "lesson_questions",
    "exam_generator",
    "teaching_plan",
    "assignment_assistant",
    "performance_analyzer",
    "weakness_detector",
    "learning_recommendations",
    "course_summary",
  ]),
  prompt: z.string().trim().min(1).max(4000),
  questionCount: z.coerce.number().int().min(1).max(30).default(5),
  totalMarks: z.coerce.number().min(1).max(1000).optional(),
  difficultyMix: z
    .enum(["balanced", "foundational", "advanced", "easy", "medium", "hard"])
    .default("balanced"),
  questionTypes: z
    .array(z.enum(["single_choice", "multiple_choice", "true_false", "short_answer", "essay"]))
    .optional(),
  examLanguage: z.enum(["auto", "en", "ar", "fr", "de", "it"]).optional().default("auto"),
  existingQuestionPrompt: z.string().max(1500).optional(),
  avoidPrompts: z.array(z.string().max(1500)).max(50).optional(),
  materialIds: z.array(z.string().trim().min(1).max(300)).default([]),
  externalFiles: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(200),
        mimeType: z.string().trim().min(1).max(120),
        storagePath: z.string().trim().min(1).max(500),
      }),
    )
    .default([]),
  streamStages: z.boolean().optional().default(false),
  audioAttachment: z
    .object({
      fileName: z.string().min(1).max(200),
      mimeType: z.string().min(1).max(120),
      base64Data: z
        .string()
        .min(8)
        .max(15 * 1024 * 1024),
    })
    .nullable()
    .optional(),
});

export type ExamLoadingStageId =
  | "reading_file"
  | "extracting_content"
  | "analyzing_material"
  | "generating_questions"
  | "preparing_questions";

export type ExamGenerationStreamEvent =
  | {
      type: "stage";
      stage: ExamLoadingStageId;
      label: string;
      detail?: string;
    }
  | {
      type: "result";
      ok: true;
      data: {
        conversationId: string;
        messageId: string | null;
        content: string;
        citations: AiCitation[];
        draftQuestions: GeneratedDraftQuestion[];
        provider: string;
        requiresTeacherReview: boolean;
        sourceSummary?: {
          filesProcessed: string[];
          totalWords: number;
          usedOcr: boolean;
          filesFailed?: Array<{ name: string; errorCode: string; error: string }>;
        };
      };
    }
  | {
      type: "result";
      ok: false;
      status: number;
      errorCode?: string;
      error: string;
    };

export interface GeneratedDraftQuestion {
  prompt: string;
  questionType: "single_choice" | "multiple_choice" | "true_false" | "short_answer" | "essay";
  difficulty: "easy" | "medium" | "hard";
  points: number;
  explanation: string;
  options: Array<{ optionText: string; isCorrect: boolean }>;
  sourceReference?: string | null;
  sourcePage?: number | null;
  sourceExcerpt?: string | null;
  sourceMaterialName?: string | null;
}

// Short-lived server memory cache for parsed documents (still verifies DB auth & ownership on every call)
const parsedDocumentCache = new Map<string, { expiresAt: number; doc: ExtractedDocumentSuccess }>();
const PARSED_DOC_CACHE_TTL_MS = 5 * 60 * 1000;
const PARSED_DOC_CACHE_MAX = 24;

function getCachedExtractedDocument(key: string): ExtractedDocumentSuccess | null {
  const entry = parsedDocumentCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    parsedDocumentCache.delete(key);
    return null;
  }
  return entry.doc;
}

function setCachedExtractedDocument(key: string, doc: ExtractedDocumentSuccess): void {
  if (parsedDocumentCache.size >= PARSED_DOC_CACHE_MAX) {
    const oldestKey = parsedDocumentCache.keys().next().value;
    if (oldestKey) parsedDocumentCache.delete(oldestKey);
  }
  parsedDocumentCache.set(key, {
    expiresAt: Date.now() + PARSED_DOC_CACHE_TTL_MS,
    doc,
  });
}

function computeQuestionSimilarity(a: string, b: string): number {
  const tokenize = (s: string) =>
    new Set(
      (s.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) ?? []).filter(
        (w) =>
          ![
            "what",
            "which",
            "following",
            "according",
            "statement",
            "does",
            "true",
            "false",
            "explain",
            "describe",
            "the",
            "and",
            "for",
          ].includes(w),
      ),
    );
  const setA = tokenize(a);
  const setB = tokenize(b);
  if (setA.size === 0 || setB.size === 0) return 0;
  let intersection = 0;
  for (const w of setA) {
    if (setB.has(w)) intersection++;
  }
  const union = setA.size + setB.size - intersection;
  return union > 0 ? intersection / union : 0;
}

function detectDominantLanguage(
  text: string,
  fallbackCourseLang?: string | null,
): "ar" | "en" | "fr" | "de" | "it" {
  const arabicChars = (text.match(/[\u0600-\u06FF]/g) ?? []).length;
  const latinChars = (text.match(/[A-Za-zÀ-ÿ]/g) ?? []).length;
  if (arabicChars > 20 && arabicChars / Math.max(1, arabicChars + latinChars) >= 0.25) {
    return "ar";
  }
  if (latinChars > 20) {
    if (fallbackCourseLang && ["fr", "de", "it"].includes(fallbackCourseLang)) {
      return fallbackCourseLang as "fr" | "de" | "it";
    }
    return "en";
  }
  if (fallbackCourseLang && ["ar", "en", "fr", "de", "it"].includes(fallbackCourseLang)) {
    return fallbackCourseLang as "ar" | "en" | "fr" | "de" | "it";
  }
  return "en";
}

function languageDisplayName(code: "ar" | "en" | "fr" | "de" | "it"): string {
  switch (code) {
    case "ar":
      return "Arabic (العربية)";
    case "fr":
      return "French (Français)";
    case "de":
      return "German (Deutsch)";
    case "it":
      return "Italian (Italiano)";
    case "en":
      return "English";
  }
}

function mapProviderFailureMessage(
  errorCode?: string,
  errorStatus?: number,
): {
  status: number;
  message: string;
} {
  const code = (errorCode ?? "").toUpperCase();
  if (errorStatus === 429 || code.includes("RATE_LIMIT")) {
    return {
      status: 429,
      message: "The AI service rate limit was reached. Please wait a few seconds and try again.",
    };
  }
  if (errorStatus === 504 || code.includes("TIMEOUT")) {
    return {
      status: 504,
      message:
        "The AI request timed out while analyzing the document. Please retry or request fewer questions at once.",
    };
  }
  if (code.includes("KEY_NOT_CONFIGURED") || code.includes("SECRET_NOT_SET")) {
    return {
      status: 503,
      message:
        "AI provider credentials are not configured on the server. Please check GROQ_API_KEY in server configuration.",
    };
  }
  if (code.includes("INVALID_API_KEY")) {
    return {
      status: 502,
      message:
        "AI provider authentication failed on the server. Please verify the configured API key.",
    };
  }
  if (code.includes("INVALID_MODEL")) {
    return {
      status: 502,
      message:
        "The configured AI model is currently unavailable. Please check GROQ_MODEL configuration.",
    };
  }
  return {
    status: 502,
    message:
      "The AI provider could not complete question generation right now. Please try again in a moment.",
  };
}

function distributePointsAcrossQuestions(totalMarks: number | undefined, count: number): number[] {
  const safeCount = Math.max(1, count);
  if (!totalMarks || totalMarks <= 0) {
    return Array.from({ length: safeCount }, () => 5);
  }
  const base = Math.max(0.5, Math.floor((totalMarks / safeCount) * 100) / 100);
  const points = Array.from({ length: safeCount }, () => base);
  if (safeCount > 1) {
    const sumExceptLast = Number((base * (safeCount - 1)).toFixed(2));
    const remainder = Number((totalMarks - sumExceptLast).toFixed(2));
    if (remainder >= 0.5) {
      points[safeCount - 1] = remainder;
    }
  } else {
    points[0] = Number(totalMarks.toFixed(2));
  }
  return points;
}

export async function POST(request: Request) {
  const auth = await requireRole(["teacher", "admin"]);
  if (!auth.ok) {
    return NextResponse.json(
      { ok: false, errorCode: "UNAUTHORIZED", error: auth.error },
      { status: 401 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, errorCode: "INVALID_JSON", error: "Invalid JSON payload." },
      { status: 400 },
    );
  }

  const parsed = teacherAiRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        errorCode: "VALIDATION_ERROR",
        error: parsed.error.issues[0]?.message ?? "Invalid teacher AI request.",
      },
      { status: 400 },
    );
  }

  const reqData = parsed.data;

  // ✅ FIX: إذا لم تُرسل materialIds لكن تم تحديد lessonId، استخدم lessonId كـ material افتراضي
  if (reqData.materialIds.length === 0 && reqData.lessonId) {
    reqData.materialIds = [reqData.lessonId];
  }

  const userId = auth.data.userId;
  const supabase = await createSupabaseServerClient();

  // Verify course existence & strict teacher ownership
  const { data: courseRow } = await supabase
    .from("courses")
    .select("id, code, title, teacher_id, language, deleted_at")
    .eq("id", reqData.courseId)
    .maybeSingle();

  if (!courseRow || courseRow.deleted_at) {
    return NextResponse.json(
      {
        ok: false,
        errorCode: "COURSE_NOT_FOUND",
        error: "Selected course was not found.",
      },
      { status: 404 },
    );
  }

  if (auth.data.role !== "admin" && courseRow.teacher_id !== userId) {
    return NextResponse.json(
      {
        ok: false,
        errorCode: "FORBIDDEN_COURSE",
        error: "You do not have permission to access this course or its files.",
      },
      { status: 403 },
    );
  }

  // Strict requirement for file-based exam generation (course materials or external files)
  const hasSelectedSource = reqData.materialIds.length > 0 || reqData.externalFiles.length > 0;
  const isStrictFileExamMode =
    reqData.mode === "exam_generator" ||
    (reqData.mode === "question_replacement" && hasSelectedSource);

  if (reqData.mode === "exam_generator" && !hasSelectedSource) {
    return NextResponse.json(
      {
        ok: false,
        errorCode: "NO_FILE_SELECTED",
        error:
          "Please select at least one source file: an existing course material or an external file upload.",
      },
      { status: 422 },
    );
  }

  const rateLimit = await checkAiRateLimit(userId);
  if (!rateLimit.allowed) {
    await logAiUsage({
      userId,
      roleContext: "teacher",
      feature: `teacher:${reqData.mode}`,
      provider: "rate-limiter",
      courseId: reqData.courseId,
      promptChars: reqData.prompt.length,
      responseChars: 0,
      status: "rate_limited",
    });
    return NextResponse.json(
      {
        ok: false,
        errorCode: "RATE_LIMITED",
        error: `AI request limit reached. Please retry in ${rateLimit.retryAfterSeconds ?? 60}s.`,
      },
      { status: 429 },
    );
  }

  const isQuestionMode = [
    "question_generator",
    "question_replacement",
    "pdf_questions",
    "lesson_questions",
    "exam_generator",
  ].includes(reqData.mode);

  const mediaParts: AiInlineMediaPart[] = reqData.audioAttachment
    ? [
        {
          fileName: reqData.audioAttachment.fileName,
          mimeType: reqData.audioAttachment.mimeType,
          base64Data: reqData.audioAttachment.base64Data,
          kind: "audio",
        },
      ]
    : [];

  // Core handler supporting both direct JSON response and real-time NDJSON stage streaming
  const executeFileGroundedGeneration = async (
    emitStage: (stage: ExamLoadingStageId, label: string, detail?: string) => void,
  ): Promise<
    | {
        ok: true;
        data: {
          conversationId: string;
          messageId: string | null;
          content: string;
          citations: AiCitation[];
          draftQuestions: GeneratedDraftQuestion[];
          provider: string;
          requiresTeacherReview: boolean;
          sourceSummary: {
            filesProcessed: string[];
            totalWords: number;
            usedOcr: boolean;
            filesFailed?: Array<{ name: string; errorCode: string; error: string }>;
          };
        };
      }
    | {
        ok: false;
        status: number;
        errorCode: string;
        error: string;
      }
  > => {
    const materialIds = reqData.materialIds;

    // -------------------------------------------------------------------------
    // STAGE 1: READING SELECTED FILE(S) & VERIFYING ACCESS PERMISSIONS
    // -------------------------------------------------------------------------
    emitStage(
      "reading_file",
      "Reading selected file...",
      `Locating ${materialIds.length} selected course material(s)`,
    );

    const uuidIds = materialIds.filter((id) => UUID_REGEX.test(id));
    const ingestKeys = materialIds.filter((id) => id.startsWith("ingest:"));
    const invalidIds = materialIds.filter(
      (id) => !UUID_REGEX.test(id) && !id.startsWith("ingest:"),
    );

    if (invalidIds.length > 0) {
      return {
        ok: false,
        status: 400,
        errorCode: "INVALID_MATERIAL_ID",
        error: "One or more selected file identifiers are invalid.",
      };
    }

    const [materialsRes, selectedLessonsRes, assignmentMatsRes] =
      uuidIds.length > 0
        ? await Promise.all([
            supabase
              .from("learning_resources")
              .select(
                "id, course_id, title, file_name, mime_type, resource_type, storage_bucket, storage_path, external_url",
              )
              .eq("course_id", reqData.courseId)
              .in("id", uuidIds),
            supabase
              .from("lessons")
              .select(
                "id, course_id, title, content_type, summary, content_markdown, attachment_storage_path, video_storage_path",
              )
              .eq("course_id", reqData.courseId)
              .in("id", uuidIds),
            supabase
              .from("assignment_materials")
              .select("id, course_id, file_name, mime_type, storage_bucket, storage_path")
              .eq("course_id", reqData.courseId)
              .in("id", uuidIds),
          ])
        : [{ data: [] }, { data: [] }, { data: [] }];

    const materials = materialsRes.data ?? [];
    const selectedLessons = selectedLessonsRes.data ?? [];
    const assignmentMats = assignmentMatsRes.data ?? [];

    const matchedUuidSet = new Set<string>([
      ...materials.map((m) => m.id),
      ...selectedLessons.map((l) => l.id),
      ...assignmentMats.map((a) => a.id),
    ]);

    for (const requestedId of uuidIds) {
      if (!matchedUuidSet.has(requestedId)) {
        return {
          ok: false,
          status: 403,
          errorCode: "FILE_UNAVAILABLE",
          error: "One or more selected files could not be found or do not belong to this course.",
        };
      }
    }

    // Verify any `ingest:<courseId>:<sourceTitle>` keys belong strictly to reqData.courseId
    const ingestedChunksByTitle = new Map<string, string[]>();
    for (const key of ingestKeys) {
      const prefix = `ingest:${reqData.courseId}:`;
      if (!key.startsWith(prefix)) {
        return {
          ok: false,
          status: 403,
          errorCode: "FORBIDDEN_MATERIAL",
          error: "Selected document does not belong to this course.",
        };
      }
      const sourceTitle = key.slice(prefix.length).trim();
      if (!sourceTitle) {
        return {
          ok: false,
          status: 400,
          errorCode: "INVALID_MATERIAL_ID",
          error: "Invalid document selection.",
        };
      }
      const { data: chunkRows } = await supabase
        .from("ai_document_chunks")
        .select("content, chunk_index")
        .eq("course_id", reqData.courseId)
        .eq("source_title", sourceTitle)
        .order("chunk_index", { ascending: true });

      if (!chunkRows || chunkRows.length === 0) {
        return {
          ok: false,
          status: 404,
          errorCode: "FILE_UNAVAILABLE",
          error: `Selected document "${sourceTitle}" is no longer available.`,
        };
      }
      ingestedChunksByTitle.set(
        sourceTitle,
        chunkRows.map((r) => r.content),
      );
    }

    // Helper to securely download from authorized course Storage buckets & extract structured content
    const downloadAndExtractStorageFile = async (params: {
      candidateBuckets: string[];
      storagePath: string;
      displayName: string;
      mimeType?: string | null;
    }): Promise<
      | { ok: true; doc: ExtractedDocumentSuccess }
      | { ok: false; status: number; errorCode: string; error: string }
    > => {
      const normalizedPath = params.storagePath.replace(/^\/+/, "");
      // Defense-in-depth path ownership check: course files live under `<courseId>/...`
      if (
        normalizedPath.includes("..") ||
        !normalizedPath.toLowerCase().startsWith(`${reqData.courseId.toLowerCase()}/`)
      ) {
        return {
          ok: false,
          status: 403,
          errorCode: "FORBIDDEN_STORAGE_PATH",
          error: `Access denied for storage file "${params.displayName}".`,
        };
      }

      const cacheKey = `${userId}:${reqData.courseId}:${params.candidateBuckets[0] ?? "storage"}:${normalizedPath}`;
      const cached = getCachedExtractedDocument(cacheKey);
      if (cached) {
        emitStage(
          "extracting_content",
          "Extracting content...",
          `Loaded "${params.displayName}" (${cached.totalWords} words)`,
        );
        return { ok: true, doc: cached };
      }

      let downloadedBuffer: Buffer | null = null;
      let resolvedMime = params.mimeType ?? null;

      for (const bucket of params.candidateBuckets) {
        try {
          const { data: blob, error: dlErr } = await supabase.storage
            .from(bucket)
            .download(normalizedPath);
          if (!dlErr && blob) {
            downloadedBuffer = Buffer.from(await blob.arrayBuffer());
            if (!resolvedMime && blob.type && blob.type !== "application/octet-stream") {
              resolvedMime = blob.type;
            }
            break;
          }
        } catch {
          // Try next candidate bucket
        }
      }

      if (!downloadedBuffer) {
        return {
          ok: false,
          status: 404,
          errorCode: "FILE_UNAVAILABLE",
          error: `The selected file "${params.displayName}" could not be retrieved from storage. It may have been deleted or moved.`,
        };
      }

      // -----------------------------------------------------------------------
      // STAGE 2: EXTRACTING CONTENT
      // -----------------------------------------------------------------------
      emitStage(
        "extracting_content",
        "Extracting content...",
        `Extracting readable text from "${params.displayName}"`,
      );

      const extracted = await extractStructuredDocumentContent({
        fileName: params.displayName,
        mimeType: resolvedMime,
        buffer: downloadedBuffer,
        enableOcr: false,
      });

      if (!extracted.ok) {
        const status = extracted.errorCode === "UNSUPPORTED_FILE_TYPE" ? 415 : 422;
        return {
          ok: false,
          status,
          errorCode: extracted.errorCode,
          error: extracted.error,
        };
      }

      setCachedExtractedDocument(cacheKey, extracted);
      return { ok: true, doc: extracted };
    };

    const extractedDocs: ExtractedDocumentSuccess[] = [];

    // 1. Process selected lessons (attached files AND/OR lesson markdown notes)
    for (const les of selectedLessons) {
      let lessonProducedDoc = false;

      if (les.attachment_storage_path) {
        const rawStorageFileName = les.attachment_storage_path.split("/").pop() || "";
        // Strip timestamp prefix `<timestamp>_` for clean teacher-facing filename while preserving extension
        const cleanStorageFileName = rawStorageFileName.replace(/^\d{10,15}_/, "");
        const fileName = cleanStorageFileName || `${les.title}.pdf`;

        const preferredBucket =
          les.content_type === "pdf"
            ? "course-pdfs"
            : les.content_type === "presentation"
              ? "course-presentations"
              : "course-materials";

        const fileRes = await downloadAndExtractStorageFile({
          candidateBuckets: Array.from(
            new Set([preferredBucket, "course-materials", "course-pdfs", "course-presentations"]),
          ),
          storagePath: les.attachment_storage_path,
          displayName: fileName,
        });

        if (!fileRes.ok) {
          // If the lesson has no fallback markdown, fail clearly with the extraction error
          if (!les.content_markdown || les.content_markdown.trim().length === 0) {
            return fileRes;
          }
        } else {
          extractedDocs.push(fileRes.doc);
          lessonProducedDoc = true;
        }
      }

      if (les.content_markdown && les.content_markdown.trim().length > 0) {
        emitStage(
          "extracting_content",
          "Extracting content...",
          `Reading lesson notes "${les.title}"`,
        );
        const mdText = [les.summary ? `${les.summary}\n` : "", les.content_markdown]
          .filter(Boolean)
          .join("\n")
          .trim();

        const mdExtracted = await extractStructuredDocumentContent({
          fileName: `${les.title}.md`,
          mimeType: "text/markdown",
          buffer: Buffer.from(mdText, "utf8"),
          enableOcr: false,
        });
        if (mdExtracted.ok) {
          extractedDocs.push(mdExtracted);
          lessonProducedDoc = true;
        } else if (!lessonProducedDoc) {
          return {
            ok: false,
            status: 422,
            errorCode: mdExtracted.errorCode,
            error: mdExtracted.error,
          };
        }
      }

      if (!lessonProducedDoc) {
        if (les.video_storage_path) {
          return {
            ok: false,
            status: 415,
            errorCode: "UNSUPPORTED_FILE_TYPE",
            error: `Lesson "${les.title}" contains only a video file without a PDF, DOCX, PPTX, or TXT document. Please select a text-based document.`,
          };
        }
        return {
          ok: false,
          status: 422,
          errorCode: "EMPTY_DOCUMENT",
          error: `Lesson "${les.title}" has no attached file or written content to generate questions from.`,
        };
      }
    }

    // 2. Process selected learning_resources
    for (const mat of materials) {
      if (!mat.storage_path) {
        if (mat.external_url) {
          return {
            ok: false,
            status: 415,
            errorCode: "UNSUPPORTED_FILE_TYPE",
            error: `Resource "${mat.title}" is an external link, not an uploaded file. Please select an uploaded PDF, DOCX, PPTX, or TXT file.`,
          };
        }
        return {
          ok: false,
          status: 404,
          errorCode: "FILE_UNAVAILABLE",
          error: `Resource "${mat.title}" has no stored file available.`,
        };
      }

      const rawName = mat.storage_path.split("/").pop() || "";
      const cleanName = mat.file_name?.trim() || rawName.replace(/^\d{10,15}_/, "") || mat.title;

      const fileRes = await downloadAndExtractStorageFile({
        candidateBuckets: Array.from(
          new Set([
            mat.storage_bucket || "course-materials",
            "course-materials",
            "course-pdfs",
            "course-presentations",
          ]),
        ),
        storagePath: mat.storage_path,
        displayName: cleanName,
        mimeType: mat.mime_type,
      });

      if (!fileRes.ok) return fileRes;
      extractedDocs.push(fileRes.doc);
    }

    // 3. Process selected assignment_materials
    for (const amat of assignmentMats) {
      if (!amat.storage_path) {
        return {
          ok: false,
          status: 404,
          errorCode: "FILE_UNAVAILABLE",
          error: `Assignment material "${amat.file_name}" has no stored file available.`,
        };
      }
      const fileRes = await downloadAndExtractStorageFile({
        candidateBuckets: [amat.storage_bucket || "assignment-attachments"],
        storagePath: amat.storage_path,
        displayName: amat.file_name,
        mimeType: amat.mime_type,
      });
      if (!fileRes.ok) return fileRes;
      extractedDocs.push(fileRes.doc);
    }

    // 4. Process any selected ingested documents (`ai_document_chunks`)
    for (const [sourceTitle, chunkTexts] of ingestedChunksByTitle.entries()) {
      emitStage(
        "extracting_content",
        "Extracting content...",
        `Reading indexed document "${sourceTitle}"`,
      );
      const joined = chunkTexts.join("\n\n").trim();
      const docRes = await extractStructuredDocumentContent({
        fileName:
          sourceTitle.endsWith(".txt") || sourceTitle.endsWith(".md")
            ? sourceTitle
            : `${sourceTitle}.txt`,
        mimeType: "text/plain",
        buffer: Buffer.from(joined, "utf8"),
        enableOcr: false,
      });
      if (!docRes.ok) {
        return {
          ok: false,
          status: 422,
          errorCode: docRes.errorCode,
          error: docRes.error,
        };
      }
      // Preserve original display title
      extractedDocs.push({
        ...docRes,
        fileName: sourceTitle,
      });
    }

    // 5. Process externally uploaded files (temporary uploads combined with course materials)
    const externalFiles = reqData.externalFiles ?? [];
    const externalFileFailures: Array<{ name: string; errorCode: string; error: string }> = [];
    for (const ext of externalFiles) {
      const normalizedPath = ext.storagePath.replace(/^\/+/, "");
      // Defense-in-depth path ownership check: course files live under `<courseId>/...`
      if (
        normalizedPath.includes("..") ||
        !normalizedPath.toLowerCase().startsWith(`${reqData.courseId.toLowerCase()}/`)
      ) {
        return {
          ok: false,
          status: 403,
          errorCode: "FORBIDDEN_STORAGE_PATH",
          error: `Access denied for external file "${ext.name}".`,
        };
      }

      const candidateBucket =
        ext.mimeType === "application/pdf"
          ? "course-pdfs"
          : ext.mimeType.includes("presentation")
            ? "course-presentations"
            : "course-materials";
      const fileRes = await downloadAndExtractStorageFile({
        candidateBuckets: Array.from(
          new Set([candidateBucket, "course-materials", "course-pdfs", "course-presentations"]),
        ),
        storagePath: normalizedPath,
        displayName: ext.name,
        mimeType: ext.mimeType,
      });
      if (!fileRes.ok) {
        // Handle extraction failures individually: keep processing the other files.
        externalFileFailures.push({
          name: ext.name,
          errorCode: fileRes.errorCode ?? "EXTRACTION_FAILED",
          error: fileRes.error,
        });
        continue;
      }
      extractedDocs.push(fileRes.doc);
    }

    if (externalFileFailures.length > 0) {
      emitStage(
        "extracting_content",
        "Extracting content...",
        `${externalFileFailures.length} of ${externalFiles.length} external file(s) could not be processed`,
      );
    }

    if (extractedDocs.length === 0) {
      return {
        ok: false,
        status: 422,
        errorCode: "EMPTY_DOCUMENT",
        error: "No readable educational text could be extracted from the selected file(s).",
      };
    }

    // -------------------------------------------------------------------------
    // STAGE 3: ANALYZING LEARNING MATERIAL & SUFFICIENCY CHECK
    // -------------------------------------------------------------------------
    const totalWords = extractedDocs.reduce((sum, d) => sum + d.totalWords, 0);
    const requestedCount = reqData.mode === "question_replacement" ? 1 : reqData.questionCount;

    emitStage(
      "analyzing_material",
      "Analyzing learning material...",
      `Analyzed ${totalWords.toLocaleString()} words across ${extractedDocs.length} file(s)`,
    );

    // Minimum content checks: never invent filler questions when a document is too short
    const MIN_WORDS_SINGLE_QUESTION = 25;
    const MIN_WORDS_PER_QUESTION = 16;

    if (totalWords < MIN_WORDS_SINGLE_QUESTION) {
      return {
        ok: false,
        status: 422,
        errorCode: "INSUFFICIENT_CONTENT",
        error: `Insufficient document content: The selected file contains only ${totalWords} readable word${totalWords === 1 ? "" : "s"}. Please select a document with enough educational content to generate meaningful exam questions.`,
      };
    }

    if (requestedCount > 1 && totalWords < requestedCount * MIN_WORDS_PER_QUESTION) {
      const maxSupported = Math.max(1, Math.floor(totalWords / MIN_WORDS_PER_QUESTION));
      return {
        ok: false,
        status: 422,
        errorCode: "INSUFFICIENT_CONTENT",
        error: `Insufficient document content: The selected material (${totalWords} words) does not contain enough distinct information to generate ${requestedCount} non-duplicate questions without inventing facts. Reduce the number of questions to ${maxSupported} or select a more comprehensive file.`,
      };
    }

    const chunks = buildContextPreservingChunks(extractedDocs, 3600, 240);
    if (chunks.length === 0) {
      return {
        ok: false,
        status: 422,
        errorCode: "INSUFFICIENT_CONTENT",
        error: "Insufficient readable content in the selected file.",
      };
    }

    const batches = planExamGenerationBatches({
      chunks,
      requestedQuestionCount: requestedCount,
      topicFocus: reqData.prompt,
      singleBatchCharBudget: 12000,
    });

    const allowedTypes =
      reqData.questionTypes && reqData.questionTypes.length > 0
        ? reqData.questionTypes
        : (["single_choice", "true_false", "short_answer"] as const);

    const combinedTextSample = extractedDocs
      .map((d) => d.fullAnnotatedText.slice(0, 4000))
      .join("\n");
    const targetLanguage =
      reqData.examLanguage === "auto"
        ? detectDominantLanguage(combinedTextSample, courseRow.language)
        : reqData.examLanguage;
    const targetLangLabel = languageDisplayName(targetLanguage);

    const forbiddenQuizContext = {
      courseCode: courseRow.code,
      courseTitle: courseRow.title,
    };

    const pointsSchedule = distributePointsAcrossQuestions(reqData.totalMarks, requestedCount);

    const anyGenuinePages = extractedDocs.some((d) => d.hasGenuinePageNumbers);
    const anyGenuineSlides = extractedDocs.some((d) => d.hasGenuineSlideNumbers);

    // -------------------------------------------------------------------------
    // STAGE 4: GENERATING QUESTIONS WITH AI (ACROSS ALL PLANNED DOCUMENT BATCHES)
    // -------------------------------------------------------------------------
    const collectedQuestions: GeneratedDraftQuestion[] = [];
    const seenPrompts: string[] = [
      ...(reqData.avoidPrompts ?? []),
      ...(reqData.existingQuestionPrompt ? [reqData.existingQuestionPrompt] : []),
    ]
      .map((s) => s.trim())
      .filter(Boolean);

    let lastProviderUsed = "groq";
    let aiReportedInsufficientReason: string | null = null;

    const difficultyGuidance =
      reqData.difficultyMix === "easy" || reqData.difficultyMix === "foundational"
        ? 'Generate ONLY "easy" difficulty questions focusing on foundational definitions, key terms, and explicit facts stated directly in the document.'
        : reqData.difficultyMix === "medium"
          ? 'Generate ONLY "medium" difficulty questions testing conceptual understanding, cause-and-effect relationships, and comparisons explained in the document.'
          : reqData.difficultyMix === "hard" || reqData.difficultyMix === "advanced"
            ? 'Generate ONLY "hard" difficulty questions requiring analytical reasoning, scenario application, and synthesis of multiple concepts strictly present in the document.'
            : 'Generate a balanced mix of "easy", "medium", and "hard" questions.';

    const trueFalseLabels = targetLanguage === "ar" ? '"صحيح" and "خطأ"' : '"True" and "False"';

    for (const batch of batches) {
      if (batch.batchIndex > 0) {
        // Brief pacing pause between multi-section batches to respect AI provider TPM windows
        await new Promise((r) => setTimeout(r, 1200));
      }
      emitStage(
        "generating_questions",
        "Generating questions...",
        batches.length > 1
          ? `Generating ${batch.questionCount} question(s) from section batch ${batch.batchIndex + 1} of ${batches.length} (${batch.coverageSummary})`
          : `Generating ${batch.questionCount} grounded question(s) (${batch.coverageSummary})`,
      );

      // Build explicit per-slot question type schedule so multi-type exams cover all selected types
      const batchTypeSchedule = Array.from(
        { length: batch.questionCount },
        (_, idx) => allowedTypes[(collectedQuestions.length + idx) % allowedTypes.length]!,
      );

      const systemInstruction = [
        "You are Learnix Smart AI Assessment Architect.",
        "Your SOLE task is to generate accurate, educational exam questions STRICTLY from the provided SELECTED DOCUMENT CONTENT.",
        "",
        "STRICT GROUNDING & ANTI-HALLUCINATION RULES (MANDATORY):",
        "1. Generate questions ONLY from facts, concepts, definitions, processes, and examples explicitly written in SELECTED DOCUMENT CONTENT.",
        "2. Do NOT invent information, extrapolate unsupported claims, or use ANY external/general world knowledge — even if you know the subject well.",
        "3. Ignore file metadata, font names, software headers, URLs, or formatting artifacts; test ONLY substantive educational concepts from the text.",
        "4. Every correct answer MUST be directly verifiable from a specific passage in SELECTED DOCUMENT CONTENT.",
        "5. Cover diverse sections and topics across the provided document passages rather than clustering all questions on the first paragraph.",
        "6. NEVER duplicate or paraphrase any question listed under ALREADY GENERATED / FORBIDDEN PROMPTS.",
        '7. INSUFFICIENT CONTENT RULE: If the provided document text genuinely does NOT contain enough distinct educational facts to support the requested number of non-duplicate questions without inventing information, set `"insufficientContent": true`, explain clearly in `"insufficientReason"`, and ONLY return the questions strictly supported by the text (never pad with random or generic questions).',
        "",
        "EXAM CONFIGURATION RULES:",
        `- Target Language: Write ALL question prompts, options, and explanations/answer keys strictly in ${targetLangLabel}.`,
        `- Requested Count for this batch: Exactly ${batch.questionCount} question(s).`,
        `- Allowed Question Types ONLY: ${allowedTypes.join(", ")}. Suggested distribution for this batch: [${batchTypeSchedule.join(", ")}].`,
        `- Difficulty Rule: ${difficultyGuidance}`,
        "- Question Type Formatting:",
        '  * "single_choice": Provide 4 clear, plausible options with EXACTLY 1 option having "isCorrect": true and 3 plausible incorrect distractors grounded in the document terminology.',
        '  * "multiple_choice": Provide 4 clear options with 2 or 3 options having "isCorrect": true.',
        `  * "true_false": Write a clear, direct factual statement in "prompt" (do NOT prefix with "True or False:") and provide EXACTLY 2 options (${trueFalseLabels}) with 1 having "isCorrect": true.`,
        '  * "short_answer": Set "options": [] and write a clear expected model answer + key grading points in "explanation" supported by the document.',
        '  * "essay": Set "options": [] and write a structured answer rubric + key points from the document in "explanation".',
        "- Clean Student-Facing Text:",
        "  * NEVER include course codes, course titles, internal IDs, or prefixes like 'Question 1:' or 'Q1.' inside `prompt`.",
        "  * NEVER include letter prefixes like 'A.', 'B.', '1.' inside `optionText`.",
        "- Source Reference Rules (CRITICAL):",
        anyGenuinePages
          ? '  * Cite the exact [Page X] and section/heading from SELECTED DOCUMENT CONTENT in `sourceReference` (e.g., "Page 5 – Database Normalization") and set `sourcePage` to that exact integer page number. NEVER invent a page number not shown in the text.'
          : anyGenuineSlides
            ? '  * Cite the exact [Slide X] and slide title from SELECTED DOCUMENT CONTENT in `sourceReference` (e.g., "Slide 4 – Cloud Architecture") and set `sourcePage` to null. NEVER invent page numbers.'
            : '  * Cite the exact section heading from SELECTED DOCUMENT CONTENT in `sourceReference` (e.g., "Database Normalization section") and set `sourcePage` to null. NEVER fabricate page numbers.',
        "  * Include `sourceExcerpt`: a brief verbatim quote (1 sentence, <= 180 chars) copied directly from SELECTED DOCUMENT CONTENT that proves the correct answer.",
        "",
        "OUTPUT FORMAT:",
        "Respond ONLY with a valid JSON object matching this exact schema:",
        '{"insufficientContent": boolean, "insufficientReason": string | null, "questions": [{"prompt": string, "questionType": "single_choice"|"multiple_choice"|"true_false"|"short_answer"|"essay", "difficulty": "easy"|"medium"|"hard", "explanation": string, "options": [{"optionText": string, "isCorrect": boolean}], "sourceReference": string, "sourcePage": number | null, "sourceExcerpt": string}]}',
      ].join("\n");

      const customTeacherFocus = reqData.prompt
        .replace(
          /^generate\s+a\s+\w+\s+quiz\s+grounded\s+strictly\s+in\s+the\s+selected\s+lesson\s+materials\.?$/i,
          "",
        )
        .replace(/^generate\s+a\s+fresh\s+.*?question\s+for\s+.*$/i, "")
        .trim();

      const userPrompt = [
        `Target Language: ${targetLangLabel}`,
        `Questions to Generate Now: ${batch.questionCount}`,
        `Allowed Question Types: ${allowedTypes.join(", ")}`,
        `Difficulty Setting: ${reqData.difficultyMix}`,
        customTeacherFocus
          ? `Teacher Topic / Instruction Focus (apply ONLY within the bounds of the document below): ${customTeacherFocus}`
          : "",
        seenPrompts.length > 0
          ? `\nALREADY GENERATED / FORBIDDEN PROMPTS (Do NOT repeat or paraphrase any of these):\n${seenPrompts.map((p, i) => `${i + 1}. ${p}`).join("\n")}`
          : "",
        `\nSELECTED DOCUMENT CONTENT (SOLE AUTHORIZED KNOWLEDGE SOURCE):\n${batch.formattedContextBlock}`,
      ]
        .filter(Boolean)
        .join("\n");

      // Attempt up to 2 times if the model returns malformed JSON
      interface DecodedBatchPayload {
        insufficientContent?: boolean;
        insufficientReason?: string | null;
        questions?: Array<{
          prompt?: string;
          questionType?: string;
          difficulty?: string;
          explanation?: string;
          options?: Array<{ optionText?: string; isCorrect?: boolean }>;
          sourceReference?: string | null;
          sourcePage?: number | null;
          sourceExcerpt?: string | null;
        }>;
      }
      let decodedBatch: DecodedBatchPayload | null = null;

      for (let parseAttempt = 0; parseAttempt < 2; parseAttempt++) {
        const aiRes = await callServerAiProvider({
          systemInstruction,
          userPrompt:
            parseAttempt === 0
              ? userPrompt
              : `${userPrompt}\n\nIMPORTANT: Ensure your entire response is strictly valid parseable JSON with double-quoted keys and strings.`,
          fallbackResponse: "",
          jsonMode: true,
        });

        if (
          aiRes.providerFailed ||
          aiRes.provider === "provider-error-fallback" ||
          aiRes.provider === "learnix-grounded-rag" ||
          !aiRes.text.trim()
        ) {
          const mapped = mapProviderFailureMessage(aiRes.errorCode, aiRes.errorStatus);
          await logAiUsage({
            userId,
            roleContext: "teacher",
            feature: `teacher:${reqData.mode}`,
            provider: aiRes.provider || "error",
            courseId: reqData.courseId,
            promptChars: userPrompt.length,
            responseChars: 0,
            status: "error",
            errorMessage: aiRes.errorCode ?? "AI_PROVIDER_FAILURE",
          });
          return {
            ok: false,
            status: mapped.status,
            errorCode: aiRes.errorCode ?? "AI_PROVIDER_FAILURE",
            error: mapped.message,
          };
        }

        lastProviderUsed = aiRes.provider;

        try {
          const cleaned = aiRes.text
            .replace(/^```(?:json)?\s*/i, "")
            .replace(/```\s*$/i, "")
            .trim();
          const candidate = JSON.parse(cleaned) as DecodedBatchPayload;
          if (candidate && typeof candidate === "object" && Array.isArray(candidate.questions)) {
            decodedBatch = candidate;
            break;
          }
        } catch {
          // Retry once on malformed JSON
        }
      }

      if (!decodedBatch || !Array.isArray(decodedBatch.questions)) {
        return {
          ok: false,
          status: 502,
          errorCode: "INVALID_AI_RESPONSE",
          error: "The AI returned an invalid question payload. Please click Generate again.",
        };
      }

      if (decodedBatch.insufficientContent && decodedBatch.insufficientReason) {
        aiReportedInsufficientReason = decodedBatch.insufficientReason.trim();
      }

      for (const rawQ of decodedBatch.questions) {
        if (typeof rawQ.prompt !== "string" || rawQ.prompt.trim().length < 5) {
          continue;
        }

        const cleanPrompt = sanitizeQuizQuestionPrompt(rawQ.prompt, forbiddenQuizContext);
        if (cleanPrompt.length < 5) continue;

        // Deduplicate against already accepted questions and forbidden prompts
        const isDuplicate = seenPrompts.some(
          (existing) =>
            existing.toLowerCase() === cleanPrompt.toLowerCase() ||
            computeQuestionSimilarity(existing, cleanPrompt) >= 0.78,
        );
        if (isDuplicate) continue;

        // Validate questionType strictly against allowedTypes
        let qType = String(
          rawQ.questionType ?? "",
        ).trim() as GeneratedDraftQuestion["questionType"];
        if (!(allowedTypes as readonly string[]).includes(qType)) {
          // Coerce only when unambiguous (e.g. options empty -> short_answer if allowed; 2 T/F options -> true_false if allowed)
          const rawOptsLen = Array.isArray(rawQ.options) ? rawQ.options.length : 0;
          if (rawOptsLen === 0 && (allowedTypes as readonly string[]).includes("short_answer")) {
            qType = "short_answer";
          } else if (
            rawOptsLen === 2 &&
            (allowedTypes as readonly string[]).includes("true_false")
          ) {
            qType = "true_false";
          } else if (
            rawOptsLen >= 3 &&
            (allowedTypes as readonly string[]).includes("single_choice")
          ) {
            qType = "single_choice";
          } else {
            continue;
          }
        }

        // Enforce selected difficulty
        let diff: GeneratedDraftQuestion["difficulty"] = ["easy", "medium", "hard"].includes(
          String(rawQ.difficulty),
        )
          ? (rawQ.difficulty as GeneratedDraftQuestion["difficulty"])
          : "medium";
        if (reqData.difficultyMix === "easy" || reqData.difficultyMix === "foundational") {
          diff = "easy";
        } else if (reqData.difficultyMix === "medium") {
          diff = "medium";
        } else if (reqData.difficultyMix === "hard" || reqData.difficultyMix === "advanced") {
          diff = "hard";
        }

        // Validate & normalize options per questionType
        let opts: Array<{ optionText: string; isCorrect: boolean }> = [];
        if (qType === "short_answer" || qType === "essay") {
          opts = [];
        } else if (qType === "true_false") {
          const rawOpts = Array.isArray(rawQ.options) ? rawQ.options : [];
          // Determine whether True or False is marked correct
          let trueIsCorrect = true;
          const explicitCorrect = rawOpts.find((o) => Boolean(o.isCorrect));
          if (explicitCorrect && typeof explicitCorrect.optionText === "string") {
            const txt = explicitCorrect.optionText.trim().toLowerCase();
            if (
              txt === "false" ||
              txt === "خطأ" ||
              txt === "خطا" ||
              txt === "faux" ||
              txt === "falsch" ||
              txt === "falso"
            ) {
              trueIsCorrect = false;
            }
          }
          opts =
            targetLanguage === "ar"
              ? [
                  { optionText: "صحيح", isCorrect: trueIsCorrect },
                  { optionText: "خطأ", isCorrect: !trueIsCorrect },
                ]
              : [
                  { optionText: "True", isCorrect: trueIsCorrect },
                  { optionText: "False", isCorrect: !trueIsCorrect },
                ];
        } else {
          // single_choice or multiple_choice
          const seenOptTexts = new Set<string>();
          const rawOpts = Array.isArray(rawQ.options) ? rawQ.options : [];
          for (const o of rawOpts) {
            const txt =
              typeof o.optionText === "string" ? sanitizeQuizOptionText(o.optionText) : "";
            if (!txt) continue;
            const normKey = txt.toLowerCase();
            if (seenOptTexts.has(normKey)) continue;
            seenOptTexts.add(normKey);
            opts.push({ optionText: txt, isCorrect: Boolean(o.isCorrect) });
          }

          if (opts.length < 2) continue;

          const correctCount = opts.filter((o) => o.isCorrect).length;
          if (qType === "single_choice") {
            if (correctCount === 0) continue;
            if (correctCount > 1) {
              // Ensure strictly ONE correct answer for single_choice
              let keptFirst = false;
              opts = opts.map((o) => {
                if (o.isCorrect && !keptFirst) {
                  keptFirst = true;
                  return o;
                }
                return { ...o, isCorrect: false };
              });
            }
          } else if (qType === "multiple_choice") {
            if (correctCount === 0) continue;
          }
        }

        const explanationText = (rawQ.explanation ?? "").trim();
        if ((qType === "short_answer" || qType === "essay") && explanationText.length < 3) {
          continue;
        }

        const correctAnswerSummary =
          opts.length > 0
            ? opts
                .filter((o) => o.isCorrect)
                .map((o) => o.optionText)
                .join("; ")
            : explanationText;

        const verifiedSource = verifyAndSanitizeSourceReference({
          rawSourceReference: rawQ.sourceReference,
          rawSourcePage: typeof rawQ.sourcePage === "number" ? rawQ.sourcePage : null,
          rawSourceExcerpt: rawQ.sourceExcerpt,
          questionPrompt: cleanPrompt,
          correctAnswerText: correctAnswerSummary,
          documents: extractedDocs,
        });

        const assignedPoints =
          pointsSchedule[collectedQuestions.length] ??
          pointsSchedule[pointsSchedule.length - 1] ??
          5;

        collectedQuestions.push({
          prompt: cleanPrompt,
          questionType: qType,
          difficulty: diff,
          points: assignedPoints,
          explanation: explanationText,
          options: opts,
          sourceReference: verifiedSource.sourceReference,
          sourcePage: verifiedSource.pageNumber,
          sourceExcerpt: verifiedSource.sourceExcerpt,
          sourceMaterialName: verifiedSource.materialName,
        });
        seenPrompts.push(cleanPrompt);

        if (collectedQuestions.length >= requestedCount) break;
      }

      if (collectedQuestions.length >= requestedCount) break;
    }

    // -------------------------------------------------------------------------
    // STAGE 5: PREPARING & VALIDATING FINAL QUESTIONS
    // -------------------------------------------------------------------------
    emitStage(
      "preparing_questions",
      "Preparing questions...",
      "Verifying answers, marks distribution, and source references",
    );

    if (collectedQuestions.length === 0) {
      return {
        ok: false,
        status: 422,
        errorCode: aiReportedInsufficientReason ? "INSUFFICIENT_CONTENT" : "INVALID_AI_RESPONSE",
        error:
          aiReportedInsufficientReason ||
          "The selected document does not contain enough clear educational information to generate the requested questions.",
      };
    }

    // If AI explicitly flagged insufficient content and couldn't reach the requested count, notify clearly
    if (aiReportedInsufficientReason && collectedQuestions.length < requestedCount) {
      return {
        ok: false,
        status: 422,
        errorCode: "INSUFFICIENT_CONTENT",
        error: `Insufficient document content: ${aiReportedInsufficientReason} (The document only supports up to ${collectedQuestions.length} distinct question${collectedQuestions.length === 1 ? "" : "s"} — reduce Number of Questions to ${collectedQuestions.length} or select a fuller document.)`,
      };
    }

    // Rebalance points across actual returned questions so totalMarks is respected
    const finalQuestions = collectedQuestions.slice(0, requestedCount);
    const finalPoints = distributePointsAcrossQuestions(reqData.totalMarks, finalQuestions.length);
    for (let i = 0; i < finalQuestions.length; i++) {
      finalQuestions[i]!.points = finalPoints[i] ?? finalQuestions[i]!.points;
    }

    const citations: AiCitation[] = extractedDocs.map((d) => ({
      sourceTitle: d.fileName,
      sourceType: d.kind,
      excerpt: d.units[0]?.text.slice(0, 240) ?? "",
      lessonId: null,
    }));

    const cleanQuizContent = formatCleanQuizQuestionsText(finalQuestions, forbiddenQuizContext);

    const savedTurn = await persistAiConversationTurn({
      conversationId: reqData.conversationId ?? null,
      userId,
      roleContext: "teacher",
      courseId: reqData.courseId,
      lessonId: reqData.lessonId ?? null,
      mode: reqData.mode,
      userMessage: reqData.prompt,
      assistantMessage: cleanQuizContent,
      citations,
      structuredPayload: {
        draftQuestions: finalQuestions,
        requiresTeacherReview: true,
        filesProcessed: extractedDocs.map((d) => d.fileName),
      },
    });

    await logAiUsage({
      userId,
      roleContext: "teacher",
      feature: `teacher:${reqData.mode}`,
      provider: lastProviderUsed,
      courseId: reqData.courseId,
      promptChars: reqData.prompt.length,
      responseChars: cleanQuizContent.length,
      status: "success",
    });

    return {
      ok: true,
      data: {
        conversationId: savedTurn.conversationId,
        messageId: savedTurn.assistantMessageId,
        content: cleanQuizContent,
        citations,
        draftQuestions: finalQuestions,
        provider: lastProviderUsed,
        requiresTeacherReview: true,
        sourceSummary: {
          filesProcessed: extractedDocs.map((d) => d.fileName),
          totalWords,
          usedOcr: extractedDocs.some((d) => d.usedOcr),
          filesFailed: externalFileFailures,
        },
      },
    };
  };

  // Use the strict file-grounded pipeline whenever materialIds or externalFiles are selected OR in exam_generator mode
  if (
    isStrictFileExamMode ||
    (isQuestionMode && reqData.materialIds.length > 0) ||
    reqData.externalFiles.length > 0
  ) {
    if (reqData.streamStages) {
      const encoder = new TextEncoder();
      const stream = new ReadableStream<Uint8Array>({
        async start(controller) {
          const sendEvent = (event: ExamGenerationStreamEvent) => {
            controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
          };

          try {
            const outcome = await executeFileGroundedGeneration((stage, label, detail) => {
              sendEvent({ type: "stage", stage, label, detail });
            });

            if (outcome.ok) {
              sendEvent({ type: "result", ok: true, data: outcome.data });
            } else {
              sendEvent({
                type: "result",
                ok: false,
                status: outcome.status,
                errorCode: outcome.errorCode,
                error: outcome.error,
              });
            }
          } catch (err) {
            sendEvent({
              type: "result",
              ok: false,
              status: 500,
              errorCode: "INTERNAL_ERROR",
              error:
                err instanceof Error && err.message
                  ? err.message
                  : "An unexpected server error occurred while generating questions.",
            });
          } finally {
            controller.close();
          }
        },
      });

      return new Response(stream, {
        status: 200,
        headers: {
          "Content-Type": "application/x-ndjson; charset=utf-8",
          "Cache-Control": "no-cache, no-transform",
          "X-Content-Type-Options": "nosniff",
        },
      });
    }

    const outcome = await executeFileGroundedGeneration(() => {
      // Non-streaming mode
    });

    if (!outcome.ok) {
      return NextResponse.json(
        {
          ok: false,
          errorCode: outcome.errorCode,
          error: outcome.error,
        },
        { status: outcome.status },
      );
    }

    return NextResponse.json({
      ok: true,
      data: outcome.data,
    });
  }

  // ===========================================================================
  // EXISTING TEACHER AI ASSISTANT WORKBENCH & ANALYTICS MODES
  // (Preserved for /teacher/ai-assistant conversational & analytics features)
  // ===========================================================================
  if (!isQuestionMode && mediaParts.length === 0) {
    const offTopicCheck = detectClearlyUnrelatedOffTopicPrompt(reqData.prompt);
    if (offTopicCheck.isOffTopic && offTopicCheck.redirectionMessage) {
      const savedOffTopicTurn = await persistAiConversationTurn({
        conversationId: reqData.conversationId ?? null,
        userId,
        roleContext: "teacher",
        courseId: reqData.courseId,
        lessonId: reqData.lessonId ?? null,
        mode: reqData.mode,
        userMessage: reqData.prompt,
        assistantMessage: offTopicCheck.redirectionMessage,
        citations: [],
        structuredPayload: { offTopicRedirected: true },
      });

      await logAiUsage({
        userId,
        roleContext: "teacher",
        feature: `teacher:${reqData.mode}`,
        provider: "learnix-scope-guard",
        courseId: reqData.courseId,
        promptChars: reqData.prompt.length,
        responseChars: offTopicCheck.redirectionMessage.length,
        status: "success",
      });

      return NextResponse.json({
        ok: true,
        data: {
          conversationId: savedOffTopicTurn.conversationId,
          messageId: savedOffTopicTurn.assistantMessageId,
          content: offTopicCheck.redirectionMessage,
          citations: [],
          draftQuestions: [],
          provider: "learnix-scope-guard",
          requiresTeacherReview: false,
        },
      });
    }
  }

  if (!isQuestionMode && auth.data.role === "teacher") {
    const outcome = await executeTeacherHybridRagPipeline({
      supabase,
      authenticatedTeacherId: userId,
      prompt: reqData.prompt,
      mode: reqData.mode,
      mediaParts,
    });

    if (!outcome.ok) {
      return NextResponse.json(
        {
          ok: false,
          errorCode: "TEACHER_RAG_FAILED",
          error: outcome.error,
        },
        { status: outcome.status },
      );
    }

    const savedTurn = await persistAiConversationTurn({
      conversationId: reqData.conversationId ?? null,
      userId,
      roleContext: "teacher",
      courseId: outcome.resolvedCourseIdForConversation,
      mode: reqData.mode,
      userMessage: reqData.prompt,
      assistantMessage: outcome.answer,
      citations: outcome.citations,
      structuredPayload: { intent: outcome.intent, scope: "all_teacher_courses" },
    });

    await logAiUsage({
      userId,
      roleContext: "teacher",
      feature: `teacher:${reqData.mode}`,
      provider: outcome.provider,
      courseId: outcome.resolvedCourseIdForConversation,
      promptChars: reqData.prompt.length,
      responseChars: outcome.answer.length,
      status: "success",
    });

    return NextResponse.json({
      ok: true,
      data: {
        conversationId: savedTurn.conversationId,
        messageId: savedTurn.assistantMessageId,
        content: outcome.answer,
        citations: outcome.citations,
        draftQuestions: [],
        provider: outcome.provider,
        requiresTeacherReview: false,
      },
    });
  }

  const [grounded, resultsRes, enrollmentsRes, assignmentsRes] = await Promise.all([
    retrieveGroundedCourseContext({
      courseId: reqData.courseId,
      lessonId: reqData.lessonId ?? null,
      query: reqData.prompt,
      allowBroadCourseFallback: isQuestionMode,
    }),
    supabase
      .from("results")
      .select("student_id, score_percent, passed, exam_id")
      .eq("course_id", reqData.courseId),
    supabase
      .from("course_enrollments")
      .select("student_id, progress_percent, status, last_accessed_at")
      .eq("course_id", reqData.courseId),
    supabase
      .from("assignments")
      .select("id, title, max_points, due_at, is_published")
      .eq("course_id", reqData.courseId)
      .eq("is_published", true),
  ]);

  const results = resultsRes.data ?? [];
  const enrollments = enrollmentsRes.data ?? [];
  const assignments = assignmentsRes.data ?? [];

  const studentIds = Array.from(new Set(enrollments.map((e) => e.student_id)));
  const [profilesRes, submissionsRes] = await Promise.all([
    studentIds.length > 0
      ? supabase.from("profiles").select("id, full_name, email").in("id", studentIds)
      : Promise.resolve({
          data: [] as Array<{
            id: string;
            full_name: string | null;
            email: string;
          }>,
        }),
    assignments.length > 0
      ? supabase
          .from("assignment_submissions")
          .select("assignment_id, student_id, status, grade_points, is_grade_published")
          .in(
            "assignment_id",
            assignments.map((a) => a.id),
          )
      : Promise.resolve({
          data: [] as Array<{
            assignment_id: string;
            student_id: string;
            status: string;
            grade_points: number | null;
            is_grade_published: boolean;
          }>,
        }),
  ]);

  const profileMap = new Map(
    (profilesRes.data ?? []).map((p) => [p.id, p.full_name?.trim() || p.email]),
  );
  const submissions = submissionsRes.data ?? [];

  const avgScore =
    results.length > 0
      ? Number(
          (results.reduce((s, r) => s + Number(r.score_percent ?? 0), 0) / results.length).toFixed(
            1,
          ),
        )
      : 0;
  const avgProgress =
    enrollments.length > 0
      ? Number(
          (
            enrollments.reduce((s, e) => s + Number(e.progress_percent ?? 0), 0) /
            enrollments.length
          ).toFixed(1),
        )
      : 0;

  const rosterDigest = enrollments.slice(0, 30).map((enr) => {
    const name = profileMap.get(enr.student_id) ?? "Student";
    const stuResults = results.filter((r) => r.student_id === enr.student_id);
    const quizAvg =
      stuResults.length > 0
        ? Math.round(
            stuResults.reduce((a, b) => a + Number(b.score_percent ?? 0), 0) / stuResults.length,
          )
        : null;
    const stuSubmittedIds = new Set(
      submissions
        .filter((s) => s.student_id === enr.student_id && s.status !== "draft")
        .map((s) => s.assignment_id),
    );
    const missingCount = Math.max(0, assignments.length - stuSubmittedIds.size);
    return `- ${name}: progress ${Number(enr.progress_percent ?? 0)}%, quiz avg ${quizAvg !== null ? `${quizAvg}%` : "N/A"}, missing assignments: ${missingCount}`;
  });

  if (isQuestionMode) {
    const requestedCount = reqData.mode === "question_replacement" ? 1 : reqData.questionCount;
    const allowedTypes =
      reqData.questionTypes && reqData.questionTypes.length > 0
        ? reqData.questionTypes
        : (["single_choice", "true_false", "short_answer"] as const);
    const defaultPointsPerQuestion = reqData.totalMarks
      ? Math.max(1, Number((reqData.totalMarks / requestedCount).toFixed(2)))
      : 5;
    const forbiddenQuizContext = {
      courseCode: grounded.courseCode,
      courseTitle: grounded.courseTitle,
    };

    const jsonSystemInstruction = [
      "You are Learnix AI Assessment Architect.",
      "Generate academically rigorous quiz questions grounded in the course materials provided below.",
      'ALWAYS output ONLY a valid JSON object matching: {"questions": Array<{"prompt": string, "questionType": "single_choice"|"multiple_choice"|"true_false"|"short_answer"|"essay", "difficulty": "easy"|"medium"|"hard", "points": number, "explanation": string, "options": Array<{"optionText": string, "isCorrect": boolean}>, "sourceReference"?: string}>}.',
      `- Generate exactly ${requestedCount} question(s).`,
      `- Allowed questionType values: ${allowedTypes.join(", ")}.`,
      `- Default marks per question: ${defaultPointsPerQuestion}.`,
      "- NEVER include course codes, subject codes, course names, or internal IDs in `prompt` or `optionText`.",
      "- Write ONLY the direct question text in `prompt` and clean choice text in `optionText`.",
      "- For single_choice: 4 options with 1 isCorrect=true.",
      "- For multiple_choice: 4 options with 2 or 3 isCorrect=true.",
      '- For true_false: 2 options ("True" and "False") with 1 isCorrect=true.',
      "- For short_answer or essay: options=[] and explanation describes the expected answer.",
      `- Match the requested difficulty (${reqData.difficultyMix}) and language.`,
      reqData.existingQuestionPrompt
        ? `- Do NOT repeat this question being replaced: "${reqData.existingQuestionPrompt}".`
        : "",
    ]
      .filter(Boolean)
      .join("\n");

    const jsonUserPrompt = [
      `Requested Difficulty: ${reqData.difficultyMix}`,
      `Instruction: ${reqData.prompt}`,
      grounded.contextBlock
        ? `\nCourse Materials:\n${grounded.contextBlock}`
        : "\nCourse Materials: (No indexed materials uploaded yet.)",
    ].join("\n");

    const aiRes = await callServerAiProvider({
      systemInstruction: jsonSystemInstruction,
      userPrompt: jsonUserPrompt,
      fallbackResponse: "",
      jsonMode: true,
      mediaParts,
    });

    if (
      aiRes.providerFailed ||
      aiRes.provider === "provider-error-fallback" ||
      aiRes.provider === "learnix-grounded-rag" ||
      !aiRes.text.trim()
    ) {
      const mapped = mapProviderFailureMessage(aiRes.errorCode, aiRes.errorStatus);
      return NextResponse.json(
        { ok: false, errorCode: aiRes.errorCode, error: mapped.message },
        { status: mapped.status },
      );
    }

    let parsedQuestions: GeneratedDraftQuestion[] = [];
    try {
      const cleaned = aiRes.text
        .replace(/^```(?:json)?\s*/i, "")
        .replace(/```\s*$/i, "")
        .trim();
      const decoded = JSON.parse(cleaned) as {
        questions?: Array<{
          prompt?: string;
          questionType?: string;
          difficulty?: string;
          points?: number;
          explanation?: string;
          options?: Array<{ optionText?: string; isCorrect?: boolean }>;
          sourceReference?: string;
        }>;
      };

      if (Array.isArray(decoded.questions)) {
        parsedQuestions = decoded.questions
          .filter((q) => typeof q.prompt === "string" && q.prompt.trim().length > 3)
          .map((q) => {
            const qType = (
              ["single_choice", "multiple_choice", "true_false", "short_answer", "essay"].includes(
                String(q.questionType),
              )
                ? q.questionType
                : "single_choice"
            ) as GeneratedDraftQuestion["questionType"];
            const diff = (
              ["easy", "medium", "hard"].includes(String(q.difficulty)) ? q.difficulty : "medium"
            ) as GeneratedDraftQuestion["difficulty"];
            const cleanPrompt = sanitizeQuizQuestionPrompt(q.prompt!, forbiddenQuizContext);

            let opts = Array.isArray(q.options)
              ? q.options
                  .map((o) => ({
                    optionText:
                      typeof o.optionText === "string" ? sanitizeQuizOptionText(o.optionText) : "",
                    isCorrect: Boolean(o.isCorrect),
                  }))
                  .filter((o) => o.optionText.length > 0)
              : [];

            if (qType === "true_false" && opts.length < 2) {
              opts = [
                { optionText: "True", isCorrect: true },
                { optionText: "False", isCorrect: false },
              ];
            } else if (
              (qType === "single_choice" || qType === "multiple_choice") &&
              !opts.some((o) => o.isCorrect) &&
              opts.length > 0
            ) {
              opts[0]!.isCorrect = true;
            } else if (qType === "short_answer" || qType === "essay") {
              opts = [];
            }

            return {
              prompt: cleanPrompt,
              questionType: qType,
              difficulty: diff,
              points:
                typeof q.points === "number" && q.points > 0 ? q.points : defaultPointsPerQuestion,
              explanation: (q.explanation ?? "").trim(),
              options: opts,
              sourceReference: q.sourceReference?.trim() || null,
            };
          })
          .filter((q) => q.prompt.length > 3);
      }
    } catch {
      return NextResponse.json(
        {
          ok: false,
          errorCode: "INVALID_AI_RESPONSE",
          error: "The AI returned an invalid question format. Please retry.",
        },
        { status: 502 },
      );
    }

    if (parsedQuestions.length === 0) {
      return NextResponse.json(
        {
          ok: false,
          errorCode: "INVALID_AI_RESPONSE",
          error: "No valid questions were returned by the AI provider.",
        },
        { status: 502 },
      );
    }

    const cleanQuizContent = formatCleanQuizQuestionsText(parsedQuestions, forbiddenQuizContext);

    const savedTurn = await persistAiConversationTurn({
      conversationId: reqData.conversationId ?? null,
      userId,
      roleContext: "teacher",
      courseId: reqData.courseId,
      lessonId: reqData.lessonId ?? null,
      mode: reqData.mode,
      userMessage: reqData.prompt,
      assistantMessage: cleanQuizContent,
      citations: grounded.citations,
      structuredPayload: {
        draftQuestions: parsedQuestions,
        requiresTeacherReview: true,
      },
    });

    await logAiUsage({
      userId,
      roleContext: "teacher",
      feature: `teacher:${reqData.mode}`,
      provider: aiRes.provider,
      courseId: reqData.courseId,
      promptChars: reqData.prompt.length,
      responseChars: cleanQuizContent.length,
      status: "success",
    });

    return NextResponse.json({
      ok: true,
      data: {
        conversationId: savedTurn.conversationId,
        messageId: savedTurn.assistantMessageId,
        content: cleanQuizContent,
        citations: grounded.citations,
        draftQuestions: parsedQuestions,
        provider: aiRes.provider,
        requiresTeacherReview: true,
      },
    });
  }

  // Analytical / Pedagogical / Platform-Aware Teacher Assistant Modes
  const platformHelp = getVerifiedPlatformHelpContext();
  const systemInstruction = [
    "You are Learnix AI Teacher Assistant.",
    "Respond in the same language used by the teacher's latest message, whatever the language is. Do not restrict replies to Arabic and English; for mixed-language messages, use the dominant language and preserve technical terms and proper names.",
    "Provide clear, actionable insights grounded in the authorized course materials, live class telemetry, and Learnix platform workflows provided below.",
    "You can analyze individual student performance, identify students with low grades or missing assignments, summarize course averages, highlight difficult topics, draft teaching plans, answer course-related academic/technical questions, and explain Learnix teacher/student features.",
    "Never fabricate student names, grades, or database records not present in the context.",
    buildLearnixScopeAndRedirectionPolicy(),
  ].join("\n");

  const userPrompt = [
    `Course: ${grounded.courseCode} — ${grounded.courseTitle}`,
    `Mode: ${reqData.mode}`,
    `Live Class Summary: ${enrollments.length} enrolled students, avg course completion ${avgProgress}%, ${results.length} quiz attempts, avg quiz score ${avgScore}%, ${assignments.length} published assignments.`,
    rosterDigest.length > 0
      ? `\nAuthorized Student Performance Snapshot:\n${rosterDigest.join("\n")}`
      : "\nAuthorized Student Performance Snapshot: No students enrolled yet.",
    grounded.contextBlock
      ? `\nCourse Materials:\n${grounded.contextBlock}`
      : "\nCourse Materials: (No indexed lesson markdown or PDF chunks yet.)",
    `\n${platformHelp.contextBlock}`,
    `\nTeacher Question / Instruction: ${reqData.prompt}`,
  ].join("\n");

  const fallbackResponse = buildTeacherFallbackMarkdown({
    mode: reqData.mode,
    courseTitle: grounded.courseTitle,
    avgScore,
    avgProgress,
    studentCount: enrollments.length,
    resultCount: results.length,
    rosterDigest,
    citations: grounded.citations,
  });

  const aiResult = await callServerAiProvider({
    systemInstruction,
    userPrompt: `Course: ${grounded.courseTitle}\n${userPrompt.replace(/^Course:[^\n]*\n/, "")}`,
    fallbackResponse,
    mediaParts,
  });

  const savedTurn = await persistAiConversationTurn({
    conversationId: reqData.conversationId ?? null,
    userId,
    roleContext: "teacher",
    courseId: reqData.courseId,
    lessonId: reqData.lessonId ?? null,
    mode: reqData.mode,
    userMessage: reqData.prompt,
    assistantMessage: aiResult.text,
    citations: grounded.citations,
    structuredPayload: { requiresTeacherReview: true },
  });

  await logAiUsage({
    userId,
    roleContext: "teacher",
    feature: `teacher:${reqData.mode}`,
    provider: aiResult.provider,
    courseId: reqData.courseId,
    promptChars: reqData.prompt.length,
    responseChars: aiResult.text.length,
    status: "success",
  });

  return NextResponse.json({
    ok: true,
    data: {
      conversationId: savedTurn.conversationId,
      messageId: savedTurn.assistantMessageId,
      content: aiResult.text,
      citations: grounded.citations,
      draftQuestions: [],
      provider: aiResult.provider,
      requiresTeacherReview: true,
    },
  });
}

function buildTeacherFallbackMarkdown(params: {
  mode: string;
  courseTitle: string;
  avgScore: number;
  avgProgress: number;
  studentCount: number;
  resultCount: number;
  rosterDigest: string[];
  citations: Array<{ sourceTitle: string; excerpt: string }>;
}): string {
  const header = `### AI Teacher Insights (${params.mode.replace(/_/g, " ")}) — ${params.courseTitle}\n\n`;
  const metricsLine = `- **Enrolled Students:** ${params.studentCount}\n- **Average Course Completion:** ${params.avgProgress}%\n- **Graded Quiz Attempts:** ${params.resultCount}\n- **Average Quiz Score:** ${params.avgScore}%\n\n`;
  const rosterBlock =
    params.rosterDigest.length > 0
      ? `**Student Snapshot:**\n${params.rosterDigest.slice(0, 10).join("\n")}\n\n`
      : "";
  const sourcesLine =
    params.citations.length > 0
      ? `**Referenced Course Sources:**\n${params.citations
          .map((c, idx) => `${idx + 1}. ${c.sourceTitle}`)
          .join("\n")}`
      : "**Referenced Course Sources:** Upload a PDF or add lesson content to enrich grounded insights.";

  return `${header}${metricsLine}${rosterBlock}${sourcesLine}`;
}
