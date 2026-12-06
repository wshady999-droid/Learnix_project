import "server-only";

import zlib from "node:zlib";
import { PDFParse } from "pdf-parse-fork";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type SupportedExamFileKind = "pdf" | "docx" | "pptx" | "txt" | "xlsx";

export type ExtractionErrorCode =
  | "EMPTY_DOCUMENT"
  | "UNSUPPORTED_FILE_TYPE"
  | "CORRUPTED_OR_UNREADABLE"
  | "SCANNED_PDF_NO_TEXT"
  | "EXTRACTION_FAILED";

export interface ExtractedDocumentUnit {
  unitIndex: number;
  unitType: "page" | "slide" | "section";
  unitNumber: number | null;
  heading: string | null;
  locatorLabel: string;
  text: string;
  wordCount: number;
}

export interface ExtractedDocumentSuccess {
  ok: true;
  fileName: string;
  kind: SupportedExamFileKind;
  totalUnits: number;
  hasGenuinePageNumbers: boolean;
  hasGenuineSlideNumbers: boolean;
  validUnitNumbers: number[];
  usedOcr: boolean;
  totalWords: number;
  totalChars: number;
  units: ExtractedDocumentUnit[];
  fullAnnotatedText: string;
}

export interface ExtractedDocumentFailure {
  ok: false;
  fileName: string;
  errorCode: ExtractionErrorCode;
  error: string;
}

export type ExtractedDocumentResult =
  | ExtractedDocumentSuccess
  | ExtractedDocumentFailure;

export interface ContextPreservingChunk {
  chunkIndex: number;
  fileName: string;
  kind: SupportedExamFileKind;
  locatorLabel: string;
  unitNumbers: number[];
  headings: string[];
  contextHeader: string;
  content: string;
  wordCount: number;
}

export interface ExamGenerationBatchPlan {
  batchIndex: number;
  totalBatches: number;
  questionCount: number;
  coverageSummary: string;
  formattedContextBlock: string;
  chunks: ContextPreservingChunk[];
}

const GROQ_CHAT_COMPLETIONS_URL = "https://api.groq.com/openai/v1/chat/completions";
const GROQ_VISION_MODELS = [
  "meta-llama/llama-4-scout-17b-16e-instruct",
  "meta-llama/llama-4-maverick-17b-128e-instruct",
] as const;

const UNSUPPORTED_EXTENSIONS = new Set([
  "mp4",
  "webm",
  "mov",
  "avi",
  "mkv",
  "m4v",
  "mp3",
  "wav",
  "ogg",
  "m4a",
  "aac",
  "png",
  "jpg",
  "jpeg",
  "webp",
  "gif",
  "avif",
  "svg",
  "bmp",
  "zip",
  "rar",
  "7z",
  "tar",
  "gz",
  "exe",
  "dll",
  "bin",
  "iso",
  "apk",
]);

const LEGACY_BINARY_OFFICE_EXTENSIONS = new Set(["doc", "ppt", "xls"]);

/**
 * Counts meaningful lexical words (Latin, Arabic, Cyrillic, CJK, digits) in extracted text.
 */
export function countMeaningfulWords(text: string): number {
  const matches = text.match(/[\p{L}\p{N}]{2,}/gu);
  return matches ? matches.length : 0;
}

function hasOle2MagicBytes(buffer: Buffer): boolean {
  return (
    buffer.byteLength >= 8 &&
    buffer[0] === 0xd0 &&
    buffer[1] === 0xcf &&
    buffer[2] === 0x11 &&
    buffer[3] === 0xe0
  );
}

function hasZipMagicBytes(buffer: Buffer): boolean {
  return (
    buffer.byteLength >= 4 &&
    buffer[0] === 0x50 &&
    buffer[1] === 0x4b &&
    (buffer[2] === 0x03 || buffer[2] === 0x05 || buffer[2] === 0x07)
  );
}

function hasPdfSignature(buffer: Buffer): boolean {
  const head = buffer.subarray(0, Math.min(buffer.byteLength, 1024)).toString("latin1");
  return head.includes("%PDF-");
}

/**
 * Validates whether a file extension / MIME / binary header is a supported document format.
 */
export function detectSupportedDocumentKind(params: {
  fileName: string;
  mimeType?: string | null;
  buffer?: Buffer;
}):
  | { ok: true; kind: SupportedExamFileKind }
  | { ok: false; errorCode: ExtractionErrorCode; error: string } {
  const trimmedName = params.fileName.trim();
  const ext = trimmedName.includes(".")
    ? (trimmedName.split(".").pop() ?? "").toLowerCase()
    : "";
  const mime = (params.mimeType ?? "").toLowerCase().trim();

  if (params.buffer && hasOle2MagicBytes(params.buffer)) {
    return {
      ok: false,
      errorCode: "UNSUPPORTED_FILE_TYPE",
      error: `Legacy binary Office format (${ext ? `.${ext}` : "DOC/PPT"}) is not supported. Please convert "${params.fileName}" to .docx, .pptx, or .pdf and try again.`,
    };
  }

  if (LEGACY_BINARY_OFFICE_EXTENSIONS.has(ext)) {
    return {
      ok: false,
      errorCode: "UNSUPPORTED_FILE_TYPE",
      error: `Legacy .${ext} files are not supported. Please save "${params.fileName}" as .${ext}x or .pdf and re-upload.`,
    };
  }

  if (UNSUPPORTED_EXTENSIONS.has(ext)) {
    return {
      ok: false,
      errorCode: "UNSUPPORTED_FILE_TYPE",
      error: `Unsupported file type (.${ext}) for "${params.fileName}". Supported formats are PDF, DOCX, PPTX, and TXT.`,
    };
  }

  if (
    mime.startsWith("video/") ||
    mime.startsWith("audio/") ||
    mime.startsWith("image/") ||
    mime === "application/zip" ||
    mime === "application/x-zip-compressed"
  ) {
    // Allow .docx / .pptx / .xlsx even if browser uploaded with generic zip mime
    if (ext !== "docx" && ext !== "pptx" && ext !== "xlsx") {
      return {
        ok: false,
        errorCode: "UNSUPPORTED_FILE_TYPE",
        error: `Unsupported file format (${mime}) for "${params.fileName}". Please select a PDF, DOCX, PPTX, or TXT document.`,
      };
    }
  }

  if (ext === "pdf" || mime === "application/pdf") {
    return { ok: true, kind: "pdf" };
  }
  if (
    ext === "docx" ||
    mime === "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  ) {
    return { ok: true, kind: "docx" };
  }
  if (
    ext === "pptx" ||
    mime === "application/vnd.openxmlformats-officedocument.presentationml.presentation"
  ) {
    return { ok: true, kind: "pptx" };
  }
  if (
    ext === "xlsx" ||
    mime === "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  ) {
    return { ok: true, kind: "xlsx" };
  }
  if (
    ext === "txt" ||
    ext === "md" ||
    ext === "markdown" ||
    ext === "csv" ||
    mime.startsWith("text/")
  ) {
    return { ok: true, kind: "txt" };
  }

  // Sniff magic bytes if extension is missing
  if (params.buffer && hasPdfSignature(params.buffer)) {
    return { ok: true, kind: "pdf" };
  }

  return {
    ok: false,
    errorCode: "UNSUPPORTED_FILE_TYPE",
    error: `Unsupported file type for "${params.fileName}". Supported formats for AI exam generation are PDF, DOCX, PPTX, and TXT.`,
  };
}

function decodeXmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, dec) => {
      const code = Number(dec);
      return Number.isFinite(code) && code > 0 ? String.fromCodePoint(code) : " ";
    })
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) && code > 0 ? String.fromCodePoint(code) : " ";
    });
}

