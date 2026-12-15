import "server-only";

import { createHash } from "crypto";

import type { SupabaseClient } from "@supabase/supabase-js";

import { chunkDocumentText } from "@/services/ai/engine";
import {
  embedTextsForRag,
  embedTextsWithConfiguredProvider,
  formatPgVector,
} from "@/services/ai/embeddings";
import { extractStructuredDocumentContent } from "@/services/ai/file-extractor";
import type { Database, Json } from "@/types";

export type RagDocumentSourceType =
  | "pdf"
  | "docx"
  | "pptx"
  | "xlsx"
  | "txt"
  | "lesson"
  | "learning_resource"
  | "assignment_material"
  | "resource";

export interface IndexCourseDocumentInput {
  supabase: SupabaseClient<Database>;
  courseId: string;
  lessonId?: string | null;
  uploadedBy: string;
  sourceKey: string;
  sourceId?: string | null;
  sourceTitle: string;
  sourceType: RagDocumentSourceType;
  rawText: string;
  storageBucket?: string | null;
  storagePath?: string | null;
  mimeType?: string | null;
  metadata?: Record<string, unknown>;
  forceReindex?: boolean;
}

export interface IndexCourseDocumentResult {
  ok: boolean;
  documentId: string | null;
  chunksIndexed: number;
  deduplicated: boolean;
  contentHash: string;
  error?: string;
}

export function cleanExtractedDocumentText(rawText: string): string {
  return rawText
    .replace(/\u0000/g, "")
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{4,}/g, "\n\n\n")
    .trim();
}

export function computeContentSha256(text: string): string {
  return createHash("sha256").update(text, "utf8").digest("hex");
}

export function detectSourceTypeFromFileName(
  fileName: string,
  fallback: RagDocumentSourceType = "resource",
): RagDocumentSourceType {
  const lower = fileName.toLowerCase();
  if (lower.endsWith(".pdf")) return "pdf";
  if (lower.endsWith(".docx") || lower.endsWith(".doc")) return "docx";
  if (lower.endsWith(".pptx") || lower.endsWith(".ppt")) return "pptx";
  if (lower.endsWith(".xlsx") || lower.endsWith(".xls") || lower.endsWith(".csv")) return "xlsx";
  if (lower.endsWith(".txt") || lower.endsWith(".md")) return "txt";
  return fallback;
}

function extractChunkLocatorMetadata(chunkText: string): {
  pageNumber: number | null;
  slideNumber: number | null;
} {
  const pageMatch = chunkText.match(/\[Page\s+(\d+)\]/i);
  const slideMatch = chunkText.match(/\[Slide\s+(\d+)\]/i);
  return {
    pageNumber: pageMatch?.[1] ? Number(pageMatch[1]) : null,
    slideNumber: slideMatch?.[1] ? Number(slideMatch[1]) : null,
  };
}

/**
 * Full RAG document ingestion pipeline:
 * Clean -> SHA-256 Hash Deduplication -> Chunk -> 768-d Embeddings -> Upsert Tracking & Chunks.
 * Degrades cleanly if Migration 28 (`ai_indexed_documents` / `source_key`) has not been manually executed yet.
 */
