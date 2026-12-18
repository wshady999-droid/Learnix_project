import type { Locale } from "@/lib/preferences";

type SuggestionCopy = {
  title: string;
  description: string;
  prompt: string;
};

export interface WorkspaceDictionary {
  studentExams: {
    cameraReverificationRequired: string;
    pausedPhone: string;
    pausedCamera: string;
    pausedMicrophone: string;
    pausedAuthorization: string;
    cameraAccessMandatory: string;
    microphoneAccessRequired: string;
    authorizationStatus: string;
    authorized: string;
    keptPausedByInstructor: string;
    pendingInstructorReview: string;
    checkAuthorizationStatus: string;
    messageInstructor: string;
    resumeExamination: string;
    resuming: string;
    saveWrittenResponse: string;
    previous: string;
    nextQuestion: string;
    leaveActiveExam: string;
    examTimeExpired: string;
    examVersions: string;
    answerPlaceholder: string;
    cameraReverificationDescription: (
      title: string,
      remaining: string,
      answered: number,
      total: number,
      hasMicrophone: boolean,
    ) => string;
    timerPausedUntilVerification: string;
    pausedDescription: (
      event: string,
      pausedAt: string,
      remaining: string,
      answered: number,
      total: number,
    ) => string;
    cannotContinueUntilAuthorized: string;
    cameraMonitoringPaused: string;
    microphoneMonitoringPaused: string;
    notifyingInstructor: string;
    instructorNotified: string;
    instructorNotNotified: string;
    resumeAuthorized: string;
    pausedReview: string;
    inProgress: string;
    expired: string;
    passed: string;
    completed: string;
    submitted: string;
    invalidated: string;
    notStarted: string;
    available: string;
    cameraRequired: string;
    availableExam: string;
    availableExams: string;
    completedCount: string;
    exam: string;
    exams: string;
    questionsShort: string;
    durationShort: string;
    marksShort: string;
    passShort: string;
    attemptsShort: string;
    emptyAvailable: string;
    emptyHistory: string;
    historyExam: string;
    historyAttempt: string;
    historyStatus: string;
    historyScore: string;
    historyStarted: string;
    historyAction: string;
    pendingReview: string;
    backToExams: string;
    finalGrade: string;
    earnedMarks: string;
    teacherFeedback: string;
    needsRevision: string;
    autoGraded: string;
    recommendedRevision: string;
    question: string;
    correctAnswer: string;
    yourSelection: string;
    yourResponse: string;
    explanation: string;
    attemptOf: (attempt: number, total: number) => string;
  };
  teacherExamReview: {
    filterTitle: string;
    filterDescription: string;
    filterAriaLabel: string;
    allEventTypes: string;
    noMatches: string;
    linkedEventError: string;
    panelTitle: string;
    panelDescription: string;
    student: string;
    examination: string;
    proctoringEvent: string;
    violations: string;
    warnings: string;
    latest: string;
    confidence: string;
    reviewViolation: string;
    allowContinue: string;
    keepPaused: string;
    cancelZero: string;
    approvedToast: string;
    keptPausedToast: string;
    cancelledToast: string;
  };
  studentAi: {
    groundedCourse: string;
    personalTutor: string;
    generalDescription: string;
    newChat: string;
    history: string;
    conversationHistory: string;
    historyDescription: string;
    startNewChat: string;
    noConversations: string;
    deleteConversation: string;
    deleteConversationConfirm: string;
    conversationDeleted: string;
    officialExamTitle: string;
    officialExamDescription: string;
    welcomeTitle: string;
    welcomeDescription: string;
    suggestions: readonly SuggestionCopy[];
    citedSources: string;
    reviewQuestions: string;
    targetQuiz: string;
    points: string;
    imported: string;
    approveImport: string;
    explanation: string;
    source: string;
    transcribing: string;
    retrieving: string;
    analyzing: string;
    courseDocuments: string;
    dismissError: string;
    maxAttachments: string;
    voiceUnavailable: string;
    microphoneDenied: string;
    microphoneUnavailable: string;
    noAudio: string;
    finalizeRecordingFailed: string;
    backendUnavailable: string;
    feedbackThanks: string;
    removeAttachment: (fileName: string) => string;
    emptyFile: (fileName: string) => string;
    fileTooLarge: (fileName: string) => string;
    sourcesCount: (count: number) => string;
    helpfulResponse: string;
    notHelpfulResponse: string;
    voiceRecording: string;
    voiceMessage: string;
    finalizingAudio: string;
    recordingLive: string;
    liveWaveform: string;
    liveSpeech: string;
    cancel: string;
    send: string;
    attach: string;
    attachFiles: string;
    attachStudyFile: string;
    uploadDocument: string;
    uploadImage: string;
    uploadAudio: string;
    courseContext: string;
    generalAssistant: string;
    optionalCourseContext: string;
    recordVoice: string;
    voice: string;
    pausedPlaceholder: string;
    promptPlaceholder: string;
    document: string;
    image: string;
    audio: string;
    sourceExplanation: string;
  };
  teacherAi: {
    authorizedScope: string;
    newSession: string;
    history: string;
    conversationHistory: string;
    historyDescription: string;
    startNewSession: string;
    noSessions: string;
    deleteConversation: string;
    welcomeTitle: string;
    welcomeDescription: string;
    quickPrompts: readonly SuggestionCopy[];
    citedSources: string;
    reviewQuestions: string;
    targetQuiz: string;
    points: string;
    imported: string;
    approveImport: string;
    explanation: string;
    source: string;
    noMaterials: string;
    promptPlaceholder: string;
    aiMode: string;
    modes: Readonly<Record<string, string>>;
    examLanguages: Readonly<Record<string, string>>;
    uploadFiles: string;
    uploadFilesAria: string;
    noCourseSelected: string;
    send: string;
    voice: string;
    cancel: string;
    sendVoice: string;
    recordVoice: string;
    createQuizBeforeImport: string;
    questionImported: string;
    deleteConversationConfirm: string;
    conversationDeleted: string;
    selectCourseFirst: string;
    uploadFailed: string;
    backendUnavailable: string;
    voiceNotSupported: string;
    microphoneDenied: string;
    voiceTooShort: string;
    generationFailed: string;
    uploadedFiles: string;
    analyzing: string;
    questionMaterials: string;
    noCourseFiles: string;
    courseContext: string;
    generalAssistant: string;
  };
}

