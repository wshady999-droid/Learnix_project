/**
 * Shared scope, language detection, and polite off-topic redirection helpers
 * for the Learnix Student and Teacher AI Assistants.
 */

export const LEARNIX_OFF_TOPIC_REDIRECT_AR =
  "آسف، أنا مساعد Learnix ومخصص لمساعدتك في المواد الدراسية والكورسات واستخدام المنصة. ممكن تتوجه لمساعد AI متخصص في الموضوع ده عشان يقدر يساعدك بشكل أفضل.";

export const LEARNIX_OFF_TOPIC_REDIRECT_EN =
  "I'm sorry, I'm the Learnix educational assistant, and I specialize in courses, learning materials, and using the Learnix platform. You may want to ask an AI assistant specialized in that topic for a more suitable answer.";

export function detectAssistantLanguage(text: string): "ar" | "en" {
  const arabicMatches = text.match(/[\u0600-\u06FF]/g);
  const latinMatches = text.match(/[a-zA-Z]/g);
  const arabicCount = arabicMatches ? arabicMatches.length : 0;
  const latinCount = latinMatches ? latinMatches.length : 0;

  if (arabicCount > 0 && arabicCount >= latinCount * 0.35) {
    return "ar";
  }
  return "en";
}

export function getPoliteOffTopicRedirection(lang: "ar" | "en"): string {
  return lang === "ar" ? LEARNIX_OFF_TOPIC_REDIRECT_AR : LEARNIX_OFF_TOPIC_REDIRECT_EN;
}

const EDUCATIONAL_OR_PLATFORM_SIGNALS: ReadonlyArray<RegExp> = [
  /\b(?:learnix|course|courses|lesson|lessons|chapter|module|lecture|syllabus|curriculum|study|studying|learn|learning|quiz|quizzes|exam|exams|test|assignment|assignments|homework|grade|grades|score|progress|attendance|certificate|teacher|instructor|professor|student|enroll|enrollment|dashboard|platform|upload|pdf|docx|pptx|slide|slides|note|notes|flashcard|flashcards|summary|summarize|explain|definition|concept|formula|theorem|solve|practice|rubric|feedback)\b/i,
  /\b(?:code|coding|program|programming|software|algorithm|data\s*structure|function|variable|class|object|array|loop|recursion|sql|select|insert|update|delete|join|database|postgres|mysql|nosql|schema|table|index|normalization|html|css|javascript|typescript|react|nextjs|next\.js|node|python|java|kotlin|swift|flutter|dart|android|ios|mobile|web|api|http|rest|json|cloud|aws|azure|docker|kubernetes|linux|git|cybersecurity|security|encryption|network|testing|unit\s*test|agile|scrum|bpmn|iot|sensor|analytics|statistics|probability|math|mathematics|calculus|algebra|matrix|linear|physics|chemistry|biology|economics|accounting|engineering)\b/i,
  /(?:ليرنكس|منصة|المنصة|كورس|كورسات|دورة|دورات|درس|دروس|محاضرة|محاضرات|فصل|وحدة|مادة|مواد|مذاكرة|دراسة|تعلم|تعليم|اختبار|اختبارات|امتحان|امتحانات|كويز|واجب|واجبات|درجة|درجات|تقييم|تقدم|حضور|شهادة|معلم|مدرس|دكتور|طالب|طلاب|تسجيل|ملف|ملفات|ملخص|لخص|اشرح|شرح|مفهوم|تعريف|قانون|معادلة|مسألة|تدريب|مراجعة|أسئلة|اسئلة|برمجة|كود|خوارزمية|قاعدة\s*بيانات|قواعد\s*البيانات|داتابيز|جدول|استعلام|تطبيق|ويب|موبايل|شبكات|أمن|تشفير|سحابة|تحليل\s*بيانات|رياضيات|تفاضل|تكامل|جبر|إحصاء|احصاء|فيزياء|كيمياء|أحياء|هندسة)/i,
];

