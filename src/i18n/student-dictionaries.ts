import type { Locale } from "@/lib/preferences";

export interface StudentDictionary {
  nav: {
    groupLearning: string;
    groupIntelligence: string;
    groupGrowth: string;
    groupAccount: string;
    overview: string;
    courses: string;
    exploreCourses: string;
    exams: string;
    meetings: string;
    assignments: string;
    aiAssistant: string;
    messages: string;
    performance: string;
    notifications: string;
    motivation: string;
    ratings: string;
    profile: string;
  };
  common: {
    searchPlaceholder: string;
    allFilter: string;
    open: string;
    continueLearning: string;
    completed: string;
    inProgress: string;
    enrollNow: string;
    enrolledToast: string;
    save: string;
    cancel: string;
    delete: string;
    download: string;
    noRecordsTitle: string;
    noRecordsDescription: string;
  };
  overview: {
    welcomePrefix: string;
    subtitle: string;
    heroDescription: string;
    enrolledCourses: string;
    completionProgress: string;
    upcomingExams: string;
    upcomingAssignments: string;
    recentGrades: string;
    studyHours: string;
    unreadNotifications: string;
    enrolledCoursesSectionTitle: string;
    enrolledCoursesSectionDescription: string;
    upcomingExamsTitle: string;
    upcomingAssignmentsTitle: string;
    recentGradesTitle: string;
    notificationsTitle: string;
    markAllReadButton: string;
    studyChartTitle: string;
    studyChartDescription: string;
    upcomingExamsEmptyTitle: string;
    upcomingExamsEmptyDescription: string;
    upcomingAssignmentsEmptyTitle: string;
    upcomingAssignmentsEmptyDescription: string;
    analyticsLink: string;
    recentGradesEmptyTitle: string;
    recentGradesEmptyDescription: string;
    recentMessagesTitle: string;
    messagesLink: string;
    recentMessagesEmptyTitle: string;
    recentMessagesEmptyDescription: string;
    viewAll: string;
  };
  courses: {
    title: string;
    subtitle: string;
    tabEnrolled: string;
    tabCatalog: string;
    tabFavorites: string;
    searchCourseContentPlaceholder: string;
    chaptersCountLabel: string;
    lessonsCountLabel: string;
    progressLabel: string;
    openLessonViewerButton: string;
    selectCoursePrompt: string;
    resumeFromSecondLabel: string;
    favoriteButton: string;
    unfavoriteButton: string;
    favoritedToast: string;
  };
  lessonViewer: {
    backToCourses: string;
    chapterLabel: string;
    lessonLabel: string;
    markCompleteButton: string;
    completedBadge: string;
    saveResumePositionButton: string;
    positionSavedToast: string;
    lessonCompletedToast: string;
    previousLesson: string;
    nextLesson: string;
    tabOverviewMaterials: string;
    tabPersonalNotes: string;
    tabPracticeQuiz: string;
    tabRelatedLessons: string;
    downloadAttachmentButton: string;
    openExternalResourceButton: string;
    addNoteTitle: string;
    noteTimestampLabel: string;
    notePlaceholder: string;
    saveNoteButton: string;
    noteSavedToast: string;
    noteDeletedToast: string;
    practiceQuizHeading: string;
    practiceQuizDescription: string;
    videoLoadingText: string;
    videoErrorTitle: string;
    videoErrorBody: string;
    videoRetryButton: string;
  };
  aiAssistant: {
    title: string;
    subtitle: string;
    part9Badge: string;
    part9Description: string;
    tabCourseQa: string;
    tabSummariesFlashcards: string;
    tabPracticeQuizTermTranslator: string;
    tabStudyPlan: string;
    selectCourseLabel: string;
    selectLessonLabel: string;
    askPromptLabel: string;
    scientificTermLabel: string;
    targetLanguageLabel: string;
    generateButton: string;
    outputHeading: string;
  };
  performance: {
    title: string;
    subtitle: string;
    overallExamAverage: string;
    completedCoursesCount: string;
    totalStudyHours: string;
    examsPassedCount: string;
    gradesChartTitle: string;
    gradesChartDescription: string;
    progressComparisonTitle: string;
    progressComparisonDescription: string;
    strengthsTitle: string;
    weaknessesRevisionTitle: string;
    examGradesTableTitle: string;
  };
  motivation: {
    title: string;
    subtitle: string;
    tabChallenges: string;
    tabAchievements: string;
    tabCertificates: string;
    weeklyChallengesTitle: string;
    weeklyChallengesDescription: string;
    achievementsTitle: string;
    rewardsTitle: string;
    certificatesTitle: string;
    certificatesDescription: string;
    claimCertificateButton: string;
    certificateClaimedToast: string;
    downloadCertificatePdfButton: string;
    certificateNumberLabel: string;
    verificationHashLabel: string;
  };
  ratings: {
    title: string;
    subtitle: string;
    policyNotice: string;
    selectCompletedCourseLabel: string;
    courseRatingStarsLabel: string;
    courseCommentLabel: string;
    submitCourseReviewButton: string;
    courseReviewSavedToast: string;
    teacherRatingStarsLabel: string;
    teacherCommentLabel: string;
    submitTeacherReviewButton: string;
    teacherReviewSavedToast: string;
    mySubmittedReviewsTitle: string;
  };
  profile: {
    title: string;
    subtitle: string;
    openFullAccountSecurityButton: string;
    certificatesSummaryTitle: string;
    achievementsSummaryTitle: string;
  };
  exams: {
    title: string;
    subtitle: string;
    tabAvailable: string;
    tabHistory: string;
    startExamButton: string;
    resumeExamButton: string;
    viewResultButton: string;
    attemptsUsedLabel: string;
    durationLabel: string;
    marksLabel: string;
    passingScoreLabel: string;
    proctoredBadge: string;
    cameraRequiredBadge: string;
    cameraMicrophoneRequiredBadge: string;
    instructionsHeading: string;
    privacyNoticeHeading: string;
    privacyNoticeBody: string;
    monitoringSafeguardsNotice: string;
    mediaPermissionHint: string;
    browserLimitationNotice: string;
    cameraConsentCheckboxLabel: string;
    guardianConsentCheckboxLabel: string;
    verifyCameraButton: string;
    verifyCameraMicrophoneButton: string;
    startingCameraMessage: string;
    startingCameraMicrophoneMessage: string;
    retryCameraButton: string;
    retryCameraMicrophoneButton: string;
    cameraVerifiedBadge: string;
    cameraMicrophoneVerifiedBadge: string;
    preflightWaitingMessage: string;
    preflightAudioUnavailableMessage: string;
    preflightFaceMissingMessage: string;
    preflightPhoneDetectedMessage: string;
    preflightMultiplePeopleMessage: string;
    preflightConfirmingMessage: string;
    preflightReadyMessage: string;
    preflightUnavailableMessage: string;
    preflightStartBlockedMessage: string;
    confirmStartExamButton: string;
    timeRemainingLabel: string;
    autoSavedBadge: string;
    savingBadge: string;
    cameraActiveIndicator: string;
    simulatePhoneFlagButton: string;
    focusObscuredHeading: string;
    focusObscuredDescription: string;
    returnToExamButton: string;
    submitExamButton: string;
    submitConfirmHeading: string;
    submitConfirmDescription: string;
    submittedSuccessToast: string;
    timeExpiredToast: string;
    resultSummaryHeading: string;
    resultPendingPublicationNotice: string;
    answerBreakdownHeading: string;
    weakTopicsHeading: string;
    monitorStatusInitializing: string;
    monitorStatusActive: string;
    monitorStatusUnavailable: string;
    monitorStatusError: string;
    aiDetectionAccuracyNotice: string;
  };
}

