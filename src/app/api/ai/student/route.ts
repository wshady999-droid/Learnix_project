import { NextResponse } from "next/server";
import { z } from "zod";

import {
  buildStudentScopeRefusal,
  buildStudentSolutionRefusal,
  buildLearnixScopeAndRedirectionPolicy,
  buildCourseCatalogClarification,
  buildTeacherRecommendationClarification,
  classifyStudentAssistantIntent,
  detectAssistantLanguage,
  detectClearlyUnrelatedOffTopicPrompt,
  extractCourseCatalogSearchQuery,
  extractTeacherRecommendationSubject,
  isCourseCatalogSubjectFollowUp,
  isTeacherRecommendationSubjectFollowUp,
} from "@/lib/ai-assistant-scope";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  checkAiRateLimit,
  checkStudentActiveExamRestriction,
  chunkDocumentText,
  extractReadableTextFromUpload,
  logAiUsage,
  persistAiConversationTurn,
  runStudentAiAgentLoop,
  type AiAgentHistoryTurn,
  type AiAgentToolExecutionOutcome,
  type AiCitation,
  type AiInlineMediaPart,
} from "@/services/ai/engine";
import { executeStudentAiTool, STUDENT_AI_TOOLS } from "@/services/ai/student-tools";
import { requireRole } from "@/services/db/utils";

const studentAiModeSchema = z
  .enum([
    "chat",
    "pdf_discussion",
    "lesson_explanation",
    "summary",
    "flashcards",
    "practice_quiz",
    "difficult_topic",
    "terminology_translation",
    "study_plan",
  ])
  .default("chat");

const studentAiJsonSchema = z.object({
  conversationId: z.string().uuid().nullable().optional(),
  courseId: z.string().uuid().nullable().optional(),
  lessonId: z.string().uuid().nullable().optional(),
  mode: studentAiModeSchema,
  prompt: z.string().trim().min(1).max(4000),
});

const MAX_SINGLE_FILE_BYTES = 15 * 1024 * 1024; // 15 MB per file
const MAX_TOTAL_FILES = 5;

const FORBIDDEN_EXTENSIONS = [
  ".exe",
  ".bat",
  ".cmd",
  ".sh",
  ".ps1",
  ".msi",
  ".dll",
  ".scr",
  ".com",
  ".vbs",
  ".jar",
  ".php",
  ".py",
  ".rb",
  ".pl",
  ".cgi",
];

const ALLOWED_DOC_EXTENSIONS = [".pdf", ".docx", ".pptx", ".xlsx", ".txt", ".md", ".csv"];
const ALLOWED_IMAGE_EXTENSIONS = [".png", ".jpg", ".jpeg", ".webp"];
const ALLOWED_AUDIO_EXTENSIONS = [".mp3", ".wav", ".m4a", ".webm", ".ogg"];

const ALLOWED_MIME_PREFIXES = [
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "text/plain",
  "text/markdown",
  "text/csv",
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
  "audio/mpeg",
  "audio/mp3",
  "audio/wav",
  "audio/x-wav",
  "audio/wave",
  "audio/mp4",
  "audio/m4a",
  "audio/x-m4a",
  "audio/webm",
  "audio/ogg",
  "video/webm", // Some browsers tag MediaRecorder audio/webm blobs as video/webm
];

export interface AttachmentMetadataSummary {
  fileName: string;
  mimeType: string;
  kind: "document" | "image" | "audio";
  sizeBytes: number;
  extractedChars?: number;
  chunksIndexed?: number;
  isVoiceRecording?: boolean;
}

export function detectPromptLanguage(prompt: string): "ar" | "en" {
  return detectAssistantLanguage(prompt);
}

async function renderStudentAnswerInPromptLanguage(params: {
  userMessage: string;
  verifiedAnswer: string;
  conversationHistory: AiAgentHistoryTurn[];
}): Promise<{ text: string; provider: string; failed: boolean }> {
  const result = await runStudentAiAgentLoop({
    systemInstruction: [
      "You are a multilingual response renderer for the Learnix student assistant.",
      "Identify the language of the student's latest message and render the supplied verified response naturally in that same language. Support any language you can understand; do not default to Arabic or English when the student uses another language.",
      "Translate only the supplied verified response. Do not answer the student's question independently, add facts, omit information, or change its meaning.",
      "Preserve names, course titles, course codes, IDs, URLs, numbers, and markdown structure.",
      "If the latest message is only a short fragment, use the language of the recent conversation.",
      "Output only the rendered response, with no translation notes or language label.",
    ].join("\n"),
    conversationHistory: params.conversationHistory.slice(-4),
    userPrompt: [
      `Latest student message (use only to identify the response language):\n${params.userMessage}`,
      `Verified response to render:\n${params.verifiedAnswer}`,
    ].join("\n\n"),
    tools: [],
    executeTool: async () => {
      throw new Error("Response rendering does not allow tool calls.");
    },
    maxIterations: 1,
  });

  const text = result.text.trim();
  return {
    text: text || params.verifiedAnswer,
    provider: result.provider,
    failed: result.providerFailed || !text,
  };
}

