import "server-only";

export const RAG_EMBEDDING_DIMENSIONS = 768;

/**
 * Bilingual / multilingual academic & LMS concept clusters mapped into dimensions [0..127].
 * Aligns English, Arabic, French, German, and Italian academic terminology in cosine space.
 */
const ACADEMIC_CONCEPT_CLUSTERS: readonly string[][] = [
  [
    "student",
    "students",
    "learner",
    "learners",
    "roster",
    "طالب",
    "طلاب",
    "طالبات",
    "متعلم",
    "etudiant",
    "studenten",
  ],
  [
    "enroll",
    "enrolled",
    "enrollment",
    "enrollments",
    "registered",
    "مسجل",
    "مسجلين",
    "تسجيل",
    "التحاق",
    "مشترك",
  ],
  [
    "course",
    "courses",
    "subject",
    "curriculum",
    "class",
    "كورس",
    "كورسات",
    "دورة",
    "دورات",
    "مقرر",
    "مادة",
    "مواد",
  ],
  [
    "grade",
    "grades",
    "score",
    "scores",
    "mark",
    "marks",
    "درجة",
    "درجات",
    "علامة",
    "نتيجة",
    "نتائج",
    "تقدير",
  ],
  [
    "lowest",
    "weak",
    "weakest",
    "failing",
    "behind",
    "risk",
    "poor",
    "أقل",
    "اضعف",
    "أضعف",
    "راسب",
    "متعثر",
    "متأخر",
    "منخفض",
  ],
  [
    "highest",
    "top",
    "best",
    "excellent",
    "first",
    "أعلى",
    "اعلى",
    "أفضل",
    "متفوق",
    "الأول",
    "ممتاز",
  ],
  [
    "average",
    "mean",
    "overall",
    "summary",
    "statistics",
    "stats",
    "متوسط",
    "معدل",
    "إحصائيات",
    "ملخص",
    "عام",
  ],
  [
    "exam",
    "exams",
    "examination",
    "quiz",
    "quizzes",
    "test",
    "midterm",
    "final",
    "امتحان",
    "امتحانات",
    "اختبار",
    "اختبارات",
    "كويز",
  ],
  ["last", "latest", "recent", "newest", "previous", "آخر", "اخر", "أحدث", "الأخير", "السابق"],
  [
    "assignment",
    "assignments",
    "homework",
    "task",
    "submission",
    "submissions",
    "واجب",
    "واجبات",
    "تكليف",
    "تسليم",
    "تسليمات",
  ],
  [
    "missing",
    "late",
    "overdue",
    "pending",
    "unsubmitted",
    "ungraded",
    "متأخر",
    "ناقص",
    "معلق",
    "لم يسلم",
    "غير مصحح",
  ],
  ["progress", "completion", "completed", "finished", "تقدم", "إنجاز", "انجاز", "إكمال", "مكتمل"],
  ["attendance", "present", "absent", "late", "حضور", "غياب", "حاضر", "غائب"],
  [
    "violation",
    "proctoring",
    "camera",
    "phone",
    "paused",
    "cheating",
    "مخالفة",
    "مراقبة",
    "كاميرا",
    "هاتف",
    "متوقف",
  ],
  [
    "lesson",
    "lessons",
    "lecture",
    "chapter",
    "module",
    "topic",
    "درس",
    "دروس",
    "محاضرة",
    "فصل",
    "وحدة",
    "موضوع",
  ],
  [
    "document",
    "pdf",
    "docx",
    "word",
    "slides",
    "presentation",
    "file",
    "material",
    "ملف",
    "مستند",
    "محاضرات",
    "عرض",
    "مذكرة",
  ],
  ["count", "many", "number", "total", "كم", "عدد", "إجمالي", "اجمالي", "مجموع"],
  ["performance", "analytics", "analysis", "trend", "أداء", "اداء", "تحليل", "مستوى"],
  [
    "algorithm",
    "complexity",
    "sorting",
    "search",
    "graph",
    "tree",
    "خوارزمية",
    "خوارزميات",
    "تعقيد",
    "ترتيب",
    "بحث",
  ],
  [
    "database",
    "sql",
    "query",
    "table",
    "schema",
    "index",
    "normalization",
    "قاعدة",
    "بيانات",
    "جدول",
    "استعلام",
    "فهرس",
  ],
  [
    "network",
    "protocol",
    "tcp",
    "http",
    "routing",
    "ip",
    "packet",
    "شبكة",
    "شبكات",
    "بروتوكول",
    "توجيه",
  ],
  [
    "security",
    "encryption",
    "authentication",
    "authorization",
    "cipher",
    "أمن",
    "أمان",
    "تشفير",
    "مصادقة",
    "صلاحيات",
  ],
  [
    "artificial",
    "intelligence",
    "machine",
    "learning",
    "neural",
    "model",
    "rag",
    "embedding",
    "ذكاء",
    "اصطناعي",
    "تعلم",
    "آلة",
    "نموذج",
  ],
  [
    "programming",
    "code",
    "function",
    "class",
    "object",
    "variable",
    "loop",
    "برمجة",
    "كود",
    "دالة",
    "كائن",
    "متغير",
  ],
  [
    "mathematics",
    "calculus",
    "derivative",
    "integral",
    "matrix",
    "linear",
    "algebra",
    "equation",
    "رياضيات",
    "تفاضل",
    "تكامل",
    "مصفوفة",
    "معادلة",
  ],
  [
    "statistics",
    "probability",
    "distribution",
    "variance",
    "regression",
    "احتمالات",
    "توزيع",
    "انحدار",
    "تباين",
  ],
  [
    "physics",
    "force",
    "energy",
    "velocity",
    "momentum",
    "quantum",
    "wave",
    "فيزياء",
    "قوة",
    "طاقة",
    "سرعة",
    "موجة",
  ],
  [
    "chemistry",
    "reaction",
    "molecule",
    "atom",
    "compound",
    "organic",
    "كيمياء",
    "تفاعل",
    "جزيء",
    "ذرة",
    "مركب",
  ],
  ["biology", "cell", "genetics", "dna", "protein", "organism", "أحياء", "خلية", "جينات", "بروتين"],
  [
    "software",
    "architecture",
    "design",
    "pattern",
    "testing",
    "deployment",
    "api",
    "هندسة",
    "برمجيات",
    "تصميم",
    "اختبار",
  ],
  [
    "operating",
    "system",
    "process",
    "thread",
    "memory",
    "deadlock",
    "kernel",
    "نظام",
    "تشغيل",
    "عملية",
    "ذاكرة",
  ],
  [
    "explain",
    "define",
    "definition",
    "concept",
    "example",
    "compare",
    "اشرح",
    "عرف",
    "تعريف",
    "مفهوم",
    "مثال",
    "قارن",
  ],
];