const en: WorkspaceDictionary = {
  studentExams: {
    cameraReverificationRequired: "Camera Re-Verification Required",
    pausedPhone: "Examination Paused — Mobile Phone Detected",
    pausedCamera: "Examination Paused — Camera Access Required",
    pausedMicrophone: "Examination Paused — Microphone Access Required",
    pausedAuthorization: "Examination Paused — Instructor Authorization Required",
    cameraAccessMandatory: "Camera Access Mandatory:",
    microphoneAccessRequired: "Microphone Access Required:",
    authorizationStatus: "Current authorization status:",
    authorized: "Authorized",
    keptPausedByInstructor: "Kept paused by instructor",
    pendingInstructorReview: "Pending instructor review",
    checkAuthorizationStatus: "Check Authorization Status",
    messageInstructor: "Message Instructor",
    resumeExamination: "Resume Examination",
    resuming: "Resuming...",
    saveWrittenResponse: "Save Written Response",
    previous: "Previous",
    nextQuestion: "Next Question",
    leaveActiveExam: "Leave Active Examination?",
    examTimeExpired: "Exam Time Expired",
    examVersions: "Exam Versions",
    answerPlaceholder:
      "Write your detailed response here. Your answer auto-saves when you move away or click Save...",
    cameraReverificationDescription: (title, remaining, answered, total, hasMicrophone) =>
      `Your instructor authorized resuming "${title}". Before your timer resumes (${remaining} remaining), verify camera${hasMicrophone ? " and microphone" : ""} access. Your saved answers (${answered} / ${total}) are preserved.`,
    timerPausedUntilVerification:
      "Your examination timer remains paused until live camera verification is completed.",
    pausedDescription: (event, pausedAt, remaining, answered, total) =>
      `A proctoring security event (${event}) was recorded${pausedAt ? ` at ${pausedAt} UTC` : ""}. Your timer stopped at ${remaining}; your current answers (${answered} / ${total}) have been saved.`,
    cannotContinueUntilAuthorized:
      "You cannot continue this examination until your instructor authorizes resumption. This page updates automatically when authorization is granted.",
    cameraMonitoringPaused:
      "Active camera monitoring is required throughout the examination. Restore browser camera permission while waiting for your instructor's authorization to resume.",
    microphoneMonitoringPaused:
      "Voice monitoring is enabled for this examination. Restore browser microphone permission while waiting for your instructor's authorization to resume.",
    notifyingInstructor: "Notifying your instructor...",
    instructorNotified: "Your instructor has been notified.",
    instructorNotNotified: "Your instructor was not notified.",
    resumeAuthorized: "Resume Authorized",
    pausedReview: "Paused — Instructor Review",
    inProgress: "In Progress",
    expired: "Exam Time Expired",
    passed: "Passed",
    completed: "Completed",
    submitted: "Submitted",
    invalidated: "Invalidated",
    notStarted: "Not Started",
    available: "Available",
    cameraRequired: "Camera Required",
    availableExam: "Available Exam",
    availableExams: "Available Exams",
    completedCount: "Completed",
    exam: "Exam",
    exams: "Exams",
    questionsShort: "Qs",
    durationShort: "Duration",
    marksShort: "Marks",
    passShort: "Pass",
    attemptsShort: "Attempts",
    emptyAvailable: "Enroll in a course to access assigned examinations.",
    emptyHistory: "Your completed examination attempts and results will appear here.",
    historyExam: "Examination",
    historyAttempt: "Attempt",
    historyStatus: "Status",
    historyScore: "Score",
    historyStarted: "Started",
    historyAction: "Action",
    pendingReview: "Pending Review",
    backToExams: "Back to Examinations",
    finalGrade: "Final Grade",
    earnedMarks: "Earned Marks",
    teacherFeedback: "Teacher Feedback",
    needsRevision: "Needs Revision",
    autoGraded: "Auto-graded upon submission.",
    recommendedRevision: "Recommended for targeted revision.",
    question: "Question",
    correctAnswer: "Correct Answer",
    yourSelection: "Your Selection",
    yourResponse: "Your Response",
    explanation: "Explanation",
    attemptOf: (attempt, total) => `Attempt ${attempt} of ${total}`,
  },
  teacherExamReview: {
    filterTitle: "Filter Exam Review Queue",
    filterDescription: "Filter paused attempts below by proctoring event type across your quizzes.",
    filterAriaLabel: "Filter exam review attempts by event type",
    allEventTypes: "All event types",
    noMatches: "No paused attempts match this event type.",
    linkedEventError: "The linked event could not be loaded for this exam.",
    panelTitle: "Students Requiring Exam Review",
    panelDescription: "Paused attempts need your decision before the student can continue.",
    student: "Student",
    examination: "Examination",
    proctoringEvent: "Proctoring event",
    violations: "Violations",
    warnings: "Warnings",
    latest: "Latest",
    confidence: "Confidence",
    reviewViolation: "Review Violation",
    allowContinue: "Allow Continue",
    keepPaused: "Keep Exam Paused",
    cancelZero: "Cancel – Zero",
    approvedToast: "Student approved to continue. Camera re-verification is required on resume.",
    keptPausedToast: "The examination remains paused.",
    cancelledToast: "Exam cancelled and zero score assigned.",
  },
  studentAi: {
    groundedCourse: "Grounded Course RAG",
    personalTutor: "Personal AI Tutor",
    generalDescription: "General AI Assistant • Multimodal Text, Documents, Images & Voice",
    newChat: "New Chat",
    history: "History",
    conversationHistory: "Conversation History",
    historyDescription: "Resume previous study sessions or start a new chat.",
    startNewChat: "Start New Chat",
    noConversations: "No previous conversations yet.",
    deleteConversation: "Delete Conversation",
    deleteConversationConfirm: "Are you sure you want to delete this conversation?",
    conversationDeleted: "Conversation deleted.",
    officialExamTitle: "Official Exam in Progress:",
    officialExamDescription: "The AI Study Assistant is unavailable while you are taking the exam.",
    welcomeTitle: "How can I help you study today?",
    welcomeDescription:
      "Ask questions about your courses, lessons, study materials, or academic progress.",
    suggestions: [
      {
        title: "Explain a difficult concept",
        description: "Break down complex topics step by step with clear examples",
        prompt:
          "Can you explain a difficult concept in simple, clear terms with practical examples?",
      },
      {
        title: "Summarize a study material",
        description: "Extract key takeaways and structured study notes",
        prompt:
          "Summarize the most important points, definitions, and takeaways from my study materials.",
      },
      {
        title: "Create flashcards",
        description: "Generate active-recall Q&A cards to reinforce key concepts",
        prompt:
          "Create a set of study flashcards with clear questions and answers to help me review.",
      },
      {
        title: "Generate a study plan",
        description: "Build a structured study schedule for upcoming exams",
        prompt:
          "Create a personalized study plan and schedule to help me prepare for my upcoming exams.",
      },
      {
        title: "Analyze my academic performance",
        description: "Review my real course progress, study hours, and exam grades",
        prompt:
          "Analyze my academic performance and generate a personal study report based on my enrolled courses, study progress, and exam scores.",
      },
    ],
    citedSources: "Cited Sources:",
    reviewQuestions: "Review & Approve Questions",
    targetQuiz: "Target Quiz",
    points: "pt",
    imported: "Imported",
    approveImport: "Approve & Import",
    explanation: "Explanation:",
    source: "Source:",
    transcribing: "Transcribing voice & generating response...",
    retrieving: "Retrieving course sources & synthesizing answer...",
    analyzing: "Analyzing your message & attachments...",
    courseDocuments: "Course RAG Documents:",
    dismissError: "Dismiss error",
    maxAttachments: "Maximum 5 attachments per message.",
    voiceUnavailable: "Live voice recording is not supported in this browser environment.",
    microphoneDenied:
      "Microphone access was denied. Please allow microphone permission in your browser settings.",
    microphoneUnavailable: "Could not access microphone. Please check your audio device.",
    noAudio: "No audio was captured. Please try recording again.",
    finalizeRecordingFailed: "Failed to finalize voice recording. Please try again.",
    backendUnavailable: "Unable to reach Learnix AI backend. Please try again.",
    feedbackThanks: "Thank you for rating this AI response.",
    removeAttachment: (fileName) => `Remove ${fileName}`,
    emptyFile: (fileName) => `File "${fileName}" is empty.`,
    fileTooLarge: (fileName) => `File "${fileName}" exceeds the 15 MB maximum limit.`,
    sourcesCount: (count) => `${count} sources`,
    helpfulResponse: "Helpful response",
    notHelpfulResponse: "Not helpful response",
    voiceRecording: "Voice Recording",
    voiceMessage: "Voice Message",
    finalizingAudio: "Finalizing Audio...",
    recordingLive: "Recording Live",
    liveWaveform: "Live microphone audio waveform",
    liveSpeech: "Live Speech:",
    cancel: "Cancel",
    send: "Send",
    attach: "Attach",
    attachFiles: "Attach files",
    attachStudyFile: "Attach Study File",
    uploadDocument: "Upload Document",
    uploadImage: "Upload Image",
    uploadAudio: "Upload Audio",
    courseContext: "Course context",
    generalAssistant: "General AI Assistant",
    optionalCourseContext: "Optional Course Context",
    recordVoice: "Record voice message",
    voice: "Voice",
    pausedPlaceholder: "Exam paused: ask AI about a course topic...",
    promptPlaceholder: "Ask anything about your courses, lessons, or study materials...",
    document: "Document",
    image: "Image",
    audio: "Audio",
    sourceExplanation: "Source",
  },
  teacherAi: {
    authorizedScope: "Authorized Teacher Scope",
    newSession: "New Session",
    history: "History",
    conversationHistory: "Conversation History",
    historyDescription: "Resume previous AI teacher sessions or start a new one.",
    startNewSession: "Start New Session",
    noSessions: "No previous sessions yet.",
    deleteConversation: "Delete Conversation",
    welcomeTitle: "How can I assist your teaching today?",
    welcomeDescription:
      "Generate quizzes, analyze student performance, or detect difficult topics based on your selected course data.",
    quickPrompts: [
      {
        title: "Individual Student Performance",
        description:
          "Summarize performance, highlight top performers, and identify students who need support.",
        prompt:
          "Summarize individual student performance across all my courses, highlighting top performers and struggling learners.",
      },
      {
        title: "Low Grades & At-Risk Students",
        description: "Find students with low grades who need immediate support.",
        prompt:
          "Which enrolled students currently have low quiz or assignment grades and need immediate support?",
      },
      {
        title: "Missing Assignments",
        description: "Identify missing work and suggest a student outreach plan.",
        prompt:
          "Identify students with missing or unsubmitted assignments across all my courses and suggest an outreach plan.",
      },
      {
        title: "Course & Quiz Averages",
        description: "Review completion, quiz trends, and grade distribution.",
        prompt:
          "Analyze completion averages, quiz performance trends, and grade distribution across all my courses, broken down by course.",
      },
      {
        title: "Difficult Topics Detector",
        description: "Find topics and questions students struggle with and plan reteaching.",
        prompt:
          "Across all my courses, which topics or questions are students struggling with most in quizzes and assignments, and how should I reteach them?",
      },
      {
        title: "Course Analytics & Action Plan",
        description: "Get a data-backed course summary and recommendations for next week.",
        prompt:
          "Provide a data-backed summary of all my courses and concrete teaching recommendations for next week.",
      },
    ],
    citedSources: "Cited Sources:",
    reviewQuestions: "Review & Approve Questions",
    targetQuiz: "Target Quiz",
    points: "pt",
    imported: "Imported",
    approveImport: "Approve & Import",
    explanation: "Explanation:",
    source: "Source:",
    noMaterials: "No materials selected — upload files to generate questions.",
    promptPlaceholder:
      "Ask about all your courses, student performance, or generate exam questions...",
    aiMode: "AI Mode",
    modes: {
      performance_analyzer: "Performance Analyzer",
      weakness_detector: "Weakness Detector",
      learning_recommendations: "Learning Recommendations",
      teaching_plan: "Teaching Plan",
      assignment_assistant: "Assignment Assistant",
      question_generator: "Question Generator",
      pdf_questions: "PDF Questions",
      lesson_questions: "Lesson Questions",
      exam_generator: "Exam Generator",
    },
    examLanguages: {
      auto: "Auto (match selected file)",
      en: "English",
      ar: "Arabic (العربية)",
      fr: "French (Français)",
      de: "German (Deutsch)",
      it: "Italian (Italiano)",
    },
    uploadFiles: "Upload files",
    uploadFilesAria: "Upload course files",
    noCourseSelected: "Select a course first.",
    send: "Send",
    voice: "Voice",
    cancel: "Cancel",
    sendVoice: "Send Voice",
    recordVoice: "Record voice message",
    createQuizBeforeImport:
      "Create a quiz for this course first before importing approved AI questions.",
    questionImported: "Approved AI question imported into quiz & Question Bank.",
    deleteConversationConfirm: "Are you sure you want to delete this conversation?",
    conversationDeleted: "Conversation deleted.",
    selectCourseFirst: "Select a course before uploading files.",
    uploadFailed: "Upload failed.",
    backendUnavailable: "Unable to reach Learnix AI Teacher backend.",
    voiceNotSupported: "Voice recording is not supported in this browser.",
    microphoneDenied:
      "Microphone access denied. Allow microphone permissions to send voice messages.",
    voiceTooShort: "Voice recording was too short.",
    generationFailed: "AI generation failed. Please try again.",
    uploadedFiles: "Files indexed",
    analyzing: "Analyzing your message across all courses...",
    questionMaterials: "Question materials:",
    noCourseFiles: "No materials selected — upload files to generate questions.",
    courseContext: "Course context",
    generalAssistant: "General AI Assistant",
  },
};