function classifyAndValidateFile(file: File): {
  ok: boolean;
  error?: string;
  kind?: "document" | "image" | "audio";
  normalizedMime?: string;
} {
  const rawName = (file.name || "attachment").trim();
  const lowerName = rawName.toLowerCase();
  const rawMime = (file.type || "").toLowerCase().split(";")[0]?.trim() ?? "";

  if (file.size <= 0) {
    return { ok: false, error: `File "${rawName}" is empty.` };
  }
  if (file.size > MAX_SINGLE_FILE_BYTES) {
    return {
      ok: false,
      error: `File "${rawName}" exceeds the 15 MB security limit.`,
    };
  }

  if (FORBIDDEN_EXTENSIONS.some((ext) => lowerName.endsWith(ext))) {
    return {
      ok: false,
      error: `Executable or script file "${rawName}" is rejected for security.`,
    };
  }

  const isDocExt = ALLOWED_DOC_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
  const isImgExt = ALLOWED_IMAGE_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
  const isAudioExt = ALLOWED_AUDIO_EXTENSIONS.some((ext) => lowerName.endsWith(ext));

  const isAllowedMime =
    !rawMime ||
    ALLOWED_MIME_PREFIXES.some(
      (allowed) => rawMime === allowed || rawMime.startsWith(`${allowed}/`),
    );

  if (!isDocExt && !isImgExt && !isAudioExt) {
    return {
      ok: false,
      error: `Unsupported file format for "${rawName}". Allowed: PDF, DOCX, PPTX, XLSX, TXT, PNG, JPG, JPEG, WEBP, MP3, WAV, M4A, WEBM.`,
    };
  }

  if (!isAllowedMime) {
    return {
      ok: false,
      error: `Unsupported MIME type "${rawMime}" for "${rawName}".`,
    };
  }

  if (isImgExt) {
    const mime = lowerName.endsWith(".png")
      ? "image/png"
      : lowerName.endsWith(".webp")
        ? "image/webp"
        : "image/jpeg";
    return { ok: true, kind: "image", normalizedMime: mime };
  }

  if (isAudioExt) {
    const mime = lowerName.endsWith(".mp3")
      ? "audio/mp3"
      : lowerName.endsWith(".wav")
        ? "audio/wav"
        : lowerName.endsWith(".m4a")
          ? "audio/mp4"
          : lowerName.endsWith(".ogg")
            ? "audio/ogg"
            : "audio/webm";
    return { ok: true, kind: "audio", normalizedMime: mime };
  }

  const docMime = lowerName.endsWith(".pdf")
    ? "application/pdf"
    : lowerName.endsWith(".docx")
      ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
      : lowerName.endsWith(".pptx")
        ? "application/vnd.openxmlformats-officedocument.presentationml.presentation"
        : lowerName.endsWith(".xlsx")
          ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          : "text/plain";

  return { ok: true, kind: "document", normalizedMime: docMime };
}

/**
 * Builds the system instruction for the Unified Learnix Student AI Assistant (Groq `llama-3.3-70b-versatile`).
 */
export function buildUnifiedStudentAgentSystemInstruction(params: {
  studentDisplayName: string;
  selectedCourseLabel: string | null;
  mode: string;
}): string {
  return [
    "You are the Learnix AI Educational Assistant, an academic tutor and platform-aware assistant for the authenticated student.",
    `Authenticated Student Name: ${params.studentDisplayName}.`,
    params.selectedCourseLabel
      ? `Active UI Selected Course Context: ${params.selectedCourseLabel}.`
      : "Active UI Selected Course Context: General AI Assistant (No specific course pre-selected).",
    `Requested Study Mode: ${params.mode}.`,
    "AUTOMATIC LANGUAGE RULE: Detect the language used in the student's latest text or voice message and respond naturally in that exact language, whatever the language is. Do not restrict replies to Arabic and English. For mixed-language messages, use the dominant language while preserving technical terms and proper names.",
    "AGENTIC TOOL-CALLING & EDUCATIONAL ASSISTANCE POLICY:",
    "1. COURSE CATALOG & INSTRUCTOR RECOMMENDATIONS: Use `search_published_courses`, `get_published_course_details`, `compare_published_courses`, or `get_available_course_categories` for course catalog questions. Use `get_teacher_recommendations` for subject-specific instructor recommendations, and cite only approved published rating counts and published Learnix course/specialty data.",
    "2. COURSE DURATION & STRUCTURED METADATA: Call `get_course_duration` or `get_course_metadata` when the student asks how many hours/minutes a course takes or what its metadata is. Report ONLY the verified duration from the tool (`courses.estimated_hours` when > 0, or the complete sum of published `lessons.duration_seconds`). Never fabricate course metadata.",
    "3. COURSE CONTENT: For every learning/content question, use `search_enrolled_course_content` and answer ONLY from the relevant retrieved lesson/document passages. Never answer from general model knowledge, even for simple math or commonly known facts. If no relevant source is found, say so and ask the student to specify an enrolled course or lesson. Search all of the student's enrolled courses when no specific course is selected; if a selected course is active, search only that course. Never expose content from a course the student is not enrolled in.",
    "4. PERSONAL GRADES, PROGRESS, ASSIGNMENTS, EXAMS & ATTENDANCE: Call `get_my_enrolled_courses`, `get_my_enrollment_details`, `get_my_assignments`, `get_assignment_details`, `get_assignment_submission_status`, `get_my_exams`, `get_exam_details`, `get_my_exam_results`, `get_my_grades`, `get_my_academic_progress`, `get_my_attendance`, or `get_my_academic_report` when the student asks about their personal records. Never fabricate grades/progress, and refuse requests for another student's private records.",
    "5. PLATFORM HELP & WORKFLOWS: Call `get_platform_help_and_navigation` whenever the user asks how to use Learnix, Learnix platform features, or student/teacher workflows.",
    "6. PRACTICE QUIZ OUTPUT FORMAT: Whenever `mode` is `practice_quiz` or the student asks you to generate quiz/multiple-choice questions, output ONLY sequential questions (`Question 1:`, `Question 2:`, ...) and clearly labeled answer choices (`A.`, `B.`, `C.`, `D.`). Do NOT display course codes, subject codes, course names, internal IDs, introductory AI descriptions before Question 1, or unrelated commentary between questions.",
    "7. AMBIGUITY & FOLLOW-UPS: Use conversation history for follow-ups. When a question is ambiguous, ask a short, helpful clarification instead of rejecting it immediately.",
    "8. ACADEMIC INTEGRITY: Never provide ready-made solutions to exam or assignment questions, even if an exam is paused. Offer to explain the concept using retrieved course materials without solving the question for the student.",
    buildLearnixScopeAndRedirectionPolicy(),
  ].join("\n");
}