const CLEAR_UNRELATED_TOPIC_PATTERNS: ReadonlyArray<RegExp> = [
  // Cooking & food recipes
  /\b(?:recipe\s+for|how\s+to\s+(?:cook|bake|fry|grill)|ingredients\s+for\s+(?:pizza|pasta|cake|biryani|burger|sushi|lasagna|cookies|shawarma|koshary))\b/i,
  /(?:طريقة\s+عمل\s+(?:البيتزا|الكشري|البسبوسة|الكيكة?|الشاورما|المكرونة|الفراخ|المحشي|الكنافة|البرياني)|وصفة\s+(?:طبخ|أكل|اكل|حلى|حلويات))/i,
  // Sports match scores, teams, betting
  /\b(?:who\s+won\s+the\s+(?:match|game|world\s+cup|champions\s+league|premier\s+league|nba|super\s+bowl)|football\s+score|soccer\s+match\s+tonight|sports\s+betting|real\s+madrid\s+vs|barcelona\s+vs)\b/i,
  /(?:نتيجة\s+(?:مباراة|ماتش)|موعد\s+(?:مباراة|ماتش)|مين\s+(?:كسب|هيكسب)\s+(?:الماتش|المباراة)|الأهلي\s+والزمالك|الاهلي\s+والزمالك|دوري\s+أبطال\s+أوروبا|كأس\s+العالم)/i,
  // Horoscopes & astrology
  /\b(?:my\s+horoscope|zodiac\s+sign\s+prediction|astrology\s+reading|tarot\s+reading)\b/i,
  /(?:توقعات\s+الأبراج|توقعات\s+الابراج|حظك\s+اليوم|برج\s+(?:الحمل|الثور|الجوزاء|السرطان|الأسد|العذراء|الميزان|العقرب|القوس|الجدي|الدلو|الحوت))/i,
  // Weather forecasts
  /\b(?:weather\s+forecast\s+(?:today|tomorrow|in)|will\s+it\s+rain\s+tomorrow\s+in)\b/i,
  /(?:حالة\s+الطقس\s+(?:اليوم|بكرة|غدا|غداً)|درجة\s+الحرارة\s+(?:النهاردة|اليوم|بكرة))/i,
  // Entertainment / celebrity gossip / movie recommendations
  /\b(?:celebrity\s+gossip|recommend\s+a\s+(?:netflix|horror|action|comedy|romantic)\s+(?:movie|series)|box\s+office\s+movies)\b/i,
  /(?:رشحلي\s+(?:فيلم|مسلسل)|أخبار\s+الفنانين|اخبار\s+المشاهير|مسلسلات\s+رمضان)/i,
  // Crypto/stock price speculation & travel booking
  /\b(?:bitcoin\s+price\s+prediction|which\s+meme\s+coin\s+to\s+buy|book\s+a\s+cheap\s+flight|best\s+hotels\s+in\s+dubai)\b/i,
  /(?:توقعات\s+سعر\s+البيتكوين|حجز\s+طيران|أفضل\s+فنادق\s+للسياحة)/i,
];

export type StudentAssistantIntent =
  | "direct_solution_request"
  | "teacher_recommendation"
  | "course_catalog"
  | "personal_record"
  | "platform_help"
  | "course_material";