export async function indexCourseDocumentForRag(
  input: IndexCourseDocumentInput,
): Promise<IndexCourseDocumentResult> {
  const cleanedText = cleanExtractedDocumentText(input.rawText);
  const contentHash = computeContentSha256(cleanedText);

  if (cleanedText.length < 15) {
    return {
      ok: false,
      documentId: null,
      chunksIndexed: 0,
      deduplicated: false,
      contentHash,
      error: "Document contains insufficient readable text for RAG indexing.",
    };
  }

  // 1. Check `ai_indexed_documents` for unchanged content hash so we never duplicate or reprocess
  let trackedDocId: string | null = null;
  let supportsExtendedSchema = true;

  const existingDocRes = await input.supabase
    .from("ai_indexed_documents")
    .select("id, content_hash, chunks_count, indexing_status")
    .eq("course_id", input.courseId)
    .eq("source_key", input.sourceKey)
    .maybeSingle();

  if (existingDocRes.error) {
    // Table may not exist yet before manual execution of Migration 28
    supportsExtendedSchema = false;
  } else if (
    !input.forceReindex &&
    existingDocRes.data &&
    existingDocRes.data.indexing_status === "indexed" &&
    existingDocRes.data.content_hash === contentHash &&
    existingDocRes.data.chunks_count > 0
  ) {
    return {
      ok: true,
      documentId: existingDocRes.data.id,
      chunksIndexed: existingDocRes.data.chunks_count,
      deduplicated: true,
      contentHash,
    };
  } else if (existingDocRes.data) {
    trackedDocId = existingDocRes.data.id;
  }

  // 2. Chunk cleaned text & generate 768-dim semantic embeddings
  const chunks = chunkDocumentText(cleanedText, 1100, 180);
  if (chunks.length === 0) {
    return {
      ok: false,
      documentId: trackedDocId,
      chunksIndexed: 0,
      deduplicated: false,
      contentHash,
      error: "Could not produce valid text chunks from document.",
    };
  }

  const embeddings = await embedTextsForRag(
    chunks.map((chunk) => `${input.sourceTitle}\n${chunk}`),
  );
  const realEmbeddingResult = await embedTextsWithConfiguredProvider(
    chunks.map((chunk) => `${input.sourceTitle}\n${chunk}`),
    "document",
  );
  const realEmbeddings =
    realEmbeddingResult?.embeddings.length === chunks.length
      ? realEmbeddingResult.embeddings
      : null;
  const nowIso = new Date().toISOString();

  // 3. Upsert tracking row in `ai_indexed_documents` when available
  if (supportsExtendedSchema) {
    const upsertRes = await input.supabase
      .from("ai_indexed_documents")
      .upsert(
        {
          course_id: input.courseId,
          lesson_id: input.lessonId ?? null,
          source_type: input.sourceType,
          source_id: input.sourceId ?? null,
          source_key: input.sourceKey,
          source_title: input.sourceTitle,
          storage_bucket: input.storageBucket ?? null,
          storage_path: input.storagePath ?? null,
          mime_type: input.mimeType ?? null,
          content_hash: contentHash,
          extracted_chars: cleanedText.length,
          chunks_count: chunks.length,
          indexing_status: "indexed",
          error_message: null,
          metadata: (input.metadata ?? {}) as Json,
          uploaded_by: input.uploadedBy,
          indexed_at: nowIso,
          updated_at: nowIso,
        },
        { onConflict: "course_id,source_key" },
      )
      .select("id")
      .single();

    if (!upsertRes.error && upsertRes.data) {
      trackedDocId = upsertRes.data.id;
    }

    // Remove previous chunks for this exact source_key (and matching source_title) before inserting updated chunks
    await input.supabase
      .from("ai_document_chunks")
      .delete()
      .eq("course_id", input.courseId)
      .eq("source_key", input.sourceKey);
  }

  // Also clean up any legacy chunks with identical (course_id, source_title) to prevent duplicate search hits
  await input.supabase
    .from("ai_document_chunks")
    .delete()
    .eq("course_id", input.courseId)
    .eq("source_title", input.sourceTitle);

  // 4. Insert chunks with 768-dim pgvector embeddings
  if (supportsExtendedSchema) {
    const extendedRows = chunks.map((content, idx) => {
      const loc = extractChunkLocatorMetadata(content);
      return {
        course_id: input.courseId,
        lesson_id: input.lessonId ?? null,
        document_id: trackedDocId,
        uploaded_by: input.uploadedBy,
        source_key: input.sourceKey,
        source_title: input.sourceTitle,
        source_type: input.sourceType,
        chunk_index: idx,
        content,
        embedding: formatPgVector(embeddings[idx]!),
        ...(realEmbeddings?.[idx]
          ? { embedding_v2: formatPgVector(realEmbeddings[idx]!) }
          : {}),
        metadata: {
          ...(input.metadata ?? {}),
          pageNumber: loc.pageNumber,
          slideNumber: loc.slideNumber,
          contentHash,
        } as Json,
      };
    });

    const insertExt = await input.supabase.from("ai_document_chunks").insert(extendedRows);
    if (!insertExt.error) {
      return {
        ok: true,
        documentId: trackedDocId,
        chunksIndexed: extendedRows.length,
        deduplicated: false,
        contentHash,
      };
    }
  }

  // Fallback insert using baseline Migration 14 columns + `embedding`
  const baselineRows = chunks.map((content, idx) => ({
    course_id: input.courseId,
    lesson_id: input.lessonId ?? null,
    uploaded_by: input.uploadedBy,
    source_title: input.sourceTitle,
    source_type: input.sourceType,
    chunk_index: idx,
    content,
    embedding: formatPgVector(embeddings[idx]!),
  }));

  const { error: baseErr } = await input.supabase.from("ai_document_chunks").insert(baselineRows);
  if (baseErr) {
    if (supportsExtendedSchema && trackedDocId) {
      await input.supabase
        .from("ai_indexed_documents")
        .update({
          indexing_status: "failed",
          error_message: baseErr.message,
          updated_at: nowIso,
        })
        .eq("id", trackedDocId);
    }
    return {
      ok: false,
      documentId: trackedDocId,
      chunksIndexed: 0,
      deduplicated: false,
      contentHash,
      error: baseErr.message,
    };
  }

  return {
    ok: true,
    documentId: trackedDocId,
    chunksIndexed: baselineRows.length,
    deduplicated: false,
    contentHash,
  };
}