const en: StudentDictionary = {
  nav: {
    groupLearning: "LEARNING",
    groupIntelligence: "AI & PROGRESS",
    groupGrowth: "TOOLS & PROGRESS",
    groupAccount: "Account",
    overview: "Overview",
    courses: "My Courses",
    exploreCourses: "Explore Courses",
    exams: "Exams",
    meetings: "Online Meetings",
    assignments: "Assignments",
    aiAssistant: "AI Study Assistant",
    messages: "Messages",
    performance: "Performance",
    notifications: "Notifications",
    motivation: "Motivation & Certificates",
    ratings: "Course & Teacher Ratings",
    profile: "Profile",
  },
  common: {
    searchPlaceholder: "Search courses, chapters, or lessons...",
    allFilter: "All",
    open: "Open",
    continueLearning: "Continue Learning",
    completed: "Completed",
    inProgress: "In Progress",
    enrollNow: "Enroll in Course",
    enrolledToast: "Successfully enrolled in course.",
    save: "Save",
    cancel: "Cancel",
    delete: "Delete",
    download: "Download File",
    noRecordsTitle: "No records yet",
    noRecordsDescription:
      "Start exploring your enrolled courses and lessons to populate this view.",
  },
  overview: {
    welcomePrefix: "Welcome back,",
    subtitle:
      "Continue your learning journey, track upcoming exams, and review your study milestones.",
    heroDescription:
      "Track your enrolled courses, upcoming assignments, quizzes, grades, and instructor messages.",
    enrolledCourses: "Enrolled Courses",
    completionProgress: "Avg. Course Progress",
    upcomingExams: "Upcoming Exams",
    upcomingAssignments: "Active Assignments",
    recentGrades: "Latest Exam Score",
    studyHours: "Total Study Hours",
    unreadNotifications: "Unread Alerts",
    enrolledCoursesSectionTitle: "Your Active Courses",
    enrolledCoursesSectionDescription: "Resume where you left off across your enrolled curriculum.",
    upcomingExamsTitle: "Upcoming Examinations",
    upcomingAssignmentsTitle: "Upcoming Assignments",
    recentGradesTitle: "Recent Published Grades",
    notificationsTitle: "Notification Center",
    markAllReadButton: "Mark Read",
    studyChartTitle: "Course Progress & Exam Performance",
    studyChartDescription:
      "Comparison of lesson completion percentage and examination average per course.",
    upcomingExamsEmptyTitle: "No quizzes",
    upcomingExamsEmptyDescription: "Published quizzes will appear here.",
    upcomingAssignmentsEmptyTitle: "No assignments",
    upcomingAssignmentsEmptyDescription: "Published course assignments will appear here.",
    analyticsLink: "Analytics",
    recentGradesEmptyTitle: "No grades yet",
    recentGradesEmptyDescription: "Published quiz and assignment grades appear here.",
    recentMessagesTitle: "Recent Teacher Messages",
    messagesLink: "Chat",
    recentMessagesEmptyTitle: "No messages yet",
    recentMessagesEmptyDescription: "Messages from your instructors appear here.",
    viewAll: "View All",
  },
  courses: {
    title: "My Courses & Curriculum Explorer",
    subtitle:
      "Access chapters, watch lessons, resume from your last timestamp, bookmark favorites, and download permitted files.",
    tabEnrolled: "My Enrolled Courses",
    tabCatalog: "Available Published Courses",
    tabFavorites: "Saved Favorite Lessons",
    searchCourseContentPlaceholder: "Search lessons, chapters, or course codes...",
    chaptersCountLabel: "Chapters",
    lessonsCountLabel: "Lessons",
    progressLabel: "Course Completion",
    openLessonViewerButton: "Launch Lesson Viewer",
    selectCoursePrompt: "Select an enrolled course to browse chapters & lessons",
    resumeFromSecondLabel: "Resume at",
    favoriteButton: "Save Favorite",
    unfavoriteButton: "Favorited",
    favoritedToast: "Favorites updated.",
  },
  lessonViewer: {
    backToCourses: "Back to My Courses",
    chapterLabel: "Chapter",
    lessonLabel: "Lesson",
    markCompleteButton: "Mark Lesson Completed",
    completedBadge: "Lesson Completed",
    saveResumePositionButton: "Save Video Resume Position",
    positionSavedToast: "Playback resume timestamp and study time saved.",
    lessonCompletedToast: "Lesson marked complete and course progress updated!",
    previousLesson: "Previous Lesson",
    nextLesson: "Next Lesson",
    tabOverviewMaterials: "Lesson Content & Downloads",
    tabPersonalNotes: "My Personal Notes",
    tabPracticeQuiz: "Practice Quiz",
    tabRelatedLessons: "Related Chapter Lessons",
    downloadAttachmentButton: "Download Educational File",
    openExternalResourceButton: "Open External Reference",
    addNoteTitle: "Add Personal Lesson Note",
    noteTimestampLabel: "Video Timestamp (Seconds)",
    notePlaceholder: "Write your key takeaways, formulas, or questions for this lesson...",
    saveNoteButton: "Save Note",
    noteSavedToast: "Personal note saved.",
    noteDeletedToast: "Note removed.",
    practiceQuizHeading: "Post-Lesson Comprehension & Practice Quiz",
    practiceQuizDescription: "Review the interactive self-check exercises for this lesson.",
    videoLoadingText: "Loading video…",
    videoErrorTitle: "This video could not be played",
    videoErrorBody:
      "The video may use an unsupported codec, the link may have expired, or your connection was interrupted. Try again, or contact your teacher to re-upload an MP4 (H.264) video.",
    videoRetryButton: "Retry playback",
  },
  aiAssistant: {
    title: "Learnix AI Study Assistant",
    subtitle:
      "Your personal AI tutor for course Q&A, PDF discussions, lesson explanations, flashcards, terminology translation, and study plans.",
    part9Badge: "Part 9 AI Backend Ready",
    part9Description:
      "Connected to your live enrolled courses, lessons, and notes. Streaming LLM inference connects in Part 9.",
    tabCourseQa: "Course Q&A & PDF Discussion",
    tabSummariesFlashcards: "Lesson Summaries & Flashcards",
    tabPracticeQuizTermTranslator: "Practice Quiz & Terminology Translator",
    tabStudyPlan: "Personalized Study Plan",
    selectCourseLabel: "Enrolled Course Context",
    selectLessonLabel: "Specific Lesson / PDF Context",
    askPromptLabel: "Your Question or Difficult Topic",
    scientificTermLabel: "Scientific or Technical Term to Translate",
    targetLanguageLabel: "Target Explanation Language",
    generateButton: "Synthesize Study Aid",
    outputHeading: "Structured Study Assistant Output",
  },
  performance: {
    title: "Student Performance & Analytics",
    subtitle:
      "Track exam grades, course progress, study hours, strengths, and subjects needing revision.",
    overallExamAverage: "Overall Exam Average",
    completedCoursesCount: "Completed Courses",
    totalStudyHours: "Logged Study Hours",
    examsPassedCount: "Examinations Passed",
    gradesChartTitle: "Examination Score History",
    gradesChartDescription: "Your percentage scores across completed examinations.",
    progressComparisonTitle: "Course Completion vs. Exam Mastery",
    progressComparisonDescription: "Compare your lesson progress against examination performance.",
    strengthsTitle: "Academic Strengths (≥ 75%)",
    weaknessesRevisionTitle: "Subjects Needing Revision (< 75%)",
    examGradesTableTitle: "Official Examination Grades & Feedback",
  },
  motivation: {
    title: "Learning Motivation, Achievements & Certificates",
    subtitle:
      "Complete weekly challenges, unlock academic badges, and claim verified completion certificates.",
    tabChallenges: "Weekly Challenges",
    tabAchievements: "Achievements & Rewards",
    tabCertificates: "My Certificates",
    weeklyChallengesTitle: "Active Weekly Learning Challenges",
    weeklyChallengesDescription: "Stay consistent with your study sessions and lesson milestones.",
    achievementsTitle: "Unlocked Academic Achievements",
    rewardsTitle: "Course Completion Rewards",
    certificatesTitle: "Verified Course Completion Certificates",
    certificatesDescription:
      "Courses with 100% completion are eligible for instant certificate issuance.",
    claimCertificateButton: "Claim Completion Certificate",
    certificateClaimedToast: "Official course certificate issued!",
    downloadCertificatePdfButton: "Print / Save Certificate PDF",
    certificateNumberLabel: "Certificate ID",
    verificationHashLabel: "Verification Hash",
  },
  ratings: {
    title: "Course & Teacher Ratings",
    subtitle:
      "Share 1-to-5 star ratings and written feedback for your enrolled and completed courses.",
    policyNotice:
      "Platform Policy: One verified course rating and one teacher rating per student per course. You may update your own review at any time.",
    selectCompletedCourseLabel: "Select Eligible Course",
    courseRatingStarsLabel: "Course Rating (1 to 5 Stars)",
    courseCommentLabel: "Written Course Feedback",
    submitCourseReviewButton: "Submit / Update Course Rating",
    courseReviewSavedToast: "Your course rating has been saved.",
    teacherRatingStarsLabel: "Teacher Rating (1 to 5 Stars)",
    teacherCommentLabel: "Written Teacher Feedback",
    submitTeacherReviewButton: "Submit / Update Teacher Rating",
    teacherReviewSavedToast: "Your teacher rating has been saved.",
    mySubmittedReviewsTitle: "My Submitted Reviews",
  },
  profile: {
    title: "Student Profile, Preferences & Achievements",
    subtitle:
      "Manage your avatar, personal info, password, 5-language preference, dark/light theme, and view your earned credentials.",
    openFullAccountSecurityButton: "Account & Security Settings",
    certificatesSummaryTitle: "Earned Certificates",
    achievementsSummaryTitle: "Learning Milestones",
  },
  exams: {
    title: "Secure Online Examination Center",
    subtitle:
      "Take assigned examinations with auto-save protection, integrity monitoring, and instant or teacher-verified results.",
    tabAvailable: "Assigned Examinations",
    tabHistory: "My Attempts & Results",
    startExamButton: "Open Examination",
    resumeExamButton: "Resume Active Attempt",
    viewResultButton: "Inspect Result & Analysis",
    attemptsUsedLabel: "Attempts Used",
    durationLabel: "Duration",
    marksLabel: "Total Marks",
    passingScoreLabel: "Passing Score",
    proctoredBadge: "Proctored Session",
    cameraRequiredBadge: "Camera Monitoring Enabled",
    cameraMicrophoneRequiredBadge: "Camera & microphone check required",
    instructionsHeading: "Examination Instructions & Integrity Agreement",
    privacyNoticeHeading: "Exam Monitoring & Privacy Notice",
    privacyNoticeBody:
      "After you grant browser permission, the webcam is active during the pre-exam device check and your examination, with a visible preview or indicator. If your instructor enables voice monitoring, your microphone may also be activated during the device check and is used for audio checks during the active examination. Media is never activated secretly. Event metadata and timestamps are retained for the configured academic retention period. Automated alerts do not automatically fail your exam; your assigned teacher reviews them.",
    monitoringSafeguardsNotice:
      "Before starting, the camera check requires a visible face and no detected phone or additional person. During the exam, checks may flag a phone, multiple people, or prolonged face absence; when enabled by the instructor, audio checks may flag multiple speakers. The site also monitors tab/window focus, fullscreen exits, copy/cut/paste actions, and selected restricted shortcuts. Suspicious warnings 1–4 do not stop the exam; a confirmed critical event or fifth distinct warning pauses it for instructor review.",
    mediaPermissionHint:
      "Check the consent box or boxes shown on this screen, then click the button to trigger your browser's camera permission prompt. If voice monitoring is enabled, this also requests microphone access. Browsers require this explicit click; access is not requested silently.",
    browserLimitationNotice:
      "Web browsers cannot reliably block operating-system screenshots, external cameras, or all screen recording. This page displays a dynamic watermark and can detect only certain browser-level events; it cannot guarantee that every capture method is prevented or detected.",
    cameraConsentCheckboxLabel:
      "I understand and explicitly consent to webcam and browser monitoring; microphone monitoring is also included when enabled by my instructor.",
    guardianConsentCheckboxLabel:
      "I confirm student / parent-guardian consent for examination integrity monitoring under platform privacy policy.",
    verifyCameraButton: "Allow & Verify Camera",
    verifyCameraMicrophoneButton: "Allow & Verify Camera and Microphone",
    startingCameraMessage: "Starting camera...",
    startingCameraMicrophoneMessage: "Starting camera and microphone...",
    retryCameraButton: "Retry Camera",
    retryCameraMicrophoneButton: "Retry Camera and Microphone",
    cameraVerifiedBadge: "Camera Verified & Ready",
    cameraMicrophoneVerifiedBadge: "Camera & microphone verified",
    preflightWaitingMessage: "Loading and checking required camera models. Keep your face in view.",
    preflightAudioUnavailableMessage:
      "Microphone voice analysis is not active. Click or tap the page to enable it before starting.",
    preflightFaceMissingMessage: "Face not clearly detected. Center your face in the camera frame.",
    preflightPhoneDetectedMessage:
      "A phone or phone-like object may be visible. Remove it from the frame and wait for the check to clear.",
    preflightMultiplePeopleMessage:
      "More than one person may be visible. Ensure you are the only person in the frame.",
    preflightConfirmingMessage:
      "Your face is detected; no phone or extra person is currently detected. Confirming a clear view...",
    preflightReadyMessage:
      "Ready: the check currently sees your face and no phone or additional person. You may start.",
    preflightUnavailableMessage:
      "Required camera checks are unavailable. The exam cannot start until the checks are working.",
    preflightStartBlockedMessage:
      "The camera check is not ready yet. Keep your face in frame, remove any phone or other person, and wait for the ready message.",
    confirmStartExamButton: "Confirm & Begin Examination",
    timeRemainingLabel: "Time Remaining",
    autoSavedBadge: "Answers Auto-Saved",
    savingBadge: "Saving Answer...",
    cameraActiveIndicator: "CAMERA ACTIVE • SESSION MONITORED",
    simulatePhoneFlagButton: "Log AI Camera / Phone Check",
    focusObscuredHeading: "Examination Content Temporarily Obscured",
    focusObscuredDescription:
      "Browser focus or tab switch detected. This timestamped event has been logged for teacher review while your exam progress remains safely preserved.",
    returnToExamButton: "Resume Examination View",
    submitExamButton: "Submit Examination",
    submitConfirmHeading: "Confirm Final Examination Submission",
    submitConfirmDescription:
      "Are you sure you want to submit your examination? Choice questions are graded immediately and written essays are queued for AI suggestion & teacher verification.",
    submittedSuccessToast: "Examination submitted and saved.",
    timeExpiredToast:
      "Examination time expired — your saved answers have been submitted automatically.",
    resultSummaryHeading: "Official Examination Result & Topic Diagnostics",
    resultPendingPublicationNotice:
      "Your examination has been submitted. Official scores and answer breakdowns will appear once your instructor publishes the results.",
    answerBreakdownHeading: "Question-by-Question Review & Explanations",
    weakTopicsHeading: "Difficulty & Topic Weakness Analysis",
    monitorStatusInitializing: "Initializing",
    monitorStatusActive: "Active",
    monitorStatusUnavailable: "Temporarily unavailable",
    monitorStatusError: "Error",
    aiDetectionAccuracyNotice:
      "Automated phone detection runs locally on your device and may be inaccurate. A possible detection pauses your exam and is always reviewed by your instructor before any decision is made.",
  },
};