export function classifyStudentAssistantIntent(prompt: string): StudentAssistantIntent {
  const text = prompt.trim();
  if (
    /(?:\b(?:solve|answer|give me the answer|work out)\b.{0,50}\b(?:(?:this|that|my)\s+)?(?:question|problem|exam|test|assignment)\b|\b(?:solve|answer)\s+(?:question|problem|exam|test|assignment)\b)|(?:حل(?:لي|لى)?\s*(?:لي\s*)?(?:(?:السؤال|المسألة|الامتحان|الاختبار|الواجب)(?:\s*(?:ده|دي|هذا|هذه))?|(?:ده|دي|هذا|هذه)(?:\s*(?:السؤال|المسألة|الامتحان|الاختبار|الواجب))?)|جاوب(?:لي)?\s*(?:على\s*)?(?:السؤال|الامتحان|الاختبار)|(?:عايز|أريد)\s*(?:حل|الإجابة)\s*(?:السؤال|المسألة|الامتحان|الاختبار|الواجب)|اديني\s*الإجابة|هات\s*الإجابة)/i.test(
      text,
    )
  ) {
    return "direct_solution_request";
  }

  if (
    /(?:\b(?:best|top|recommend(?:ed|ations?)?)\b.{0,45}\b(?:teacher|instructor|professor)s?\b|\b(?:teacher|instructor|professor)s?\b.{0,45}\b(?:best|top|recommend(?:ed|ations?)?)\b)|(?:(?:افضل|أفضل|احسن|أحسن|رشح(?:لي|لي؟)?|ترشيح)\s*(?:لي\s*)?(?:المدرسين|المدرس|المعلمين|المعلم|الدكاترة|الدكتور|مدرسين|مدرس|معلمين|معلم))/i.test(
      text,
    )
  ) {
    return "teacher_recommendation";
  }

  if (
    /(?:\b(?:best|top|recommend|suggest|find|search|list|available)\b.{0,45}\b(?:course|courses|class|classes)\b|\b(?:course|courses|class|classes)\b.{0,45}\b(?:best|top|recommend|suggest|find|search|list|available)\b)|(?:رشح(?:لي|لي؟)?\s*(?:كورس|كورسات|دورة|دورات)|(?:ايه|إيه|ما|اي|أي)\s*(?:هي\s*)?(?:(?:احسن|أحسن|أفضل|افضل|انسب|أنسب)\s*)?(?:الكورسات|الدورات|الكورس|الدورة|كورسات|دورات|كورس|دورة)|(?:هل\s*)?(?:يوجد|في|عندكم)\s*(?:كورس|كورسات|دورة|دورات)|(?:عايز|محتاج|اريد|أريد|ابحث\s+عن|دور\s+على)\s*(?:كورس|كورسات|دورة|دورات))/i.test(
      text,
    )
  ) {
    return "course_catalog";
  }

  if (
    /\b(?:my|me|mine)\b.{0,40}\b(?:grade|grades|gpa|score|scores|progress|attendance|assignment|exam|result|certificate|enrollments?|courses?)\b|\b(?:grade|grades|gpa|score|scores|progress|attendance|assignment|exam|result|certificate|enrollments?)\b.{0,40}\b(?:my|me|mine)\b|(?:درجاتي|درجاتى|نتيجتي|نتيجتى|تقدمي|حضوري|واجباتي|امتحاناتي|شهاداتي|كورساتي|دوراتي|تسجيلي)/i.test(
      text,
    )
  ) {
    return "personal_record";
  }

  if (
    /\b(?:how do i use|how to use|navigate|where is)\b.{0,35}\b(?:learnix|platform|dashboard)\b|(?:ازاي|إزاي|كيف)\s*(?:استخدم|أستخدم|استعمل)\s*(?:ليرنكس|المنصة)/i.test(
      text,
    )
  ) {
    return "platform_help";
  }

  return "course_material";
}

export function extractTeacherRecommendationSubject(prompt: string): string {
  const text = prompt.trim();
  const subjectMatch = text.match(
    /(?:\b(?:for|in|about|on)\s+(?:the\s+)?(?:subject|specialty|specialization|field|course)?\s*|(?:في|عن)\s*(?:مادة|تخصص|مجال)?\s*)([\p{L}\p{N}][\p{L}\p{N}\s-]{1,60})/iu,
  );
  const nonSubjectWords = new Set([
    "who",
    "is",
    "are",
    "the",
    "best",
    "top",
    "please",
    "recommend",
    "recommended",
    "recommendation",
    "recommendations",
    "teacher",
    "teachers",
    "instructor",
    "instructors",
    "professor",
    "professors",
    "for",
    "in",
    "about",
    "on",
    "subject",
    "specialty",
    "specialization",
    "field",
    "course",
    "مين",
    "من",
    "هم",
    "هو",
    "هي",
    "ما",
    "ايه",
    "إيه",
    "افضل",
    "أفضل",
    "احسن",
    "أحسن",
    "رشح",
    "رشحلي",
    "ترشيح",
    "مدرس",
    "مدرسين",
    "المدرس",
    "المدرسين",
    "معلم",
    "معلمين",
    "المعلم",
    "المعلمين",
    "دكتور",
    "دكتورة",
    "دكتورين",
    "دكاترة",
    "الدكتور",
    "الدكتورة",
    "الدكاترة",
    "في",
    "عن",
    "مادة",
    "تخصص",
    "مجال",
    "اي",
    "أي",
    "اى",
    "ال",
    "الـ",
  ]);
  const subject = (subjectMatch?.[1] ?? text)
    .replace(/[؟?!.,،؛:]+/gu, " ")
    .split(/\s+/u)
    .filter((word) => word && !nonSubjectWords.has(word.toLocaleLowerCase()))
    .join(" ")
    .trim();

  if (/^(?:any|whatever|anything|which|what|some|a|an)$/iu.test(subject)) {
    return "";
  }
  return subject;
}