const ar: WorkspaceDictionary = {
  studentExams: {
    cameraReverificationRequired: "مطلوب إعادة التحقق من الكاميرا",
    pausedPhone: "تم إيقاف الاختبار — تم رصد هاتف محمول",
    pausedCamera: "تم إيقاف الاختبار — يلزم تشغيل الكاميرا",
    pausedMicrophone: "تم إيقاف الاختبار — يلزم تشغيل الميكروفون",
    pausedAuthorization: "تم إيقاف الاختبار — بانتظار موافقة المدرس",
    cameraAccessMandatory: "تشغيل الكاميرا إلزامي:",
    microphoneAccessRequired: "يلزم تشغيل الميكروفون:",
    authorizationStatus: "حالة الموافقة الحالية:",
    authorized: "تمت الموافقة",
    keptPausedByInstructor: "أبقى المدرس الاختبار متوقفًا",
    pendingInstructorReview: "بانتظار مراجعة المدرس",
    checkAuthorizationStatus: "التحقق من حالة الموافقة",
    messageInstructor: "مراسلة المدرس",
    resumeExamination: "استئناف الاختبار",
    resuming: "جارٍ الاستئناف...",
    saveWrittenResponse: "حفظ الإجابة الكتابية",
    previous: "السابق",
    nextQuestion: "السؤال التالي",
    leaveActiveExam: "مغادرة الاختبار الحالي؟",
    examTimeExpired: "انتهى وقت الاختبار",
    examVersions: "إصدارات الاختبار",
    answerPlaceholder:
      "اكتب إجابتك بالتفصيل هنا. تُحفظ إجابتك تلقائيًا عند الانتقال أو الضغط على حفظ...",
    cameraReverificationDescription: (title, remaining, answered, total, hasMicrophone) =>
      `وافق المدرس على استئناف "${title}". قبل استئناف المؤقت (${remaining} متبقية)، تحقّق من الوصول إلى الكاميرا${hasMicrophone ? " والميكروفون" : ""}. إجاباتك المحفوظة (${answered} / ${total}) محفوظة.`,
    timerPausedUntilVerification:
      "سيظل مؤقت الاختبار متوقفًا حتى اكتمال التحقق المباشر من الكاميرا.",
    pausedDescription: (event, pausedAt, remaining, answered, total) =>
      `تم تسجيل حدث مراقبة (${event})${pausedAt ? ` في ${pausedAt} UTC` : ""}. توقف المؤقت عند ${remaining} وتم حفظ إجاباتك الحالية (${answered} / ${total}).`,
    cannotContinueUntilAuthorized:
      "لا يمكنك متابعة الاختبار حتى يوافق المدرس على الاستئناف. ستُحدّث هذه الصفحة تلقائيًا عند الموافقة.",
    cameraMonitoringPaused:
      "مراقبة الكاميرا النشطة مطلوبة طوال الاختبار. أعد تفعيل إذن الكاميرا في المتصفح أثناء انتظار موافقة المدرس على الاستئناف.",
    microphoneMonitoringPaused:
      "مراقبة الصوت مفعّلة لهذا الاختبار. أعد تفعيل إذن الميكروفون في المتصفح أثناء انتظار موافقة المدرس على الاستئناف.",
    notifyingInstructor: "جارٍ إخطار المدرس...",
    instructorNotified: "تم إخطار المدرس.",
    instructorNotNotified: "لم يتم إخطار المدرس.",
    resumeAuthorized: "مصرّح باستئناف الاختبار",
    pausedReview: "متوقف — بانتظار مراجعة المعلم",
    inProgress: "جارٍ",
    expired: "انتهى وقت الاختبار",
    passed: "ناجح",
    completed: "مكتمل",
    submitted: "تم التسليم",
    invalidated: "ملغى",
    notStarted: "لم يبدأ",
    available: "متاح",
    cameraRequired: "الكاميرا مطلوبة",
    availableExam: "اختبار متاح",
    availableExams: "اختبارات متاحة",
    completedCount: "مكتمل",
    exam: "اختبار",
    exams: "اختبارات",
    questionsShort: "أسئلة",
    durationShort: "المدة",
    marksShort: "الدرجات",
    passShort: "النجاح",
    attemptsShort: "المحاولات",
    emptyAvailable: "سجّل في دورة للوصول إلى الاختبارات المخصصة لك.",
    emptyHistory: "ستظهر هنا محاولاتك المكتملة ونتائجها.",
    historyExam: "الاختبار",
    historyAttempt: "المحاولة",
    historyStatus: "الحالة",
    historyScore: "النتيجة",
    historyStarted: "تاريخ البدء",
    historyAction: "الإجراء",
    pendingReview: "بانتظار المراجعة",
    backToExams: "العودة إلى الاختبارات",
    finalGrade: "الدرجة النهائية",
    earnedMarks: "الدرجات المكتسبة",
    teacherFeedback: "ملاحظات المعلم",
    needsRevision: "يحتاج إلى مراجعة",
    autoGraded: "تم التصحيح تلقائيًا بعد التسليم.",
    recommendedRevision: "يُنصح بمراجعة هذا الموضوع.",
    question: "السؤال",
    correctAnswer: "الإجابة الصحيحة",
    yourSelection: "اختيارك",
    yourResponse: "إجابتك",
    explanation: "التفسير",
    attemptOf: (attempt, total) => `المحاولة ${attempt} من ${total}`,
  },
  teacherExamReview: {
    filterTitle: "تصفية قائمة مراجعة الاختبارات",
    filterDescription: "صفِّ المحاولات المتوقفة أدناه حسب نوع المخالفة في جميع اختباراتك.",
    filterAriaLabel: "تصفية محاولات مراجعة الاختبار حسب نوع الحدث",
    allEventTypes: "كل أنواع الأحداث",
    noMatches: "لا توجد محاولات متوقفة تطابق نوع الحدث هذا.",
    linkedEventError: "تعذر تحميل الحدث المرتبط بهذا الاختبار.",
    panelTitle: "طلاب يتطلبون مراجعة الاختبار",
    panelDescription: "تحتاج المحاولات المتوقفة إلى قرارك قبل أن يتمكن الطالب من المتابعة.",
    student: "الطالب",
    examination: "الاختبار",
    proctoringEvent: "حدث مراقبة",
    violations: "المخالفات",
    warnings: "التحذيرات",
    latest: "الأحدث",
    confidence: "الثقة",
    reviewViolation: "مراجعة المخالفة",
    allowContinue: "السماح بالمتابعة",
    keepPaused: "إبقاء الاختبار متوقفًا",
    cancelZero: "إلغاء — صفر",
    approvedToast: "تم السماح للطالب بالمتابعة. يجب إعادة التحقق من الكاميرا عند الاستئناف.",
    keptPausedToast: "سيظل الاختبار متوقفًا.",
    cancelledToast: "تم إلغاء الاختبار وتعيين درجة صفر.",
  },
  studentAi: {
    groundedCourse: "استرجاع مرتبط بمحتوى الدورة",
    personalTutor: "المعلم الذكي الشخصي",
    generalDescription: "مساعد ذكي عام • نصوص ومستندات وصور وصوت",
    newChat: "محادثة جديدة",
    history: "السجل",
    conversationHistory: "سجل المحادثات",
    historyDescription: "تابع جلسات الدراسة السابقة أو ابدأ محادثة جديدة.",
    startNewChat: "بدء محادثة جديدة",
    noConversations: "لا توجد محادثات سابقة.",
    deleteConversation: "حذف المحادثة",
    deleteConversationConfirm: "هل أنت متأكد من حذف هذه المحادثة؟",
    conversationDeleted: "تم حذف المحادثة.",
    officialExamTitle: "اختبار رسمي جارٍ:",
    officialExamDescription: "مساعد الدراسة الذكي غير متاح أثناء أداء الاختبار.",
    welcomeTitle: "كيف أساعدك في دراستك اليوم؟",
    welcomeDescription: "اسأل عن دوراتك أو دروسك أو موادك الدراسية أو تقدمك الأكاديمي.",
    suggestions: [
      {
        title: "اشرح مفهومًا صعبًا",
        description: "بسّط الموضوعات المعقدة خطوة بخطوة مع أمثلة واضحة",
        prompt: "اشرح لي مفهومًا صعبًا بكلمات بسيطة وواضحة مع أمثلة عملية.",
      },
      {
        title: "لخّص مادة دراسية",
        description: "استخرج أهم الأفكار ونظّم ملاحظات للمذاكرة",
        prompt: "لخّص أهم النقاط والتعريفات والأفكار من موادي الدراسية.",
      },
      {
        title: "أنشئ بطاقات تعليمية",
        description: "أنشئ أسئلة وأجوبة للمساعدة على تذكر المفاهيم",
        prompt: "أنشئ بطاقات تعليمية بأسئلة وإجابات واضحة لمساعدتي على المراجعة.",
      },
      {
        title: "أنشئ خطة مذاكرة",
        description: "ضع جدولًا منظمًا للاستعداد للاختبارات القادمة",
        prompt: "أنشئ خطة مذاكرة وجدولًا شخصيًا للاستعداد لاختباراتي القادمة.",
      },
      {
        title: "حلّل أدائي الأكاديمي",
        description: "راجع تقدمي وساعات الدراسة ودرجات الاختبارات",
        prompt: "حلّل أدائي الأكاديمي وأنشئ تقريرًا شخصيًا اعتمادًا على دوراتي وتقدمي ودرجاتي.",
      },
    ],
    citedSources: "المصادر المذكورة:",
    reviewQuestions: "مراجعة الأسئلة واعتمادها",
    targetQuiz: "الاختبار المستهدف",
    points: "درجة",
    imported: "تم الاستيراد",
    approveImport: "اعتماد واستيراد",
    explanation: "التفسير:",
    source: "المصدر:",
    transcribing: "جارٍ تفريغ الصوت وإنشاء الإجابة...",
    retrieving: "جارٍ استرجاع مصادر الدورة وصياغة الإجابة...",
    analyzing: "جارٍ تحليل رسالتك والمرفقات...",
    courseDocuments: "مستندات الدورة:",
    dismissError: "إخفاء الخطأ",
    maxAttachments: "الحد الأقصى 5 مرفقات لكل رسالة.",
    voiceUnavailable: "تسجيل الصوت المباشر غير مدعوم في هذا المتصفح.",
    microphoneDenied: "تم رفض الوصول إلى الميكروفون. اسمح باستخدامه من إعدادات المتصفح.",
    microphoneUnavailable: "تعذر الوصول إلى الميكروفون. تحقق من جهاز الصوت.",
    noAudio: "لم يتم التقاط أي صوت. حاول التسجيل مرة أخرى.",
    finalizeRecordingFailed: "تعذر إنهاء التسجيل الصوتي. حاول مرة أخرى.",
    backendUnavailable: "تعذر الاتصال بخدمة Learnix AI. حاول مرة أخرى.",
    feedbackThanks: "شكرًا على تقييم إجابة الذكاء الاصطناعي.",
    removeAttachment: (fileName) => `إزالة ${fileName}`,
    emptyFile: (fileName) => `الملف "${fileName}" فارغ.`,
    fileTooLarge: (fileName) => `يتجاوز الملف "${fileName}" الحد الأقصى البالغ 15 ميجابايت.`,
    sourcesCount: (count) => `${count} مصادر`,
    helpfulResponse: "إجابة مفيدة",
    notHelpfulResponse: "إجابة غير مفيدة",
    voiceRecording: "تسجيل صوتي",
    voiceMessage: "رسالة صوتية",
    finalizingAudio: "جارٍ إنهاء الصوت...",
    recordingLive: "التسجيل جارٍ",
    liveWaveform: "موجة صوت الميكروفون المباشرة",
    liveSpeech: "التفريغ المباشر:",
    cancel: "إلغاء",
    send: "إرسال",
    attach: "إرفاق",
    attachFiles: "إرفاق ملفات",
    attachStudyFile: "إرفاق ملف دراسي",
    uploadDocument: "رفع مستند",
    uploadImage: "رفع صورة",
    uploadAudio: "رفع ملف صوتي",
    courseContext: "سياق الدورة",
    generalAssistant: "المساعد الذكي العام",
    optionalCourseContext: "سياق دورة اختياري",
    recordVoice: "تسجيل رسالة صوتية",
    voice: "صوت",
    pausedPlaceholder: "الاختبار متوقف: اسأل المساعد عن موضوع في الدورة...",
    promptPlaceholder: "اسأل عن دوراتك أو دروسك أو موادك الدراسية...",
    document: "مستند",
    image: "صورة",
    audio: "صوت",
    sourceExplanation: "المصدر",
  },
  teacherAi: {
    authorizedScope: "نطاق المعلم المصرّح به",
    newSession: "جلسة جديدة",
    history: "السجل",
    conversationHistory: "سجل المحادثات",
    historyDescription: "تابع جلسات مساعد المعلم السابقة أو ابدأ جلسة جديدة.",
    startNewSession: "بدء جلسة جديدة",
    noSessions: "لا توجد جلسات سابقة.",
    deleteConversation: "حذف المحادثة",
    welcomeTitle: "كيف أساعدك في التدريس اليوم؟",
    welcomeDescription:
      "أنشئ اختبارات، وحلّل أداء الطلاب، واكتشف الموضوعات الصعبة من بيانات دوراتك.",
    quickPrompts: [
      {
        title: "أداء طالب فردي",
        description: "لخّص أداء الطلاب وحدد المتفوقين ومن يحتاج إلى دعم.",
        prompt: "لخّص أداء كل طالب في دوراتي وحدد المتفوقين والطلاب الذين يواجهون صعوبات.",
      },
      {
        title: "الدرجات المنخفضة والطلاب المعرّضون للتعثر",
        description: "اعثر على الطلاب ذوي الدرجات المنخفضة الذين يحتاجون إلى دعم.",
        prompt:
          "من الطلاب المسجلين الذين لديهم درجات منخفضة في الاختبارات أو الواجبات ويحتاجون إلى دعم فوري؟",
      },
      {
        title: "الواجبات غير المسلّمة",
        description: "حدد الواجبات الناقصة واقترح خطة للتواصل مع الطلاب.",
        prompt:
          "حدد الطلاب الذين لديهم واجبات ناقصة أو غير مسلّمة في دوراتي واقترح خطة للتواصل معهم.",
      },
      {
        title: "متوسطات الدورة والاختبارات",
        description: "راجع الإنجاز واتجاهات الاختبارات وتوزيع الدرجات.",
        prompt:
          "حلل متوسطات الإنجاز واتجاهات أداء الاختبارات وتوزيع الدرجات في دوراتي حسب كل دورة.",
      },
      {
        title: "اكتشاف الموضوعات الصعبة",
        description: "اكتشف الموضوعات والأسئلة التي يواجه الطلاب صعوبة فيها.",
        prompt: "ما الموضوعات أو الأسئلة التي يواجه الطلاب صعوبة فيها، وكيف يمكنني إعادة تدريسها؟",
      },
      {
        title: "تحليلات الدورة وخطة العمل",
        description: "احصل على ملخص مدعوم بالبيانات وتوصيات للأسبوع القادم.",
        prompt: "قدّم ملخصًا مدعومًا بالبيانات لدوراتي وتوصيات تدريس عملية للأسبوع القادم.",
      },
    ],
    citedSources: "المصادر المذكورة:",
    reviewQuestions: "مراجعة الأسئلة واعتمادها",
    targetQuiz: "الاختبار المستهدف",
    points: "درجة",
    imported: "تم الاستيراد",
    approveImport: "اعتماد واستيراد",
    explanation: "التفسير:",
    source: "المصدر:",
    noMaterials: "لم يتم اختيار مواد — ارفع ملفات لإنشاء الأسئلة.",
    promptPlaceholder: "اسأل عن دوراتك أو أداء الطلاب أو أنشئ أسئلة اختبار...",
    aiMode: "وضع الذكاء الاصطناعي",
    modes: {
      performance_analyzer: "محلل الأداء",
      weakness_detector: "اكتشاف نقاط الضعف",
      learning_recommendations: "توصيات التعلم",
      teaching_plan: "خطة التدريس",
      assignment_assistant: "مساعد الواجبات",
      question_generator: "منشئ الأسئلة",
      pdf_questions: "أسئلة PDF",
      lesson_questions: "أسئلة الدرس",
      exam_generator: "منشئ الاختبارات",
    },
    examLanguages: {
      auto: "تلقائي (مطابقة الملف المحدد)",
      en: "الإنجليزية",
      ar: "العربية",
      fr: "الفرنسية",
      de: "الألمانية",
      it: "الإيطالية",
    },
    uploadFiles: "رفع ملفات",
    uploadFilesAria: "رفع ملفات الدورة",
    noCourseSelected: "اختر دورة أولًا.",
    send: "إرسال",
    voice: "صوت",
    cancel: "إلغاء",
    sendVoice: "إرسال صوت",
    recordVoice: "تسجيل رسالة صوتية",
    createQuizBeforeImport: "أنشئ اختبارًا لهذه الدورة قبل استيراد أسئلة الذكاء الاصطناعي المعتمدة.",
    questionImported: "تم استيراد السؤال المعتمد إلى الاختبار وبنك الأسئلة.",
    deleteConversationConfirm: "هل أنت متأكد من حذف هذه المحادثة؟",
    conversationDeleted: "تم حذف المحادثة.",
    selectCourseFirst: "اختر دورة قبل رفع الملفات.",
    uploadFailed: "فشل الرفع.",
    backendUnavailable: "تعذر الاتصال بخدمة معلم Learnix AI.",
    voiceNotSupported: "تسجيل الصوت غير مدعوم في هذا المتصفح.",
    microphoneDenied: "تم رفض الوصول إلى الميكروفون. اسمح باستخدامه لإرسال الرسائل الصوتية.",
    voiceTooShort: "التسجيل الصوتي قصير جدًا.",
    generationFailed: "فشل إنشاء الإجابة بالذكاء الاصطناعي. حاول مرة أخرى.",
    uploadedFiles: "تمت فهرسة الملفات",
    analyzing: "جارٍ تحليل رسالتك عبر جميع المقررات...",
    questionMaterials: "مواد الأسئلة:",
    noCourseFiles: "لم يتم اختيار مواد — ارفع ملفات لإنشاء الأسئلة.",
    courseContext: "سياق الدورة",
    generalAssistant: "المساعد الذكي العام",
  },
};