const ar: StudentDictionary = {
  nav: {
    groupLearning: "تعلّمي",
    groupIntelligence: "الذكاء الاصطناعي والتحليلات",
    groupGrowth: "الأدوات والتقدم",
    groupAccount: "الحساب",
    overview: "نظرة عامة للطالب",
    courses: "دوراتي ودروسي",
    exploreCourses: "استكشف الدورات",
    exams: "الاختبارات الإلكترونية",
    meetings: "اجتماعات عبر الإنترنت",
    assignments: "الواجبات",
    aiAssistant: "مساعد الدراسة الذكي",
    messages: "الرسائل",
    performance: "لوحة الأداء والدرجات",
    notifications: "الإشعارات",
    motivation: "التحفيز والشهادات",
    ratings: "تقييم الدورات والمعلمين",
    profile: "الملف الشخصي للطالب",
  },
  common: {
    searchPlaceholder: "ابحث في الدورات أو الفصول أو الدروس...",
    allFilter: "الكل",
    open: "فتح",
    continueLearning: "متابعة التعلم",
    completed: "مكتمل",
    inProgress: "قيد التقدم",
    enrollNow: "التسجيل في الدورة",
    enrolledToast: "تم التسجيل في الدورة بنجاح.",
    save: "حفظ",
    cancel: "إلغاء",
    delete: "حذف",
    download: "تحميل الملف",
    noRecordsTitle: "لا توجد سجلات بعد",
    noRecordsDescription: "ابدأ باستكشاف دوراتك ودروسك المسجلة لعرض البيانات هنا.",
  },
  overview: {
    welcomePrefix: "مرحباً بعودتك،",
    subtitle: "واصل رحلتك التعليمية، تابع اختباراتك القادمة، وراجع إنجازاتك الدراسية.",
    heroDescription: "تتبع دوراتك المسجلة، الواجبات القادمة، الاختبارات، الدرجات، ورسائل المدرسين.",
    enrolledCourses: "الدورات المسجلة",
    completionProgress: "متوسط إنجاز الدورات",
    upcomingExams: "الاختبارات القادمة",
    upcomingAssignments: "الواجبات النشطة",
    recentGrades: "آخر درجة اختبار",
    studyHours: "ساعات الدراسة",
    unreadNotifications: "إشعارات جديدة",
    enrolledCoursesSectionTitle: "دوراتك النشطة",
    enrolledCoursesSectionDescription: "استكمل التعلم من حيث توقفت.",
    upcomingExamsTitle: "الاختبارات القادمة",
    upcomingAssignmentsTitle: "الواجبات القادمة",
    recentGradesTitle: "أحدث الدرجات المنشورة",
    notificationsTitle: "مركز الإشعارات",
    markAllReadButton: "تحديد كمقروء",
    studyChartTitle: "تقدم الدورات وأداء الاختبارات",
    studyChartDescription: "مقارنة نسبة إتمام الدروس ومتوسط درجات الاختبارات لكل دورة.",
    upcomingExamsEmptyTitle: "لا توجد اختبارات",
    upcomingExamsEmptyDescription: "ستظهر الاختبارات المنشورة هنا.",
    upcomingAssignmentsEmptyTitle: "لا توجد واجبات",
    upcomingAssignmentsEmptyDescription: "ستظهر واجبات الدورة المنشورة هنا.",
    analyticsLink: "التحليلات",
    recentGradesEmptyTitle: "لا توجد درجات بعد",
    recentGradesEmptyDescription: "تظهر درجات الاختبارات والواجبات المنشورة هنا.",
    recentMessagesTitle: "أحدث رسائل المدرسين",
    messagesLink: "الدردشة",
    recentMessagesEmptyTitle: "لا توجد رسائل بعد",
    recentMessagesEmptyDescription: "تظهر رسائل المدرسين هنا.",
    viewAll: "عرض الكل",
  },
  courses: {
    title: "دوراتي ومستكشف المناهج",
    subtitle:
      "تصفح الفصول، شاهد الدروس، استكمل الفيديو من آخر موضع محفوظ، احفظ المفضلة، وحمّل الملفات التعليمية.",
    tabEnrolled: "دوراتي المسجلة",
    tabCatalog: "الدورات المتاحة للتسجيل",
    tabFavorites: "الدروس المفضلة",
    searchCourseContentPlaceholder: "ابحث في الدروس أو الفصول أو رموز الدورات...",
    chaptersCountLabel: "الفصول",
    lessonsCountLabel: "الدروس",
    progressLabel: "نسبة الإنجاز",
    openLessonViewerButton: "فتح عارض الدرس",
    selectCoursePrompt: "اختر دورة مسجلة لتصفح فصولها ودروسها",
    resumeFromSecondLabel: "استئناف عند",
    favoriteButton: "إضافة للمفضلة",
    unfavoriteButton: "في المفضلة",
    favoritedToast: "تم تحديث قائمة المفضلة.",
  },
  lessonViewer: {
    backToCourses: "العودة إلى دوراتي",
    chapterLabel: "الفصل",
    lessonLabel: "الدرس",
    markCompleteButton: "تحديد الدرس كمكتمل",
    completedBadge: "مكتمل",
    saveResumePositionButton: "حفظ موضع استئناف الفيديو",
    positionSavedToast: "تم حفظ موضع الفيديو ووقت الدراسة.",
    lessonCompletedToast: "تم إكمال الدرس وتحديث تقدم الدورة!",
    previousLesson: "الدرس السابق",
    nextLesson: "الدرس التالي",
    tabOverviewMaterials: "محتوى الدرس والملفات",
    tabPersonalNotes: "ملاحظاتي الشخصية",
    tabPracticeQuiz: "اختبار تدريبي",
    tabRelatedLessons: "دروس ذات صلة",
    downloadAttachmentButton: "تحميل المرفق التعليمي",
    openExternalResourceButton: "فتح المصدر الخارجي",
    addNoteTitle: "إضافة ملاحظة شخصية على الدرس",
    noteTimestampLabel: "التوقيت في الفيديو (ثواني)",
    notePlaceholder: "اكتب ملاحظاتك، القوانين المهمة، أو النقاط التي تود مراجعتها...",
    saveNoteButton: "حفظ الملاحظة",
    noteSavedToast: "تم حفظ ملاحظتك الشخصية.",
    noteDeletedToast: "تم حذف الملاحظة.",
    practiceQuizHeading: "اختبار الفهم والتدريب بعد الدرس",
    practiceQuizDescription: "راجع أسئلة التقييم الذاتي الخاصة بهذا الدرس.",
    videoLoadingText: "جارٍ تحميل الفيديو…",
    videoErrorTitle: "تعذّر تشغيل هذا الفيديو",
    videoErrorBody:
      "قد يستخدم الفيديو ترميزًا غير مدعوم، أو انتهت صلاحية الرابط، أو انقطع الاتصال. حاول مرة أخرى، أو تواصل مع معلمك لإعادة رفع فيديو بصيغة MP4 (H.264).",
    videoRetryButton: "إعادة المحاولة",
  },
  aiAssistant: {
    title: "مساعد الدراسة الذكي Learnix AI",
    subtitle:
      "معلمك الذكي للإجابة عن أسئلة الدورات، مناقشة ملفات PDF، تلخيص الدروس، البطاقات التعليمية، ترجمة المصطلحات العلمية، وخطط المذاكرة.",
    part9Badge: "جاهز للربط مع محرك الذكاء الاصطناعي (الجزء 9)",
    part9Description:
      "مرتبط بدوراتك ودروسك الفعلية، وجاهز للربط مع نماذج الذكاء الاصطناعي في الجزء 9.",
    tabCourseQa: "أسئلة الدورة ومناقشة PDF",
    tabSummariesFlashcards: "ملخصات الدروس والبطاقات التعليمية",
    tabPracticeQuizTermTranslator: "الاختبار التدريبي وترجمة المصطلحات",
    tabStudyPlan: "خطة المذاكرة الذكية",
    selectCourseLabel: "اختر الدورة",
    selectLessonLabel: "اختر الدرس / ملف PDF",
    askPromptLabel: "سؤالك أو الموضوع الصعب الذي تريد شرحه",
    scientificTermLabel: "المصطلح العلمي أو التقني للترجمة والشرح",
    targetLanguageLabel: "لغة الشرح المطلوبة",
    generateButton: "توليد المحتوى المساعد",
    outputHeading: "مخرجات مساعد الدراسة المهيكل",
  },
  performance: {
    title: "لوحة الأداء والتحليلات الدراسية",
    subtitle:
      "تابع درجات الاختبارات، تقدم الدورات، ساعات الدراسة، نقاط القوة، والمواد التي تحتاج إلى مراجعة.",
    overallExamAverage: "المتوسط العام للاختبارات",
    completedCoursesCount: "الدورات المكتملة",
    totalStudyHours: "ساعات الدراسة المسجلة",
    examsPassedCount: "الاختبارات المجتازة",
    gradesChartTitle: "سجل درجات الاختبارات",
    gradesChartDescription: "النسب المئوية لدرجاتك في الاختبارات المكتملة.",
    progressComparisonTitle: "مقارنة إنجاز الدروس بأداء الاختبارات",
    progressComparisonDescription: "قارن تقدمك في الدروس بمتوسط درجاتك في كل دورة.",
    strengthsTitle: "نقاط القوة الأكاديمية (≥ 75%)",
    weaknessesRevisionTitle: "مواد تحتاج إلى مراجعة (< 75%)",
    examGradesTableTitle: "جدول درجات الاختبارات وملاحظات المعلمين",
  },
  motivation: {
    title: "التحفيز الدراسي والإنجازات والشهادات",
    subtitle:
      "أكمل التحديات الأسبوعية، افتح أوسمة التفوق، واحصل على شهادات إتمام الدورات المعتمدة.",
    tabChallenges: "التحديات الأسبوعية",
    tabAchievements: "الإنجازات والمكافآت",
    tabCertificates: "شهاداتي المعتمدة",
    weeklyChallengesTitle: "تحديات التعلم الأسبوعية",
    weeklyChallengesDescription: "حافظ على انتظام جلسات المذاكرة وإتمام الدروس.",
    achievementsTitle: "أوسمة الإنجاز الأكاديمي",
    rewardsTitle: "مكافآت إتمام الدورات",
    certificatesTitle: "شهادات إتمام الدورات الموثقة",
    certificatesDescription: "الدورات المكتملة بنسبة 100% مؤهلة لإصدار الشهادة فوراً.",
    claimCertificateButton: "إصدار شهادة إتمام الدورة",
    certificateClaimedToast: "تم إصدار شهادة إتمام الدورة بنجاح!",
    downloadCertificatePdfButton: "طباعة / حفظ الشهادة PDF",
    certificateNumberLabel: "رقم الشهادة",
    verificationHashLabel: "رمز التحقق",
  },
  ratings: {
    title: "تقييم الدورات والمعلمين",
    subtitle: "قيّم الدورات والمعلمين من 1 إلى 5 نجوم مع كتابة رأيك بعد دراسة الدورة.",
    policyNotice:
      "سياسة المنصة: تقييم واحد للدورة وتقييم واحد للمعلم لكل طالب في كل دورة، مع إمكانية تعديل تقييمك في أي وقت.",
    selectCompletedCourseLabel: "اختر الدورة المؤهلة للتقييم",
    courseRatingStarsLabel: "تقييم الدورة (من 1 إلى 5 نجوم)",
    courseCommentLabel: "رأيك المكتوب في الدورة",
    submitCourseReviewButton: "حفظ / تحديث تقييم الدورة",
    courseReviewSavedToast: "تم حفظ تقييم الدورة بنجاح.",
    teacherRatingStarsLabel: "تقييم المعلم (من 1 إلى 5 نجوم)",
    teacherCommentLabel: "رأيك المكتوب حول المعلم",
    submitTeacherReviewButton: "حفظ / تحديث تقييم المعلم",
    teacherReviewSavedToast: "تم حفظ تقييم المعلم بنجاح.",
    mySubmittedReviewsTitle: "تقييماتي المرسلة",
  },
  profile: {
    title: "الملف الشخصي والإعدادات والإنجازات",
    subtitle: "عدّل صورتك الشخصية وبياناتك وكلمة المرور واللغة والمظهر، واستعرض شهاداتك.",
    openFullAccountSecurityButton: "إعدادات الحساب والأمان",
    certificatesSummaryTitle: "الشهادات المكتسبة",
    achievementsSummaryTitle: "أوسمة التعلم",
  },
  exams: {
    title: "مركز الاختبارات الإلكترونية الآمن",
    subtitle: "أدِّ اختباراتك المخصصة مع الحفظ التلقائي، المراقبة، والنتائج الفورية أو المعتمدة.",
    tabAvailable: "الاختبارات المتاحة",
    tabHistory: "محاولاتي ونتائجي",
    startExamButton: "فتح الاختبار",
    resumeExamButton: "استئناف المحاولة النشطة",
    viewResultButton: "عرض النتيجة والتحليل",
    attemptsUsedLabel: "المحاولات المستخدمة",
    durationLabel: "المدة",
    marksLabel: "إجمالي الدرجات",
    passingScoreLabel: "نسبة النجاح",
    proctoredBadge: "مراقبة مفعّلة",
    cameraRequiredBadge: "مراقبة الكاميرا مطلوبة",
    cameraMicrophoneRequiredBadge: "التحقق من الكاميرا والميكروفون مطلوب",
    instructionsHeading: "تعليمات الاختبار وميثاق النزاهة",
    privacyNoticeHeading: "إشعار الخصوصية ومراقبة الاختبار",
    privacyNoticeBody:
      "بعد منح إذن المتصفح، تعمل الكاميرا أثناء فحص الأجهزة قبل الاختبار وأثناء الاختبار، مع معاينة أو مؤشر مرئي. إذا فعّل المعلم مراقبة الصوت، فقد يُفعّل الميكروفون أثناء فحص الأجهزة ويُستخدم لفحوصات الصوت أثناء الاختبار. لا تُفعّل الوسائط سراً. تُحفظ بيانات الأحداث والتوقيتات خلال فترة الحفظ الأكاديمية المحددة، ولا تؤدي التنبيهات الآلية إلى الرسوب تلقائياً؛ بل يراجعها المعلم المسؤول.",
    monitoringSafeguardsNotice:
      "قبل البدء، يشترط فحص الكاميرا ظهور الوجه وعدم رصد هاتف أو شخص إضافي. أثناء الاختبار، قد ترصد الفحوصات الهاتف أو تعدد الأشخاص أو غياب الوجه لفترة ممتدة. وعند تفعيل مراقبة الصوت، قد ترصد وجود عدة متحدثين. تراقب المنصة أيضاً تبديل التبويبات وفقدان تركيز النافذة والخروج من ملء الشاشة ومحاولات النسخ والقص واللصق وبعض اختصارات لوحة المفاتيح. التحذيرات المريبة الأربعة الأولى لا توقف الاختبار؛ أما المخالفة الحرجة المؤكدة أو التحذير المميز الخامس فيوقف المحاولة لمراجعة المعلم.",
    mediaPermissionHint:
      "ضع علامة على مربع أو مربعات الموافقة الظاهرة هنا، ثم اضغط الزر لعرض طلب إذن الكاميرا من المتصفح. إذا كانت مراقبة الصوت مفعّلة، سيُطلب إذن الميكروفون أيضاً. يتطلب المتصفح هذا الضغط الصريح ولا يُطلب الوصول سراً.",
    browserLimitationNotice:
      "لا تستطيع متصفحات الويب منع لقطات الشاشة على مستوى نظام التشغيل أو التصوير بكاميرا خارجية أو كل أشكال تسجيل الشاشة بشكل موثوق. تعرض الصفحة علامة مائية ديناميكية ويمكنها رصد بعض أحداث المتصفح فقط، ولا تضمن منع كل طرق الالتقاط أو اكتشافها.",
    cameraConsentCheckboxLabel:
      "أفهم وأوافق صراحةً على مراقبة الكاميرا والمتصفح؛ وتشمل الموافقة مراقبة الميكروفون إذا فعّلها المعلم.",
    guardianConsentCheckboxLabel:
      "أؤكد موافقة الطالب / ولي الأمر على شروط نزاهة الاختبار وسياسة الخصوصية.",
    verifyCameraButton: "السماح بالكاميرا والتحقق منها",
    verifyCameraMicrophoneButton: "السماح بالكاميرا والميكروفون والتحقق منهما",
    startingCameraMessage: "جارٍ تشغيل الكاميرا...",
    startingCameraMicrophoneMessage: "جارٍ تشغيل الكاميرا والميكروفون...",
    retryCameraButton: "إعادة محاولة الكاميرا",
    retryCameraMicrophoneButton: "إعادة محاولة الكاميرا والميكروفون",
    cameraVerifiedBadge: "الكاميرا جاهزة ومفعّلة",
    cameraMicrophoneVerifiedBadge: "الكاميرا والميكروفون جاهزان",
    preflightWaitingMessage: "جارٍ تحميل فحوصات الكاميرا والتحقق منها. أبقِ وجهك داخل الإطار.",
    preflightAudioUnavailableMessage:
      "تحليل أصوات الميكروفون غير نشط. اضغط على الصفحة لتفعيله قبل بدء الاختبار.",
    preflightFaceMissingMessage: "لم يتم رصد الوجه بوضوح. ضع وجهك في منتصف إطار الكاميرا.",
    preflightPhoneDetectedMessage:
      "قد يكون هاتف أو جسم يشبه الهاتف ظاهرًا. أخرجه من الإطار وانتظر حتى ينجح الفحص.",
    preflightMultiplePeopleMessage:
      "قد يظهر أكثر من شخص. تأكد من وجودك وحدك داخل إطار الكاميرا.",
    preflightConfirmingMessage:
      "تم رصد وجهك ولا يظهر حاليًا هاتف أو شخص إضافي. جارٍ تأكيد وضوح الإطار...",
    preflightReadyMessage:
      "جاهز: يرصد الفحص وجهك حاليًا ولا يرصد هاتفًا أو شخصًا إضافيًا. يمكنك بدء الاختبار.",
    preflightUnavailableMessage:
      "فحوصات الكاميرا المطلوبة غير متاحة. لا يمكن بدء الاختبار حتى تعمل الفحوصات.",
    preflightStartBlockedMessage:
      "فحص الكاميرا لم يكتمل بعد. أبقِ وجهك داخل الإطار وأخرج أي هاتف أو شخص آخر وانتظر ظهور رسالة الجاهزية.",
    confirmStartExamButton: "تأكيد وبدء الاختبار الآن",
    timeRemainingLabel: "الوقت المتبقي",
    autoSavedBadge: "تم الحفظ تلقائياً",
    savingBadge: "جارٍ حفظ الإجابة...",
    cameraActiveIndicator: "الكاميرا نشطة • الجلسة مراقبة",
    simulatePhoneFlagButton: "تسجيل فحص الكاميرا / الهاتف",
    focusObscuredHeading: "تم إخفاء محتوى الاختبار مؤقتاً",
    focusObscuredDescription:
      "تم رصد مغادرة صفحة الاختبار أو فقدان تركيز النافذة، وتم تسجيل الحدث للمعلم مع الحفاظ الكامل على إجاباتك.",
    returnToExamButton: "العودة إلى شاشة الاختبار",
    submitExamButton: "تسليم الاختبار النهائي",
    submitConfirmHeading: "تأكيد التسليم النهائي للاختبار",
    submitConfirmDescription:
      "هل أنت متأكد من تسليم الاختبار؟ يتم تصحيح أسئلة الاختيار تلقائياً وإرسال الأسئلة المقالية لمراجعة المعلم.",
    submittedSuccessToast: "تم تسليم الاختبار وحفظ إجاباتك بنجاح.",
    timeExpiredToast: "انتهى وقت الاختبار — تم تسليم إجاباتك المحفوظة تلقائياً.",
    resultSummaryHeading: "نتيجة الاختبار وتحليل الأداء",
    resultPendingPublicationNotice:
      "تم تسليم اختبارك بنجاح. ستظهر الدرجة التفصيلية فور اعتماد ونشر النتيجة من قِبل المعلم.",
    answerBreakdownHeading: "مراجعة الأسئلة والإجابات والشرح",
    weakTopicsHeading: "تحليل مستويات الصعوبة ونقاط الضعف",
    monitorStatusInitializing: "جارٍ التهيئة",
    monitorStatusActive: "نشط",
    monitorStatusUnavailable: "غير متاح مؤقتاً",
    monitorStatusError: "خطأ",
    aiDetectionAccuracyNotice:
      "يتم تشغيل كشف الهاتف آلياً على جهازك محلياً وقد يكون غير دقيق. أي كشف محتمل يوقف اختبارك ويتم مراجعته دائماً من قبل معلمك قبل اتخاذ أي قرار.",
  },
};