/**
 * Removes indexed chunks and document metadata whenever a lesson, learning resource,
 * assignment material, or uploaded file is deleted or replaced.
 */
export async function removeIndexedCourseDocument(params: {
  supabase: SupabaseClient<Database>;
  courseId: string;
  sourceKey?: string;
  sourceTitle?: string;
  lessonId?: string;
}): Promise<void> {
  if (params.sourceKey) {
    await params.supabase
      .from("ai_document_chunks")
      .delete()
      .eq("course_id", params.courseId)
      .eq("source_key", params.sourceKey)
      .then(
        () => undefined,
        () => undefined,
      );

    await params.supabase
      .from("ai_indexed_documents")
      .delete()
      .eq("course_id", params.courseId)
      .eq("source_key", params.sourceKey)
      .then(
        () => undefined,
        () => undefined,
      );
  }

  if (params.lessonId) {
    await params.supabase
      .from("ai_document_chunks")
      .delete()
      .eq("course_id", params.courseId)
      .eq("lesson_id", params.lessonId)
      .then(
        () => undefined,
        () => undefined,
      );

    await params.supabase
      .from("ai_indexed_documents")
      .delete()
      .eq("course_id", params.courseId)
      .eq("lesson_id", params.lessonId)
      .then(
        () => undefined,
        () => undefined,
      );
  }

  if (params.sourceTitle) {
    await params.supabase
      .from("ai_document_chunks")
      .delete()
      .eq("course_id", params.courseId)
      .eq("source_title", params.sourceTitle)
      .then(
        () => undefined,
        () => undefined,
      );
  }
}

/**
 * Downloads a supported file from Supabase Storage, extracts structured text,
 * and indexes it into `ai_document_chunks` + `ai_indexed_documents`.
 */