const de: WorkspaceDictionary = {
  studentExams: {
    cameraReverificationRequired: "Kameraprüfung erneut erforderlich",
    pausedPhone: "Prüfung pausiert — Mobiltelefon erkannt",
    pausedCamera: "Prüfung pausiert — Kamerazugriff erforderlich",
    pausedMicrophone: "Prüfung pausiert — Mikrofonzugriff erforderlich",
    pausedAuthorization: "Prüfung pausiert — Genehmigung der Lehrkraft ausstehend",
    cameraAccessMandatory: "Kamerazugriff erforderlich:",
    microphoneAccessRequired: "Mikrofonzugriff erforderlich:",
    authorizationStatus: "Aktueller Genehmigungsstatus:",
    authorized: "Genehmigt",
    keptPausedByInstructor: "Von der Lehrkraft pausiert gelassen",
    pendingInstructorReview: "Prüfung durch Lehrkraft ausstehend",
    checkAuthorizationStatus: "Genehmigungsstatus prüfen",
    messageInstructor: "Lehrkraft kontaktieren",
    resumeExamination: "Prüfung fortsetzen",
    resuming: "Wird fortgesetzt...",
    saveWrittenResponse: "Schriftliche Antwort speichern",
    previous: "Zurück",
    nextQuestion: "Nächste Frage",
    leaveActiveExam: "Aktuelle Prüfung verlassen?",
    examTimeExpired: "Prüfungszeit abgelaufen",
    examVersions: "Prüfungsversionen",
    answerPlaceholder:
      "Schreibe deine ausführliche Antwort hier. Sie wird beim Wechsel oder durch Klicken auf Speichern automatisch gespeichert...",
    cameraReverificationDescription: (title, remaining, answered, total, hasMicrophone) =>
      `Deine Lehrkraft hat die Fortsetzung von „${title}“ genehmigt. Prüfe den Kamera${hasMicrophone ? "- und Mikrofon" : ""}zugriff, bevor der Timer fortgesetzt wird (${remaining} verbleibend). Deine gespeicherten Antworten (${answered} / ${total}) bleiben erhalten.`,
    timerPausedUntilVerification:
      "Der Prüfungstimer bleibt pausiert, bis die Live-Kameraprüfung abgeschlossen ist.",
    pausedDescription: (event, pausedAt, remaining, answered, total) =>
      `Ein Aufsichtsereignis (${event}) wurde aufgezeichnet${pausedAt ? ` um ${pausedAt} UTC` : ""}. Der Timer wurde bei ${remaining} angehalten; deine Antworten (${answered} / ${total}) wurden gespeichert.`,
    cannotContinueUntilAuthorized:
      "Du kannst die Prüfung erst fortsetzen, wenn deine Lehrkraft dies genehmigt. Diese Seite wird nach der Genehmigung automatisch aktualisiert.",
    cameraMonitoringPaused:
      "Während der gesamten Prüfung ist eine aktive Kameraüberwachung erforderlich. Aktiviere den Kamerazugriff im Browser erneut, während du auf die Genehmigung wartest.",
    microphoneMonitoringPaused:
      "Die Sprachüberwachung ist für diese Prüfung aktiviert. Aktiviere den Mikrofonzugriff im Browser erneut, während du auf die Genehmigung wartest.",
    notifyingInstructor: "Lehrkraft wird benachrichtigt...",
    instructorNotified: "Deine Lehrkraft wurde benachrichtigt.",
    instructorNotNotified: "Deine Lehrkraft wurde nicht benachrichtigt.",
    resumeAuthorized: "Fortsetzen genehmigt",
    pausedReview: "Pausiert — Prüfung durch Lehrkraft",
    inProgress: "In Bearbeitung",
    expired: "Prüfungszeit abgelaufen",
    passed: "Bestanden",
    completed: "Abgeschlossen",
    submitted: "Eingereicht",
    invalidated: "Ungültig",
    notStarted: "Nicht begonnen",
    available: "Verfügbar",
    cameraRequired: "Kamera erforderlich",
    availableExam: "Verfügbare Prüfung",
    availableExams: "Verfügbare Prüfungen",
    completedCount: "Abgeschlossen",
    exam: "Prüfung",
    exams: "Prüfungen",
    questionsShort: "Fragen",
    durationShort: "Dauer",
    marksShort: "Punkte",
    passShort: "Bestehen",
    attemptsShort: "Versuche",
    emptyAvailable: "Melde dich für einen Kurs an, um zugewiesene Prüfungen aufzurufen.",
    emptyHistory: "Hier werden deine abgeschlossenen Prüfungsversuche und Ergebnisse angezeigt.",
    historyExam: "Prüfung",
    historyAttempt: "Versuch",
    historyStatus: "Status",
    historyScore: "Ergebnis",
    historyStarted: "Gestartet",
    historyAction: "Aktion",
    pendingReview: "Ausstehende Überprüfung",
    backToExams: "Zurück zu Prüfungen",
    finalGrade: "Endnote",
    earnedMarks: "Erreichte Punkte",
    teacherFeedback: "Feedback der Lehrkraft",
    needsRevision: "Überarbeitung erforderlich",
    autoGraded: "Nach der Abgabe automatisch bewertet.",
    recommendedRevision: "Gezielte Wiederholung wird empfohlen.",
    question: "Frage",
    correctAnswer: "Richtige Antwort",
    yourSelection: "Deine Auswahl",
    yourResponse: "Deine Antwort",
    explanation: "Erklärung",
    attemptOf: (attempt, total) => `Versuch ${attempt} von ${total}`,
  },
  teacherExamReview: {
    filterTitle: "Prüfungswarteschlange filtern",
    filterDescription: "Pausierte Versuche unten nach Ereignistyp aus allen Quizzen filtern.",
    filterAriaLabel: "Prüfungsversuche nach Ereignistyp filtern",
    allEventTypes: "Alle Ereignistypen",
    noMatches: "Keine pausierten Versuche für diesen Ereignistyp.",
    linkedEventError: "Das verknüpfte Ereignis für diese Prüfung konnte nicht geladen werden.",
    panelTitle: "Prüfungen erfordern Überprüfung",
    panelDescription:
      "Pausierte Versuche benötigen deine Entscheidung, bevor Lernende fortfahren können.",
    student: "Lernende",
    examination: "Prüfung",
    proctoringEvent: "Überwachungsereignis",
    violations: "Verstöße",
    warnings: "Warnungen",
    latest: "Zuletzt",
    confidence: "Konfidenz",
    reviewViolation: "Verstoß überprüfen",
    allowContinue: "Fortsetzen erlauben",
    keepPaused: "Prüfung pausiert lassen",
    cancelZero: "Abbrechen – null Punkte",
    approvedToast:
      "Die Fortsetzung wurde genehmigt. Beim Fortsetzen ist eine erneute Kameraprüfung erforderlich.",
    keptPausedToast: "Die Prüfung bleibt pausiert.",
    cancelledToast: "Prüfung abgebrochen und null Punkte vergeben.",
  },
  studentAi: {
    groundedCourse: "Kursbezogene RAG-Suche",
    personalTutor: "Persönlicher KI-Tutor",
    generalDescription: "Allgemeiner KI-Assistent • Text, Dokumente, Bilder und Sprache",
    newChat: "Neuer Chat",
    history: "Verlauf",
    conversationHistory: "Gesprächsverlauf",
    historyDescription: "Frühere Lernsitzungen fortsetzen oder einen neuen Chat starten.",
    startNewChat: "Neuen Chat starten",
    noConversations: "Noch keine früheren Gespräche.",
    deleteConversation: "Gespräch löschen",
    deleteConversationConfirm: "Möchtest du diese Unterhaltung wirklich löschen?",
    conversationDeleted: "Unterhaltung gelöscht.",
    officialExamTitle: "Offizielle Prüfung läuft:",
    officialExamDescription: "Der KI-Lernassistent ist während der Prüfung nicht verfügbar.",
    welcomeTitle: "Wie kann ich dir heute beim Lernen helfen?",
    welcomeDescription:
      "Frage zu Kursen, Lektionen, Lernmaterialien oder deinem Studienfortschritt.",
    suggestions: [
      {
        title: "Ein schwieriges Konzept erklären",
        description: "Komplexe Themen Schritt für Schritt mit Beispielen erklären",
        prompt:
          "Erkläre ein schwieriges Konzept einfach und verständlich mit praktischen Beispielen.",
      },
      {
        title: "Lernmaterial zusammenfassen",
        description: "Wichtige Erkenntnisse und strukturierte Lernnotizen extrahieren",
        prompt:
          "Fasse die wichtigsten Punkte, Definitionen und Erkenntnisse meiner Lernmaterialien zusammen.",
      },
      {
        title: "Karteikarten erstellen",
        description: "Frage-Antwort-Karten zur Wiederholung zentraler Konzepte erstellen",
        prompt: "Erstelle Lernkarten mit klaren Fragen und Antworten zur Wiederholung.",
      },
      {
        title: "Lernplan erstellen",
        description: "Einen strukturierten Lernplan für bevorstehende Prüfungen erstellen",
        prompt:
          "Erstelle einen persönlichen Lernplan zur Vorbereitung auf meine kommenden Prüfungen.",
      },
      {
        title: "Studienleistung analysieren",
        description: "Kursfortschritt, Lernstunden und Prüfungsnoten überprüfen",
        prompt:
          "Analysiere meine Studienleistung anhand meiner Kurse, meines Lernfortschritts und meiner Prüfungsergebnisse.",
      },
    ],
    citedSources: "Zitierte Quellen:",
    reviewQuestions: "Fragen prüfen und genehmigen",
    targetQuiz: "Zielquiz",
    points: "Pkt.",
    imported: "Importiert",
    approveImport: "Genehmigen und importieren",
    explanation: "Erklärung:",
    source: "Quelle:",
    transcribing: "Sprache wird transkribiert und Antwort erstellt...",
    retrieving: "Kursquellen werden abgerufen und Antwort erstellt...",
    analyzing: "Nachricht und Anhänge werden analysiert...",
    courseDocuments: "Kursdokumente:",
    dismissError: "Fehler schließen",
    maxAttachments: "Maximal 5 Anhänge pro Nachricht.",
    voiceUnavailable: "Live-Sprachaufnahmen werden in diesem Browser nicht unterstützt.",
    microphoneDenied:
      "Mikrofonzugriff verweigert. Erlaube den Zugriff in deinen Browsereinstellungen.",
    microphoneUnavailable: "Mikrofonzugriff nicht möglich. Überprüfe dein Audiogerät.",
    noAudio: "Es wurde kein Audio aufgenommen. Bitte erneut versuchen.",
    finalizeRecordingFailed:
      "Sprachaufnahme konnte nicht abgeschlossen werden. Bitte erneut versuchen.",
    backendUnavailable: "Learnix AI ist nicht erreichbar. Bitte erneut versuchen.",
    feedbackThanks: "Danke für die Bewertung dieser KI-Antwort.",
    removeAttachment: (fileName) => `${fileName} entfernen`,
    emptyFile: (fileName) => `Die Datei "${fileName}" ist leer.`,
    fileTooLarge: (fileName) => `Die Datei "${fileName}" überschreitet das Limit von 15 MB.`,
    sourcesCount: (count) => `${count} Quellen`,
    helpfulResponse: "Hilfreiche Antwort",
    notHelpfulResponse: "Nicht hilfreiche Antwort",
    voiceRecording: "Sprachaufnahme",
    voiceMessage: "Sprachnachricht",
    finalizingAudio: "Audio wird abgeschlossen...",
    recordingLive: "Aufnahme läuft",
    liveWaveform: "Live-Mikrofon-Audiowellenform",
    liveSpeech: "Live-Transkript:",
    cancel: "Abbrechen",
    send: "Senden",
    attach: "Anhängen",
    attachFiles: "Dateien anhängen",
    attachStudyFile: "Lernmaterial anhängen",
    uploadDocument: "Dokument hochladen",
    uploadImage: "Bild hochladen",
    uploadAudio: "Audio hochladen",
    courseContext: "Kurskontext",
    generalAssistant: "Allgemeiner KI-Assistent",
    optionalCourseContext: "Optionaler Kurskontext",
    recordVoice: "Sprachnachricht aufnehmen",
    voice: "Sprache",
    pausedPlaceholder: "Prüfung pausiert: Frage die KI zu einem Kursthema...",
    promptPlaceholder: "Frage zu Kursen, Lektionen oder Lernmaterialien...",
    document: "Dokument",
    image: "Bild",
    audio: "Audio",
    sourceExplanation: "Quelle",
  },
  teacherAi: {
    authorizedScope: "Autorisierter Lehrkraftbereich",
    newSession: "Neue Sitzung",
    history: "Verlauf",
    conversationHistory: "Gesprächsverlauf",
    historyDescription: "Frühere KI-Sitzungen für Lehrkräfte fortsetzen oder eine neue starten.",
    startNewSession: "Neue Sitzung starten",
    noSessions: "Noch keine früheren Sitzungen.",
    deleteConversation: "Gespräch löschen",
    welcomeTitle: "Wie kann ich dich beim Unterrichten unterstützen?",
    welcomeDescription:
      "Quizze erstellen, Leistungen analysieren und schwierige Themen anhand deiner Kursdaten erkennen.",
    quickPrompts: [
      {
        title: "Leistung einzelner Lernender",
        description: "Leistungen zusammenfassen und Unterstützungsbedarf erkennen.",
        prompt:
          "Fasse die Leistung einzelner Lernender in meinen Kursen zusammen und hebe starke sowie unterstützungsbedürftige Lernende hervor.",
      },
      {
        title: "Niedrige Noten und gefährdete Lernende",
        description: "Lernende mit niedrigen Noten finden, die Unterstützung benötigen.",
        prompt:
          "Welche eingeschriebenen Lernenden haben niedrige Quiz- oder Aufgabennoten und benötigen sofortige Unterstützung?",
      },
      {
        title: "Fehlende Aufgaben",
        description: "Fehlende Aufgaben finden und einen Kontaktplan vorschlagen.",
        prompt:
          "Finde Lernende mit fehlenden oder nicht eingereichten Aufgaben und schlage einen Kontaktplan vor.",
      },
      {
        title: "Kurs- und Quizdurchschnitte",
        description: "Abschlussquoten, Quiztrends und Notenverteilung ansehen.",
        prompt:
          "Analysiere Abschlussquoten, Quizleistungstrends und Notenverteilungen für jeden meiner Kurse.",
      },
      {
        title: "Schwierige Themen erkennen",
        description: "Themen und Fragen finden, bei denen Lernende Schwierigkeiten haben.",
        prompt:
          "Welche Themen oder Fragen bereiten den Lernenden Schwierigkeiten und wie sollte ich sie erneut unterrichten?",
      },
      {
        title: "Kursanalyse und Aktionsplan",
        description: "Datenbasierte Kursübersicht und Empfehlungen für nächste Woche.",
        prompt:
          "Erstelle eine datengestützte Zusammenfassung meiner Kurse mit konkreten Unterrichtsempfehlungen für nächste Woche.",
      },
    ],
    citedSources: "Zitierte Quellen:",
    reviewQuestions: "Fragen prüfen und genehmigen",
    targetQuiz: "Zielquiz",
    points: "Pkt.",
    imported: "Importiert",
    approveImport: "Genehmigen und importieren",
    explanation: "Erklärung:",
    source: "Quelle:",
    noMaterials: "Keine Materialien ausgewählt — lade Dateien hoch, um Fragen zu erstellen.",
    promptPlaceholder: "Frage zu Kursen und Lernleistungen oder erstelle Prüfungsfragen...",
    aiMode: "KI-Modus",
    modes: {
      performance_analyzer: "Leistungsanalyse",
      weakness_detector: "Schwächen erkennen",
      learning_recommendations: "Lernempfehlungen",
      teaching_plan: "Unterrichtsplan",
      assignment_assistant: "Aufgabenassistent",
      question_generator: "Fragen erstellen",
      pdf_questions: "PDF-Fragen",
      lesson_questions: "Lektionsfragen",
      exam_generator: "Prüfung erstellen",
    },
    examLanguages: {
      auto: "Automatisch (ausgewählte Datei)",
      en: "Englisch",
      ar: "Arabisch",
      fr: "Französisch",
      de: "Deutsch",
      it: "Italienisch",
    },
    uploadFiles: "Dateien hochladen",
    uploadFilesAria: "Kursdateien hochladen",
    noCourseSelected: "Wähle zuerst einen Kurs aus.",
    send: "Senden",
    voice: "Sprache",
    cancel: "Abbrechen",
    sendVoice: "Sprache senden",
    recordVoice: "Sprachnachricht aufnehmen",
    createQuizBeforeImport:
      "Erstelle zuerst ein Quiz für diesen Kurs, bevor du genehmigte KI-Fragen importierst.",
    questionImported: "Genehmigte KI-Frage in Quiz und Fragenbank importiert.",
    deleteConversationConfirm: "Möchtest du dieses Gespräch wirklich löschen?",
    conversationDeleted: "Gespräch gelöscht.",
    selectCourseFirst: "Wähle vor dem Hochladen einen Kurs aus.",
    uploadFailed: "Upload fehlgeschlagen.",
    backendUnavailable: "Der Learnix-KI-Lehrassistent ist nicht erreichbar.",
    voiceNotSupported: "Sprachaufnahmen werden in diesem Browser nicht unterstützt.",
    microphoneDenied: "Mikrofonzugriff verweigert. Erlaube ihn, um Sprachnachrichten zu senden.",
    voiceTooShort: "Die Sprachaufnahme war zu kurz.",
    generationFailed: "Die KI-Antwort konnte nicht erstellt werden. Bitte erneut versuchen.",
    uploadedFiles: "Dateien indexiert",
    analyzing: "Deine Nachricht wird für alle Kurse analysiert...",
    questionMaterials: "Fragenmaterialien:",
    noCourseFiles: "Keine Materialien ausgewählt — lade Dateien hoch, um Fragen zu erstellen.",
    courseContext: "Kurskontext",
    generalAssistant: "Allgemeiner KI-Assistent",
  },
};