const de: StudentDictionary = {
  nav: {
    groupLearning: "Mein Lernen",
    groupIntelligence: "KI & Fortschritt",
    groupGrowth: "Lernen & Fortschritt",
    groupAccount: "Konto",
    overview: "Studierenden-Übersicht",
    courses: "Meine Kurse",
    exploreCourses: "Kurse entdecken",
    exams: "Online-Prüfungen",
    meetings: "Online-Meetings",
    assignments: "Aufgaben",
    aiAssistant: "KI-Lernassistent",
    messages: "Nachrichten",
    performance: "Leistungs-Dashboard",
    notifications: "Benachrichtigungen",
    motivation: "Motivation & Zertifikate",
    ratings: "Kursbewertungen",
    profile: "Mein Profil",
  },
  common: {
    searchPlaceholder: "Kurse, Kapitel oder Lektionen durchsuchen…",
    allFilter: "Alle",
    open: "Öffnen",
    continueLearning: "Weiter lernen",
    completed: "Abgeschlossen",
    inProgress: "In Bearbeitung",
    enrollNow: "In Kurs einschreiben",
    enrolledToast: "Erfolgreich in Kurs eingeschrieben.",
    save: "Speichern",
    cancel: "Abbrechen",
    delete: "Löschen",
    download: "Datei herunterladen",
    noRecordsTitle: "Noch keine Einträge",
    noRecordsDescription:
      "Beginnen Sie mit der Erkundung Ihrer eingeschriebenen Kurse und Lektionen, um diese Ansicht zu füllen.",
  },
  overview: {
    welcomePrefix: "Willkommen zurück,",
    subtitle:
      "Setzen Sie Ihre Lernreise fort, verfolgen Sie kommende Prüfungen und überprüfen Sie Ihre Lernmeilensteine.",
    heroDescription:
      "Verfolgen Sie Ihre eingeschriebenen Kurse, kommende Aufgaben, Prüfungen, Noten und Nachrichten Ihrer Dozenten.",
    enrolledCourses: "Eingeschriebene Kurse",
    completionProgress: "Ø Kursfortschritt",
    upcomingExams: "Kommende Prüfungen",
    upcomingAssignments: "Aktive Aufgaben",
    recentGrades: "Letzte Prüfungsnote",
    studyHours: "Gesamtstudienzeit",
    unreadNotifications: "Ungelesene Warnungen",
    enrolledCoursesSectionTitle: "Ihre aktiven Kurse",
    enrolledCoursesSectionDescription:
      "Setzen Sie dort fort, wo Sie aufgehört haben, über Ihren eingeschriebenen Lehrplan.",
    upcomingExamsTitle: "Kommende Prüfungen",
    upcomingAssignmentsTitle: "Kommende Aufgaben",
    recentGradesTitle: "Kürzlich veröffentlichte Noten",
    notificationsTitle: "Benachrichtigungszentrum",
    markAllReadButton: "Als gelesen markieren",
    studyChartTitle: "Kursfortschritt & Prüfungsleistung",
    studyChartDescription:
      "Vergleich des Lektionsabschlussprozentsatzes und des Prüfungsdurchschnitts pro Kurs.",
    upcomingExamsEmptyTitle: "Keine Quizze",
    upcomingExamsEmptyDescription: "Veröffentlichte Quizze werden hier angezeigt.",
    upcomingAssignmentsEmptyTitle: "Keine Aufgaben",
    upcomingAssignmentsEmptyDescription: "Veröffentlichte Kursaufgaben werden hier angezeigt.",
    analyticsLink: "Analysen",
    recentGradesEmptyTitle: "Noch keine Noten",
    recentGradesEmptyDescription: "Veröffentlichte Quiz- und Aufgabennoten werden hier angezeigt.",
    recentMessagesTitle: "Letzte Nachrichten der Lehrkräfte",
    messagesLink: "Chat",
    recentMessagesEmptyTitle: "Noch keine Nachrichten",
    recentMessagesEmptyDescription: "Nachrichten Ihrer Dozenten werden hier angezeigt.",
    viewAll: "Alle anzeigen",
  },
  courses: {
    title: "Meine Kurse & Lehrplan-Explorer",
    subtitle:
      "Kapitel aufrufen, Lektionen ansehen, von Ihrem letzten Zeitstempel fortsetzen, Favoriten setzen und erlaubte Dateien herunterladen.",
    tabEnrolled: "Meine eingeschriebenen Kurse",
    tabCatalog: "Verfügbare veröffentlichte Kurse",
    tabFavorites: "Gespeicherte Lieblingslektionen",
    searchCourseContentPlaceholder: "Lektionen, Kapitel oder Kurscodes durchsuchen…",
    chaptersCountLabel: "Kapitel",
    lessonsCountLabel: "Lektionen",
    progressLabel: "Kursabschluss",
    openLessonViewerButton: "Lektions-Viewer starten",
    selectCoursePrompt:
      "Einen eingeschriebenen Kurs auswählen, um Kapitel & Lektionen zu durchsuchen",
    resumeFromSecondLabel: "Fortsetzen ab",
    favoriteButton: "Als Favorit speichern",
    unfavoriteButton: "Favorisiert",
    favoritedToast: "Favoriten aktualisiert.",
  },
  lessonViewer: {
    backToCourses: "Zurück zu meinen Kursen",
    chapterLabel: "Kapitel",
    lessonLabel: "Lektion",
    markCompleteButton: "Lektion als abgeschlossen markieren",
    completedBadge: "Lektion abgeschlossen",
    saveResumePositionButton: "Video-Fortsetzungsposition speichern",
    positionSavedToast: "Wiederholungszeitstempel und Studienzeit gespeichert.",
    lessonCompletedToast: "Lektion als abgeschlossen markiert und Kursfortschritt aktualisiert!",
    previousLesson: "Vorherige Lektion",
    nextLesson: "Nächste Lektion",
    tabOverviewMaterials: "Lektionsinhalte & Downloads",
    tabPersonalNotes: "Meine persönlichen Notizen",
    tabPracticeQuiz: "Übungsquiz",
    tabRelatedLessons: "Zugehörige Kapitel-Lektionen",
    downloadAttachmentButton: "Bildungsdatei herunterladen",
    openExternalResourceButton: "Externe Referenz öffnen",
    addNoteTitle: "Persönliche Lektionsnotiz hinzufügen",
    noteTimestampLabel: "Video-Zeitstempel (Sekunden)",
    notePlaceholder:
      "Schreiben Sie Ihre wichtigsten Erkenntnisse, Formeln oder Fragen zu dieser Lektion...",
    saveNoteButton: "Notiz speichern",
    noteSavedToast: "Persönliche Notiz gespeichert.",
    noteDeletedToast: "Notiz entfernt.",
    practiceQuizHeading: "Post-Lektions-Verständnis & Übungsquiz",
    practiceQuizDescription:
      "Überprüfen Sie die interaktiven Selbstkontroll-Übungen für diese Lektion.",
    videoLoadingText: "Video wird geladen…",
    videoErrorTitle: "Dieses Video konnte nicht abgespielt werden",
    videoErrorBody:
      "Das Video verwendet möglicherweise einen nicht unterstützten Codec, der Link ist möglicherweise abgelaufen oder Ihre Verbindung wurde unterbrochen. Versuchen Sie es erneut, oder kontaktieren Sie Ihren Lehrer, um ein MP4-Video (H.264) hochzuladen.",
    videoRetryButton: "Wiedergabe erneut versuchen",
  },
  aiAssistant: {
    title: "Learnix KI-Lernassistent",
    subtitle:
      "Ihr persönlicher KI-Tutor für Kurs-F&A, PDF-Diskussionen, Lektionen-Erklärungen, Karteikarten, Terminologieübersetzung und Lernpläne.",
    part9Badge: "Part 9 KI-Backend bereit",
    part9Description:
      "Verbunden mit Ihren live eingeschriebenen Kursen, Lektionen und Notizen. Streaming-LLM-Anschluss in Teil 9.",
    tabCourseQa: "Kurs-F&A & PDF-Diskussion",
    tabSummariesFlashcards: "Lektionszusammenfassungen & Karteikarten",
    tabPracticeQuizTermTranslator: "Übungsquiz & Terminologie-Übersetzer",
    tabStudyPlan: "Personalisierter Lernplan",
    selectCourseLabel: "Eingeschriebener Kurs-Kontext",
    selectLessonLabel: "Spezifische Lektion / PDF-Kontext",
    askPromptLabel: "Ihre Frage oder schwieriges Thema",
    scientificTermLabel: "Wissenschaftlicher oder technischer Begriff zur Übersetzung",
    targetLanguageLabel: "Zielsprache der Erklärung",
    generateButton: "Lernhilfe synthetisieren",
    outputHeading: "Strukturierte Ausgabe des Lernassistenten",
  },
  performance: {
    title: "Studierendenleistung & Analysen",
    subtitle:
      "Prüfungsnoten, Kursfortschritt, Studienstunden, Stärken und Fächer, die überarbeitet werden müssen, verfolgen.",
    overallExamAverage: "Gesamtprüfungsdurchschnitt",
    completedCoursesCount: "Abgeschlossene Kurse",
    totalStudyHours: "Geloggte Studienstunden",
    examsPassedCount: "Bestandene Prüfungen",
    gradesChartTitle: "Prüfungsnoten-Historie",
    gradesChartDescription: "Ihre Prozentsätze über abgeschlossene Prüfungen.",
    progressComparisonTitle: "Kursabschluss vs. Prüfungsbeherrschung",
    progressComparisonDescription:
      "Vergleichen Sie Ihren Lektionsfortschritt mit der Prüfungsleistung.",
    strengthsTitle: "Akademische Stärken (≥ 75%)",
    weaknessesRevisionTitle: "Fächer, die überarbeitet werden müssen (< 75%)",
    examGradesTableTitle: "Offizielle Prüfungsnoten & Feedback",
  },
  motivation: {
    title: "Lernmotivation, Erfolge & Zertifikate",
    subtitle:
      "Wöchentliche Herausforderungen abschließen, akademische Abzeichen freischalten und verifizierte Abschlusszertifikate beanspruchen.",
    tabChallenges: "Wöchentliche Herausforderungen",
    tabAchievements: "Erfolge & Belohnungen",
    tabCertificates: "Meine Zertifikate",
    weeklyChallengesTitle: "Aktive wöchentliche Lernherausforderungen",
    weeklyChallengesDescription:
      "Bleiben Sie konsequent mit Ihren Lernsitzungen und Lektionsmeilensteinen.",
    achievementsTitle: "Freigeschaltete akademische Erfolge",
    rewardsTitle: "Kursabschluss-Belohnungen",
    certificatesTitle: "Verifizierte Kursabschlusszertifikate",
    certificatesDescription:
      "Kurse mit 100 % Abschluss sind berechtigt zur sofortigen Zertifikatsausstellung.",
    claimCertificateButton: "Abschlusszertifikat beanspruchen",
    certificateClaimedToast: "Offizielles Kurszertifikat ausgestellt!",
    downloadCertificatePdfButton: "Zertifikats-PDF drucken/speichern",
    certificateNumberLabel: "Zertifikats-ID",
    verificationHashLabel: "Verifizierungshash",
  },
  ratings: {
    title: "Kurs- & Lehrerbewertungen",
    subtitle:
      "1-zu-5-Sterne-Bewertungen und schriftliches Feedback für Ihre eingeschriebenen und abgeschlossenen Kurse teilen.",
    policyNotice:
      "Plattformrichtlinie: Eine verifizierte Kursbewertung und eine Lehrerbewertung pro Student pro Kurs. Sie können Ihre eigene Bewertung jederzeit aktualisieren.",
    selectCompletedCourseLabel: "Berechtigten Kurs auswählen",
    courseRatingStarsLabel: "Kursbewertung (1 bis 5 Sterne)",
    courseCommentLabel: "Schriftliches Kursfeedback",
    submitCourseReviewButton: "Kursbewertung einreichen/aktualisieren",
    courseReviewSavedToast: "Ihre Kursbewertung wurde gespeichert.",
    teacherRatingStarsLabel: "Lehrerbewertung (1 bis 5 Sterne)",
    teacherCommentLabel: "Schriftliches Lehrerfeedback",
    submitTeacherReviewButton: "Lehrerbewertung einreichen/aktualisieren",
    teacherReviewSavedToast: "Ihre Lehrerbewertung wurde gespeichert.",
    mySubmittedReviewsTitle: "Meine eingereichten Bewertungen",
  },
  profile: {
    title: "Studentenprofil, Einstellungen & Erfolge",
    subtitle:
      "Avatar, persönliche Informationen, Passwort, 5-Spracheneinstellung, helles/dunkles Design verwalten und erworbene Anmeldeinformationen anzeigen.",
    openFullAccountSecurityButton: "Konto- & Sicherheitseinstellungen",
    certificatesSummaryTitle: "Erworbene Zertifikate",
    achievementsSummaryTitle: "Lernmeilensteine",
  },
  exams: {
    title: "Sicheres Online-Prüfungszentrum",
    subtitle:
      "Zugewiesene Prüfungen mit automatischem Speicherschutz, Integritätsmonitoring und sofortigen oder lehrerüberprüften Ergebnissen ablegen.",
    tabAvailable: "Zugewiesene Prüfungen",
    tabHistory: "Meine Versuche & Ergebnisse",
    startExamButton: "Prüfung öffnen",
    resumeExamButton: "Aktiven Versuch fortsetzen",
    viewResultButton: "Ergebnis & Analyse prüfen",
    attemptsUsedLabel: "Versuche verwendet",
    durationLabel: "Dauer",
    marksLabel: "Gesamtpunkte",
    passingScoreLabel: "Bestehenspunktzahl",
    proctoredBadge: "Überwachte Sitzung",
    cameraRequiredBadge: "Kameraüberwachung aktiviert",
    cameraMicrophoneRequiredBadge: "Kamera- und Mikrofonprüfung erforderlich",
    instructionsHeading: "Prüfungsanweisungen & Integritätsvereinbarung",
    privacyNoticeHeading: "Prüfungsüberwachung & Datenschutzhinweis",
    privacyNoticeBody:
      "Nach Ihrer Browserfreigabe ist die Webcam während der Geräteprüfung vor der Prüfung und während der Prüfung mit sichtbarer Vorschau oder Anzeige aktiv. Wenn Ihre Lehrkraft die Sprachüberwachung aktiviert, kann das Mikrofon während der Geräteprüfung aktiviert werden und wird während der Prüfung für Audio-Prüfungen verwendet. Medien werden niemals heimlich aktiviert. Ereignismetadaten und Zeitstempel werden für den festgelegten akademischen Aufbewahrungszeitraum gespeichert. Automatische Warnungen führen nicht automatisch zum Nichtbestehen; Ihre Lehrkraft prüft sie.",
    monitoringSafeguardsNotice:
      "Vor dem Start verlangt die Kameraprüfung ein sichtbares Gesicht und darf kein Telefon oder keine weitere Person erkennen. Während der Prüfung können Telefon, mehrere Personen oder ein längeres Fehlen des Gesichts erkannt werden. Bei aktivierter Sprachüberwachung können mehrere Sprecher erkannt werden. Die Website überwacht außerdem Tab-/Fensterfokus, das Verlassen des Vollbildmodus, Kopier-/Ausschneide-/Einfügeaktionen und bestimmte gesperrte Tastenkombinationen. Die ersten vier verdächtigen Warnungen stoppen die Prüfung nicht; ein bestätigter kritischer Vorfall oder die fünfte unterschiedliche Warnung pausiert sie zur Prüfung durch die Lehrkraft.",
    mediaPermissionHint:
      "Aktivieren Sie die auf diesem Bildschirm angezeigten Zustimmungsfelder und klicken Sie dann auf die Schaltfläche, um die Browserabfrage für die Kamera auszulösen. Wenn die Sprachüberwachung aktiviert ist, wird auch Mikrofonzugriff angefordert. Der Browser erfordert diesen ausdrücklichen Klick; der Zugriff wird nicht stillschweigend angefordert.",
    browserLimitationNotice:
      "Webbrowser können Betriebssystem-Screenshots, externe Kameras oder jede Bildschirmaufnahme nicht zuverlässig blockieren. Diese Seite zeigt ein dynamisches Wasserzeichen und erkennt nur bestimmte Browserereignisse; sie kann nicht garantieren, dass jede Aufnahmemethode verhindert oder erkannt wird.",
    cameraConsentCheckboxLabel:
      "Ich verstehe die Webcam- und Browserüberwachung und stimme ihr ausdrücklich zu; bei Aktivierung durch meine Lehrkraft umfasst dies auch die Mikrofonüberwachung.",
    guardianConsentCheckboxLabel:
      "Ich bestätige die Zustimmung des Studenten / Erziehungsberechtigten zur Prüfungsintegritätsüberwachung gemäß der Plattform-Datenschutzrichtlinie.",
    verifyCameraButton: "Kamera erlauben und prüfen",
    verifyCameraMicrophoneButton: "Kamera und Mikrofon erlauben und prüfen",
    startingCameraMessage: "Kamera wird gestartet...",
    startingCameraMicrophoneMessage: "Kamera und Mikrofon werden gestartet...",
    retryCameraButton: "Kamera erneut versuchen",
    retryCameraMicrophoneButton: "Kamera und Mikrofon erneut versuchen",
    cameraVerifiedBadge: "Kamera verifiziert & bereit",
    cameraMicrophoneVerifiedBadge: "Kamera und Mikrofon verifiziert",
    preflightWaitingMessage:
      "Erforderliche Kameramodelle werden geladen und geprüft. Halten Sie Ihr Gesicht im Bild.",
    preflightAudioUnavailableMessage:
      "Die Mikrofon-Sprachanalyse ist nicht aktiv. Klicken oder tippen Sie auf die Seite, um sie vor dem Start zu aktivieren.",
    preflightFaceMissingMessage:
      "Das Gesicht wurde nicht eindeutig erkannt. Zentrieren Sie Ihr Gesicht im Kamerabild.",
    preflightPhoneDetectedMessage:
      "Möglicherweise ist ein Telefon oder ein ähnlicher Gegenstand sichtbar. Entfernen Sie ihn aus dem Bild und warten Sie auf die Freigabe.",
    preflightMultiplePeopleMessage:
      "Möglicherweise sind mehrere Personen sichtbar. Stellen Sie sicher, dass nur Sie im Bild sind.",
    preflightConfirmingMessage:
      "Ihr Gesicht wird erkannt; derzeit kein Telefon oder keine weitere Person. Das klare Bild wird bestätigt...",
    preflightReadyMessage:
      "Bereit: Die Prüfung erkennt derzeit Ihr Gesicht und kein Telefon oder keine weitere Person. Sie können starten.",
    preflightUnavailableMessage:
      "Die erforderlichen Kameraprüfungen sind nicht verfügbar. Die Prüfung kann erst beginnen, wenn sie funktionieren.",
    preflightStartBlockedMessage:
      "Die Kameraprüfung ist noch nicht bereit. Halten Sie Ihr Gesicht im Bild, entfernen Sie Telefon oder weitere Personen und warten Sie auf die Bereitschaftsmeldung.",
    confirmStartExamButton: "Bestätigen & Prüfung beginnen",
    timeRemainingLabel: "Verbleibende Zeit",
    autoSavedBadge: "Antworten automatisch gespeichert",
    savingBadge: "Antwort wird gespeichert...",
    cameraActiveIndicator: "KAMERA AKTIV • SITZUNG WIRD ÜBERWACHT",
    simulatePhoneFlagButton: "KI-Kamera-/Telefon-Check protokollieren",
    focusObscuredHeading: "Prüfungsinhalt vorübergehend verdeckt",
    focusObscuredDescription:
      "Browserfokus oder Tab-Wechsel erkannt. Dieses Zeitstempel-Ereignis wurde für die Dozentenüberprüfung protokolliert, während Ihr Prüfungsfortschritt sicher erhalten bleibt.",
    returnToExamButton: "Prüfungsansicht fortsetzen",
    submitExamButton: "Prüfung einreichen",
    submitConfirmHeading: "Endgültige Prüfeinreichung bestätigen",
    submitConfirmDescription:
      "Sind Sie sicher, dass Sie Ihre Prüfung einreichen möchten? Multiple-Choice-Fragen werden sofort bewertet und geschriebene Essays werden der KI-Vorschlag & Dozentenverifizierung in die Warteschlange gestellt.",
    submittedSuccessToast: "Prüfung eingereicht und gespeichert.",
    timeExpiredToast:
      "Prüfungszeit abgelaufen – Ihre gespeicherten Antworten wurden automatisch eingereicht.",
    resultSummaryHeading: "Offizielles Prüfungsergebnis & Thema-Diagnostik",
    resultPendingPublicationNotice:
      "Ihre Prüfung wurde eingereicht. Offizielle Noten und Antwortaufschlüsselungen erscheinen, sobald Ihr Dozent die Ergebnisse veröffentlicht.",
    answerBreakdownHeading: "Frage-für-Frage-Rezension & Erklärungen",
    weakTopicsHeading: "Schwierigkeits- & Thema-Schwächeanalyse",
    monitorStatusInitializing: "Initialisierung",
    monitorStatusActive: "Aktiv",
    monitorStatusUnavailable: "Vorübergehend nicht verfügbar",
    monitorStatusError: "Fehler",
    aiDetectionAccuracyNotice:
      "Die automatische Telefonerkennung läuft lokal auf Ihrem Gerät und kann ungenau sein. Eine mögliche Erkennung setzt Ihre Prüfung aus und wird immer von Ihrem Dozenten geprüft, bevor eine Entscheidung getroffen wird.",
  },
};