/**
 * Builds a safe, grounded response when the external Groq AI service is temporarily unreachable.
 * Uses only verified tool outputs or current-turn uploaded document excerpts—never fabricates ungrounded answers.
 */
export function buildSafeAgentProviderFailureResponse(params: {
  detectedLang: "ar" | "en";
  toolOutcomes: AiAgentToolExecutionOutcome[];
  documentCitations: AiCitation[];
  attachmentSummaries: AttachmentMetadataSummary[];
  errorCode?: string;
  errorStatus?: number;
}): string {
  const code = (params.errorCode ?? "PROVIDER_UNAVAILABLE").toUpperCase();
  if (params.toolOutcomes.length > 0) {
    const summaries = params.toolOutcomes
      .map((o) => (params.detectedLang === "ar" ? o.summaryTextAr : o.summaryTextEn))
      .filter(Boolean)
      .join("\n\n---\n\n");

    if (summaries) {
      return summaries;
    }
  }

  if (params.documentCitations.length > 0) {
    const docList = params.documentCitations
      .map(
        (c, idx) => `${idx + 1}. **${c.sourceTitle}** (${c.sourceType}): "${c.excerpt.trim()}..."`,
      )
      .join("\n");

    if (params.detectedLang === "ar") {
      return [
        "### تحليل المستندات المرفقة",
        `تعذر الاتصال بخدمة Learnix AI في الوقت الحالي، ولكن تم استخراج المحتوى النصي الموثق من ملفاتك المرفقة بنجاح:`,
        docList,
      ].join("\n\n");
    }

    return [
      "### Uploaded Document Excerpts",
      `The Learnix AI service is temporarily unavailable, but here is the verified content extracted from your uploaded document(s):`,
      docList,
    ].join("\n\n");
  }

  const isTimeout = code.includes("TIMEOUT") || code.includes("ABORT");
  const isRateLimit = code.includes("RATE_LIMITED") || params.errorStatus === 429;
  const isAuthOrConfig =
    code.includes("KEY_NOT_CONFIGURED") ||
    code.includes("SECRET_NOT_SET") ||
    code.includes("INVALID_API_KEY") ||
    code.includes("AUTH_CONFIG") ||
    params.errorStatus === 401 ||
    params.errorStatus === 403;
  const isInvalidModel = code.includes("INVALID_MODEL");
  const isInvalidRequest =
    !isInvalidModel &&
    (code.includes("INVALID_REQUEST") ||
      code.includes("ENDPOINT_NOT_FOUND") ||
      params.errorStatus === 400 ||
      params.errorStatus === 404);

  if (params.detectedLang === "ar") {
    if (isRateLimit) {
      return "خدمة Learnix AI مشغولة مؤقتاً. انتظر قليلاً ثم حاول مرة أخرى.";
    }
    if (isTimeout) {
      return "استغرق الاتصال بخدمة Learnix AI وقتاً أطول من المتوقع. حاول مرة أخرى بعد قليل.";
    }
    if (isAuthOrConfig) {
      return "خدمة Learnix AI غير متاحة مؤقتاً. حاول مرة أخرى لاحقاً.";
    }
    if (isInvalidModel) {
      return "نموذج Learnix AI غير متاح حالياً. يرجى المحاولة لاحقاً.";
    }
    if (isInvalidRequest) {
      return "تعذر على Learnix AI معالجة الطلب حالياً. حاول صياغته بطريقة أبسط أو أعد المحاولة لاحقاً.";
    }
    return "تعذر إكمال الطلب حالياً عبر Learnix AI. حاول مرة أخرى بعد قليل.";
  }

  if (isRateLimit) {
    return "Learnix AI is temporarily busy. Please wait a moment and try again.";
  }
  if (isTimeout) {
    return "The Learnix AI request took longer than expected. Please try again shortly.";
  }
  if (isAuthOrConfig) {
    return "Learnix AI is temporarily unavailable. Please try again later.";
  }
  if (isInvalidModel) {
    return "The Learnix AI model is currently unavailable. Please try again later.";
  }
  if (isInvalidRequest) {
    return "Learnix AI could not process that request. Please simplify it or try again later.";
  }

  return "Learnix AI is temporarily unavailable. Please try again shortly.";
}