const it: WorkspaceDictionary = {
  studentExams: {
    cameraReverificationRequired: "Nuova verifica della fotocamera richiesta",
    pausedPhone: "Esame in pausa — telefono cellulare rilevato",
    pausedCamera: "Esame in pausa — accesso alla fotocamera richiesto",
    pausedMicrophone: "Esame in pausa — accesso al microfono richiesto",
    pausedAuthorization: "Esame in pausa — autorizzazione del docente richiesta",
    cameraAccessMandatory: "Accesso alla fotocamera obbligatorio:",
    microphoneAccessRequired: "Accesso al microfono richiesto:",
    authorizationStatus: "Stato attuale dell'autorizzazione:",
    authorized: "Autorizzato",
    keptPausedByInstructor: "Mantenuto in pausa dal docente",
    pendingInstructorReview: "In attesa della revisione del docente",
    checkAuthorizationStatus: "Controlla lo stato dell'autorizzazione",
    messageInstructor: "Contatta il docente",
    resumeExamination: "Riprendi l'esame",
    resuming: "Ripresa in corso...",
    saveWrittenResponse: "Salva la risposta scritta",
    previous: "Precedente",
    nextQuestion: "Domanda successiva",
    leaveActiveExam: "Uscire dall'esame in corso?",
    examTimeExpired: "Tempo dell'esame scaduto",
    examVersions: "Versioni dell'esame",
    answerPlaceholder:
      "Scrivi qui la tua risposta dettagliata. Verrà salvata automaticamente quando ti sposti o fai clic su Salva...",
    cameraReverificationDescription: (title, remaining, answered, total, hasMicrophone) =>
      `Il docente ha autorizzato la ripresa di "${title}". Verifica l'accesso alla fotocamera${hasMicrophone ? " e al microfono" : ""} prima che il timer riparta (${remaining} rimanenti). Le risposte salvate (${answered} / ${total}) sono conservate.`,
    timerPausedUntilVerification:
      "Il timer dell'esame resta in pausa fino al completamento della verifica della fotocamera.",
    pausedDescription: (event, pausedAt, remaining, answered, total) =>
      `È stato registrato un evento di sorveglianza (${event})${pausedAt ? ` alle ${pausedAt} UTC` : ""}. Il timer si è fermato a ${remaining}; le risposte (${answered} / ${total}) sono state salvate.`,
    cannotContinueUntilAuthorized:
      "Non puoi continuare l'esame finché il docente non autorizza la ripresa. La pagina si aggiornerà automaticamente dopo l'autorizzazione.",
    cameraMonitoringPaused:
      "Il monitoraggio attivo della fotocamera è richiesto per tutto l'esame. Ripristina l'autorizzazione nel browser mentre attendi il docente.",
    microphoneMonitoringPaused:
      "Il monitoraggio vocale è attivo per questo esame. Ripristina l'autorizzazione del microfono nel browser mentre attendi il docente.",
    notifyingInstructor: "Notifica del docente in corso...",
    instructorNotified: "Il docente è stato avvisato.",
    instructorNotNotified: "Il docente non è stato avvisato.",
    resumeAuthorized: "Ripresa autorizzata",
    pausedReview: "In pausa — revisione del docente",
    inProgress: "In corso",
    expired: "Tempo dell'esame scaduto",
    passed: "Superato",
    completed: "Completato",
    submitted: "Consegnato",
    invalidated: "Invalidato",
    notStarted: "Non iniziato",
    available: "Disponibile",
    cameraRequired: "Fotocamera richiesta",
    availableExam: "Esame disponibile",
    availableExams: "Esami disponibili",
    completedCount: "Completati",
    exam: "Esame",
    exams: "Esami",
    questionsShort: "Domande",
    durationShort: "Durata",
    marksShort: "Punti",
    passShort: "Soglia",
    attemptsShort: "Tentativi",
    emptyAvailable: "Iscriviti a un corso per accedere agli esami assegnati.",
    emptyHistory: "Qui appariranno i tentativi d'esame completati e i relativi risultati.",
    historyExam: "Esame",
    historyAttempt: "Tentativo",
    historyStatus: "Stato",
    historyScore: "Punteggio",
    historyStarted: "Iniziato",
    historyAction: "Azione",
    pendingReview: "In attesa di revisione",
    backToExams: "Torna agli esami",
    finalGrade: "Voto finale",
    earnedMarks: "Punti ottenuti",
    teacherFeedback: "Feedback del docente",
    needsRevision: "Da rivedere",
    autoGraded: "Valutato automaticamente dopo l'invio.",
    recommendedRevision: "Si consiglia un ripasso mirato.",
    question: "Domanda",
    correctAnswer: "Risposta corretta",
    yourSelection: "La tua selezione",
    yourResponse: "La tua risposta",
    explanation: "Spiegazione",
    attemptOf: (attempt, total) => `Tentativo ${attempt} di ${total}`,
  },
  teacherExamReview: {
    filterTitle: "Filtra la coda di revisione esami",
    filterDescription: "Filtra i tentativi in pausa per tipo di evento in tutti i tuoi quiz.",
    filterAriaLabel: "Filtra i tentativi di revisione per tipo di evento",
    allEventTypes: "Tutti i tipi di evento",
    noMatches: "Nessun tentativo in pausa corrisponde a questo tipo di evento.",
    linkedEventError: "Impossibile caricare l'evento collegato a questo esame.",
    panelTitle: "Studenti che richiedono revisione dell'esame",
    panelDescription:
      "I tentativi in pausa richiedono una decisione prima che lo studente possa continuare.",
    student: "Studente",
    examination: "Esame",
    proctoringEvent: "Evento di sorveglianza",
    violations: "Violazioni",
    warnings: "Avvisi",
    latest: "Ultimo",
    confidence: "Affidabilità",
    reviewViolation: "Rivedi violazione",
    allowContinue: "Consenti di continuare",
    keepPaused: "Mantieni l'esame in pausa",
    cancelZero: "Annulla — zero",
    approvedToast:
      "Studente autorizzato a continuare. Alla ripresa sarà necessario verificare di nuovo la fotocamera.",
    keptPausedToast: "L'esame rimane in pausa.",
    cancelledToast: "Esame annullato e voto zero assegnato.",
  },
  studentAi: {
    groundedCourse: "RAG basato sul corso",
    personalTutor: "Tutor IA personale",
    generalDescription: "Assistente IA generale • Testi, documenti, immagini e voce",
    newChat: "Nuova chat",
    history: "Cronologia",
    conversationHistory: "Cronologia conversazioni",
    historyDescription: "Riprendi le sessioni di studio precedenti o avvia una nuova chat.",
    startNewChat: "Avvia nuova chat",
    noConversations: "Nessuna conversazione precedente.",
    deleteConversation: "Elimina conversazione",
    deleteConversationConfirm: "Vuoi davvero eliminare questa conversazione?",
    conversationDeleted: "Conversazione eliminata.",
    officialExamTitle: "Esame ufficiale in corso:",
    officialExamDescription: "L'assistente di studio IA non è disponibile durante l'esame.",
    welcomeTitle: "Come posso aiutarti a studiare oggi?",
    welcomeDescription: "Fai domande sui tuoi corsi, lezioni, materiali o progressi accademici.",
    suggestions: [
      {
        title: "Spiega un concetto difficile",
        description: "Scomponi argomenti complessi con esempi chiari",
        prompt: "Spiegami un concetto difficile in modo semplice e chiaro, con esempi pratici.",
      },
      {
        title: "Riassumi il materiale di studio",
        description: "Estrai i punti chiave e organizza gli appunti",
        prompt:
          "Riassumi i punti, le definizioni e le idee più importanti dei miei materiali di studio.",
      },
      {
        title: "Crea flashcard",
        description: "Crea domande e risposte per ripassare i concetti chiave",
        prompt: "Crea flashcard con domande e risposte chiare per aiutarmi a ripassare.",
      },
      {
        title: "Crea un piano di studio",
        description: "Organizza lo studio per i prossimi esami",
        prompt: "Crea un piano di studio personalizzato per prepararmi ai prossimi esami.",
      },
      {
        title: "Analizza il mio rendimento",
        description: "Esamina progressi, ore di studio e voti",
        prompt:
          "Analizza il mio rendimento accademico in base ai corsi, ai progressi e ai risultati degli esami.",
      },
    ],
    citedSources: "Fonti citate:",
    reviewQuestions: "Rivedi e approva le domande",
    targetQuiz: "Quiz di destinazione",
    points: "pt",
    imported: "Importato",
    approveImport: "Approva e importa",
    explanation: "Spiegazione:",
    source: "Fonte:",
    transcribing: "Trascrizione audio e generazione della risposta...",
    retrieving: "Recupero delle fonti del corso e preparazione della risposta...",
    analyzing: "Analisi del messaggio e degli allegati...",
    courseDocuments: "Documenti del corso:",
    dismissError: "Chiudi l'errore",
    maxAttachments: "Massimo 5 allegati per messaggio.",
    voiceUnavailable: "La registrazione vocale in diretta non è supportata da questo browser.",
    microphoneDenied:
      "Accesso al microfono negato. Consenti l'autorizzazione nelle impostazioni del browser.",
    microphoneUnavailable: "Impossibile accedere al microfono. Controlla il dispositivo audio.",
    noAudio: "Nessun audio acquisito. Riprova a registrare.",
    finalizeRecordingFailed: "Impossibile completare la registrazione. Riprova.",
    backendUnavailable: "Impossibile raggiungere Learnix AI. Riprova.",
    feedbackThanks: "Grazie per aver valutato questa risposta IA.",
    removeAttachment: (fileName) => `Rimuovi ${fileName}`,
    emptyFile: (fileName) => `Il file "${fileName}" è vuoto.`,
    fileTooLarge: (fileName) => `Il file "${fileName}" supera il limite massimo di 15 MB.`,
    sourcesCount: (count) => `${count} fonti`,
    helpfulResponse: "Risposta utile",
    notHelpfulResponse: "Risposta non utile",
    voiceRecording: "Registrazione vocale",
    voiceMessage: "Messaggio vocale",
    finalizingAudio: "Finalizzazione audio...",
    recordingLive: "Registrazione in corso",
    liveWaveform: "Forma d'onda del microfono in diretta",
    liveSpeech: "Trascrizione in diretta:",
    cancel: "Annulla",
    send: "Invia",
    attach: "Allega",
    attachFiles: "Allega file",
    attachStudyFile: "Allega materiale di studio",
    uploadDocument: "Carica documento",
    uploadImage: "Carica immagine",
    uploadAudio: "Carica audio",
    courseContext: "Contesto del corso",
    generalAssistant: "Assistente IA generale",
    optionalCourseContext: "Contesto del corso facoltativo",
    recordVoice: "Registra messaggio vocale",
    voice: "Voce",
    pausedPlaceholder: "Esame in pausa: chiedi all'IA un argomento del corso...",
    promptPlaceholder: "Chiedi dei tuoi corsi, lezioni o materiali di studio...",
    document: "Documento",
    image: "Immagine",
    audio: "Audio",
    sourceExplanation: "Fonte",
  },
  teacherAi: {
    authorizedScope: "Ambito docente autorizzato",
    newSession: "Nuova sessione",
    history: "Cronologia",
    conversationHistory: "Cronologia conversazioni",
    historyDescription:
      "Riprendi le sessioni precedenti dell'assistente IA docente o avviane una nuova.",
    startNewSession: "Avvia nuova sessione",
    noSessions: "Nessuna sessione precedente.",
    deleteConversation: "Elimina conversazione",
    welcomeTitle: "Come posso aiutarti nell'insegnamento?",
    welcomeDescription:
      "Crea quiz, analizza il rendimento degli studenti e individua gli argomenti difficili.",
    quickPrompts: [
      {
        title: "Rendimento del singolo studente",
        description: "Riassumi il rendimento e individua chi ha bisogno di supporto.",
        prompt:
          "Riassumi il rendimento degli studenti dei miei corsi, evidenziando i migliori e chi è in difficoltà.",
      },
      {
        title: "Voti bassi e studenti a rischio",
        description: "Trova studenti con voti bassi che necessitano di supporto.",
        prompt:
          "Quali studenti iscritti hanno voti bassi nei quiz o nei compiti e necessitano di supporto immediato?",
      },
      {
        title: "Compiti mancanti",
        description: "Individua i compiti mancanti e suggerisci un piano di contatto.",
        prompt:
          "Individua gli studenti con compiti mancanti e suggerisci un piano per contattarli.",
      },
      {
        title: "Medie di corsi e quiz",
        description: "Esamina completamento, tendenze dei quiz e distribuzione dei voti.",
        prompt:
          "Analizza completamento, tendenze dei quiz e distribuzione dei voti per ciascuno dei miei corsi.",
      },
      {
        title: "Rilevatore di argomenti difficili",
        description: "Trova gli argomenti e le domande che creano difficoltà.",
        prompt:
          "Quali argomenti o domande sono più difficili per gli studenti e come posso riproporli?",
      },
      {
        title: "Analisi del corso e piano d'azione",
        description: "Ottieni un riepilogo basato sui dati e consigli per la prossima settimana.",
        prompt:
          "Fornisci un riepilogo basato sui dati dei miei corsi e consigli didattici concreti per la prossima settimana.",
      },
    ],
    citedSources: "Fonti citate:",
    reviewQuestions: "Rivedi e approva le domande",
    targetQuiz: "Quiz di destinazione",
    points: "pt",
    imported: "Importato",
    approveImport: "Approva e importa",
    explanation: "Spiegazione:",
    source: "Fonte:",
    noMaterials: "Nessun materiale selezionato — carica file per generare domande.",
    promptPlaceholder: "Chiedi dei tuoi corsi e del rendimento o genera domande d'esame...",
    aiMode: "Modalità IA",
    modes: {
      performance_analyzer: "Analisi del rendimento",
      weakness_detector: "Rilevamento delle lacune",
      learning_recommendations: "Consigli di apprendimento",
      teaching_plan: "Piano didattico",
      assignment_assistant: "Assistente compiti",
      question_generator: "Generatore di domande",
      pdf_questions: "Domande PDF",
      lesson_questions: "Domande della lezione",
      exam_generator: "Generatore di esami",
    },
    examLanguages: {
      auto: "Automatico (file selezionato)",
      en: "Inglese",
      ar: "Arabo",
      fr: "Francese",
      de: "Tedesco",
      it: "Italiano",
    },
    uploadFiles: "Carica file",
    uploadFilesAria: "Carica file del corso",
    noCourseSelected: "Seleziona prima un corso.",
    send: "Invia",
    voice: "Voce",
    cancel: "Annulla",
    sendVoice: "Invia audio",
    recordVoice: "Registra messaggio vocale",
    createQuizBeforeImport:
      "Crea prima un quiz per questo corso per importare le domande IA approvate.",
    questionImported: "Domanda IA approvata importata nel quiz e nella banca delle domande.",
    deleteConversationConfirm: "Vuoi eliminare questa conversazione?",
    conversationDeleted: "Conversazione eliminata.",
    selectCourseFirst: "Seleziona un corso prima di caricare i file.",
    uploadFailed: "Caricamento non riuscito.",
    backendUnavailable: "Impossibile raggiungere l'assistente docente Learnix AI.",
    voiceNotSupported: "La registrazione vocale non è supportata da questo browser.",
    microphoneDenied:
      "Accesso al microfono negato. Consenti l'autorizzazione per inviare messaggi vocali.",
    voiceTooShort: "La registrazione vocale è troppo breve.",
    generationFailed: "Impossibile generare la risposta AI. Riprova.",
    uploadedFiles: "File indicizzati",
    analyzing: "Analisi del messaggio in tutti i corsi...",
    questionMaterials: "Materiali per le domande:",
    noCourseFiles: "Nessun materiale selezionato — carica file per generare domande.",
    courseContext: "Contesto del corso",
    generalAssistant: "Assistente IA generale",
  },
};