const it: StudentDictionary = {
  nav: {
    groupLearning: "Il Mio Apprendimento",
    groupIntelligence: "IA e Progresso",
    groupGrowth: "Strumenti e progressi",
    groupAccount: "Account",
    overview: "Panoramica Studente",
    courses: "I Miei Corsi",
    exploreCourses: "Esplora Corsi",
    exams: "Esami Online",
    meetings: "Riunioni Online",
    assignments: "Compiti",
    aiAssistant: "Assistente Studio IA",
    messages: "Messaggi",
    performance: "Dashboard Prestazioni",
    notifications: "Notifiche",
    motivation: "Motivazione e Certificati",
    ratings: "Valutazioni Corsi",
    profile: "Profilo Studente",
  },
  common: {
    searchPlaceholder: "Cerca corsi, capitoli o lezioni…",
    allFilter: "Tutti",
    open: "Apri",
    continueLearning: "Continua l'apprendimento",
    completed: "Completato",
    inProgress: "In corso",
    enrollNow: "Iscriviti al Corso",
    enrolledToast: "Iscrizione al corso effettuata con successo.",
    save: "Salva",
    cancel: "Annulla",
    delete: "Elimina",
    download: "Scarica file",
    noRecordsTitle: "Nessun record ancora",
    noRecordsDescription:
      "Inizia a esplorare i tuoi corsi e lezioni iscritti per popolare questa vista.",
  },
  overview: {
    welcomePrefix: "Bentornato,",
    subtitle:
      "Continua il tuo percorso di apprendimento, tieni traccia degli esami imminenti e rivedi i tuoi traguardi di studio.",
    heroDescription:
      "Tieni traccia dei tuoi corsi iscritti, prossimi compiti, verifiche, voti e messaggi dei docenti.",
    enrolledCourses: "Corsi Iscritti",
    completionProgress: "Ø Progresso Corso",
    upcomingExams: "Esami Imminenti",
    upcomingAssignments: "Compiti Attivi",
    recentGrades: "Ultimo Voto Esame",
    studyHours: "Ore Totali di Studio",
    unreadNotifications: "Avvisi Non Letti",
    enrolledCoursesSectionTitle: "I Tuoi Corsi Attivi",
    enrolledCoursesSectionDescription: "Riprendi da dove eri rimasto nei tuoi corsi iscritti.",
    upcomingExamsTitle: "Esami Imminenti",
    upcomingAssignmentsTitle: "Compiti Imminenti",
    recentGradesTitle: "Voti Pubblicati Recenti",
    notificationsTitle: "Centro Notifiche",
    markAllReadButton: "Segna come Letto",
    studyChartTitle: "Progresso Corsi e Performance Esami",
    studyChartDescription:
      "Confronto tra percentuale di completamento lezioni e media voti esami per corso.",
    upcomingExamsEmptyTitle: "Nessuna verifica",
    upcomingExamsEmptyDescription: "Le verifiche pubblicate appariranno qui.",
    upcomingAssignmentsEmptyTitle: "Nessun compito",
    upcomingAssignmentsEmptyDescription: "I compiti pubblicati del corso appariranno qui.",
    analyticsLink: "Analisi",
    recentGradesEmptyTitle: "Nessun voto ancora",
    recentGradesEmptyDescription: "I voti di verifiche e compiti pubblicati appariranno qui.",
    recentMessagesTitle: "Ultimi Messaggi dei Docenti",
    messagesLink: "Chat",
    recentMessagesEmptyTitle: "Nessun messaggio ancora",
    recentMessagesEmptyDescription: "I messaggi dei tuoi docenti appariranno qui.",
    viewAll: "Visualizza tutto",
  },
  courses: {
    title: "I Miei Corsi ed Esploratore di Curriculum",
    subtitle:
      "Accedi ai capitoli, guarda le lezioni, riprendi dall'ultimo timestamp, salva i preferiti e scarica i file consentiti.",
    tabEnrolled: "I Miei Corsi Iscritti",
    tabCatalog: "Corsi Pubblicati Disponibili",
    tabFavorites: "Lezioni Preferite Salvate",
    searchCourseContentPlaceholder: "Cerca lezioni, capitoli o codici corso…",
    chaptersCountLabel: "Capitoli",
    lessonsCountLabel: "Lezioni",
    progressLabel: "Completamento Corso",
    openLessonViewerButton: "Avvia Visualizzatore Lezione",
    selectCoursePrompt: "Seleziona un corso iscritto per navigare capitoli e lezioni",
    resumeFromSecondLabel: "Riprendi da",
    favoriteButton: "Salva Preferito",
    unfavoriteButton: "Preferito",
    favoritedToast: "Preferiti aggiornati.",
  },
  lessonViewer: {
    backToCourses: "Torna ai Miei Corsi",
    chapterLabel: "Capitolo",
    lessonLabel: "Lezione",
    markCompleteButton: "Segna Lezione Completata",
    completedBadge: "Lezione Completata",
    saveResumePositionButton: "Salva Posizione di Ripresa Video",
    positionSavedToast: "Timestamp di ripresa e tempo di studio salvati.",
    lessonCompletedToast: "Lezione segnata come completata e progresso corso aggiornato!",
    previousLesson: "Lezione Precedente",
    nextLesson: "Lezione Successiva",
    tabOverviewMaterials: "Contenuto Lezione e Download",
    tabPersonalNotes: "Mie Note Personali",
    tabPracticeQuiz: "Quiz di Pratica",
    tabRelatedLessons: "Lezioni Correlate del Capitolo",
    downloadAttachmentButton: "Scarica File Didattico",
    openExternalResourceButton: "Apri Riferimento Esterno",
    addNoteTitle: "Aggiungi Nota Personale sulla Lezione",
    noteTimestampLabel: "Timestamp Video (Secondi)",
    notePlaceholder: "Scrivi i tuoi punti chiave, formule o domande per questa lezione...",
    saveNoteButton: "Salva Nota",
    noteSavedToast: "Nota personale salvata.",
    noteDeletedToast: "Nota rimossa.",
    practiceQuizHeading: "Quiz di Comprensione e Pratica Post-Lezione",
    practiceQuizDescription: "Rivedi gli esercizi di autocontrollo interattivi per questa lezione.",
    videoLoadingText: "Caricamento video…",
    videoErrorTitle: "Questo video non può essere riprodotto",
    videoErrorBody:
      "Il video potrebbe utilizzare un codec non supportato, il link potrebbe essere scaduto o la connessione è stata interrotta. Riprova, o contatta il tuo insegnante per ricaricare un video MP4 (H.264).",
    videoRetryButton: "Riprova riproduzione",
  },
  aiAssistant: {
    title: "Assistente Studio IA Learnix",
    subtitle:
      "Il tuo tutor IA personale per domande e risposte sui corsi, discussione PDF, spiegazioni di lezioni, flashcards, traduzione terminologia e piani di studio.",
    part9Badge: "Part 9 Backend IA Pronto",
    part9Description:
      "Connesso ai tuoi corsi, lezioni e note attivi. Connessione streaming LLM nella Parte 9.",
    tabCourseQa: "Domande e Risposte Corso e Discussione PDF",
    tabSummariesFlashcards: "Riepiloghi Lezioni e Flashcards",
    tabPracticeQuizTermTranslator: "Quiz di Pratica e Traduttore Terminologia",
    tabStudyPlan: "Piano di Studio Personalizzato",
    selectCourseLabel: "Contesto Corso Iscritto",
    selectLessonLabel: "Lezione Specifico / Contesto PDF",
    askPromptLabel: "La Tua Domanda o Argomento Difficile",
    scientificTermLabel: "Termine Scientifico o Tecnico da Tradurre",
    targetLanguageLabel: "Lingua di Spiegazione di Destinazione",
    generateButton: "Sintetizza Aiuto allo Studio",
    outputHeading: "Output Strutturato dell'Assistente di Studio",
  },
  performance: {
    title: "Performance e Analisi Studente",
    subtitle:
      "Tieni traccia di voti esami, progresso corsi, ore di studio, punti di forza e materie che necessitano ripasso.",
    overallExamAverage: "Media Voti Esami Complessiva",
    completedCoursesCount: "Corsi Completati",
    totalStudyHours: "Ore di Studio Registrate",
    examsPassedCount: "Esami Superati",
    gradesChartTitle: "Cronologia Voti Esami",
    gradesChartDescription: "Le tue percentuali di voto negli esami completati.",
    progressComparisonTitle: "Completamento Corso vs Padronanza Esami",
    progressComparisonDescription:
      "Confronta il tuo progresso lezioni con la performance agli esami.",
    strengthsTitle: "Punti di Forza Accademici (≥ 75%)",
    weaknessesRevisionTitle: "Materie che Necessitano Ripasso (< 75%)",
    examGradesTableTitle: "Voti Ufficiali Esami e Feedback",
  },
  motivation: {
    title: "Motivazione Apprendimento, Raggiungimenti e Certificati",
    subtitle:
      "Completa sfide settimanali, sblocca distintivi accademici e richiedi certificati di completamento verificati.",
    tabChallenges: "Sfide Settimanali",
    tabAchievements: "Raggiungimenti e Ricompense",
    tabCertificates: "I Miei Certificati",
    weeklyChallengesTitle: "Sfide di Apprendimento Settimanali Attive",
    weeklyChallengesDescription:
      "Mantieni la costanza con le tue sessioni di studio e traguardi delle lezioni.",
    achievementsTitle: "Raggiungimenti Accademici Sbloccati",
    rewardsTitle: "Ricompense di Completamento Corso",
    certificatesTitle: "Certificati di Completamento Corso Verificati",
    certificatesDescription:
      "I corsi con completamento al 100% sono idonei per l'emissione immediata del certificato.",
    claimCertificateButton: "Richiedi Certificato di Completamento",
    certificateClaimedToast: "Certificato di corso ufficiale emesso!",
    downloadCertificatePdfButton: "Stampa / Salva Certificato PDF",
    certificateNumberLabel: "ID Certificato",
    verificationHashLabel: "Hash di Verifica",
  },
  ratings: {
    title: "Valutazioni Corsi e Insegnanti",
    subtitle:
      "Condividi valutazioni da 1 a 5 stelle e feedback scritto per i tuoi corsi iscritti e completati.",
    policyNotice:
      "Politica della Piattaforma: Una valutazione verificata del corso e una valutazione dell'insegnante per studente per corso. Puoi aggiornare la tua recensione in qualsiasi momento.",
    selectCompletedCourseLabel: "Seleziona Corso Idoneo",
    courseRatingStarsLabel: "Valutazione Corso (1 a 5 Stelle)",
    courseCommentLabel: "Feedback Scritto del Corso",
    submitCourseReviewButton: "Invia / Aggiorna Valutazione Corso",
    courseReviewSavedToast: "La tua valutazione del corso è stata salvata.",
    teacherRatingStarsLabel: "Valutazione Insegnante (1 a 5 Stelle)",
    teacherCommentLabel: "Feedback Scritto Insegnante",
    submitTeacherReviewButton: "Invia / Aggiorna Valutazione Insegnante",
    teacherReviewSavedToast: "La tua valutazione dell'insegnante è stata salvata.",
    mySubmittedReviewsTitle: "Le Mie Recensioni Inviate",
  },
  profile: {
    title: "Profilo Studente, Preferenze e Raggiungimenti",
    subtitle:
      "Gestisci avatar, informazioni personali, password, preferenza lingua 5, tema chiaro/scuro e visualizza le tue credenziali guadagnate.",
    openFullAccountSecurityButton: "Impostazioni Account e Sicurezza",
    certificatesSummaryTitle: "Certificati Guadagnati",
    achievementsSummaryTitle: "Traguardi di Apprendimento",
  },
  exams: {
    title: "Centro Esami Online Sicuro",
    subtitle:
      "Svolgi esami assegnati con protezione auto-salvataggio, monitoraggio integrità e risultati immediati o verificati dall'insegnante.",
    tabAvailable: "Esami Assegnati",
    tabHistory: "I Miei Tentativi e Risultati",
    startExamButton: "Apri Esame",
    resumeExamButton: "Riprendi Tentativo Attivo",
    viewResultButton: "Ispeziona Risultato e Analisi",
    attemptsUsedLabel: "Tentativi Utilizzati",
    durationLabel: "Durata",
    marksLabel: "Punti Totali",
    passingScoreLabel: "Punteggio di Superamento",
    proctoredBadge: "Sessione Sorvegliata",
    cameraRequiredBadge: "Monitoraggio Telecamera Abilitato",
    cameraMicrophoneRequiredBadge: "Verifica di fotocamera e microfono richiesta",
    instructionsHeading: "Istruzioni Esame e Accordo di Integrità",
    privacyNoticeHeading: "Avviso Privacy e Monitoraggio Esame",
    privacyNoticeBody:
      "Dopo aver concesso l'autorizzazione del browser, la webcam è attiva durante il controllo dei dispositivi pre-esame e durante l'esame, con anteprima o indicatore visibile. Se l'insegnante abilita il monitoraggio vocale, il microfono può essere attivato durante il controllo dei dispositivi ed è utilizzato per i controlli audio durante l'esame. I dispositivi multimediali non vengono mai attivati di nascosto. Metadati degli eventi e timestamp sono conservati per il periodo accademico configurato. Gli avvisi automatici non determinano automaticamente una bocciatura; vengono esaminati dall'insegnante.",
    monitoringSafeguardsNotice:
      "Prima di iniziare, il controllo della fotocamera richiede un volto visibile e nessun telefono o altra persona rilevata. Durante l'esame, i controlli possono segnalare un telefono, più persone o l'assenza prolungata del volto; quando abilitato dall'insegnante, l'audio può segnalare più interlocutori. Il sito monitora anche focus della finestra/scheda, uscita dallo schermo intero, azioni di copia/taglio/incolla e alcune scorciatoie vietate. I primi quattro avvisi di comportamento sospetto non fermano l'esame; un evento critico confermato o il quinto avviso distinto mette in pausa il tentativo per la revisione dell'insegnante.",
    mediaPermissionHint:
      "Seleziona le caselle di consenso visualizzate in questa schermata, poi premi il pulsante per visualizzare la richiesta di autorizzazione della fotocamera del browser. Se il monitoraggio vocale è attivo, verrà richiesto anche l'accesso al microfono. Il browser richiede questo clic esplicito; l'accesso non viene richiesto di nascosto.",
    browserLimitationNotice:
      "I browser non possono bloccare in modo affidabile gli screenshot del sistema operativo, le fotocamere esterne o ogni registrazione dello schermo. Questa pagina mostra una filigrana dinamica e può rilevare solo alcuni eventi del browser; non può garantire la prevenzione o il rilevamento di ogni metodo di acquisizione.",
    cameraConsentCheckboxLabel:
      "Comprendo e acconsento esplicitamente al monitoraggio di webcam e browser; se abilitato dall'insegnante, comprende anche il monitoraggio del microfono.",
    guardianConsentCheckboxLabel:
      "Confermo il consenso dello studente / genitore-tutore al monitoraggio dell'integrità dell'esame secondo la politica sulla privacy della piattaforma.",
    verifyCameraButton: "Consenti e verifica la fotocamera",
    verifyCameraMicrophoneButton: "Consenti e verifica fotocamera e microfono",
    startingCameraMessage: "Avvio della fotocamera...",
    startingCameraMicrophoneMessage: "Avvio della fotocamera e del microfono...",
    retryCameraButton: "Riprova fotocamera",
    retryCameraMicrophoneButton: "Riprova fotocamera e microfono",
    cameraVerifiedBadge: "Telecamera Verificata e Pronto",
    cameraMicrophoneVerifiedBadge: "Fotocamera e microfono verificati",
    preflightWaitingMessage:
      "Caricamento e verifica dei modelli della fotocamera. Mantieni il volto nell'inquadratura.",
    preflightAudioUnavailableMessage:
      "L'analisi vocale del microfono non è attiva. Fai clic o tocca la pagina per attivarla prima di iniziare.",
    preflightFaceMissingMessage:
      "Volto non rilevato chiaramente. Centra il volto nell'inquadratura della fotocamera.",
    preflightPhoneDetectedMessage:
      "Potrebbe essere visibile un telefono o un oggetto simile. Rimuovilo dall'inquadratura e attendi che il controllo sia superato.",
    preflightMultiplePeopleMessage:
      "Potrebbero essere visibili più persone. Assicurati di essere l'unica persona nell'inquadratura.",
    preflightConfirmingMessage:
      "Il volto è rilevato; al momento non risultano telefoni o altre persone. Verifica dell'inquadratura in corso...",
    preflightReadyMessage:
      "Pronto: il controllo rileva il tuo volto e al momento nessun telefono o altra persona. Puoi iniziare.",
    preflightUnavailableMessage:
      "I controlli richiesti della fotocamera non sono disponibili. L'esame non può iniziare finché non funzionano.",
    preflightStartBlockedMessage:
      "Il controllo della fotocamera non è ancora pronto. Mantieni il volto nell'inquadratura, rimuovi telefoni o altre persone e attendi il messaggio di pronto.",
    confirmStartExamButton: "Conferma e Inizia Esame",
    timeRemainingLabel: "Tempo Rimanente",
    autoSavedBadge: "Risposte Auto-Salvate",
    savingBadge: "Salvataggio Risposta...",
    cameraActiveIndicator: "TELECAMERA ATTIVA • SESSIONE MONITORATA",
    simulatePhoneFlagButton: "Registra Controllo Telecamera / Telefono IA",
    focusObscuredHeading: "Contenuto Esame Temporaneamente Oscurato",
    focusObscuredDescription:
      "Rilevato cambio focus browser o scheda. Questo evento con timestamp è stato registrato per la revisione dell'insegnante mentre il tuo progresso d'esame rimane al sicuro preservato.",
    returnToExamButton: "Riprendi Visualizzazione Esame",
    submitExamButton: "Invia Esame",
    submitConfirmHeading: "Conferma Invio Finale Esame",
    submitConfirmDescription:
      "Sei sicuro di voler inviare il tuo esame? Le domande a scelta vengono valutate immediatamente e i saggi scritti sono in coda per suggerimento IA e verifica insegnante.",
    submittedSuccessToast: "Esame inviato e salvato.",
    timeExpiredToast:
      "Tempo dell'esame scaduto — le tue risposte salvate sono state inviate automaticamente.",
    resultSummaryHeading: "Risultato Ufficiale Esame e Diagnostica Argomenti",
    resultPendingPublicationNotice:
      "Il tuo esame è stato inviato. Voti ufficiali e dettagli delle risposte appariranno una volta che il tuo insegnante pubblica i risultati.",
    answerBreakdownHeading: "Revisione Domanda per Domanda e Spiegazioni",
    weakTopicsHeading: "Analisi di Difficoltà e Punti Deboli degli Argomenti",
    monitorStatusInitializing: "Inizializzazione",
    monitorStatusActive: "Attivo",
    monitorStatusUnavailable: "Temporaneamente non disponibile",
    monitorStatusError: "Errore",
    aiDetectionAccuracyNotice:
      "Il rilevamento automatico del telefono viene eseguito localmente sul tuo dispositivo e potrebbe essere impreciso. Un possibile rilevamento mette in pausa l'esame e viene sempre esaminato dal tuo insegnante prima di qualsiasi decisione.",
  },
};