export async function extractAndIndexStorageMaterial(params: {
  supabase: SupabaseClient<Database>;
  courseId: string;
  lessonId?: string | null;
  uploadedBy: string;
  sourceKey: string;
  sourceId?: string | null;
  sourceTitle: string;
  storageBuckets: string[];
  storagePath: string;
  fileName: string;
  mimeType?: string | null;
  extraNotesText?: string | null;
}): Promise<IndexCourseDocumentResult | null> {
  const lower = (params.fileName || params.storagePath).toLowerCase();
  const isTextExtractable =
    lower.endsWith(".pdf") ||
    lower.endsWith(".docx") ||
    lower.endsWith(".pptx") ||
    lower.endsWith(".xlsx") ||
    lower.endsWith(".txt") ||
    lower.endsWith(".md") ||
    lower.endsWith(".csv") ||
    (params.mimeType ?? "").includes("pdf") ||
    (params.mimeType ?? "").includes("wordprocessingml") ||
    (params.mimeType ?? "").includes("presentationml") ||
    (params.mimeType ?? "").includes("spreadsheetml") ||
    (params.mimeType ?? "").startsWith("text/");

  let combinedText = params.extraNotesText?.trim() ? `${params.extraNotesText.trim()}\n\n` : "";

  if (isTextExtractable && params.storagePath) {
    for (const bucket of params.storageBuckets) {
      const { data, error } = await params.supabase.storage
        .from(bucket)
        .download(params.storagePath);
      if (!error && data) {
        const buffer = Buffer.from(await data.arrayBuffer());
        const extracted = await extractStructuredDocumentContent({
          fileName: params.fileName || params.storagePath.split("/").pop() || "document.txt",
          mimeType: params.mimeType ?? undefined,
          buffer,
          enableOcr: false,
        });
        if (extracted.ok) {
          combinedText += extracted.fullAnnotatedText;
        }
        break;
      }
    }
  }

  if (combinedText.trim().length < 20) {
    return null;
  }

  return indexCourseDocumentForRag({
    supabase: params.supabase,
    courseId: params.courseId,
    lessonId: params.lessonId ?? null,
    uploadedBy: params.uploadedBy,
    sourceKey: params.sourceKey,
    sourceId: params.sourceId ?? null,
    sourceTitle: params.sourceTitle,
    sourceType: detectSourceTypeFromFileName(
      params.fileName || params.storagePath,
      params.lessonId ? "lesson" : "learning_resource",
    ),
    rawText: combinedText,
    storageBucket: params.storageBuckets[0] ?? null,
    storagePath: params.storagePath,
    mimeType: params.mimeType ?? null,
  });
}

/**
 * Incrementally indexes any un-indexed lessons, learning resources, or assignment materials
 * across the teacher's authorized courses (bounded per call so already-indexed files are never reprocessed).
 */