const fr: WorkspaceDictionary = {
  studentExams: {
    cameraReverificationRequired: "Nouvelle vérification de la caméra requise",
    pausedPhone: "Examen en pause — téléphone portable détecté",
    pausedCamera: "Examen en pause — accès à la caméra requis",
    pausedMicrophone: "Examen en pause — accès au microphone requis",
    pausedAuthorization: "Examen en pause — autorisation de l'enseignant requise",
    cameraAccessMandatory: "Accès à la caméra obligatoire :",
    microphoneAccessRequired: "Accès au microphone requis :",
    authorizationStatus: "État actuel de l'autorisation :",
    authorized: "Autorisé",
    keptPausedByInstructor: "Maintenu en pause par l'enseignant",
    pendingInstructorReview: "En attente de l'examen par l'enseignant",
    checkAuthorizationStatus: "Vérifier l'état de l'autorisation",
    messageInstructor: "Contacter l'enseignant",
    resumeExamination: "Reprendre l'examen",
    resuming: "Reprise en cours...",
    saveWrittenResponse: "Enregistrer la réponse écrite",
    previous: "Précédent",
    nextQuestion: "Question suivante",
    leaveActiveExam: "Quitter l'examen en cours ?",
    examTimeExpired: "Temps de l'examen écoulé",
    examVersions: "Versions de l'examen",
    answerPlaceholder:
      "Rédigez votre réponse détaillée ici. Elle sera enregistrée automatiquement lorsque vous changerez de question ou cliquerez sur Enregistrer...",
    cameraReverificationDescription: (title, remaining, answered, total, hasMicrophone) =>
      `Votre enseignant a autorisé la reprise de « ${title} ». Vérifiez l'accès à la caméra${hasMicrophone ? " et au microphone" : ""} avant la reprise du minuteur (${remaining} restantes). Vos réponses enregistrées (${answered} / ${total}) sont conservées.`,
    timerPausedUntilVerification:
      "Le minuteur reste en pause jusqu'à la vérification de la caméra en direct.",
    pausedDescription: (event, pausedAt, remaining, answered, total) =>
      `Un événement de surveillance (${event}) a été enregistré${pausedAt ? ` à ${pausedAt} UTC` : ""}. Le minuteur s'est arrêté à ${remaining} et vos réponses (${answered} / ${total}) ont été enregistrées.`,
    cannotContinueUntilAuthorized:
      "Vous ne pouvez pas poursuivre l'examen sans l'autorisation de votre enseignant. Cette page s'actualisera automatiquement dès que l'autorisation sera accordée.",
    cameraMonitoringPaused:
      "La surveillance active par caméra est requise pendant tout l'examen. Rétablissez l'accès à la caméra dans le navigateur en attendant l'autorisation.",
    microphoneMonitoringPaused:
      "La surveillance vocale est activée pour cet examen. Rétablissez l'accès au microphone dans le navigateur en attendant l'autorisation.",
    notifyingInstructor: "Notification de l'enseignant en cours...",
    instructorNotified: "Votre enseignant a été informé.",
    instructorNotNotified: "Votre enseignant n'a pas été informé.",
    resumeAuthorized: "Reprise autorisée",
    pausedReview: "En pause — révision par l'enseignant",
    inProgress: "En cours",
    expired: "Temps d'examen écoulé",
    passed: "Réussi",
    completed: "Terminé",
    submitted: "Soumis",
    invalidated: "Invalidé",
    notStarted: "Non commencé",
    available: "Disponible",
    cameraRequired: "Caméra requise",
    availableExam: "Examen disponible",
    availableExams: "Examens disponibles",
    completedCount: "Terminés",
    exam: "Examen",
    exams: "Examens",
    questionsShort: "Questions",
    durationShort: "Durée",
    marksShort: "Points",
    passShort: "Seuil",
    attemptsShort: "Tentatives",
    emptyAvailable: "Inscrivez-vous à un cours pour accéder aux examens attribués.",
    emptyHistory: "Vos tentatives terminées et leurs résultats apparaîtront ici.",
    historyExam: "Examen",
    historyAttempt: "Tentative",
    historyStatus: "Statut",
    historyScore: "Score",
    historyStarted: "Commencé",
    historyAction: "Action",
    pendingReview: "En attente de révision",
    backToExams: "Retour aux examens",
    finalGrade: "Note finale",
    earnedMarks: "Points obtenus",
    teacherFeedback: "Commentaire de l'enseignant",
    needsRevision: "À revoir",
    autoGraded: "Évalué automatiquement après la soumission.",
    recommendedRevision: "Une révision ciblée est recommandée.",
    question: "Question",
    correctAnswer: "Réponse correcte",
    yourSelection: "Votre choix",
    yourResponse: "Votre réponse",
    explanation: "Explication",
    attemptOf: (attempt, total) => `Tentative ${attempt} sur ${total}`,
  },
  teacherExamReview: {
    filterTitle: "Filtrer la file de révision des examens",
    filterDescription: "Filtrez les tentatives en pause par type d'événement sur tous vos quiz.",
    filterAriaLabel: "Filtrer les tentatives de révision par type d'événement",
    allEventTypes: "Tous les types d'événement",
    noMatches: "Aucune tentative en pause ne correspond à ce type d'événement.",
    linkedEventError: "Impossible de charger l'événement lié à cet examen.",
    panelTitle: "Étudiants nécessitant une révision d'examen",
    panelDescription:
      "Les tentatives en pause nécessitent votre décision avant la reprise de l'étudiant.",
    student: "Étudiant",
    examination: "Examen",
    proctoringEvent: "Événement de surveillance",
    violations: "Infractions",
    warnings: "Avertissements",
    latest: "Dernier",
    confidence: "Confiance",
    reviewViolation: "Examiner l'infraction",
    allowContinue: "Autoriser la reprise",
    keepPaused: "Maintenir l'examen en pause",
    cancelZero: "Annuler — zéro",
    approvedToast:
      "La reprise est autorisée. La caméra devra être vérifiée à nouveau lors de la reprise.",
    keptPausedToast: "L'examen reste en pause.",
    cancelledToast: "Examen annulé et note zéro attribuée.",
  },
  studentAi: {
    groundedCourse: "RAG basé sur le cours",
    personalTutor: "Tuteur IA personnel",
    generalDescription: "Assistant IA général • Texte, documents, images et voix",
    newChat: "Nouvelle discussion",
    history: "Historique",
    conversationHistory: "Historique des discussions",
    historyDescription: "Reprenez vos sessions d'étude précédentes ou démarrez une discussion.",
    startNewChat: "Démarrer une discussion",
    noConversations: "Aucune discussion précédente.",
    deleteConversation: "Supprimer la discussion",
    deleteConversationConfirm: "Voulez-vous vraiment supprimer cette conversation ?",
    conversationDeleted: "Conversation supprimée.",
    officialExamTitle: "Examen officiel en cours :",
    officialExamDescription: "L'assistant d'étude IA est indisponible pendant l'examen.",
    welcomeTitle: "Comment puis-je vous aider à étudier aujourd'hui ?",
    welcomeDescription: "Posez des questions sur vos cours, leçons, supports ou progrès scolaires.",
    suggestions: [
      {
        title: "Expliquer un concept difficile",
        description: "Décomposer les sujets complexes avec des exemples clairs",
        prompt:
          "Expliquez-moi un concept difficile simplement et clairement avec des exemples pratiques.",
      },
      {
        title: "Résumer un support de cours",
        description: "Extraire les idées clés et structurer les notes",
        prompt:
          "Résumez les points, définitions et idées les plus importants de mes supports de cours.",
      },
      {
        title: "Créer des fiches de révision",
        description: "Créer des questions-réponses pour revoir les notions clés",
        prompt: "Créez des fiches de révision avec des questions et réponses claires.",
      },
      {
        title: "Créer un plan d'étude",
        description: "Organiser les révisions pour les prochains examens",
        prompt: "Créez un plan d'étude personnalisé pour préparer mes prochains examens.",
      },
      {
        title: "Analyser mes résultats scolaires",
        description: "Examiner mes progrès, heures d'étude et notes",
        prompt:
          "Analysez mes résultats scolaires selon mes cours, mes progrès et mes notes d'examen.",
      },
    ],
    citedSources: "Sources citées :",
    reviewQuestions: "Examiner et approuver les questions",
    targetQuiz: "Quiz cible",
    points: "pt",
    imported: "Importé",
    approveImport: "Approuver et importer",
    explanation: "Explication :",
    source: "Source :",
    transcribing: "Transcription audio et génération de la réponse...",
    retrieving: "Récupération des sources du cours et préparation de la réponse...",
    analyzing: "Analyse du message et des pièces jointes...",
    courseDocuments: "Documents du cours :",
    dismissError: "Fermer l'erreur",
    maxAttachments: "5 pièces jointes maximum par message.",
    voiceUnavailable:
      "L'enregistrement vocal en direct n'est pas pris en charge par ce navigateur.",
    microphoneDenied: "Accès au microphone refusé. Autorisez-le dans les paramètres du navigateur.",
    microphoneUnavailable: "Impossible d'accéder au microphone. Vérifiez votre périphérique audio.",
    noAudio: "Aucun son n'a été capturé. Veuillez réessayer.",
    finalizeRecordingFailed: "Impossible de finaliser l'enregistrement. Veuillez réessayer.",
    backendUnavailable: "Impossible de joindre Learnix AI. Veuillez réessayer.",
    feedbackThanks: "Merci d'avoir évalué cette réponse IA.",
    removeAttachment: (fileName) => `Supprimer ${fileName}`,
    emptyFile: (fileName) => `Le fichier "${fileName}" est vide.`,
    fileTooLarge: (fileName) => `Le fichier "${fileName}" dépasse la limite maximale de 15 Mo.`,
    sourcesCount: (count) => `${count} sources`,
    helpfulResponse: "Réponse utile",
    notHelpfulResponse: "Réponse inutile",
    voiceRecording: "Enregistrement vocal",
    voiceMessage: "Message vocal",
    finalizingAudio: "Finalisation audio...",
    recordingLive: "Enregistrement en cours",
    liveWaveform: "Forme d'onde audio du microphone en direct",
    liveSpeech: "Transcription en direct :",
    cancel: "Annuler",
    send: "Envoyer",
    attach: "Joindre",
    attachFiles: "Joindre des fichiers",
    attachStudyFile: "Joindre un support de cours",
    uploadDocument: "Importer un document",
    uploadImage: "Importer une image",
    uploadAudio: "Importer un fichier audio",
    courseContext: "Contexte du cours",
    generalAssistant: "Assistant IA général",
    optionalCourseContext: "Contexte de cours facultatif",
    recordVoice: "Enregistrer un message vocal",
    voice: "Voix",
    pausedPlaceholder: "Examen en pause : posez une question sur un sujet du cours...",
    promptPlaceholder: "Posez une question sur vos cours, leçons ou supports...",
    document: "Document",
    image: "Image",
    audio: "Audio",
    sourceExplanation: "Source",
  },
  teacherAi: {
    authorizedScope: "Périmètre enseignant autorisé",
    newSession: "Nouvelle session",
    history: "Historique",
    conversationHistory: "Historique des discussions",
    historyDescription:
      "Reprenez vos anciennes sessions d'assistant IA ou démarrez-en une nouvelle.",
    startNewSession: "Démarrer une session",
    noSessions: "Aucune session précédente.",
    deleteConversation: "Supprimer la discussion",
    welcomeTitle: "Comment puis-je vous aider à enseigner ?",
    welcomeDescription:
      "Créez des quiz, analysez les résultats et repérez les sujets difficiles à partir des données de vos cours.",
    quickPrompts: [
      {
        title: "Résultats d'un étudiant",
        description: "Résumer les résultats et repérer les besoins d'accompagnement.",
        prompt:
          "Résumez les résultats individuels dans mes cours et mettez en évidence les meilleurs et ceux qui rencontrent des difficultés.",
      },
      {
        title: "Notes faibles et étudiants à risque",
        description: "Trouver les étudiants ayant besoin d'un soutien immédiat.",
        prompt:
          "Quels étudiants inscrits ont de faibles notes aux quiz ou devoirs et ont besoin d'un soutien immédiat ?",
      },
      {
        title: "Devoirs manquants",
        description: "Repérer les devoirs manquants et proposer un plan de suivi.",
        prompt:
          "Repérez les étudiants ayant des devoirs manquants et proposez un plan pour les contacter.",
      },
      {
        title: "Moyennes des cours et quiz",
        description: "Examiner les tendances et la répartition des notes.",
        prompt:
          "Analysez les taux de complétion, les tendances des quiz et la répartition des notes dans chacun de mes cours.",
      },
      {
        title: "Détecter les sujets difficiles",
        description: "Trouver les sujets et questions qui posent problème.",
        prompt:
          "Quels sujets ou questions posent le plus de difficultés aux étudiants et comment les enseigner à nouveau ?",
      },
      {
        title: "Analyse du cours et plan d'action",
        description:
          "Obtenir une synthèse fondée sur les données et des conseils pour la semaine prochaine.",
        prompt:
          "Fournissez une synthèse de mes cours fondée sur les données et des recommandations concrètes pour la semaine prochaine.",
      },
    ],
    citedSources: "Sources citées :",
    reviewQuestions: "Examiner et approuver les questions",
    targetQuiz: "Quiz cible",
    points: "pt",
    imported: "Importé",
    approveImport: "Approuver et importer",
    explanation: "Explication :",
    source: "Source :",
    noMaterials: "Aucun support sélectionné — importez des fichiers pour générer des questions.",
    promptPlaceholder:
      "Posez une question sur vos cours, les résultats ou générez des questions d'examen...",
    aiMode: "Mode IA",
    modes: {
      performance_analyzer: "Analyse des résultats",
      weakness_detector: "Détection des lacunes",
      learning_recommendations: "Recommandations d'apprentissage",
      teaching_plan: "Plan d'enseignement",
      assignment_assistant: "Assistant de devoirs",
      question_generator: "Générateur de questions",
      pdf_questions: "Questions PDF",
      lesson_questions: "Questions de leçon",
      exam_generator: "Générateur d'examens",
    },
    examLanguages: {
      auto: "Automatique (fichier sélectionné)",
      en: "Anglais",
      ar: "Arabe",
      fr: "Français",
      de: "Allemand",
      it: "Italien",
    },
    uploadFiles: "Importer des fichiers",
    uploadFilesAria: "Importer les fichiers du cours",
    noCourseSelected: "Sélectionnez d'abord un cours.",
    send: "Envoyer",
    voice: "Voix",
    cancel: "Annuler",
    sendVoice: "Envoyer l'audio",
    recordVoice: "Enregistrer un message vocal",
    createQuizBeforeImport:
      "Créez d'abord un quiz pour ce cours avant d'importer les questions IA approuvées.",
    questionImported: "Question IA approuvée importée dans le quiz et la banque de questions.",
    deleteConversationConfirm: "Voulez-vous vraiment supprimer cette discussion ?",
    conversationDeleted: "Discussion supprimée.",
    selectCourseFirst: "Sélectionnez un cours avant d'importer des fichiers.",
    uploadFailed: "Échec de l'importation.",
    backendUnavailable: "Impossible de joindre l'assistant enseignant Learnix AI.",
    voiceNotSupported: "L'enregistrement vocal n'est pas pris en charge par ce navigateur.",
    microphoneDenied: "Accès au microphone refusé. Autorisez-le pour envoyer des messages vocaux.",
    voiceTooShort: "L'enregistrement vocal est trop court.",
    generationFailed: "Impossible de générer la réponse de l'IA. Veuillez réessayer.",
    uploadedFiles: "Fichiers indexés",
    analyzing: "Analyse de votre message dans tous les cours...",
    questionMaterials: "Supports des questions :",
    noCourseFiles: "Aucun support sélectionné — importez des fichiers pour générer des questions.",
    courseContext: "Contexte du cours",
    generalAssistant: "Assistant IA général",
  },
};

const dictionaries: Readonly<Record<Locale, WorkspaceDictionary>> = { en, ar, de, it, fr };

export function getWorkspaceDictionary(locale: Locale): WorkspaceDictionary {
  return dictionaries[locale];
}