export function isTeacherRecommendationSubjectFollowUp(
  prompt: string,
  previousAssistantMessage: string,
  hasPendingClarification = false,
): boolean {
  const text = prompt.trim();
  const assistantAskedForSubject =
    hasPendingClarification ||
    /حدد المادة أو التخصص المطلوب لترشيح مدرسين مناسبين|ما التخصص الذي تبحث عنه|please specify a subject or specialty to find matching instructors|which subject or specialty are you looking for/i.test(
      previousAssistantMessage,
    );

  return (
    assistantAskedForSubject &&
    text.length > 0 &&
    text.length <= 120 &&
    !/[؟?!]/u.test(text) &&
    !/\b(?:what|why|how|solve|explain|answer|who|can you)\b|(?:ما هو|اشرح|حل|جاوب|ليه|لماذا)/iu.test(
      text,
    ) &&
    !/^(?:لا|لأ|مش|لا شيء|no|no thanks|none)$/iu.test(text)
  );
}

export function extractCourseCatalogSearchQuery(prompt: string): string {
  const text = prompt.trim();
  const topicMatch = text.match(
    /(?:\b(?:for|in|about|on|to learn|interested in)\s+|(?:^|\s)(?:في|عن|لتعلم|بتعلم|مجال|لل?)\s*)([\p{L}\p{N}][\p{L}\p{N}\s-]{1,80})/iu,
  );
  return (topicMatch?.[1] ?? text)
    .replace(
      /\b(?:what|which|are|is|the|best|top|please|recommend(?:ed|ations?)?|suggest|find|search|list|available|a|an|course|courses|class|classes|learn|learning|about|on|for|in)\b/giu,
      "",
    )
    .replace(
      /(?:ايه|إيه|ما|احسن|أحسن|أفضل|افضل|انسب|أنسب|هي|الكورسات|الدورات|الكورس|الدورة|كورسات|دورات|كورس|دورة|رشح(?:لي)?|عايز|محتاج|اريد|أريد|ابحث|دور|عن|في)/gu,
      "",
    )
    .replace(/(^|\s)(?:اي|أي)(?=\s|$)/gu, "$1")
    .replace(/[؟?!.,،؛:]+/gu, " ")
    .replace(/\s+/gu, " ")
    .trim();
}

export function isCourseCatalogSubjectFollowUp(
  prompt: string,
  previousAssistantMessage: string,
  hasPendingClarification = false,
): boolean {
  const text = prompt.trim();
  const assistantAskedForLearningArea =
    hasPendingClarification ||
    /ما المجال الذي ترغب في تعلمه|what would you like to learn|what subject or field are you interested in/i.test(
      previousAssistantMessage,
    );

  return (
    assistantAskedForLearningArea &&
    text.length > 0 &&
    text.length <= 120 &&
    !/[؟?!]/u.test(text) &&
    !/\b(?:what|why|how|solve|explain|answer|who|can you)\b|(?:ما هو|اشرح|حل|جاوب|ليه|لماذا)/iu.test(
      text,
    ) &&
    !/^(?:لا|لأ|مش|لا شيء|no|no thanks|none)$/iu.test(text)
  );
}

export function buildCourseCatalogClarification(lang: "ar" | "en"): string {
  return lang === "ar"
    ? "يسعدني أساعدك في اختيار دورة مناسبة على Learnix. ما المجال الذي ترغب في تعلمه؟ مثلًا: الذكاء الاصطناعي أو البرمجة أو الشبكات."
    : "I'd be happy to help you choose a course on Learnix. What would you like to learn—for example, AI, programming, or networking?";
}

export function buildTeacherRecommendationClarification(lang: "ar" | "en"): string {
  return lang === "ar"
    ? "ما المادة أو التخصص الذي تبحث عنه؟ اذكر مجالًا مثل الذكاء الاصطناعي أو البرمجة لأرشح لك مدرسين مناسبين من Learnix."
    : "Which subject or specialty are you looking for? Name an area such as AI or programming, and I'll find matching Learnix instructors.";
}