function normalizeExtractedTextBlock(raw: string): string {
  return raw
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .replace(/\u0000/g, " ")
    .replace(/[\u0001-\u0008\u000B\u000C\u000E-\u001F]/g, " ")
    .replace(/[ \t]+/g, " ")
    .replace(/\n[ \t]+/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/**
 * Extracts a concise, clean heading from the top of a page/slide/section if one exists.
 */
function detectSectionHeading(text: string): string | null {
  const lines = text
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  for (let i = 0; i < Math.min(lines.length, 4); i++) {
    const line = lines[i]!;
    // Skip pure page numbers or running dates
    if (/^(?:page\s*)?\d+(?:\s*(?:of|\/)\s*\d+)?$/i.test(line)) continue;
    if (/^\d{1,4}[-/]\d{1,2}[-/]\d{1,4}$/.test(line)) continue;

    const cleaned = line
      .replace(/^#{1,6}\s+/, "")
      .replace(/^(?:slide|page)\s+\d+\s*[:\-–—]?\s*/i, "")
      .replace(/\s+/g, " ")
      .trim();

    if (
      cleaned.length >= 4 &&
      cleaned.length <= 90 &&
      /[\p{L}]{3,}/u.test(cleaned) &&
      !/[.؟?!]{2,}$/.test(cleaned)
    ) {
      // Avoid picking long prose sentences that end with a period unless numbered heading
      const words = cleaned.split(/\s+/);
      const isSentenceEndingPeriod = cleaned.endsWith(".") && !/^\d+(\.\d+)*\.?\s+/.test(cleaned);
      if (words.length <= 12 && !isSentenceEndingPeriod) {
        return cleaned;
      }
    }
  }
  return null;
}

/**
 * Reads XML entries from a ZIP container (DOCX, PPTX, XLSX).
 */
function readZipXmlEntries(
  buffer: Buffer,
  filterEntry: (entryName: string) => boolean,
): Map<string, string> {
  const out = new Map<string, string>();

  let eocdOffset = -1;
  const minEocdSearch = Math.max(0, buffer.length - 65557);
  for (let i = buffer.length - 22; i >= minEocdSearch; i--) {
    if (buffer.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }

  if (eocdOffset !== -1) {
    const cdEntriesCount = buffer.readUInt16LE(eocdOffset + 10);
    const cdOffset = buffer.readUInt32LE(eocdOffset + 16);
    let ptr = cdOffset;

    for (let idx = 0; idx < cdEntriesCount && ptr + 46 <= buffer.length; idx++) {
      if (buffer.readUInt32LE(ptr) !== 0x02014b50) break;

      const compressionMethod = buffer.readUInt16LE(ptr + 10);
      const compressedSize = buffer.readUInt32LE(ptr + 20);
      const fileNameLen = buffer.readUInt16LE(ptr + 28);
      const extraLen = buffer.readUInt16LE(ptr + 30);
      const commentLen = buffer.readUInt16LE(ptr + 32);
      const localHeaderOffset = buffer.readUInt32LE(ptr + 42);

      const entryName = buffer
        .subarray(ptr + 46, ptr + 46 + fileNameLen)
        .toString("utf8");

      ptr += 46 + fileNameLen + extraLen + commentLen;

      if (!filterEntry(entryName)) continue;
      if (localHeaderOffset + 30 > buffer.length) continue;
      if (buffer.readUInt32LE(localHeaderOffset) !== 0x04034b50) continue;

      const localNameLen = buffer.readUInt16LE(localHeaderOffset + 26);
      const localExtraLen = buffer.readUInt16LE(localHeaderOffset + 28);
      const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
      const dataEnd = dataStart + compressedSize;
      if (dataEnd > buffer.length) continue;

      try {
        const slice = buffer.subarray(dataStart, dataEnd);
        const xml =
          compressionMethod === 0
            ? slice.toString("utf8")
            : compressionMethod === 8
              ? zlib.inflateRawSync(slice).toString("utf8")
              : "";
        if (xml) out.set(entryName, xml);
      } catch {
        // Skip corrupt entry
      }
    }
  } else {
    let offset = 0;
    while (offset + 30 <= buffer.length) {
      if (buffer.readUInt32LE(offset) !== 0x04034b50) break;
      const flags = buffer.readUInt16LE(offset + 6);
      const compressionMethod = buffer.readUInt16LE(offset + 8);
      const compressedSize = buffer.readUInt32LE(offset + 18);
      const fileNameLen = buffer.readUInt16LE(offset + 26);
      const extraLen = buffer.readUInt16LE(offset + 28);
      const entryName = buffer
        .subarray(offset + 30, offset + 30 + fileNameLen)
        .toString("utf8");
      const dataStart = offset + 30 + fileNameLen + extraLen;
      if ((flags & 0x08) !== 0 || compressedSize === 0) break;
      const dataEnd = dataStart + compressedSize;
      if (dataEnd > buffer.length) break;

      if (filterEntry(entryName)) {
        try {
          const slice = buffer.subarray(dataStart, dataEnd);
          const xml =
            compressionMethod === 0
              ? slice.toString("utf8")
              : compressionMethod === 8
                ? zlib.inflateRawSync(slice).toString("utf8")
                : "";
          if (xml) out.set(entryName, xml);
        } catch {
          // Ignore corrupt entry
        }
      }
      offset = dataEnd;
    }
  }

  return out;
}

/**
 * Extracts structured sections from a DOCX file using Heading styles and paragraph blocks.
 * Never fabricates page numbers.
 */
function extractStructuredDocx(
  fileName: string,
  buffer: Buffer,
): ExtractedDocumentResult {
  if (!hasZipMagicBytes(buffer)) {
    return {
      ok: false,
      fileName,
      errorCode: "CORRUPTED_OR_UNREADABLE",
      error: `Failed to read "${fileName}": the file is not a valid .docx archive.`,
    };
  }

  const entries = readZipXmlEntries(
    buffer,
    (name) =>
      name === "word/document.xml" ||
      (name.startsWith("word/header") && name.endsWith(".xml")) ||
      (name.startsWith("word/footer") && name.endsWith(".xml")),
  );

  const docXml = entries.get("word/document.xml");
  if (!docXml) {
    return {
      ok: false,
      fileName,
      errorCode: "CORRUPTED_OR_UNREADABLE",
      error: `Could not find main document body inside "${fileName}".`,
    };
  }

  const paragraphs: Array<{ text: string; isHeading: boolean }> = [];
  const pRegex = /<w:p\b[^>]*>([\s\S]*?)<\/w:p>/g;
  let m: RegExpExecArray | null = pRegex.exec(docXml);

  while (m !== null) {
    const pInner = m[1] ?? "";
    const styleMatch = pInner.match(/<w:pStyle\b[^>]*w:val="([^"]+)"/i);
    const styleVal = (styleMatch?.[1] ?? "").toLowerCase();
    const hasOutline = /<w:outlineLvl\b/i.test(pInner);
    const isHeadingStyle =
      hasOutline ||
      styleVal.startsWith("heading") ||
      styleVal === "title" ||
      styleVal === "subtitle" ||
      styleVal.includes("titre") ||
      styleVal.includes("عنوان");

    const textWithBreaks = pInner
      .replace(/<w:tab\b[^/>]*\/>/g, "\t")
      .replace(/<w:(?:br|cr)\b[^/>]*\/>/g, "\n");
    const textRuns: string[] = [];
    const tRegex = /<w:t\b[^>]*>([\s\S]*?)<\/w:t>/g;
    let tm: RegExpExecArray | null = tRegex.exec(textWithBreaks);
    while (tm !== null) {
      textRuns.push(decodeXmlEntities(tm[1] ?? ""));
      tm = tRegex.exec(textWithBreaks);
    }

    const cleanPara = normalizeExtractedTextBlock(textRuns.join(""));
    if (cleanPara) {
      const looksLikeStandaloneHeading =
        isHeadingStyle ||
        (cleanPara.length >= 4 &&
          cleanPara.length <= 80 &&
          /^(?:chapter|section|unit|part|module|topic|\d+(?:\.\d+)*[.)]?)\s+\S+/i.test(cleanPara) &&
          !cleanPara.endsWith("."));

      paragraphs.push({
        text: cleanPara,
        isHeading: looksLikeStandaloneHeading,
      });
    }
    m = pRegex.exec(docXml);
  }

  // Fallback if paragraphs used custom XML structures
  if (paragraphs.length === 0) {
    const rawFallback = normalizeExtractedTextBlock(
      decodeXmlEntities(
        docXml
          .replace(/<\/w:p>/g, "\n")
          .replace(/<\/w:tr>/g, "\n")
          .replace(/<w:tab\/>/g, "\t")
          .replace(/<[^>]+>/g, " "),
      ),
    );
    if (rawFallback) {
      paragraphs.push({ text: rawFallback, isHeading: false });
    }
  }

  if (paragraphs.length === 0) {
    return {
      ok: false,
      fileName,
      errorCode: "EMPTY_DOCUMENT",
      error: `The Word document "${fileName}" contains no readable text.`,
    };
  }

  // Group paragraphs by detected headings (or ~2400-char logical sections)
  const rawSections: Array<{ heading: string | null; lines: string[] }> = [];
  let currentHeading: string | null = null;
  let currentLines: string[] = [];
  let currentLen = 0;

  for (const para of paragraphs) {
    if (para.isHeading) {
      if (currentLines.length > 0) {
        rawSections.push({ heading: currentHeading, lines: currentLines });
        currentLines = [];
        currentLen = 0;
      }
      currentHeading = para.text;
      currentLines.push(para.text);
      currentLen += para.text.length;
    } else {
      if (currentLen + para.text.length > 2600 && currentLines.length > 0) {
        rawSections.push({ heading: currentHeading, lines: currentLines });
        currentLines = [];
        currentLen = 0;
      }
      currentLines.push(para.text);
      currentLen += para.text.length;
    }
  }
  if (currentLines.length > 0) {
    rawSections.push({ heading: currentHeading, lines: currentLines });
  }

  const units: ExtractedDocumentUnit[] = rawSections
    .map((sec, idx) => {
      const text = sec.lines.join("\n\n").trim();
      const heading = sec.heading ?? detectSectionHeading(text);
      const locatorLabel = heading
        ? `${heading} section`
        : rawSections.length > 1
          ? `Section ${idx + 1}`
          : fileName;
      return {
        unitIndex: idx + 1,
        unitType: "section" as const,
        unitNumber: null,
        heading,
        locatorLabel,
        text,
        wordCount: countMeaningfulWords(text),
      };
    })
    .filter((u) => u.wordCount > 0 || u.text.length > 0);

  const totalWords = units.reduce((sum, u) => sum + u.wordCount, 0);
  if (units.length === 0 || totalWords === 0) {
    return {
      ok: false,
      fileName,
      errorCode: "EMPTY_DOCUMENT",
      error: `The Word document "${fileName}" contains no readable text content.`,
    };
  }

  const fullAnnotatedText = units
    .map((u) => `[Source: ${fileName} | ${u.locatorLabel}]\n${u.text}`)
    .join("\n\n");

  return {
    ok: true,
    fileName,
    kind: "docx",
    totalUnits: units.length,
    hasGenuinePageNumbers: false,
    hasGenuineSlideNumbers: false,
    validUnitNumbers: [],
    usedOcr: false,
    totalWords,
    totalChars: fullAnnotatedText.length,
    units,
    fullAnnotatedText,
  };
}

/**
 * Extracts structured slides (plus speaker notes) from a PPTX presentation in exact slide order.
 */
function extractStructuredPptx(
  fileName: string,
  buffer: Buffer,
): ExtractedDocumentResult {
  if (!hasZipMagicBytes(buffer)) {
    return {
      ok: false,
      fileName,
      errorCode: "CORRUPTED_OR_UNREADABLE",
      error: `Failed to read "${fileName}": the file is not a valid .pptx presentation archive.`,
    };
  }

  const entries = readZipXmlEntries(
    buffer,
    (name) =>
      (/^ppt\/slides\/slide\d+\.xml$/i.test(name) ||
        /^ppt\/notesSlides\/notesSlide\d+\.xml$/i.test(name)),
  );

  const slideNumbers = Array.from(entries.keys())
    .map((name) => {
      const m = name.match(/^ppt\/slides\/slide(\d+)\.xml$/i);
      return m ? Number(m[1]) : null;
    })
    .filter((n): n is number => n !== null && Number.isFinite(n))
    .sort((a, b) => a - b);

  if (slideNumbers.length === 0) {
    return {
      ok: false,
      fileName,
      errorCode: "EMPTY_DOCUMENT",
      error: `The presentation "${fileName}" contains no slides.`,
    };
  }

  const extractDrawingText = (xml: string): { title: string | null; body: string } => {
    let detectedTitle: string | null = null;
    const spRegex = /<p:sp\b[\s\S]*?<\/p:sp>/g;
    let spMatch: RegExpExecArray | null = spRegex.exec(xml);
    const shapeTexts: string[] = [];

    while (spMatch !== null) {
      const spXml = spMatch[0];
      const isTitleShape = /<p:ph\b[^>]*type="(?:title|ctrTitle)"/i.test(spXml);
      const pBlocks = spXml.split(/<\/a:p>/g);
      const paraLines: string[] = [];

      for (const pb of pBlocks) {
        const runs: string[] = [];
        const tRegex = /<a:t\b[^>]*>([\s\S]*?)<\/a:t>/g;
        let tm: RegExpExecArray | null = tRegex.exec(pb);
        while (tm !== null) {
          runs.push(decodeXmlEntities(tm[1] ?? ""));
          tm = tRegex.exec(pb);
        }
        const line = normalizeExtractedTextBlock(runs.join(""));
        if (line) paraLines.push(line);
      }

      const combinedShape = paraLines.join("\n").trim();
      if (combinedShape) {
        if (isTitleShape && !detectedTitle) {
          detectedTitle = combinedShape.split("\n")[0]?.slice(0, 90).trim() || null;
        }
        shapeTexts.push(combinedShape);
      }
      spMatch = spRegex.exec(xml);
    }

    // Also capture table text (<a:tbl>) on slides if present
    const tblRegex = /<a:tbl\b[\s\S]*?<\/a:tbl>/g;
    let tblMatch: RegExpExecArray | null = tblRegex.exec(xml);
    while (tblMatch !== null) {
      const rows = tblMatch[0].split(/<\/a:tr>/g);
      const rowStrings: string[] = [];
      for (const row of rows) {
        const cells: string[] = [];
        const tcRegex = /<a:tc\b[\s\S]*?<\/a:tc>/g;
        let tcMatch: RegExpExecArray | null = tcRegex.exec(row);
        while (tcMatch !== null) {
          const cellText = normalizeExtractedTextBlock(
            decodeXmlEntities(tcMatch[0].replace(/<[^>]+>/g, " ")),
          );
          if (cellText) cells.push(cellText);
          tcMatch = tcRegex.exec(row);
        }
        if (cells.length > 0) rowStrings.push(cells.join(" | "));
      }
      if (rowStrings.length > 0) shapeTexts.push(rowStrings.join("\n"));
      tblMatch = tblRegex.exec(xml);
    }

    const body = shapeTexts.join("\n").trim();
    return {
      title: detectedTitle ?? detectSectionHeading(body),
      body,
    };
  };

  const units: ExtractedDocumentUnit[] = [];
  for (const slideNum of slideNumbers) {
    const slideXml = entries.get(`ppt/slides/slide${slideNum}.xml`) ?? "";
    const notesXml = entries.get(`ppt/notesSlides/notesSlide${slideNum}.xml`) ?? "";
    const parsedSlide = extractDrawingText(slideXml);
    const notesText = notesXml
      ? normalizeExtractedTextBlock(
          decodeXmlEntities(
            notesXml
              .replace(/<\/a:p>/g, "\n")
              .replace(/<[^>]+>/g, " "),
          ),
        ).replace(/^\d+$/, "")
      : "";

    const combinedText = [
      parsedSlide.body,
      notesText && countMeaningfulWords(notesText) >= 3 ? `Speaker Notes: ${notesText}` : "",
    ]
      .filter(Boolean)
      .join("\n\n")
      .trim();

    if (!combinedText) continue;

    const heading = parsedSlide.title;
    const locatorLabel = heading ? `Slide ${slideNum} – ${heading}` : `Slide ${slideNum}`;

    units.push({
      unitIndex: units.length + 1,
      unitType: "slide",
      unitNumber: slideNum,
      heading,
      locatorLabel,
      text: combinedText,
      wordCount: countMeaningfulWords(combinedText),
    });
  }

  const totalWords = units.reduce((sum, u) => sum + u.wordCount, 0);
  if (units.length === 0 || totalWords === 0) {
    return {
      ok: false,
      fileName,
      errorCode: "EMPTY_DOCUMENT",
      error: `The PowerPoint presentation "${fileName}" contains no readable slide text.`,
    };
  }

  const fullAnnotatedText = units
    .map((u) => `[Source: ${fileName} | ${u.locatorLabel}]\n${u.text}`)
    .join("\n\n");

  return {
    ok: true,
    fileName,
    kind: "pptx",
    totalUnits: slideNumbers.length,
    hasGenuinePageNumbers: false,
    hasGenuineSlideNumbers: true,
    validUnitNumbers: units
      .map((u) => u.unitNumber)
      .filter((n): n is number => n !== null),
    usedOcr: false,
    totalWords,
    totalChars: fullAnnotatedText.length,
    units,
    fullAnnotatedText,
  };
}

/**
 * Extracts structured sheets from XLSX files.
 */
function extractStructuredXlsx(
  fileName: string,
  buffer: Buffer,
): ExtractedDocumentResult {
  if (!hasZipMagicBytes(buffer)) {
    return {
      ok: false,
      fileName,
      errorCode: "CORRUPTED_OR_UNREADABLE",
      error: `Failed to read "${fileName}": invalid .xlsx file.`,
    };
  }

  const entries = readZipXmlEntries(
    buffer,
    (name) =>
      name === "xl/sharedStrings.xml" ||
      (name.startsWith("xl/worksheets/sheet") && name.endsWith(".xml")),
  );

  const sharedStrings: string[] = [];
  const sharedXml = entries.get("xl/sharedStrings.xml");
  if (sharedXml) {
    const siRegex = /<si\b[^>]*>([\s\S]*?)<\/si>/g;
    let m: RegExpExecArray | null = siRegex.exec(sharedXml);
    while (m !== null) {
      const cellStr = normalizeExtractedTextBlock(
        decodeXmlEntities((m[1] ?? "").replace(/<[^>]+>/g, " ")),
      );
      sharedStrings.push(cellStr);
      m = siRegex.exec(sharedXml);
    }
  }

  const sheetNames = Array.from(entries.keys())
    .filter((k) => k.startsWith("xl/worksheets/sheet"))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

  const units: ExtractedDocumentUnit[] = [];
  for (let sIdx = 0; sIdx < sheetNames.length; sIdx++) {
    const xml = entries.get(sheetNames[sIdx]!) ?? "";
    const rowLines: string[] = [];
    const rowRegex = /<row\b[^>]*>([\s\S]*?)<\/row>/g;
    let rm: RegExpExecArray | null = rowRegex.exec(xml);
    while (rm !== null) {
      const cells: string[] = [];
      const cRegex = /<c\b([^>]*)>([\s\S]*?)<\/c>/g;
      let cm: RegExpExecArray | null = cRegex.exec(rm[1] ?? "");
      while (cm !== null) {
        const attrs = cm[1] ?? "";
        const inner = cm[2] ?? "";
        const isShared = /\bt="s"/.test(attrs);
        const vMatch = inner.match(/<v>([\s\S]*?)<\/v>/);
        const inlineMatch = inner.match(/<is>([\s\S]*?)<\/is>/);
        let val = "";
        if (isShared && vMatch) {
          const sIndex = Number(vMatch[1]);
          val = sharedStrings[sIndex] ?? "";
        } else if (inlineMatch) {
          val = normalizeExtractedTextBlock(
            decodeXmlEntities(inlineMatch[1]!.replace(/<[^>]+>/g, " ")),
          );
        } else if (vMatch) {
          val = decodeXmlEntities(vMatch[1]!.trim());
        }
        if (val) cells.push(val);
        cm = cRegex.exec(rm[1] ?? "");
      }
      if (cells.length > 0) rowLines.push(cells.join(" | "));
      rm = rowRegex.exec(xml);
    }

    const sheetText = rowLines.join("\n").trim();
    if (sheetText) {
      units.push({
        unitIndex: units.length + 1,
        unitType: "section",
        unitNumber: null,
        heading: `Sheet ${sIdx + 1}`,
        locatorLabel: `Sheet ${sIdx + 1}`,
        text: sheetText,
        wordCount: countMeaningfulWords(sheetText),
      });
    }
  }

  const totalWords = units.reduce((s, u) => s + u.wordCount, 0);
  if (units.length === 0 || totalWords === 0) {
    return {
      ok: false,
      fileName,
      errorCode: "EMPTY_DOCUMENT",
      error: `The spreadsheet "${fileName}" contains no readable text.`,
    };
  }

  const fullAnnotatedText = units
    .map((u) => `[Source: ${fileName} | ${u.locatorLabel}]\n${u.text}`)
    .join("\n\n");

  return {
    ok: true,
    fileName,
    kind: "xlsx",
    totalUnits: units.length,
    hasGenuinePageNumbers: false,
    hasGenuineSlideNumbers: false,
    validUnitNumbers: [],
    usedOcr: false,
    totalWords,
    totalChars: fullAnnotatedText.length,
    units,
    fullAnnotatedText,
  };
}

/**
 * Decodes UTF-8, UTF-16LE, or UTF-16BE plain text / Markdown buffers and splits by sections.
 */
function extractStructuredPlainText(
  fileName: string,
  buffer: Buffer,
): ExtractedDocumentResult {
  let decoded = "";
  if (buffer.length >= 2 && buffer[0] === 0xff && buffer[1] === 0xfe) {
    decoded = buffer.subarray(2).toString("utf16le");
  } else if (buffer.length >= 2 && buffer[0] === 0xfe && buffer[1] === 0xff) {
    const swapped = Buffer.allocUnsafe(buffer.length - 2);
    for (let i = 2; i + 1 < buffer.length; i += 2) {
      swapped[i - 2] = buffer[i + 1]!;
      swapped[i - 1] = buffer[i]!;
    }
    decoded = swapped.toString("utf16le");
  } else if (
    buffer.length >= 3 &&
    buffer[0] === 0xef &&
    buffer[1] === 0xbb &&
    buffer[2] === 0xbf
  ) {
    decoded = buffer.subarray(3).toString("utf8");
  } else {
    // Reject binary files masquerading as .txt
    let suspiciousBytes = 0;
    const sampleLen = Math.min(buffer.length, 4096);
    for (let i = 0; i < sampleLen; i++) {
      const b = buffer[i]!;
      if (b === 0x00 || (b < 0x09 && b !== 0x00)) {
        suspiciousBytes++;
      }
    }
    if (sampleLen > 0 && suspiciousBytes / sampleLen > 0.05) {
      return {
        ok: false,
        fileName,
        errorCode: "CORRUPTED_OR_UNREADABLE",
        error: `Failed to extract text from "${fileName}": the file contains binary data rather than readable text.`,
      };
    }
    decoded = buffer.toString("utf8");
  }

  const cleaned = normalizeExtractedTextBlock(decoded);
  if (!cleaned) {
    return {
      ok: false,
      fileName,
      errorCode: "EMPTY_DOCUMENT",
      error: `The text file "${fileName}" is empty.`,
    };
  }

  const lines = cleaned.split("\n");
  const rawSections: Array<{ heading: string | null; lines: string[] }> = [];
  let currentHeading: string | null = null;
  let currentLines: string[] = [];
  let currentLen = 0;

  for (const line of lines) {
    const trimmed = line.trim();
    const mdHeadingMatch = trimmed.match(/^#{1,4}\s+(.{3,90})$/);
    const numberedSectionMatch =
      !mdHeadingMatch &&
      trimmed.length >= 4 &&
      trimmed.length <= 80 &&
      /^(?:(?:chapter|section|unit|module|part|topic)\s+\d+[:.\-–—]?\s*.+|\d+(?:\.\d+)*[.)]\s+[A-Z\u0600-\u06FF][^.!?]{2,75})$/i.test(
        trimmed,
      );

    if (mdHeadingMatch || numberedSectionMatch) {
      if (currentLines.join("\n").trim().length > 0) {
        rawSections.push({ heading: currentHeading, lines: currentLines });
        currentLines = [];
        currentLen = 0;
      }
      currentHeading = (mdHeadingMatch ? mdHeadingMatch[1]! : trimmed).trim();
      currentLines.push(trimmed);
      currentLen += trimmed.length;
    } else {
      if (
        trimmed === "" &&
        currentLen >= 2400 &&
        currentLines.join("\n").trim().length > 0
      ) {
        rawSections.push({ heading: currentHeading, lines: currentLines });
        currentLines = [];
        currentLen = 0;
      } else {
        currentLines.push(line);
        currentLen += line.length;
      }
    }
  }
  if (currentLines.join("\n").trim().length > 0) {
    rawSections.push({ heading: currentHeading, lines: currentLines });
  }

  const units: ExtractedDocumentUnit[] = rawSections
    .map((sec, idx) => {
      const text = normalizeExtractedTextBlock(sec.lines.join("\n"));
      const heading = sec.heading ?? detectSectionHeading(text);
      const locatorLabel = heading
        ? `${heading} section`
        : rawSections.length > 1
          ? `Section ${idx + 1}`
          : fileName;
      return {
        unitIndex: idx + 1,
        unitType: "section" as const,
        unitNumber: null,
        heading,
        locatorLabel,
        text,
        wordCount: countMeaningfulWords(text),
      };
    })
    .filter((u) => u.wordCount > 0);

  const totalWords = units.reduce((sum, u) => sum + u.wordCount, 0);
  if (units.length === 0 || totalWords === 0) {
    return {
      ok: false,
      fileName,
      errorCode: "EMPTY_DOCUMENT",
      error: `The file "${fileName}" contains no readable words.`,
    };
  }

  const fullAnnotatedText = units
    .map((u) => `[Source: ${fileName} | ${u.locatorLabel}]\n${u.text}`)
    .join("\n\n");

  return {
    ok: true,
    fileName,
    kind: "txt",
    totalUnits: units.length,
    hasGenuinePageNumbers: false,
    hasGenuineSlideNumbers: false,
    validUnitNumbers: [],
    usedOcr: false,
    totalWords,
    totalChars: fullAnnotatedText.length,
    units,
    fullAnnotatedText,
  };
}

/**
 * Performs Vision OCR on rendered scanned PDF page screenshots via Groq Vision
 * (through Edge Function `ocr_images` or server-only `GROQ_API_KEY`).
 */
async function performScannedPdfVisionOcr(
  parser: PDFParse,
  totalPages: number,
): Promise<Array<{ pageNumber: number; text: string }>> {
  const maxPagesToOcr = Math.min(totalPages, 10);
  const pageNums = Array.from({ length: maxPagesToOcr }, (_, i) => i + 1);

  let screenshots: Array<{ pageNumber: number; dataUrl: string }> = [];
  try {
    const shotRes = await parser.getScreenshot({
      partial: pageNums,
      scale: 1.5,
      imageDataUrl: true,
      imageBuffer: false,
    });
    screenshots = shotRes.pages
      .filter((p): p is { pageNumber: number; dataUrl: string } => Boolean(p.dataUrl && p.dataUrl.startsWith("data:image/")))
      .map((p) => ({ pageNumber: p.pageNumber, dataUrl: p.dataUrl }));
  } catch {
    return [];
  }

  if (screenshots.length === 0) return [];

  const extractedPages: Array<{ pageNumber: number; text: string }> = [];
  const groqKey = (process.env.GROQ_API_KEY ?? "").trim();
  const hasLocalGroqKey =
    Boolean(groqKey) && !groqKey.toLowerCase().includes("your_groq_api_key");

  // Process up to 2 pages per request to stay safely under payload & token limits
  const BATCH_SIZE = 2;
  for (let i = 0; i < screenshots.length; i += BATCH_SIZE) {
    const batch = screenshots.slice(i, i + BATCH_SIZE);

    // 1. Try Edge Function `ocr_images` mode first if no local key
    if (!hasLocalGroqKey) {
      try {
        const supabase = await createSupabaseServerClient();
        const { data, error } = await supabase.functions.invoke("learnix-ai", {
          body: {
            mode: "ocr_images",
            pages: batch.map((b) => ({
              pageNumber: b.pageNumber,
              dataUrl: b.dataUrl,
            })),
          },
        });
        const parsed = data as {
          ok?: boolean;
          pages?: Array<{ pageNumber: number; text: string }>;
        } | null;
        if (!error && parsed?.ok && Array.isArray(parsed.pages)) {
          for (const p of parsed.pages) {
            const clean = normalizeExtractedTextBlock(p.text ?? "");
            if (clean && countMeaningfulWords(clean) >= 3) {
              extractedPages.push({ pageNumber: p.pageNumber, text: clean });
            }
          }
          continue;
        }
      } catch {
        // Fall through
      }
    }

    // 2. Server-only Groq Vision OCR
    if (hasLocalGroqKey) {
      for (const pageShot of batch) {
        let pageOcrText = "";
        for (const visionModel of GROQ_VISION_MODELS) {
          try {
            const res = await fetch(GROQ_CHAT_COMPLETIONS_URL, {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${groqKey}`,
              },
              body: JSON.stringify({
                model: visionModel,
                temperature: 0,
                max_tokens: 2048,
                messages: [
                  {
                    role: "user",
                    content: [
                      {
                        type: "text",
                        text: "Transcribe ALL readable educational text on this document page verbatim, preserving headings, bullet points, formulas, and original language (including Arabic or English). Do NOT add commentary or descriptions. If the page has no readable text, output ONLY: EMPTY_PAGE",
                      },
                      {
                        type: "image_url",
                        image_url: { url: pageShot.dataUrl },
                      },
                    ],
                  },
                ],
              }),
              signal: AbortSignal.timeout(25000),
            });

            if (res.ok) {
              const json = (await res.json()) as {
                choices?: Array<{ message?: { content?: string | null } }>;
              };
              const content = (json.choices?.[0]?.message?.content ?? "").trim();
              if (content && !/^EMPTY_PAGE$/i.test(content)) {
                pageOcrText = normalizeExtractedTextBlock(content);
              }
              break;
            }
          } catch {
            // Try fallback vision model
          }
        }

        if (pageOcrText && countMeaningfulWords(pageOcrText) >= 3) {
          extractedPages.push({
            pageNumber: pageShot.pageNumber,
            text: pageOcrText,
          });
        }
      }
    }
  }

  return extractedPages;
}

/**
 * Extracts per-page text from a PDF using PDF.js (`PDFParse`), with automatic
 * Vision OCR fallback for scanned image-only PDFs.
 */
async function extractStructuredPdf(
  fileName: string,
  buffer: Buffer,
  enableOcr: boolean,
): Promise<ExtractedDocumentResult> {
  if (!hasPdfSignature(buffer)) {
    return {
      ok: false,
      fileName,
      errorCode: "CORRUPTED_OR_UNREADABLE",
      error: `Failed to parse "${fileName}": the file is corrupted or is not a valid PDF document.`,
    };
  }

  const parser = new PDFParse({ data: new Uint8Array(buffer) });
  try {
    const textResult = await parser.getText({ pageJoiner: "" });
    const totalPages = textResult.total || textResult.pages.length;

    let units: ExtractedDocumentUnit[] = [];
    let usedOcr = false;

    for (const page of textResult.pages) {
      const cleaned = normalizeExtractedTextBlock(page.text ?? "");
      if (!cleaned) continue;
      const wc = countMeaningfulWords(cleaned);
      if (wc === 0) continue;

      const heading = detectSectionHeading(cleaned);
      const locatorLabel = heading
        ? `Page ${page.num} – ${heading}`
        : `Page ${page.num}`;

      units.push({
        unitIndex: units.length + 1,
        unitType: "page",
        unitNumber: page.num,
        heading,
        locatorLabel,
        text: cleaned,
        wordCount: wc,
      });
    }

    let totalWords = units.reduce((sum, u) => sum + u.wordCount, 0);

    // Scanned PDF detection: PDF has pages, but selectable text is missing / near-empty
    if (totalWords < 15 && totalPages > 0 && enableOcr) {
      const ocrPages = await performScannedPdfVisionOcr(parser, totalPages);
      if (ocrPages.length > 0) {
        usedOcr = true;
        units = ocrPages.map((op, idx) => {
          const heading = detectSectionHeading(op.text);
          const locatorLabel = heading
            ? `Page ${op.pageNumber} – ${heading}`
            : `Page ${op.pageNumber}`;
          return {
            unitIndex: idx + 1,
            unitType: "page" as const,
            unitNumber: op.pageNumber,
            heading,
            locatorLabel,
            text: op.text,
            wordCount: countMeaningfulWords(op.text),
          };
        });
        totalWords = units.reduce((sum, u) => sum + u.wordCount, 0);
      }
    }

    if (units.length === 0 || totalWords === 0) {
      return {
        ok: false,
        fileName,
        errorCode: totalPages > 0 ? "SCANNED_PDF_NO_TEXT" : "EMPTY_DOCUMENT",
        error:
          totalPages > 0
            ? `Could not extract readable text from "${fileName}". The PDF appears to contain scanned images or blank pages without recognizable text.`
            : `The PDF "${fileName}" is empty.`,
      };
    }

    const fullAnnotatedText = units
      .map((u) => `[Source: ${fileName} | ${u.locatorLabel}]\n${u.text}`)
      .join("\n\n");

    return {
      ok: true,
      fileName,
      kind: "pdf",
      totalUnits: totalPages,
      hasGenuinePageNumbers: true,
      hasGenuineSlideNumbers: false,
      validUnitNumbers: units
        .map((u) => u.unitNumber)
        .filter((n): n is number => n !== null),
      usedOcr,
      totalWords,
      totalChars: fullAnnotatedText.length,
      units,
      fullAnnotatedText,
    };
  } catch {
    return {
      ok: false,
      fileName,
      errorCode: "EXTRACTION_FAILED",
      error: `Failed to extract text from PDF "${fileName}". The file may be password-protected or corrupted.`,
    };
  } finally {
    await parser.destroy().catch(() => {
      // Ignore cleanup errors
    });
  }
}

/**
 * Primary server-side entry point to extract structured, page/slide/section-aware
 * readable text from PDF, DOCX, PPTX, TXT, MD, CSV, or XLSX files.
 */
export async function extractStructuredDocumentContent(params: {
  fileName: string;
  mimeType?: string | null;
  buffer: Buffer;
  enableOcr?: boolean;
}): Promise<ExtractedDocumentResult> {
  if (!params.buffer || params.buffer.byteLength === 0) {
    return {
      ok: false,
      fileName: params.fileName,
      errorCode: "EMPTY_DOCUMENT",
      error: `The selected file "${params.fileName}" is empty (0 bytes).`,
    };
  }

  const kindCheck = detectSupportedDocumentKind({
    fileName: params.fileName,
    mimeType: params.mimeType,
    buffer: params.buffer,
  });
  if (!kindCheck.ok) {
    return {
      ok: false,
      fileName: params.fileName,
      errorCode: kindCheck.errorCode,
      error: kindCheck.error,
    };
  }

  switch (kindCheck.kind) {
    case "pdf":
      return extractStructuredPdf(
        params.fileName,
        params.buffer,
        params.enableOcr !== false,
      );
    case "docx":
      return extractStructuredDocx(params.fileName, params.buffer);
    case "pptx":
      return extractStructuredPptx(params.fileName, params.buffer);
    case "xlsx":
      return extractStructuredXlsx(params.fileName, params.buffer);
    case "txt":
      return extractStructuredPlainText(params.fileName, params.buffer);
  }
}

/**
 * Splits extracted documents into context-preserving chunks without losing page/slide/section
 * locators or cross-boundary context.
 */
export function buildContextPreservingChunks(
  documents: ReadonlyArray<ExtractedDocumentSuccess>,
  maxChunkChars = 3600,
  overlapChars = 240,
): ContextPreservingChunk[] {
  const chunks: ContextPreservingChunk[] = [];

  for (const doc of documents) {
    let activeHeading = "";
    let trailingOverlap = "";

    let accTextParts: string[] = [];
    let accChars = 0;
    let accUnitNumbers: number[] = [];
    let accHeadings: string[] = [];
    let accFirstLocator = "";
    let accLastLocator = "";

    const flushChunk = () => {
      const joined = accTextParts.join("\n\n").trim();
      if (!joined) return;

      const uniqueNums = Array.from(new Set(accUnitNumbers)).sort((a, b) => a - b);
      const uniqueHeadings = Array.from(new Set(accHeadings.filter(Boolean)));
      let locatorLabel = accFirstLocator || doc.fileName;
      if (doc.hasGenuinePageNumbers && uniqueNums.length > 1) {
        const firstP = uniqueNums[0]!;
        const lastP = uniqueNums[uniqueNums.length - 1]!;
        const headSuffix = uniqueHeadings[0] ? ` – ${uniqueHeadings[0]}` : "";
        locatorLabel =
          firstP === lastP
            ? `Page ${firstP}${headSuffix}`
            : `Pages ${firstP}–${lastP}${headSuffix}`;
      } else if (doc.hasGenuineSlideNumbers && uniqueNums.length > 1) {
        const firstS = uniqueNums[0]!;
        const lastS = uniqueNums[uniqueNums.length - 1]!;
        const headSuffix = uniqueHeadings[0] ? ` – ${uniqueHeadings[0]}` : "";
        locatorLabel =
          firstS === lastS
            ? `Slide ${firstS}${headSuffix}`
            : `Slides ${firstS}–${lastS}${headSuffix}`;
      } else if (accLastLocator && accLastLocator !== accFirstLocator && uniqueHeadings.length > 1) {
        locatorLabel = `${uniqueHeadings[0]} / ${uniqueHeadings[uniqueHeadings.length - 1]}`;
      }

      const contextHeaderParts = [
        `Document: ${doc.fileName}`,
        `Location: ${locatorLabel}`,
        activeHeading && !locatorLabel.includes(activeHeading)
          ? `Active Section: ${activeHeading}`
          : "",
      ].filter(Boolean);

      const contentWithCarryover = trailingOverlap
        ? `[Previous context: ...${trailingOverlap}]\n${joined}`
        : joined;

      chunks.push({
        chunkIndex: chunks.length,
        fileName: doc.fileName,
        kind: doc.kind,
        locatorLabel,
        unitNumbers: uniqueNums,
        headings: uniqueHeadings,
        contextHeader: contextHeaderParts.join(" | "),
        content: contentWithCarryover,
        wordCount: countMeaningfulWords(joined),
      });

      trailingOverlap = joined.slice(-overlapChars).replace(/^\S*\s/, "").trim();
      accTextParts = [];
      accChars = 0;
      accUnitNumbers = [];
      accHeadings = [];
      accFirstLocator = "";
      accLastLocator = "";
    };

    for (const unit of doc.units) {
      if (unit.heading) {
        activeHeading = unit.heading;
      }

      const unitHeader = `[${unit.locatorLabel}]`;
      const annotatedUnit = `${unitHeader}\n${unit.text}`;

      // If a single page/slide/section exceeds maxChunkChars, split by paragraphs while preserving its locator
      if (annotatedUnit.length > maxChunkChars) {
        flushChunk();
        const paragraphs = unit.text.split(/\n{2,}|\n/);
        let subBuf = "";
        for (const para of paragraphs) {
          const p = para.trim();
          if (!p) continue;
          if (subBuf.length + p.length + 2 <= maxChunkChars - unitHeader.length - 20) {
            subBuf = subBuf ? `${subBuf}\n${p}` : p;
          } else {
            if (subBuf) {
              accFirstLocator = unit.locatorLabel;
              accLastLocator = unit.locatorLabel;
              if (unit.unitNumber !== null) accUnitNumbers.push(unit.unitNumber);
              if (unit.heading) accHeadings.push(unit.heading);
              accTextParts.push(`${unitHeader}\n${subBuf}`);
              flushChunk();
            }
            // Handle ultra-long single paragraph without line breaks
            if (p.length > maxChunkChars - 120) {
              const step = maxChunkChars - 160;
              for (let pos = 0; pos < p.length; pos += step) {
                accFirstLocator = unit.locatorLabel;
                accLastLocator = unit.locatorLabel;
                if (unit.unitNumber !== null) accUnitNumbers.push(unit.unitNumber);
                if (unit.heading) accHeadings.push(unit.heading);
                accTextParts.push(`${unitHeader}\n${p.slice(pos, pos + step)}`);
                flushChunk();
              }
              subBuf = "";
            } else {
              subBuf = p;
            }
          }
        }
        if (subBuf) {
          accFirstLocator = unit.locatorLabel;
          accLastLocator = unit.locatorLabel;
          if (unit.unitNumber !== null) accUnitNumbers.push(unit.unitNumber);
          if (unit.heading) accHeadings.push(unit.heading);
          accTextParts.push(`${unitHeader}\n${subBuf}`);
          flushChunk();
        }
        continue;
      }

      if (accChars + annotatedUnit.length + 2 > maxChunkChars && accTextParts.length > 0) {
        flushChunk();
      }

      if (!accFirstLocator) accFirstLocator = unit.locatorLabel;
      accLastLocator = unit.locatorLabel;
      if (unit.unitNumber !== null) accUnitNumbers.push(unit.unitNumber);
      if (unit.heading) accHeadings.push(unit.heading);
      accTextParts.push(annotatedUnit);
      accChars += annotatedUnit.length + 2;
    }

    flushChunk();
  }

  return chunks;
}

/**
 * Plans 1..4 balanced generation batches over all chunks so large documents are covered
 * end-to-end without silently truncating sections or blowing up token budgets.
 */
export function planExamGenerationBatches(params: {
  chunks: ContextPreservingChunk[];
  requestedQuestionCount: number;
  topicFocus?: string;
  singleBatchCharBudget?: number;
}): ExamGenerationBatchPlan[] {
  const singleBudget = params.singleBatchCharBudget ?? 24000;
  const allChunks = [...params.chunks];
  if (allChunks.length === 0) return [];

  // Optional topic focus prioritization when user explicitly narrows focus to a specific chapter/concept
  let workingChunks = allChunks;
  const focusClean = (params.topicFocus ?? "")
    .replace(/^generate\s+.*?(?:materials|quiz|exam)[.\s]*/i, "")
    .trim();

  if (focusClean.length >= 4) {
    const focusTerms = Array.from(
      new Set(
        (focusClean.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) ?? []).filter(
          (w) =>
            ![
              "generate",
              "questions",
              "question",
              "exam",
              "quiz",
              "focus",
              "chapter",
              "section",
              "from",
              "with",
              "about",
              "the",
              "and",
              "for",
            ].includes(w),
        ),
      ),
    );

    if (focusTerms.length > 0) {
      const scored = allChunks.map((ch) => {
        const hay = `${ch.locatorLabel} ${ch.content}`.toLowerCase();
        let hits = 0;
        for (const t of focusTerms) {
          if (hay.includes(t)) hits++;
        }
        return { ch, hits };
      });
      const matching = scored.filter((s) => s.hits > 0).map((s) => s.ch);
      // Only narrow if genuine matches exist; otherwise keep full document so nothing is missed
      if (matching.length > 0 && matching.reduce((s, c) => s + c.wordCount, 0) >= 40) {
        workingChunks = matching;
      }
    }
  }

  const formatChunk = (c: ContextPreservingChunk) =>
    `--- [${c.contextHeader}] ---\n${c.content}`;

  const totalChars = workingChunks.reduce((sum, c) => sum + c.content.length + 80, 0);

  // Use a single stratified full-document pass when <= 10 questions are requested
  // (avoids redundant multi-call prompt overhead while still covering start -> middle -> end sections)
  if (
    totalChars <= singleBudget ||
    params.requestedQuestionCount <= 10 ||
    workingChunks.length === 1
  ) {
    const selected = selectEvenlyWithinBudget(workingChunks, singleBudget);
    return [
      {
        batchIndex: 0,
        totalBatches: 1,
        questionCount: params.requestedQuestionCount,
        coverageSummary: `${selected[0]?.locatorLabel ?? "Start"} → ${selected[selected.length - 1]?.locatorLabel ?? "End"}`,
        formattedContextBlock: selected.map(formatChunk).join("\n\n"),
        chunks: selected,
      },
    ];
  }

  // Multi-batch plan across the entire document (up to 2 compact batches to stay within Groq TPM limits)
  const desiredBatches = Math.min(
    2,
    params.requestedQuestionCount,
    workingChunks.length,
    Math.max(2, Math.ceil(totalChars / singleBudget)),
  );

  // Partition workingChunks into `desiredBatches` contiguous groups balanced by character length
  const groups: ContextPreservingChunk[][] = Array.from(
    { length: desiredBatches },
    () => [],
  );
  const targetPerGroup = totalChars / desiredBatches;
  let gIdx = 0;
  let gChars = 0;

  for (let i = 0; i < workingChunks.length; i++) {
    const ch = workingChunks[i]!;
    const remainingChunks = workingChunks.length - i;
    const remainingGroups = desiredBatches - gIdx;

    if (
      gIdx < desiredBatches - 1 &&
      groups[gIdx]!.length > 0 &&
      (gChars + ch.content.length > targetPerGroup * 1.15 ||
        remainingChunks <= remainingGroups - 1)
    ) {
      gIdx++;
      gChars = 0;
    }
    groups[gIdx]!.push(ch);
    gChars += ch.content.length + 80;
  }

  const nonEmptyGroups = groups.filter((g) => g.length > 0);
  const groupCount = nonEmptyGroups.length;

  // Allocate question counts across groups proportionally, guaranteeing sum === requestedQuestionCount
  const totalWords = Math.max(
    1,
    nonEmptyGroups.reduce(
      (s, g) => s + g.reduce((gs, c) => gs + c.wordCount, 0),
      0,
    ),
  );

  const allocations = nonEmptyGroups.map(() => 1);
  const remainingQ = params.requestedQuestionCount - groupCount;

  if (remainingQ > 0) {
    const weights = nonEmptyGroups.map(
      (g) => g.reduce((gs, c) => gs + c.wordCount, 0) / totalWords,
    );
    const rawExtras = weights.map((w) => w * remainingQ);
    const floored = rawExtras.map((x) => Math.floor(x));
    for (let i = 0; i < groupCount; i++) {
      allocations[i] = (allocations[i] ?? 1) + (floored[i] ?? 0);
    }
    let leftover =
      params.requestedQuestionCount -
      allocations.reduce((s, n) => s + n, 0);
    const remainders = rawExtras
      .map((x, idx) => ({ idx, rem: x - (floored[idx] ?? 0) }))
      .sort((a, b) => b.rem - a.rem);
    for (let k = 0; k < remainders.length && leftover > 0; k++) {
      allocations[remainders[k]!.idx]! += 1;
      leftover--;
    }
  }

  return nonEmptyGroups.map((groupChunks, idx) => {
    const budgeted = selectEvenlyWithinBudget(groupChunks, singleBudget);
    return {
      batchIndex: idx,
      totalBatches: groupCount,
      questionCount: allocations[idx] ?? 1,
      coverageSummary: `${groupChunks[0]?.locatorLabel ?? "Section"} → ${groupChunks[groupChunks.length - 1]?.locatorLabel ?? "Section"}`,
      formattedContextBlock: budgeted.map(formatChunk).join("\n\n"),
      chunks: budgeted,
    };
  });
}

/**
 * Ensures even ultra-huge section groups stay within per-call token budget while sampling
 * every sub-section across the full span (never truncating only to the start).
 */
function selectEvenlyWithinBudget(
  chunks: ContextPreservingChunk[],
  budgetChars: number,
): ContextPreservingChunk[] {
  const total = chunks.reduce((s, c) => s + c.content.length + 80, 0);
  if (total <= budgetChars || chunks.length <= 1) return chunks;

  // Stratify across the whole array while trimming individual chunk bodies proportionally
  const maxChunks = Math.max(4, Math.floor(budgetChars / 2200));
  let chosen = chunks;
  if (chunks.length > maxChunks) {
    chosen = [];
    for (let i = 0; i < maxChunks; i++) {
      const idx = Math.min(
        chunks.length - 1,
        Math.round((i * (chunks.length - 1)) / Math.max(1, maxChunks - 1)),
      );
      const item = chunks[idx]!;
      if (!chosen.includes(item)) chosen.push(item);
    }
  }

  const perChunkMax = Math.max(
    900,
    Math.floor((budgetChars - chosen.length * 90) / chosen.length),
  );
  return chosen.map((c) =>
    c.content.length <= perChunkMax
      ? c
      : {
          ...c,
          content: `${c.content.slice(0, perChunkMax)}\n[...section condensed for length...]`,
        },
  );
}

/**
 * Verifies and sanitizes a generated question's source reference against the actual
 * extracted document structure — guaranteeing zero fabricated page or slide numbers.
 */
export function verifyAndSanitizeSourceReference(params: {
  rawSourceReference?: string | null;
  rawSourcePage?: number | null;
  rawSourceExcerpt?: string | null;
  questionPrompt: string;
  correctAnswerText: string;
  documents: ReadonlyArray<ExtractedDocumentSuccess>;
}): {
  sourceReference: string;
  pageNumber: number | null;
  sourceExcerpt: string | null;
  materialName: string;
} {
  const docs = params.documents;
  const multiDoc = docs.length > 1;
  const anyPdf = docs.some((d) => d.hasGenuinePageNumbers);
  const anyPptx = docs.some((d) => d.hasGenuineSlideNumbers);

  // Score every real unit across the selected documents by lexical overlap with excerpt + question + answer
  const probeText = [
    params.rawSourceExcerpt ?? "",
    params.questionPrompt,
    params.correctAnswerText,
  ]
    .join(" ")
    .toLowerCase();

  const probeTerms = Array.from(
    new Set(
      (probeText.match(/[\p{L}\p{N}]{3,}/gu) ?? []).filter(
        (t) =>
          ![
            "which",
            "what",
            "where",
            "when",
            "following",
            "statement",
            "statements",
            "true",
            "false",
            "according",
            "correct",
            "best",
            "describes",
            "main",
            "primary",
            "explain",
            "define",
          ].includes(t),
      ),
    ),
  );

  let bestMatch: {
    doc: ExtractedDocumentSuccess;
    unit: ExtractedDocumentUnit;
    score: number;
  } | null = null;

  const rawExcerptNorm = (params.rawSourceExcerpt ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();

  for (const doc of docs) {
    for (const unit of doc.units) {
      const unitLower = unit.text.toLowerCase();
      const unitCompact = unitLower.replace(/\s+/g, " ");
      let score = 0;

      // Strong boost if verbatim excerpt appears inside this exact page/slide/section
      if (rawExcerptNorm.length >= 18) {
        const probeSlice = rawExcerptNorm.slice(0, Math.min(rawExcerptNorm.length, 70));
        if (unitCompact.includes(probeSlice)) {
          score += 25;
        }
      }

      // Boost if AI cited this exact valid unitNumber
      if (
        typeof params.rawSourcePage === "number" &&
        unit.unitNumber !== null &&
        unit.unitNumber === params.rawSourcePage
      ) {
        score += 5;
      }

      for (const term of probeTerms) {
        if (unitLower.includes(term)) score += 1;
      }

      if (!bestMatch || score > bestMatch.score) {
        bestMatch = { doc, unit, score };
      }
    }
  }

  const matchedDoc = bestMatch?.doc ?? docs[0]!;
  const matchedUnit = bestMatch && bestMatch.score >= 2 ? bestMatch.unit : null;

  // Determine verified page number ONLY if matchedDoc has genuine page numbers
  let verifiedPageNumber: number | null = null;
  if (matchedDoc.hasGenuinePageNumbers) {
    if (
      typeof params.rawSourcePage === "number" &&
      matchedDoc.validUnitNumbers.includes(params.rawSourcePage)
    ) {
      // Confirm AI's page number has overlap, else prefer matchedUnit's verified page
      verifiedPageNumber = matchedUnit?.unitNumber ?? params.rawSourcePage;
    } else if (matchedUnit?.unitNumber !== null && matchedUnit?.unitNumber !== undefined) {
      verifiedPageNumber = matchedUnit.unitNumber;
    }
  }

  // Clean raw AI reference and strip ANY fabricated page/slide numbers when not backed by genuine numbers
  let cleanedRef = (params.rawSourceReference ?? "")
    .replace(/^source\s*[:\-–—]\s*/i, "")
    .replace(/\s+/g, " ")
    .trim();

  if (!anyPdf) {
    cleanedRef = cleanedRef
      .replace(/\b(?:pages?|pp?\.?)\s*\d+(?:\s*[-–—]\s*\d+)?\s*[,:\-–—]?\s*/gi, "")
      .replace(/صفح[ةه]\s*\d+\s*[,:\-–—]?\s*/g, "")
      .trim();
  } else if (verifiedPageNumber !== null) {
    // Replace any out-of-range page number in cleanedRef with the verified page number
    cleanedRef = cleanedRef.replace(/\bpage\s+(\d+)\b/gi, (full, numStr) => {
      const n = Number(numStr);
      return matchedDoc.validUnitNumbers.includes(n)
        ? full
        : `Page ${verifiedPageNumber}`;
    });
  }

  if (!anyPptx) {
    cleanedRef = cleanedRef
      .replace(/\bslides?\s*\d+(?:\s*[-–—]\s*\d+)?\s*[,:\-–—]?\s*/gi, "")
      .trim();
  }

  // Build authoritative reference string
  let finalRef = "";
  if (matchedUnit) {
    finalRef = matchedUnit.locatorLabel;
    // If AI provided a more specific sub-topic heading that actually exists in the unit text, preserve it
    if (
      cleanedRef &&
      !matchedUnit.heading &&
      cleanedRef.length <= 90 &&
      !/\bpage\s+\d+/i.test(cleanedRef) &&
      !/\bslide\s+\d+/i.test(cleanedRef)
    ) {
      const candidateTopic = cleanedRef.replace(/^[-–—:\s]+/, "").trim();
      if (candidateTopic.length >= 3) {
        finalRef = `${matchedUnit.locatorLabel} – ${candidateTopic}`;
      }
    }
  } else if (cleanedRef) {
    finalRef = cleanedRef;
  } else {
    finalRef = matchedDoc.fileName;
  }

  if (multiDoc && !finalRef.toLowerCase().includes(matchedDoc.fileName.toLowerCase())) {
    finalRef = `${matchedDoc.fileName} — ${finalRef}`;
  }

  // Verify excerpt genuinely comes from the document (never keep invented quotes)
  let verifiedExcerpt: string | null = null;
  const rawExcerptTrimmed = (params.rawSourceExcerpt ?? "").trim();
  if (rawExcerptTrimmed.length >= 12) {
    const excerptTerms = rawExcerptTrimmed.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) ?? [];
    const docCompact = matchedDoc.fullAnnotatedText.toLowerCase();
    const matchedTerms = excerptTerms.filter((t) => docCompact.includes(t));
    if (excerptTerms.length > 0 && matchedTerms.length / excerptTerms.length >= 0.7) {
      verifiedExcerpt = rawExcerptTrimmed.slice(0, 240);
    }
  }

  return {
    sourceReference: finalRef,
    pageNumber: verifiedPageNumber,
    sourceExcerpt: verifiedExcerpt,
    materialName: matchedDoc.fileName,
  };
}