export async function syncUnindexedTeacherMaterials(params: {
  supabase: SupabaseClient<Database>;
  teacherId: string;
  courseIds: string[];
  maxFilesPerSync?: number;
}): Promise<number> {
  if (params.courseIds.length === 0) return 0;
  const maxBudget = params.maxFilesPerSync ?? 4;

  const [existingChunksRes, lessonsRes, resourcesRes, assignmentMatsRes] = await Promise.all([
    params.supabase
      .from("ai_document_chunks")
      .select("id, course_id, source_title, lesson_id, embedding, content")
      .in("course_id", params.courseIds)
      .limit(600),
    params.supabase
      .from("lessons")
      .select("id, course_id, title, summary, content_markdown, attachment_storage_path")
      .in("course_id", params.courseIds),
    params.supabase
      .from("learning_resources")
      .select("id, course_id, lesson_id, title, storage_bucket, storage_path, file_name, mime_type")
      .in("course_id", params.courseIds),
    params.supabase
      .from("assignment_materials")
      .select("id, course_id, storage_bucket, storage_path, file_name, mime_type")
      .in("course_id", params.courseIds),
  ]);

  const existingChunks = existingChunksRes.data ?? [];

  // Backfill missing embeddings on existing chunks (up to 40 chunks per sync) so pgvector works on older uploads
  const chunksMissingEmbeddings = existingChunks.filter((c) => !c.embedding).slice(0, 40);
  if (chunksMissingEmbeddings.length > 0) {
    const vecs = await embedTextsForRag(
      chunksMissingEmbeddings.map((c) => `${c.source_title}\n${c.content}`),
    );
    await Promise.all(
      chunksMissingEmbeddings.map((chunk, idx) =>
        params.supabase
          .from("ai_document_chunks")
          .update({ embedding: formatPgVector(vecs[idx]!) })
          .eq("id", chunk.id),
      ),
    );
  }

  const indexedTitlesByCourse = new Set(
    existingChunks.map((c) => `${c.course_id}::${c.source_title}`),
  );
  const indexedLessons = new Set(
    existingChunks.filter((c) => c.lesson_id).map((c) => `${c.course_id}::${c.lesson_id}`),
  );

  let indexedNow = 0;

  // 1. Index lessons with written content or attached text/PDF/Office documents
  for (const lesson of lessonsRes.data ?? []) {
    if (indexedNow >= maxBudget) break;
    const lessonKey = `${lesson.course_id}::${lesson.id}`;
    const titleKey = `${lesson.course_id}::Lesson: ${lesson.title}`;
    if (indexedLessons.has(lessonKey) || indexedTitlesByCourse.has(titleKey)) continue;

    const notesText = [lesson.title, lesson.summary, lesson.content_markdown]
      .filter(Boolean)
      .join("\n\n")
      .trim();

    if (lesson.attachment_storage_path) {
      const res = await extractAndIndexStorageMaterial({
        supabase: params.supabase,
        courseId: lesson.course_id,
        lessonId: lesson.id,
        uploadedBy: params.teacherId,
        sourceKey: `lesson:${lesson.id}`,
        sourceId: lesson.id,
        sourceTitle: `Lesson: ${lesson.title}`,
        storageBuckets: ["course-materials", "course-pdfs", "course-presentations"],
        storagePath: lesson.attachment_storage_path,
        fileName: lesson.attachment_storage_path.split("/").pop() || `${lesson.title}.pdf`,
        extraNotesText: notesText || null,
      });
      if (res?.ok) indexedNow += 1;
    } else if (notesText.length >= 40) {
      const res = await indexCourseDocumentForRag({
        supabase: params.supabase,
        courseId: lesson.course_id,
        lessonId: lesson.id,
        uploadedBy: params.teacherId,
        sourceKey: `lesson:${lesson.id}`,
        sourceId: lesson.id,
        sourceTitle: `Lesson: ${lesson.title}`,
        sourceType: "lesson",
        rawText: notesText,
      });
      if (res.ok) indexedNow += 1;
    }
  }

  // 2. Index learning resources (PDF, DOCX, PPTX, TXT)
  for (const resource of resourcesRes.data ?? []) {
    if (indexedNow >= maxBudget) break;
    if (!resource.storage_path) continue;
    const displayTitle = resource.file_name?.trim() || resource.title;
    if (indexedTitlesByCourse.has(`${resource.course_id}::${displayTitle}`)) continue;

    const res = await extractAndIndexStorageMaterial({
      supabase: params.supabase,
      courseId: resource.course_id,
      lessonId: resource.lesson_id ?? null,
      uploadedBy: params.teacherId,
      sourceKey: `resource:${resource.id}`,
      sourceId: resource.id,
      sourceTitle: displayTitle,
      storageBuckets: Array.from(
        new Set([
          resource.storage_bucket || "course-materials",
          "course-materials",
          "course-pdfs",
          "course-presentations",
        ]),
      ),
      storagePath: resource.storage_path,
      fileName: displayTitle,
      mimeType: resource.mime_type,
    });
    if (res?.ok) indexedNow += 1;
  }

  // 3. Index assignment materials (PDF, DOCX, PPTX, TXT)
  for (const mat of assignmentMatsRes.data ?? []) {
    if (indexedNow >= maxBudget) break;
    if (!mat.storage_path) continue;
    const displayTitle = `Assignment Material: ${mat.file_name}`;
    if (indexedTitlesByCourse.has(`${mat.course_id}::${displayTitle}`)) continue;

    const res = await extractAndIndexStorageMaterial({
      supabase: params.supabase,
      courseId: mat.course_id,
      uploadedBy: params.teacherId,
      sourceKey: `assignment_material:${mat.id}`,
      sourceId: mat.id,
      sourceTitle: displayTitle,
      storageBuckets: [mat.storage_bucket || "assignment-attachments"],
      storagePath: mat.storage_path,
      fileName: mat.file_name,
      mimeType: mat.mime_type,
    });
    if (res?.ok) indexedNow += 1;
  }

  return indexedNow;
}