export function buildStudentScopeRefusal(lang: "ar" | "en"): string {
  return lang === "ar"
    ? "أقدر أساعدك بالمحتوى الموجود في دروس ومواد كورسات Learnix المسجل فيها، أو بمعلومات الكورسات والمدرسين المنشورة على المنصة. لم أجد مصدرًا مناسبًا لسؤالك داخل هذه البيانات، لذلك لن أخمّن أو أجيب من معلومات خارج Learnix. جرّب تحديد اسم الكورس أو الدرس."
    : "I can help with lessons and materials from your enrolled Learnix courses, or verified course and instructor information published on Learnix. I couldn't find a relevant source for this request in that data, so I won't guess or answer from outside information. Try specifying a course or lesson.";
}

export function buildStudentSolutionRefusal(lang: "ar" | "en"): string {
  return lang === "ar"
    ? "لا أقدّم حلولًا جاهزة لأسئلة الامتحانات أو الواجبات. أقدر أشرح لك المفهوم من مواد كورساتك أو أساعدك تراجع الدرس خطوة بخطوة بدون حل السؤال نيابةً عنك."
    : "I can't provide ready-made answers to exam or assignment questions. I can explain the concept from your course materials or help you review the lesson step by step without solving the question for you.";
}

/**
 * High-precision pre-check that ONLY flags unmistakably non-educational, non-Learnix prompts
 * when zero educational, technical, academic, or platform signals appear in the message.
 * Nuanced or borderline prompts are always passed to the Groq LLM with scope instructions.
 */
export function detectClearlyUnrelatedOffTopicPrompt(prompt: string): {
  isOffTopic: boolean;
  detectedLang: "ar" | "en";
  redirectionMessage?: string;
} {
  const trimmed = prompt.trim();
  const detectedLang = detectAssistantLanguage(trimmed);
  if (!trimmed) {
    return { isOffTopic: false, detectedLang };
  }

  // Never block if any educational, technical, course, or Learnix keyword is present
  if (EDUCATIONAL_OR_PLATFORM_SIGNALS.some((rx) => rx.test(trimmed))) {
    return { isOffTopic: false, detectedLang };
  }

  if (CLEAR_UNRELATED_TOPIC_PATTERNS.some((rx) => rx.test(trimmed))) {
    return {
      isOffTopic: true,
      detectedLang,
      redirectionMessage: getPoliteOffTopicRedirection(detectedLang),
    };
  }

  return { isOffTopic: false, detectedLang };
}

/**
 * Shared prompt policy block injected into both Student and Teacher AI Assistants.
 */
export function buildLearnixScopeAndRedirectionPolicy(): string {
  return [
    "=== LEARNIX AI SCOPE & OFF-TOPIC REDIRECTION POLICY ===",
    "You are a Learnix-only assistant. Answer factual questions only from retrieved Learnix course materials or authorized Learnix database records supplied in this request.",
    "Do not answer from general model knowledge, the public internet, or assumptions, even for simple arithmetic or general trivia.",
    "For course-content questions, use only relevant passages retrieved from courses the student is enrolled in or the teacher is authorized to teach. If no relevant passage is supplied, say that Learnix has no matching source and ask for a course/lesson; do not fill gaps from memory.",
    "For student grades or private records, use only records belonging to the authenticated student. For teacher requests about a student, answer only when that student is in the authenticated teacher's authorized course/assignment scope.",
    "For recommendations, use only published Learnix courses, public instructor profiles, and approved published rating records supplied by tools. State rating counts and do not claim a best option without supporting data.",
    "Never provide ready-made answers to active exam questions, answer keys, or requests to solve a specific exam/assignment question. Offer to explain the relevant retrieved lesson instead.",
    "If the supplied Learnix data does not support a request, politely refuse and do not invent facts.",
    "AMBIGUOUS QUESTIONS RULE:",
    "- If a user's question is brief or ambiguous, ask a short, friendly clarifying question instead of rejecting it. NEVER use the off-topic redirection for legitimate educational or technical questions.",
    "OFF-TOPIC QUESTIONS RULE:",
    "- If the user asks about anything outside the authorized Learnix data, DO NOT answer it from general knowledge.",
    "- Instead, respond politely, shortly, warmly, professionally, and non-judgmentally in the same language as the user's latest message, regardless of which language it is. Do not limit responses to Arabic or English.",
    "- If the latest message is too short to identify a language, use the language of the recent conversation. Preserve names, course codes, and technical terms when appropriate.",
    "- Never scold the user or make them feel they did something wrong.",
  ].join("\n");
}