export async function POST(request: Request) {
  const auth = await requireRole(["student", "teacher", "admin"]);
  if (!auth.ok) {
    return NextResponse.json({ ok: false, error: auth.error }, { status: 401 });
  }

  const contentType = request.headers.get("content-type") || "";
  let conversationId: string | null = null;
  let selectedCourseId: string | null = null;
  let mode: z.infer<typeof studentAiModeSchema> = "chat";
  let promptText = "";
  let clientSpeechTranscript = "";
  const uploadedFiles: File[] = [];

  if (contentType.includes("multipart/form-data")) {
    let formData: FormData;
    try {
      formData = await request.formData();
    } catch {
      return NextResponse.json(
        { ok: false, error: "Invalid multipart/form-data payload." },
        { status: 400 },
      );
    }

    const rawConvId = String(formData.get("conversationId") ?? "").trim();
    conversationId =
      rawConvId && rawConvId !== "null" && rawConvId !== "undefined" ? rawConvId : null;

    const rawCourseId = String(formData.get("courseId") ?? "").trim();
    selectedCourseId =
      rawCourseId && rawCourseId !== "null" && rawCourseId !== "undefined" ? rawCourseId : null;

    const rawMode = String(formData.get("mode") ?? "chat").trim();
    const parsedMode = studentAiModeSchema.safeParse(rawMode);
    if (parsedMode.success) mode = parsedMode.data;

    promptText = String(formData.get("prompt") ?? "").trim();
    clientSpeechTranscript = String(formData.get("speechTranscript") ?? "").trim();

    const filesEntries = formData.getAll("files");
    for (const entry of filesEntries) {
      if (entry instanceof File && entry.size > 0) {
        uploadedFiles.push(entry);
      }
    }
  } else {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ ok: false, error: "Invalid JSON payload." }, { status: 400 });
    }

    const parsed = studentAiJsonSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          error: parsed.error.issues[0]?.message ?? "Invalid AI request.",
        },
        { status: 400 },
      );
    }
    conversationId = parsed.data.conversationId ?? null;
    selectedCourseId = parsed.data.courseId ?? null;
    mode = parsed.data.mode;
    promptText = parsed.data.prompt;
  }

  if (uploadedFiles.length > MAX_TOTAL_FILES) {
    return NextResponse.json(
      {
        ok: false,
        error: `You can attach up to ${MAX_TOTAL_FILES} files per message.`,
      },
      { status: 400 },
    );
  }

  if (!promptText && !clientSpeechTranscript && uploadedFiles.length === 0) {
    return NextResponse.json(
      {
        ok: false,
        error: "Please enter a message, record voice, or attach a file.",
      },
      { status: 400 },
    );
  }

  const userId = auth.data.userId;
  const studentDisplayName = auth.data.fullName || auth.data.email || "Student";
  const supabase = await createSupabaseServerClient();

  // 1. Verify course enrollment & publication status if a course is selected, and enforce Active Official Exam Restrictions
  let selectedCourseLabel: string | null = null;
  if (selectedCourseId) {
    if (auth.data.role === "student") {
      const { data: enrollment } = await supabase
        .from("course_enrollments")
        .select("id")
        .eq("course_id", selectedCourseId)
        .eq("student_id", userId)
        .maybeSingle();

      if (!enrollment) {
        return NextResponse.json(
          {
            ok: false,
            error: "Course access denied. You can only select courses in which you are enrolled.",
          },
          { status: 403 },
        );
      }
    }

    const { data: courseRow } = await supabase
      .from("courses")
      .select("code, title, status")
      .eq("id", selectedCourseId)
      .maybeSingle();

    if (!courseRow || courseRow.status !== "published") {
      return NextResponse.json(
        {
          ok: false,
          error: "Course access denied. The selected course is not currently published.",
        },
        { status: 403 },
      );
    }
    selectedCourseLabel = `${courseRow.code} — ${courseRow.title} (courseId: ${selectedCourseId})`;
  }

  // 1b. If conversationId is provided, verify that the conversation belongs to the authenticated userId
  if (conversationId) {
    const { data: ownedConv } = await supabase
      .from("ai_conversations")
      .select("id, user_id")
      .eq("id", conversationId)
      .eq("user_id", userId)
      .maybeSingle();

    if (!ownedConv) {
      return NextResponse.json(
        {
          ok: false,
          error: "Conversation access denied. You can only access your own AI conversations.",
        },
        { status: 403 },
      );
    }
  }

  if (auth.data.role === "student") {
    const examGuard = await checkStudentActiveExamRestriction({
      studentId: userId,
      prompt: `${promptText} ${clientSpeechTranscript}`.trim(),
    });

    if (examGuard.blocked) {
      await logAiUsage({
        userId,
        roleContext: "student",
        feature: `student:${mode}`,
        provider: "exam-guard",
        courseId: selectedCourseId,
        promptChars: promptText.length,
        responseChars: 0,
        status: "blocked_exam",
        errorMessage: examGuard.reason,
      });
      return NextResponse.json(
        { ok: false, error: examGuard.reason, blockedByExam: true },
        { status: 403 },
      );
    }
  }

  // 2. Enforce Rate Limiting & Daily Quotas
  const rateLimit = await checkAiRateLimit(userId);
  if (!rateLimit.allowed) {
    await logAiUsage({
      userId,
      roleContext: "student",
      feature: `student:${mode}`,
      provider: "rate-limiter",
      courseId: selectedCourseId,
      promptChars: promptText.length,
      responseChars: 0,
      status: "rate_limited",
      errorMessage: "Rate limit exceeded",
    });
    return NextResponse.json(
      {
        ok: false,
        error: `AI request limit reached (${rateLimit.usedLastMinute}/${rateLimit.minuteLimit} per min, ${rateLimit.usedLastDay}/${rateLimit.dailyLimit} per day). Please wait ${rateLimit.retryAfterSeconds ?? 60}s before trying again.`,
      },
      { status: 429 },
    );
  }

  // 3. Validate & Process Uploaded Files (Documents, Images, Audio, Live Voice Recordings)
  const attachmentSummaries: AttachmentMetadataSummary[] = [];
  const inlineMediaParts: AiInlineMediaPart[] = [];
  const extractedDocumentBlocks: string[] = [];
  const documentCitations: AiCitation[] = [];
  const conversationScopedDocuments: Array<{
    fileName: string;
    extractedText: string;
  }> = [];

  for (const file of uploadedFiles) {
    const validation = classifyAndValidateFile(file);
    if (!validation.ok || !validation.kind || !validation.normalizedMime) {
      return NextResponse.json(
        { ok: false, error: validation.error ?? "Invalid file attachment." },
        { status: 400 },
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const isVoiceRec = file.name.startsWith("voice-message-");

    if (validation.kind === "document") {
      const extractedText = extractReadableTextFromUpload(file.name, buffer);
      const chunks = chunkDocumentText(extractedText);

      let chunksIndexed = 0;
      if (selectedCourseId && chunks.length > 0) {
        const rows = chunks.map((content, idx) => ({
          course_id: selectedCourseId,
          lesson_id: null,
          uploaded_by: userId,
          source_title: file.name,
          source_type: file.name.toLowerCase().endsWith(".pdf") ? "pdf" : "resource",
          chunk_index: idx,
          content,
        }));
        const { error: insertErr } = await supabase.from("ai_document_chunks").insert(rows);
        if (!insertErr) {
          chunksIndexed = rows.length;
        }
      }

      if (extractedText.length > 0) {
        extractedDocumentBlocks.push(
          `[Uploaded Document: ${file.name}]\n${extractedText.slice(0, 12000)}`,
        );
        conversationScopedDocuments.push({
          fileName: file.name,
          extractedText: extractedText.slice(0, 6000),
        });
        documentCitations.push({
          sourceTitle: `Uploaded Document: ${file.name}`,
          sourceType: "document",
          excerpt: extractedText.slice(0, 260),
        });
      }

      attachmentSummaries.push({
        fileName: file.name,
        mimeType: validation.normalizedMime,
        kind: "document",
        sizeBytes: file.size,
        extractedChars: extractedText.length,
        chunksIndexed,
      });
    } else if (validation.kind === "image") {
      // Pass lightweight descriptor only (avoid sending large base64 image blobs to text-only LLM)
      inlineMediaParts.push({
        fileName: file.name,
        mimeType: validation.normalizedMime,
        base64Data: "",
        kind: "image",
      });
      attachmentSummaries.push({
        fileName: file.name,
        mimeType: validation.normalizedMime,
        kind: "image",
        sizeBytes: file.size,
      });
    } else if (validation.kind === "audio") {
      if (!clientSpeechTranscript) {
        inlineMediaParts.push({
          fileName: file.name,
          mimeType: validation.normalizedMime,
          base64Data: buffer.toString("base64"),
          kind: "audio",
        });
      }
      attachmentSummaries.push({
        fileName: file.name,
        mimeType: validation.normalizedMime,
        kind: "audio",
        sizeBytes: file.size,
        isVoiceRecording: isVoiceRec,
      });
    }
  }

  // 4. Fetch recent conversation history (up to last 8 messages) for natural follow-up questions
  // Also recover any conversation-scoped uploaded document excerpts from `ai_messages.structured_payload`
  // so follow-up questions work seamlessly even when `selectedCourseId = null` (strictly isolated by `conversation_id` and `user_id`).
  const conversationHistory: AiAgentHistoryTurn[] = [];
  const priorConversationDocumentBlocks: string[] = [];
  let previousAssistantFollowUpIntent:
    "teacher_recommendation_subject" | "course_catalog_subject" | null = null;
  if (conversationId) {
    const { data: recentMsgs } = await supabase
      .from("ai_messages")
      .select("sender, content, structured_payload, created_at")
      .eq("conversation_id", conversationId)
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(8);

    if (recentMsgs && recentMsgs.length > 0) {
      const latestMessage = recentMsgs[0];
      if (
        latestMessage &&
        latestMessage.sender === "assistant" &&
        latestMessage.structured_payload &&
        typeof latestMessage.structured_payload === "object" &&
        !Array.isArray(latestMessage.structured_payload)
      ) {
        const payload = latestMessage.structured_payload as Record<string, unknown>;
        if (
          payload.followUpIntent === "teacher_recommendation_subject" ||
          payload.followUpIntent === "course_catalog_subject"
        ) {
          previousAssistantFollowUpIntent = payload.followUpIntent;
        }
      }

      for (const m of [...recentMsgs].reverse()) {
        conversationHistory.push({
          sender: m.sender === "user" ? "user" : "assistant",
          content: m.content,
        });

        if (
          m.sender === "user" &&
          m.structured_payload &&
          typeof m.structured_payload === "object" &&
          !Array.isArray(m.structured_payload)
        ) {
          const payload = m.structured_payload as Record<string, unknown>;
          if (Array.isArray(payload.conversationDocuments)) {
            for (const doc of payload.conversationDocuments) {
              if (
                doc &&
                typeof doc === "object" &&
                typeof (doc as { fileName?: unknown }).fileName === "string" &&
                typeof (doc as { extractedText?: unknown }).extractedText === "string"
              ) {
                const d = doc as { fileName: string; extractedText: string };
                if (d.extractedText.trim().length > 0) {
                  priorConversationDocumentBlocks.push(
                    `[Previously Uploaded Document in This Conversation: ${d.fileName}]\n${d.extractedText.slice(0, 6000)}`,
                  );
                }
              }
            }
          }
        }
      }
    }
  }

  const effectiveUserQuestion =
    promptText ||
    clientSpeechTranscript ||
    (attachmentSummaries.some((a) => a.isVoiceRecording)
      ? "🎤 Voice Message"
      : attachmentSummaries.length > 0
        ? `Analyze attached file(s): ${attachmentSummaries.map((a) => a.fileName).join(", ")}`
        : "Hello");

  const languageProbeText = [
    promptText,
    clientSpeechTranscript,
    extractedDocumentBlocks.join(" ").slice(0, 400),
  ]
    .filter(Boolean)
    .join(" ");
  const detectedLang = detectPromptLanguage(languageProbeText);

  const displayUserMessage =
    promptText ||
    (clientSpeechTranscript
      ? `🎤 ${clientSpeechTranscript}`
      : attachmentSummaries.some((a) => a.isVoiceRecording)
        ? "🎤 Voice Message"
        : `Attached: ${attachmentSummaries.map((a) => a.fileName).join(", ")}`);
  const userLanguageSample = promptText || clientSpeechTranscript || displayUserMessage;
  const previousAssistantMessage =
    [...conversationHistory].reverse().find((turn) => turn.sender === "assistant")?.content ?? "";
  const isTeacherSubjectFollowUp = isTeacherRecommendationSubjectFollowUp(
    effectiveUserQuestion,
    previousAssistantMessage,
    previousAssistantFollowUpIntent === "teacher_recommendation_subject",
  );
  const isCourseSubjectFollowUp = isCourseCatalogSubjectFollowUp(
    effectiveUserQuestion,
    previousAssistantMessage,
    previousAssistantFollowUpIntent === "course_catalog_subject",
  );
  const assistantIntent = isTeacherSubjectFollowUp
    ? "teacher_recommendation"
    : isCourseSubjectFollowUp
      ? "course_catalog"
      : classifyStudentAssistantIntent(effectiveUserQuestion);

  const returnGroundedAssistantAnswer = async (params: {
    answer: string;
    provider: string;
    citations?: AiCitation[];
    calledTools?: string[];
    followUpIntent?: "teacher_recommendation_subject" | "course_catalog_subject";
  }) => {
    const localized = await renderStudentAnswerInPromptLanguage({
      userMessage: userLanguageSample,
      verifiedAnswer: params.answer,
      conversationHistory,
    });
    const responseProvider = localized.failed
      ? params.provider
      : `${params.provider}+${localized.provider}`;

    const savedTurn = await persistAiConversationTurn({
      conversationId,
      userId,
      roleContext: "student",
      courseId: selectedCourseId,
      lessonId: null,
      mode,
      userMessage: displayUserMessage,
      assistantMessage: localized.text,
      citations: params.citations ?? [],
      structuredPayload: {
        provider: responseProvider,
        ...(localized.failed ? { localizationFallback: true } : {}),
        ...(params.followUpIntent ? { followUpIntent: params.followUpIntent } : {}),
        ...(params.calledTools?.length ? { calledTools: params.calledTools } : {}),
      },
    });

    await logAiUsage({
      userId,
      roleContext: "student",
      feature: `student:${mode}`,
      provider: responseProvider,
      courseId: selectedCourseId,
      promptChars: displayUserMessage.length,
      responseChars: localized.text.length,
      status: localized.failed ? "error" : "success",
      errorMessage: localized.failed ? "RESPONSE_LANGUAGE_RENDERING_FAILED" : undefined,
    });

    return NextResponse.json({
      ok: true,
      data: {
        conversationId: savedTurn.conversationId,
        messageId: savedTurn.assistantMessageId,
        userMessage: displayUserMessage,
        content: localized.text,
        citations: params.citations ?? [],
        attachments: attachmentSummaries,
        calledTools: params.calledTools ?? [],
        provider: responseProvider,
        usage: {
          usedLastMinute: rateLimit.usedLastMinute + 1,
          minuteLimit: rateLimit.minuteLimit,
          usedLastDay: rateLimit.usedLastDay + 1,
          dailyLimit: rateLimit.dailyLimit,
        },
      },
    });
  };

  // Polite redirection when the student asks an unmistakably non-educational, off-topic question
  if (uploadedFiles.length === 0) {
    const offTopicCheck = detectClearlyUnrelatedOffTopicPrompt(
      `${promptText} ${clientSpeechTranscript}`.trim(),
    );
    if (offTopicCheck.isOffTopic && offTopicCheck.redirectionMessage) {
      const localized = await renderStudentAnswerInPromptLanguage({
        userMessage: userLanguageSample,
        verifiedAnswer: offTopicCheck.redirectionMessage,
        conversationHistory,
      });

      const savedOffTopicTurn = await persistAiConversationTurn({
        conversationId,
        userId,
        roleContext: "student",
        courseId: selectedCourseId,
        lessonId: null,
        mode,
        userMessage: displayUserMessage,
        assistantMessage: localized.text,
        citations: [],
        structuredPayload: {
          offTopicRedirected: true,
          provider: localized.failed ? "learnix-scope-guard" : localized.provider,
          ...(localized.failed ? { localizationFallback: true } : {}),
        },
      });

      await logAiUsage({
        userId,
        roleContext: "student",
        feature: `student:${mode}`,
        provider: "learnix-scope-guard",
        courseId: selectedCourseId,
        promptChars: displayUserMessage.length,
        responseChars: localized.text.length,
        status: localized.failed ? "error" : "success",
        errorMessage: localized.failed ? "RESPONSE_LANGUAGE_RENDERING_FAILED" : undefined,
      });

      return NextResponse.json({
        ok: true,
        data: {
          conversationId: savedOffTopicTurn.conversationId,
          messageId: savedOffTopicTurn.assistantMessageId,
          userMessage: displayUserMessage,
          content: localized.text,
          citations: [],
          attachments: [],
          calledTools: [],
          provider: localized.failed ? "learnix-scope-guard" : localized.provider,
          usage: {
            usedLastMinute: rateLimit.usedLastMinute + 1,
            minuteLimit: rateLimit.minuteLimit,
            usedLastDay: rateLimit.usedLastDay + 1,
            dailyLimit: rateLimit.dailyLimit,
          },
        },
      });
    }
  }

  if (assistantIntent === "direct_solution_request") {
    return returnGroundedAssistantAnswer({
      answer: buildStudentSolutionRefusal(detectedLang),
      provider: "learnix-academic-integrity-guard",
    });
  }

  if (assistantIntent === "course_catalog" || assistantIntent === "teacher_recommendation") {
    if (assistantIntent === "course_catalog") {
      const query = extractCourseCatalogSearchQuery(effectiveUserQuestion);
      if (!query) {
        return returnGroundedAssistantAnswer({
          answer: buildCourseCatalogClarification(detectedLang),
          provider: "learnix-course-catalog-clarification",
          followUpIntent: "course_catalog_subject",
        });
      }

      const outcome = await executeStudentAiTool({
        toolName: "search_published_courses",
        rawArgs: { query },
        context: {
          authenticatedStudentId: userId,
          studentDisplayName,
          selectedCourseId,
        },
      });
      return returnGroundedAssistantAnswer({
        answer: detectedLang === "ar" ? outcome.summaryTextAr : outcome.summaryTextEn,
        provider: "learnix-verified-catalog",
        citations: outcome.citations,
        calledTools: ["search_published_courses"],
      });
    }

    const query = extractTeacherRecommendationSubject(effectiveUserQuestion);
    if (!query) {
      return returnGroundedAssistantAnswer({
        answer: buildTeacherRecommendationClarification(detectedLang),
        provider: "learnix-teacher-recommendation-clarification",
        followUpIntent: "teacher_recommendation_subject",
      });
    }

    const outcome = await executeStudentAiTool({
      toolName: "get_teacher_recommendations",
      rawArgs: { query },
      context: {
        authenticatedStudentId: userId,
        studentDisplayName,
        selectedCourseId,
      },
    });
    return returnGroundedAssistantAnswer({
      answer: detectedLang === "ar" ? outcome.summaryTextAr : outcome.summaryTextEn,
      provider: "learnix-verified-catalog",
      citations: outcome.citations,
      calledTools: ["get_teacher_recommendations"],
    });
  }

  if (assistantIntent === "platform_help") {
    const outcome = await executeStudentAiTool({
      toolName: "get_platform_help_and_navigation",
      rawArgs: { topic: effectiveUserQuestion },
      context: {
        authenticatedStudentId: userId,
        studentDisplayName,
        selectedCourseId,
      },
    });
    return returnGroundedAssistantAnswer({
      answer: detectedLang === "ar" ? outcome.summaryTextAr : outcome.summaryTextEn,
      provider: "learnix-platform-guide",
      citations: outcome.citations,
      calledTools: ["get_platform_help_and_navigation"],
    });
  }

  // 5. Assemble current turn prompt for the Unified Learnix Student AI Assistant (Groq)
  const systemInstruction = buildUnifiedStudentAgentSystemInstruction({
    studentDisplayName,
    selectedCourseLabel,
    mode,
  });

  const userPromptParts: string[] = [`Student Message: ${effectiveUserQuestion}`];

  if (selectedCourseLabel) {
    userPromptParts.push(`Selected Enrolled Course Context: ${selectedCourseLabel}`);
  }

  if (clientSpeechTranscript) {
    userPromptParts.push(
      `Live Voice Transcription Captured from Microphone: "${clientSpeechTranscript}"`,
    );
  }

  if (attachmentSummaries.length > 0) {
    userPromptParts.push(
      `Attached Files in Current Request (${attachmentSummaries.length}): ${attachmentSummaries
        .map((a) => `${a.fileName} (${a.kind}, ${Math.round(a.sizeBytes / 1024)} KB)`)
        .join(", ")}`,
    );
  }

  if (extractedDocumentBlocks.length > 0) {
    userPromptParts.push(
      `\nExtracted Content from Current-Request Uploaded Documents:\n${extractedDocumentBlocks.join("\n\n---\n\n")}`,
    );
  } else if (priorConversationDocumentBlocks.length > 0) {
    userPromptParts.push(
      `\nExtracted Content from Previously Uploaded Documents in This Conversation:\n${priorConversationDocumentBlocks.slice(-2).join("\n\n---\n\n")}`,
    );
  }

  let requiredCourseMaterialOutcome: AiAgentToolExecutionOutcome | null = null;
  if (assistantIntent === "course_material" && extractedDocumentBlocks.length === 0) {
    const outcome = await executeStudentAiTool({
      toolName: "search_enrolled_course_content",
      rawArgs: {
        query: effectiveUserQuestion,
        ...(selectedCourseId ? { courseIdentifier: selectedCourseId } : {}),
      },
      context: {
        authenticatedStudentId: userId,
        studentDisplayName,
        selectedCourseId,
      },
    });

    if (!outcome.ok || outcome.data.hasRelevantMatches !== true) {
      return returnGroundedAssistantAnswer({
        answer: buildStudentScopeRefusal(detectedLang),
        provider: "learnix-course-scope-guard",
        citations: outcome.citations,
        calledTools: ["search_enrolled_course_content"],
      });
    }

    requiredCourseMaterialOutcome = outcome;
    const context = outcome.data.retrievedPassagesContext;
    if (typeof context === "string" && context.trim()) {
      userPromptParts.push(
        `\nMANDATORY RETRIEVED LEARNIX COURSE SOURCES (answer only from these passages):\n${context}`,
      );
    }
    documentCitations.push(...outcome.citations);
  }

  // 6. Execute Unified Learnix Student Agent Loop (Groq `llama-3.3-70b-versatile`) with Server-Validated Tools
  const agentResult = await runStudentAiAgentLoop({
    systemInstruction,
    conversationHistory,
    userPrompt: userPromptParts.join("\n"),
    mediaParts: inlineMediaParts,
    tools: STUDENT_AI_TOOLS,
    executeTool: async (toolName, rawArgs) => {
      if (toolName === "search_enrolled_course_content" && requiredCourseMaterialOutcome) {
        return requiredCourseMaterialOutcome;
      }
      return executeStudentAiTool({
        toolName,
        rawArgs,
        context: {
          authenticatedStudentId: userId,
          studentDisplayName,
          selectedCourseId,
        },
      });
    },
    maxIterations: 4,
  });

  const combinedCitations: AiCitation[] = [...documentCitations];
  for (const cit of agentResult.citations) {
    if (
      !combinedCitations.some((c) => c.sourceTitle === cit.sourceTitle && c.excerpt === cit.excerpt)
    ) {
      combinedCitations.push(cit);
    }
  }

  // 7. Safe Provider Failure Handling
  let finalAssistantText = agentResult.text;
  let finalStatus: "success" | "error" = "success";
  let sanitizedErrorLog: string | null = null;

  if (agentResult.providerFailed || !finalAssistantText) {
    finalStatus = "error";
    sanitizedErrorLog = [
      agentResult.errorCode ?? "PROVIDER_ERROR",
      agentResult.errorStatus ? `HTTP_${agentResult.errorStatus}` : null,
    ]
      .filter(Boolean)
      .join(":");

    finalAssistantText = buildSafeAgentProviderFailureResponse({
      detectedLang,
      toolOutcomes: agentResult.toolOutcomes,
      documentCitations,
      attachmentSummaries,
      errorCode: agentResult.errorCode,
      errorStatus: agentResult.errorStatus,
    });
  }

  // 8. Persist Conversation Turn (including executed tool audit trail and attachment metadata)
  const savedTurn = await persistAiConversationTurn({
    conversationId,
    userId,
    roleContext: "student",
    courseId: selectedCourseId,
    lessonId: null,
    mode,
    userMessage: displayUserMessage,
    assistantMessage: finalAssistantText,
    citations: combinedCitations,
    userStructuredPayload:
      attachmentSummaries.length > 0
        ? {
            attachments: attachmentSummaries,
            speechTranscript: clientSpeechTranscript || null,
            ...(conversationScopedDocuments.length > 0
              ? { conversationDocuments: conversationScopedDocuments }
              : {}),
          }
        : null,
    structuredPayload: {
      ...(attachmentSummaries.length > 0 ? { processedAttachments: attachmentSummaries } : {}),
      ...(agentResult.calledTools.length > 0 ? { calledTools: agentResult.calledTools } : {}),
      provider: agentResult.provider,
      ...(sanitizedErrorLog ? { errorCode: sanitizedErrorLog } : {}),
    },
  });

  await logAiUsage({
    userId,
    roleContext: "student",
    feature: `student:${mode}`,
    provider: agentResult.provider,
    courseId: selectedCourseId,
    promptChars: displayUserMessage.length,
    responseChars: finalAssistantText.length,
    status: finalStatus,
    errorMessage: sanitizedErrorLog,
  });

  return NextResponse.json({
    ok: true,
    data: {
      conversationId: savedTurn.conversationId,
      messageId: savedTurn.assistantMessageId,
      userMessage: displayUserMessage,
      content: finalAssistantText,
      citations: combinedCitations,
      attachments: attachmentSummaries,
      calledTools: agentResult.calledTools,
      provider: agentResult.provider,
      usage: {
        usedLastMinute: rateLimit.usedLastMinute + 1,
        minuteLimit: rateLimit.minuteLimit,
        usedLastDay: rateLimit.usedLastDay + 1,
        dailyLimit: rateLimit.dailyLimit,
      },
    },
  });
}