const fr: StudentDictionary = {
  nav: {
    groupLearning: "Mon Apprentissage",
    groupIntelligence: "IA & Progrès",
    groupGrowth: "Outils et progrès",
    groupAccount: "Compte",
    overview: "Aperçu Étudiant",
    courses: "Mes Cours",
    exploreCourses: "Explorer les Cours",
    exams: "Examens en Ligne",
    meetings: "Réunions en Ligne",
    assignments: "Devoirs",
    aiAssistant: "Assistant d'Étude IA",
    messages: "Messages",
    performance: "Tableau de Performance",
    notifications: "Notifications",
    motivation: "Motivation & Certificats",
    ratings: "Évaluations des Cours",
    profile: "Profil Étudiant",
  },
  common: {
    searchPlaceholder: "Rechercher des cours, chapitres ou leçons…",
    allFilter: "Tous",
    open: "Ouvrir",
    continueLearning: "Continuer l'apprentissage",
    completed: "Terminé",
    inProgress: "En cours",
    enrollNow: "S'inscrire au Cours",
    enrolledToast: "Inscription au cours effectuée avec succès.",
    save: "Enregistrer",
    cancel: "Annuler",
    delete: "Supprimer",
    download: "Télécharger le fichier",
    noRecordsTitle: "Aucun enregistrement pour l'instant",
    noRecordsDescription:
      "Commencez à explorer vos cours et leçons inscrits pour remplir cette vue.",
  },
  overview: {
    welcomePrefix: "Bon retour,",
    subtitle:
      "Poursuivez votre parcours d'apprentissage, suivez les examens à venir et révisez vos jalons d'étude.",
    heroDescription:
      "Suivez vos cours inscrits, prochains devoirs, examens, notes et messages de vos enseignants.",
    enrolledCourses: "Cours Inscrits",
    completionProgress: "Ø Progression des Cours",
    upcomingExams: "Examens à Venir",
    upcomingAssignments: "Devoirs Actifs",
    recentGrades: "Dernière Note d'Examen",
    studyHours: "Heures Totales d'Étude",
    unreadNotifications: "Alertes Non Lues",
    enrolledCoursesSectionTitle: "Vos Cours Actifs",
    enrolledCoursesSectionDescription:
      "Reprenez là où vous vous êtes arrêté dans vos cours inscrits.",
    upcomingExamsTitle: "Examens à Venir",
    upcomingAssignmentsTitle: "Devoirs à Venir",
    recentGradesTitle: "Notes Publiées Récentes",
    notificationsTitle: "Centre de Notifications",
    markAllReadButton: "Marquer comme Lu",
    studyChartTitle: "Progression des Cours et Performance aux Examens",
    studyChartDescription:
      "Comparaison du pourcentage de complétion des leçons et de la moyenne des examens par cours.",
    upcomingExamsEmptyTitle: "Aucun examen",
    upcomingExamsEmptyDescription: "Les examens publiés apparaîtront ici.",
    upcomingAssignmentsEmptyTitle: "Aucun devoir",
    upcomingAssignmentsEmptyDescription: "Les devoirs publiés du cours apparaîtront ici.",
    analyticsLink: "Analyses",
    recentGradesEmptyTitle: "Aucune note pour l'instant",
    recentGradesEmptyDescription: "Les notes des examens et devoirs publiés apparaîtront ici.",
    recentMessagesTitle: "Derniers Messages des Enseignants",
    messagesLink: "Discussion",
    recentMessagesEmptyTitle: "Aucun message pour l'instant",
    recentMessagesEmptyDescription: "Les messages de vos enseignants apparaîtront ici.",
    viewAll: "Voir tout",
  },
  courses: {
    title: "Mes Cours et Explorateur de Programme",
    subtitle:
      "Accédez aux chapitres, regardez les leçons, reprenez depuis votre dernier horodatage, enregistrez vos favoris et téléchargez les fichiers autorisés.",
    tabEnrolled: "Mes Cours Inscrits",
    tabCatalog: "Cours Publiés Disponibles",
    tabFavorites: "Leçons Favorites Enregistrées",
    searchCourseContentPlaceholder: "Rechercher des leçons, chapitres ou codes de cours…",
    chaptersCountLabel: "Chapitres",
    lessonsCountLabel: "Leçons",
    progressLabel: "Progression des Cours",
    openLessonViewerButton: "Lancer le Visionneuse de Leçon",
    selectCoursePrompt: "Sélectionnez un cours inscrit pour parcourir les chapitres et leçons",
    resumeFromSecondLabel: "Reprendre à",
    favoriteButton: "Enregistrer le Favori",
    unfavoriteButton: "Favori",
    favoritedToast: "Favoris mis à jour.",
  },
  lessonViewer: {
    backToCourses: "Retour à Mes Cours",
    chapterLabel: "Chapitre",
    lessonLabel: "Leçon",
    markCompleteButton: "Marquer la Leçon comme Terminée",
    completedBadge: "Leçon Terminée",
    saveResumePositionButton: "Enregistrer la Position de Reprise Vidéo",
    positionSavedToast: "Horodatage de reprise et temps d'étude enregistrés.",
    lessonCompletedToast: "Leçon marquée comme terminée et progression du cours mise à jour !",
    previousLesson: "Leçon Précédente",
    nextLesson: "Leçon Suivante",
    tabOverviewMaterials: "Contenu de la Leçon et Téléchargements",
    tabPersonalNotes: "Mes Notes Personnelles",
    tabPracticeQuiz: "Quiz de Pratique",
    tabRelatedLessons: "Leçons Associées du Chapitre",
    downloadAttachmentButton: "Télécharger le Fichier Éducatif",
    openExternalResourceButton: "Ouvrir la Référence Externe",
    addNoteTitle: "Ajouter une Note Personnelle sur la Leçon",
    noteTimestampLabel: "Horodatage Vidéo (Secondes)",
    notePlaceholder: "Écrivez vos points clés, formules ou questions pour cette leçon…",
    saveNoteButton: "Enregistrer la Note",
    noteSavedToast: "Note personnelle enregistrée.",
    noteDeletedToast: "Note supprimée.",
    practiceQuizHeading: "Quiz de Compréhension et de Pratique Après la Leçon",
    practiceQuizDescription:
      "Révisez les exercices d'auto-vérification interactifs pour cette leçon.",
    videoLoadingText: "Chargement de la vidéo…",
    videoErrorTitle: "Cette vidéo ne peut pas être lue",
    videoErrorBody:
      "La vidéo utilise peut-être un codec non pris en charge, le lien a peut-être expiré ou votre connexion a été interrompue. Réessayez, ou contactez votre enseignant pour télécharger à nouveau une vidéo MP4 (H.264).",
    videoRetryButton: "Réessayer la lecture",
  },
  aiAssistant: {
    title: "Assistant d'Étude IA Learnix",
    subtitle:
      "Votre tuteur IA personnel pour les questions-réponses sur les cours, la discussion PDF, les explications de leçons, les flashcards, la traduction de terminologie et les plans d'étude.",
    part9Badge: "Partie 9 Backend IA Prête",
    part9Description:
      "Connecté à vos cours, leçons et notes en direct. Connexion streaming LLM dans la Partie 9.",
    tabCourseQa: "Questions-Réponses Cours et Discussion PDF",
    tabSummariesFlashcards: "Résumés de Leçons et Flashcards",
    tabPracticeQuizTermTranslator: "Quiz de Pratique et Traducteur de Terminologie",
    tabStudyPlan: "Plan d'Étude Personnalisé",
    selectCourseLabel: "Contexte du Cours Inscrit",
    selectLessonLabel: "Leçon Spécifique / Contexte PDF",
    askPromptLabel: "Votre Question ou Sujet Difficile",
    scientificTermLabel: "Terme Scientifique ou Technique à Traduire",
    targetLanguageLabel: "Langue d'Explication Cible",
    generateButton: "Synthétiser l'Aide à l'Étude",
    outputHeading: "Output Structuré de l'Assistant d'Étude",
  },
  performance: {
    title: "Performance et Analyses Étudiant",
    subtitle:
      "Suivez vos notes d'examen, progression des cours, heures d'étude, points forts et matières nécessitant une révision.",
    overallExamAverage: "Moyenne Générale aux Examens",
    completedCoursesCount: "Cours Terminés",
    totalStudyHours: "Heures d'Étude Enregistrées",
    examsPassedCount: "Examens Réussis",
    gradesChartTitle: "Historique des Notes aux Examens",
    gradesChartDescription: "Vos pourcentages aux examens terminés.",
    progressComparisonTitle: "Progression des Cours vs Maîtrise des Examens",
    progressComparisonDescription:
      "Comparez votre progression des leçons avec la performance aux examens.",
    strengthsTitle: "Points Forts Académiques (≥ 75%)",
    weaknessesRevisionTitle: "Matières Nécessitant une Révision (< 75%)",
    examGradesTableTitle: "Notes Officielles d'Examen et Feedback",
  },
  motivation: {
    title: "Motivation d'Apprentissage, Réalisations et Certificats",
    subtitle:
      "Complétez les défis hebdomadaires, débloquez des badges académiques et demandez des certificats de complétion vérifiés.",
    tabChallenges: "Défis Hebdomadaires",
    tabAchievements: "Réalisations et Récompenses",
    tabCertificates: "Mes Certificats",
    weeklyChallengesTitle: "Défis d'Apprentissage Hebdomadaires Actifs",
    weeklyChallengesDescription:
      "Restez régulier dans vos sessions d'étude et vos jalons de leçons.",
    achievementsTitle: "Réalisations Académiques Débloquées",
    rewardsTitle: "Récompenses de Complétion de Cours",
    certificatesTitle: "Certificats de Complétion de Cours Vérifiés",
    certificatesDescription:
      "Les cours avec 100 % de complétion sont éligibles à l'émission immédiate du certificat.",
    claimCertificateButton: "Réclamer le Certificat de Complétion",
    certificateClaimedToast: "Certificatif de cours officiel émis !",
    downloadCertificatePdfButton: "Imprimer / Enregistrer le Certificat PDF",
    certificateNumberLabel: "ID du Certificat",
    verificationHashLabel: "Hash de Vérification",
  },
  ratings: {
    title: "Évaluations des Cours et des Enseignants",
    subtitle:
      "Partagez des évaluations de 1 à 5 étoiles et des commentaires écrits pour vos cours inscrits et terminés.",
    policyNotice:
      "Politique de la Plateforme : Une évaluation vérifiée du cours et une évaluation de l'enseignant par étudiant et par cours. Vous pouvez mettre à jour votre propre avis à tout moment.",
    selectCompletedCourseLabel: "Sélectionner le Cours Éligible",
    courseRatingStarsLabel: "Évaluation du Cours (1 à 5 Étoiles)",
    courseCommentLabel: "Commentaire Écrit sur le Cours",
    submitCourseReviewButton: "Soumettre / Mettre à Jour l'Évaluation du Cours",
    courseReviewSavedToast: "Votre évaluation du cours a été enregistrée.",
    teacherRatingStarsLabel: "Évaluation de l'Enseignant (1 à 5 Étoiles)",
    teacherCommentLabel: "Commentaire Écrit sur l'Enseignant",
    submitTeacherReviewButton: "Soumettre / Mettre à Jour l'Évaluation de l'Enseignant",
    teacherReviewSavedToast: "Votre évaluation de l'enseignant a été enregistrée.",
    mySubmittedReviewsTitle: "Mes Avis Soumis",
  },
  profile: {
    title: "Profil Étudiant, Préférences et Réalisations",
    subtitle:
      "Gérez votre avatar, vos informations personnelles, votre mot de passe, votre préférence de langue sur 5, votre thème clair/sombre, et consultez vos informations d'identification acquises.",
    openFullAccountSecurityButton: "Paramètres du Compte et de la Sécurité",
    certificatesSummaryTitle: "Certificats Obtenus",
    achievementsSummaryTitle: "Jalons d'Apprentissage",
  },
  exams: {
    title: "Centre d'Examen en Ligne Sécurisé",
    subtitle:
      "Passez vos examens attribués avec protection de sauvegarde automatique, surveillance de l'intégrité et résultats immédiats ou vérifiés par l'enseignant.",
    tabAvailable: "Examens Attribués",
    tabHistory: "Mes Tentatives et Résultats",
    startExamButton: "Ouvrir l'Examen",
    resumeExamButton: "Reprendre la Tentative Active",
    viewResultButton: "Consulter le Résultat et l'Analyse",
    attemptsUsedLabel: "Tentatives Utilisées",
    durationLabel: "Durée",
    marksLabel: "Points Totaux",
    passingScoreLabel: "Seuil de Réussite",
    proctoredBadge: "Session Surveillée",
    cameraRequiredBadge: "Surveillance par Caméra Activée",
    cameraMicrophoneRequiredBadge: "Vérification de la caméra et du microphone requise",
    instructionsHeading: "Instructions d'Examen et Accord d'Intégrité",
    privacyNoticeHeading: "Avis de Confidentialité et Surveillance de l'Examen",
    privacyNoticeBody:
      "Après votre autorisation dans le navigateur, la webcam est active pendant la vérification des appareils avant l'examen et pendant l'examen, avec un aperçu ou un indicateur visible. Si votre enseignant active la surveillance vocale, le microphone peut également être activé pendant la vérification et sert aux contrôles audio pendant l'examen. Les appareils multimédias ne sont jamais activés secrètement. Les métadonnées et horodatages sont conservés pendant la période académique configurée. Les alertes automatiques n'entraînent pas automatiquement un échec ; elles sont examinées par votre enseignant.",
    monitoringSafeguardsNotice:
      "Avant de commencer, le contrôle caméra exige un visage visible et ne doit détecter ni téléphone ni personne supplémentaire. Pendant l'examen, les contrôles peuvent signaler un téléphone, plusieurs personnes ou une absence prolongée du visage ; si la surveillance vocale est activée, l'audio peut signaler plusieurs interlocuteurs. Le site surveille aussi le focus de l'onglet/de la fenêtre, les sorties du plein écran, les actions de copie/coupe/collage et certains raccourcis interdits. Les quatre premiers avertissements distincts de comportement suspect n'arrêtent pas l'examen ; un événement critique confirmé ou le cinquième avertissement distinct met l'examen en pause pour examen par l'enseignant.",
    mediaPermissionHint:
      "Cochez la ou les cases de consentement affichées sur cet écran, puis cliquez sur le bouton pour afficher la demande d'autorisation de la caméra du navigateur. Si la surveillance vocale est activée, l'accès au microphone sera aussi demandé. Le navigateur exige ce clic explicite ; l'accès n'est jamais demandé silencieusement.",
    browserLimitationNotice:
      "Les navigateurs ne peuvent pas bloquer de manière fiable les captures du système d'exploitation, les caméras externes ou tout enregistrement d'écran. Cette page affiche un filigrane dynamique et ne peut détecter que certains événements du navigateur ; elle ne garantit pas la prévention ou la détection de toutes les méthodes de capture.",
    cameraConsentCheckboxLabel:
      "Je comprends et consens expressément à la surveillance par webcam et navigateur ; si elle est activée par mon enseignant, cela inclut aussi le microphone.",
    guardianConsentCheckboxLabel:
      "Je confirme le consentement de l'étudiant / parent-tuteur à la surveillance de l'intégrité de l'examen conformément à la politique de confidentialité de la plateforme.",
    verifyCameraButton: "Autoriser et vérifier la caméra",
    verifyCameraMicrophoneButton: "Autoriser et vérifier la caméra et le microphone",
    startingCameraMessage: "Démarrage de la caméra...",
    startingCameraMicrophoneMessage: "Démarrage de la caméra et du microphone...",
    retryCameraButton: "Réessayer la caméra",
    retryCameraMicrophoneButton: "Réessayer la caméra et le microphone",
    cameraVerifiedBadge: "Caméra Vérifiée et Prête",
    cameraMicrophoneVerifiedBadge: "Caméra et microphone vérifiés",
    preflightWaitingMessage:
      "Chargement et vérification des modèles de caméra. Gardez votre visage dans le cadre.",
    preflightAudioUnavailableMessage:
      "L'analyse vocale du microphone est inactive. Cliquez ou touchez la page pour l'activer avant de commencer.",
    preflightFaceMissingMessage:
      "Visage non détecté clairement. Centrez votre visage dans le cadre de la caméra.",
    preflightPhoneDetectedMessage:
      "Un téléphone ou un objet ressemblant à un téléphone est peut-être visible. Retirez-le du cadre et attendez la validation.",
    preflightMultiplePeopleMessage:
      "Plusieurs personnes sont peut-être visibles. Assurez-vous d'être seul dans le cadre.",
    preflightConfirmingMessage:
      "Votre visage est détecté ; aucun téléphone ni personne supplémentaire n'est actuellement détecté. Vérification du cadre en cours...",
    preflightReadyMessage:
      "Prêt : le contrôle détecte actuellement votre visage et aucun téléphone ni personne supplémentaire. Vous pouvez commencer.",
    preflightUnavailableMessage:
      "Les contrôles caméra requis sont indisponibles. L'examen ne peut pas commencer avant leur rétablissement.",
    preflightStartBlockedMessage:
      "Le contrôle caméra n'est pas encore prêt. Gardez votre visage dans le cadre, retirez les téléphones ou autres personnes et attendez le message de validation.",
    confirmStartExamButton: "Confirmer et Commencer l'Examen",
    timeRemainingLabel: "Temps Restant",
    autoSavedBadge: "Réponses Enregistrées Automatiquement",
    savingBadge: "Enregistrement de la réponse…",
    cameraActiveIndicator: "CAMÉRA ACTIVE • SESSION SURVEILLÉE",
    simulatePhoneFlagButton: "Enregistrer le Contrôle Caméra / Téléphone IA",
    focusObscuredHeading: "Contenu de l'Examen Temporairement Masqué",
    focusObscuredDescription:
      "Un changement de focus du navigateur ou d'onglet a été détecté. Cet événement horodaté a été enregistré pour révision par l'enseignant, tandis que votre progression à l'examen reste préservée en toute sécurité.",
    returnToExamButton: "Reprendre la Vue de l'Examen",
    submitExamButton: "Soumettre l'Examen",
    submitConfirmHeading: "Confirmer la Soumission Finale de l'Examen",
    submitConfirmDescription:
      "Êtes-vous sûr de vouloir soumettre votre examen ? Les questions à choix multiples sont corrigées immédiatement et les dissertations écrites sont mises en file d'attente pour la suggestion IA et la vérification par l'enseignant.",
    submittedSuccessToast: "Examen soumis et enregistré.",
    timeExpiredToast:
      "Le temps de l'examen est écoulé — vos réponses enregistrées ont été soumises automatiquement.",
    resultSummaryHeading: "Résultat Officiel de l'Examen et Diagnostic des Sujets",
    resultPendingPublicationNotice:
      "Votre examen a été soumis. Les notes officielles et les répartitions des réponses apparaîtront une fois que votre enseignant aura publié les résultats.",
    answerBreakdownHeading: "Révision Question par Question et Explications",
    weakTopicsHeading: "Analyse des Points Faibles et des Sujets",
    monitorStatusInitializing: "Initialisation",
    monitorStatusActive: "Actif",
    monitorStatusUnavailable: "Temporairement indisponible",
    monitorStatusError: "Erreur",
    aiDetectionAccuracyNotice:
      "La détection automatique du téléphone s'exécute localement sur votre appareil et peut être imprécise. Une détection possible met votre examen en pause et est toujours examinée par votre enseignant avant toute décision.",
  },
};

const STUDENT_DICTIONARIES: Record<Locale, StudentDictionary> = {
  en,
  ar,
  de,
  it,
  fr,
};

export function getStudentDictionary(locale: Locale): StudentDictionary {
  return STUDENT_DICTIONARIES[locale] ?? STUDENT_DICTIONARIES.en;
}