const STOPWORDS = new Set([
  "the",
  "and",
  "for",
  "with",
  "that",
  "this",
  "from",
  "are",
  "was",
  "were",
  "have",
  "has",
  "had",
  "will",
  "would",
  "could",
  "should",
  "about",
  "into",
  "your",
  "their",
  "what",
  "which",
  "who",
  "whom",
  "whose",
  "when",
  "where",
  "why",
  "how",
  "can",
  "please",
  "tell",
  "show",
  "give",
  "في",
  "من",
  "على",
  "إلى",
  "الى",
  "عن",
  "مع",
  "هذا",
  "هذه",
  "ذلك",
  "تلك",
  "التي",
  "الذي",
  "الذين",
  "كان",
  "كانت",
  "يكون",
  "ما",
  "ماذا",
  "هل",
  "كيف",
  "أين",
  "متى",
  "لي",
  "لك",
  "هم",
]);

function normalizeTextForEmbedding(raw: string): string {
  return (
    raw
      .toLowerCase()
      // Strip Arabic diacritics (tashkeel) and tatweel
      .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
      // Normalize Arabic Alef / Teh Marbuta / Yeh variants
      .replace(/[أإآٱ]/g, "ا")
      .replace(/ة/g, "ه")
      .replace(/ى/g, "ي")
      .replace(/[^\p{L}\p{N}\s]/gu, " ")
      .replace(/\s+/g, " ")
      .trim()
  );
}

function lightStemToken(token: string): string {
  if (token.length <= 3) return token;

  // Arabic light stemming
  if (/[\u0600-\u06FF]/.test(token)) {
    let t = token;
    if (t.startsWith("وال") && t.length > 5) t = t.slice(3);
    else if (t.startsWith("بال") && t.length > 5) t = t.slice(3);
    else if (t.startsWith("كال") && t.length > 5) t = t.slice(3);
    else if (t.startsWith("فال") && t.length > 5) t = t.slice(3);
    else if (t.startsWith("ال") && t.length > 4) t = t.slice(2);

    if (t.endsWith("ات") && t.length > 4) t = t.slice(0, -2);
    else if ((t.endsWith("ون") || t.endsWith("ين") || t.endsWith("ان")) && t.length > 4) {
      t = t.slice(0, -2);
    } else if ((t.endsWith("ها") || t.endsWith("هم") || t.endsWith("يه")) && t.length > 4) {
      t = t.slice(0, -2);
    } else if (t.endsWith("ي") && t.length > 4) {
      t = t.slice(0, -1);
    }
    return t;
  }

  // English / Latin light stemming
  let t = token;
  if (t.endsWith("ies") && t.length > 4) t = `${t.slice(0, -3)}y`;
  else if (t.endsWith("ing") && t.length > 5) t = t.slice(0, -3);
  else if (t.endsWith("tion") && t.length > 6) t = t.slice(0, -4);
  else if (t.endsWith("ments") && t.length > 7) t = t.slice(0, -5);
  else if (t.endsWith("ment") && t.length > 6) t = t.slice(0, -4);
  else if (t.endsWith("ed") && t.length > 4) t = t.slice(0, -2);
  else if (t.endsWith("es") && t.length > 4) t = t.slice(0, -2);
  else if (t.endsWith("s") && !t.endsWith("ss") && t.length > 3) t = t.slice(0, -1);
  return t;
}

