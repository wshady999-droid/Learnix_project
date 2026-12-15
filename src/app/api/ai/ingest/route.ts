import { NextResponse } from "next/server";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { chunkDocumentText } from "@/services/ai/engine";
import {
  embedTextsForRag,
  embedTextsWithConfiguredProvider,
  formatPgVector,
} from "@/services/ai/embeddings";
import { extractStructuredDocumentContent } from "@/services/ai/file-extractor";
import { requireRole } from "@/services/db/utils";

const MAX_UPLOAD_BYTES = 15 * 1024 * 1024; // 15 MB

export async function POST(request: Request) {
  const auth = await requireRole(["teacher", "admin"]);
  if (!auth.ok) {
    return NextResponse.json({ ok: false, error: auth.error }, { status: 401 });
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Expected multipart/form-data upload." },
      { status: 400 },
    );
  }

  const courseId = String(formData.get("courseId") ?? "").trim();
  const lessonIdRaw = String(formData.get("lessonId") ?? "").trim();
  const lessonId = lessonIdRaw && lessonIdRaw !== "all" ? lessonIdRaw : null;
  const file = formData.get("file");

  if (!courseId) {
    return NextResponse.json({ ok: false, error: "Target courseId is required." }, { status: 400 });
  }

  const supabase = await createSupabaseServerClient();
  const { data: course, error: courseError } = await supabase
    .from("courses")
    .select("id, teacher_id, deleted_at")
    .eq("id", courseId)
    .maybeSingle();

  if (courseError) {
    return NextResponse.json({ ok: false, error: courseError.message }, { status: 500 });
  }
  if (
    !course ||
    course.deleted_at ||
    (auth.data.role !== "admin" && course.teacher_id !== auth.data.userId)
  ) {
    return NextResponse.json(
      { ok: false, error: "You do not have permission to add files to this course." },
      { status: 403 },
    );
  }

  if (lessonId) {
    const { data: lesson, error: lessonError } = await supabase
      .from("lessons")
      .select("id")
      .eq("id", lessonId)
      .eq("course_id", courseId)
      .maybeSingle();

    if (lessonError) {
      return NextResponse.json({ ok: false, error: lessonError.message }, { status: 500 });
    }
    if (!lesson) {
      return NextResponse.json(
        { ok: false, error: "The selected lesson does not belong to this course." },
        { status: 403 },
      );
    }
  }

  if (!(file instanceof File)) {
    return NextResponse.json(
      { ok: false, error: "A supported course document is required." },
      { status: 400 },
    );
  }

  if (file.size <= 0 || file.size > MAX_UPLOAD_BYTES) {
    return NextResponse.json(
      { ok: false, error: "File must be non-empty and under 15 MB." },
      { status: 400 },
    );
  }

  const allowedTypes = [
    "application/pdf",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "text/plain",
    "text/markdown",
    "text/csv",
  ];
  const lowerName = file.name.toLowerCase();
  if (
    !allowedTypes.includes(file.type) &&
    !lowerName.endsWith(".pdf") &&
    !lowerName.endsWith(".docx") &&
    !lowerName.endsWith(".pptx") &&
    !lowerName.endsWith(".xlsx") &&
    !lowerName.endsWith(".txt") &&
    !lowerName.endsWith(".md") &&
    !lowerName.endsWith(".csv")
  ) {
    return NextResponse.json(
      {
        ok: false,
        error: "Supported files are PDF, DOCX, PPTX, XLSX, TXT, Markdown, and CSV.",
      },
      { status: 400 },
    );
  }

  const arrayBuffer = await file.arrayBuffer();
  const extraction = await extractStructuredDocumentContent({
    fileName: file.name,
    mimeType: file.type,
    buffer: Buffer.from(arrayBuffer),
    enableOcr: true,
  });

  if (!extraction.ok) {
    return NextResponse.json({ ok: false, error: extraction.error }, { status: 422 });
  }

  const chunks = chunkDocumentText(extraction.fullAnnotatedText);

  if (chunks.length === 0) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "Could not extract readable text from this file. Ensure the document contains readable educational text.",
      },
      { status: 422 },
    );
  }

  const legacyEmbeddings = await embedTextsForRag(
    chunks.map((content) => `${file.name}\n${content}`),
  );
  const realResult = await embedTextsWithConfiguredProvider(
    chunks.map((content) => `${file.name}\n${content}`),
    "document",
  );
  const realEmbeddings =
    realResult?.embeddings.length === chunks.length ? realResult.embeddings : null;

  const rows = chunks.map((content, idx) => ({
    course_id: courseId,
    lesson_id: lessonId,
    uploaded_by: auth.data.userId,
    source_title: file.name,
    source_type: lowerName.endsWith(".pdf") ? "pdf" : "resource",
    chunk_index: idx,
    content,
    embedding: formatPgVector(legacyEmbeddings[idx]!),
  }));

  let error: { message: string } | null = null;
  if (realEmbeddings) {
    const extendedRows = rows.map((row, idx) => ({
      ...row,
      embedding_v2: formatPgVector(realEmbeddings[idx]!),
    }));
    const extendedInsert = await supabase.from("ai_document_chunks").insert(extendedRows);
    error = extendedInsert.error;
  } else {
    const legacyInsert = await supabase.from("ai_document_chunks").insert(rows);
    error = legacyInsert.error;
  }
  if (error && realEmbeddings) {
    const legacyInsert = await supabase.from("ai_document_chunks").insert(rows);
    error = legacyInsert.error;
  }
  if (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 403 });
  }

  return NextResponse.json({
    ok: true,
    data: {
      fileName: file.name,
      chunksIndexed: rows.length,
    },
  });
}