function fnv1aHash(str: string, seed = 0x811c9dc5): number {
  let h = seed >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

/**
 * Computes a deterministic, L2-normalized 768-dimensional multilingual semantic vector
 * compatible with `extensions.vector(768)` in PostgreSQL / pgvector.
 */
export function computeDeterministicSemanticEmbedding(rawText: string): number[] {
  const vec = new Float64Array(RAG_EMBEDDING_DIMENSIONS);
  const normalized = normalizeTextForEmbedding(rawText);

  if (!normalized) {
    vec[0] = 1;
    return Array.from(vec);
  }

  const rawTokens = normalized.split(" ").filter((t) => t.length >= 2);
  const stemmedTokens = rawTokens.map(lightStemToken);

  // 1. Concept-cluster semantic anchor subspace [0..127]
  const tokenSet = new Set<string>([...rawTokens, ...stemmedTokens]);
  for (let cIdx = 0; cIdx < ACADEMIC_CONCEPT_CLUSTERS.length; cIdx++) {
    const cluster = ACADEMIC_CONCEPT_CLUSTERS[cIdx]!;
    let hits = 0;
    for (const term of cluster) {
      const normTerm = normalizeTextForEmbedding(term);
      const stemTerm = lightStemToken(normTerm);
      if (tokenSet.has(normTerm) || tokenSet.has(stemTerm) || normalized.includes(normTerm)) {
        hits += 1;
      }
    }
    if (hits > 0) {
      const weight = Math.min(2.5, 0.85 + Math.log1p(hits) * 0.6);
      const baseDim = (cIdx * 4) % 128;
      vec[baseDim]! += weight;
      vec[baseDim + 1]! += weight * 0.7;
    }
  }

  // 2. Signed word unigram + bigram feature hashing subspace [128..511] (384 dims)
  const WORD_OFFSET = 128;
  const WORD_DIMS = 384;

  for (let i = 0; i < stemmedTokens.length; i++) {
    const tok = stemmedTokens[i]!;
    const rawTok = rawTokens[i]!;
    const isStop = STOPWORDS.has(rawTok) || STOPWORDS.has(tok);
    const lengthBonus = Math.min(1.6, 0.7 + tok.length * 0.1);
    const weight = isStop ? 0.18 : 1.15 * lengthBonus;

    const h1 = fnv1aHash(`u:${tok}`, 0x811c9dc5);
    const h2 = fnv1aHash(`u2:${tok}`, 0x9e3779b9);
    const bucket1 = WORD_OFFSET + (h1 % WORD_DIMS);
    const bucket2 = WORD_OFFSET + (h2 % WORD_DIMS);
    const sign1 = (h1 & 1) === 0 ? 1 : -1;
    const sign2 = (h2 & 1) === 0 ? 1 : -1;

    vec[bucket1]! += sign1 * weight;
    vec[bucket2]! += sign2 * (weight * 0.65);

    // Bigram projection for phrase semantics
    if (i + 1 < stemmedTokens.length && !isStop) {
      const nextTok = stemmedTokens[i + 1]!;
      if (!STOPWORDS.has(nextTok)) {
        const bigram = `b:${tok}_${nextTok}`;
        const hb = fnv1aHash(bigram, 0x85ebca6b);
        const bucketB = WORD_OFFSET + (hb % WORD_DIMS);
        const signB = (hb & 1) === 0 ? 1 : -1;
        vec[bucketB]! += signB * 0.9;
      }
    }
  }

  // 3. Character 3-gram & 4-gram morphological subword subspace [512..767] (256 dims)
  const CHAR_OFFSET = 512;
  const CHAR_DIMS = 256;
  const compact = normalized.slice(0, 2400);

  for (let i = 0; i < compact.length - 2; i++) {
    const tri = compact.slice(i, i + 3);
    if (tri.trim().length < 2) continue;
    const h = fnv1aHash(`c3:${tri}`, 0xc2b2ae35);
    const bucket = CHAR_OFFSET + (h % CHAR_DIMS);
    const sign = (h & 1) === 0 ? 1 : -1;
    vec[bucket]! += sign * 0.24;

    if (i + 4 <= compact.length) {
      const quad = compact.slice(i, i + 4);
      if (!quad.includes("  ")) {
        const h4 = fnv1aHash(`c4:${quad}`, 0x27d4eb2f);
        const bucket4 = CHAR_OFFSET + (h4 % CHAR_DIMS);
        const sign4 = (h4 & 1) === 0 ? 1 : -1;
        vec[bucket4]! += sign4 * 0.18;
      }
    }
  }

  // L2 unit normalization
  let normSq = 0;
  for (let i = 0; i < RAG_EMBEDDING_DIMENSIONS; i++) {
    normSq += vec[i]! * vec[i]!;
  }

  if (normSq <= 1e-12) {
    vec[0] = 1;
    return Array.from(vec);
  }

  const invNorm = 1 / Math.sqrt(normSq);
  const out = new Array<number>(RAG_EMBEDDING_DIMENSIONS);
  for (let i = 0; i < RAG_EMBEDDING_DIMENSIONS; i++) {
    out[i] = Number((vec[i]! * invNorm).toFixed(6));
  }
  return out;
}

export async function embedQueryForRag(query: string): Promise<number[]> {
  return computeDeterministicSemanticEmbedding(query);
}

export async function embedTextsForRag(texts: string[]): Promise<number[][]> {
  return texts.map((t) => computeDeterministicSemanticEmbedding(t));
}

export function formatPgVector(vector: readonly number[]): string {
  return `[${vector.map((v) => (Number.isFinite(v) ? Number(v.toFixed(6)) : 0)).join(",")}]`;
}

export function parsePgVector(serialized: string | null | undefined): number[] | null {
  if (!serialized || typeof serialized !== "string") return null;
  const trimmed = serialized.trim();
  if (!trimmed.startsWith("[") || !trimmed.endsWith("]")) return null;
  const parts = trimmed
    .slice(1, -1)
    .split(",")
    .map((x) => Number(x.trim()));
  if (parts.length !== RAG_EMBEDDING_DIMENSIONS || parts.some((n) => !Number.isFinite(n))) {
    return null;
  }
  return parts;
}

export function cosineSimilarity(a: readonly number[], b: readonly number[]): number {
  const len = Math.min(a.length, b.length);
  if (len === 0) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < len; i++) {
    const va = a[i]!;
    const vb = b[i]!;
    dot += va * vb;
    normA += va * va;
    normB += vb * vb;
  }
  if (normA <= 1e-12 || normB <= 1e-12) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

export async function embedTextsWithConfiguredProvider(
  texts: string[],
  task: "document" | "query" = "document",
): Promise<{ embeddings: number[][]; provider: string; model: string } | null> {
  if (process.env.RAG_ENABLED !== "true") return null;
  if ((process.env.RAG_EMBEDDING_PROVIDER ?? "cohere").trim().toLowerCase() !== "cohere") {
    return null;
  }

  const apiKey = process.env.COHERE_API_KEY?.trim();
  if (!apiKey) return null;

  try {
    const { createCohereAdapter } = await import("@/lib/ai/providers/cohere");
    const model = process.env.COHERE_EMBEDDING_MODEL?.trim() || "embed-multilingual-v3.0";
    const adapter = createCohereAdapter(apiKey, model);
    const result = await adapter.embed?.(texts, task);
    if (!result?.ok) return null;
    return { embeddings: result.embeddings, provider: "cohere", model: result.model };
  } catch {
    return null;
  }
}

export async function rerankWithConfiguredProvider(
  query: string,
  documents: string[],
  topK: number,
): Promise<Array<{ index: number; score: number }> | null> {
  if (process.env.RAG_ENABLED !== "true") return null;
  if ((process.env.RAG_RERANKING_PROVIDER ?? "jina").trim().toLowerCase() !== "jina") {
    return null;
  }

  const apiKey = process.env.JINA_API_KEY?.trim();
  if (!apiKey) return null;

  try {
    const { createJinaAdapter } = await import("@/lib/ai/providers/jina");
    const model =
      process.env.JINA_RERANKING_MODEL?.trim() || "jina-reranker-v2-base-multilingual";
    const adapter = createJinaAdapter(apiKey, model);
    const result = await adapter.rerank?.(query, documents, topK);
    if (!result?.ok) return null;
    return result.scores;
  } catch {
    return null;
  }
}
