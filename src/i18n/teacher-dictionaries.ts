import type { Locale } from "@/lib/preferences";

export interface TeacherDictionary {
  nav: {
    groupTeaching: string;
    groupAssessment: string;
    groupIntelligence: string;
    overview: string;
    courses: string;
    exams: string;
    students: string;
    meetings: string;
    aiAssistant: string;
    messages: string;
    analytics: string;
    grading: string;
    ratings: string;
    notifications: string;
    profile: string;
  };
  common: {
    searchPlaceholder: string;
    allFilter: string;
    create: string;
    edit: string;
    delete: string;
    save: string;
    cancel: string;
    confirm: string;
    actions: string;
    published: string;
    draft: string;
    archived: string;
    pendingApproval: string;
    easy: string;
    medium: string;
    hard: string;
    balanced: string;
    exportExcel: string;
    exportPdf: string;
    pageOf: string;
    previous: string;
    next: string;
    noRecordsTitle: string;
    noRecordsDescription: string;
  };
  overview: {
    title: string;
    subtitle: string;
    assignedCourses: string;
    enrolledStudents: string;
    upcomingClasses: string;
    upcomingExams: string;
    recentSubmissions: string;
    averagePerformance: string;
    unreadNotifications: string;
    performanceChartTitle: string;
    performanceChartDescription: string;
    scheduleSectionTitle: string;
    scheduleSectionDescription: string;
    examsSectionTitle: string;
    examsSectionDescription: string;
    submissionsSectionTitle: string;
    submissionsSectionDescription: string;
    notificationsSectionTitle: string;
    notificationsSectionDescription: string;
  };
  courses: {
    title: string;
    subtitle: string;
    tabCourses: string;
    tabChaptersLessons: string;
    tabEnrolledStudents: string;
    createCourse: string;
    editCourse: string;
    courseTitleLabel: string;
    courseCodeLabel: string;
    courseSummaryLabel: string;
    courseDescriptionLabel: string;
    departmentLabel: string;
    levelLabel: string;
    languageLabel: string;
    statusLabel: string;
    estimatedHoursLabel: string;
    passingScoreLabel: string;
    completionRequirementsLabel: string;
    thumbnailUploadLabel: string;
    uploadInProgress: string;
    uploadSuccessToast: string;
    courseSavedToast: string;
    selectCoursePrompt: string;
    addChapter: string;
    chapterTitleLabel: string;
    chapterSummaryLabel: string;
    chapterOrderLabel: string;
    chapterPublishedLabel: string;
    chapterSavedToast: string;
    chapterDeletedToast: string;
    addLesson: string;
    lessonTitleLabel: string;
    lessonTypeLabel: string;
    typeVideo: string;
    typePdf: string;
    typePresentation: string;
    typeArticle: string;
    typeQuiz: string;
    lessonSummaryLabel: string;
    lessonBodyLabel: string;
    durationMinutesLabel: string;
    uploadLessonMediaLabel: string;
    externalResourceUrlLabel: string;
    scheduledPublishAtLabel: string;
    isPreviewLabel: string;
    isPublishedLabel: string;
    createAfterLessonQuizNote: string;
    lessonSavedToast: string;
    lessonDeletedToast: string;
    enrolledCountLabel: string;
    progressLabel: string;
    enrolledAtLabel: string;
  };
  exams: {
    title: string;
    subtitle: string;
    tabExams: string;
    tabBuilder: string;
    tabQuestionBank: string;
    createExam: string;
    editExam: string;
    examTitleLabel: string;
    courseLabel: string;
    chapterLabel: string;
    classLabel: string;
    assignedStudentsLabel: string;
    instructionsLabel: string;
    durationMinutesLabel: string;
    totalPointsLabel: string;
    passingScoreLabel: string;
    maxAttemptsLabel: string;
    attemptsTakenLabel: string;
    randomQuestionCountLabel: string;
    versionCountLabel: string;
    availableFromLabel: string;
    availableUntilLabel: string;
    shuffleQuestionsLabel: string;
    shuffleOptionsLabel: string;
    strictProctoringLabel: string;
    showResultsImmediatelyLabel: string;
    statusLabel: string;
    examSavedToast: string;
    selectExamPrompt: string;
    addQuestion: string;
    questionTypeLabel: string;
    typeSingleChoice: string;
    typeMultipleChoice: string;
    typeTrueFalse: string;
    typeEssay: string;
    typeShortAnswer: string;
    difficultyLabel: string;
    pointsLabel: string;
    promptLabel: string;
    explanationLabel: string;
    mediaUrlLabel: string;
    uploadDiagramLabel: string;
    saveToQuestionBankLabel: string;
    optionsHeading: string;
    addOptionButton: string;
    correctOptionLabel: string;
    questionSavedToast: string;
    questionDeletedToast: string;
    importToSelectedExamButton: string;
    importedFromBankToast: string;
  };
  students: {
    title: string;
    subtitle: string;
    tabRoster: string;
    tabFallingBehind: string;
    tabAttendance: string;
    tabFeedbackAnnouncements: string;
    studentNameLabel: string;
    enrolledCoursesLabel: string;
    averageProgressLabel: string;
    examAverageLabel: string;
    attendanceRateLabel: string;
    studyTimeLabel: string;
    fallingBehindBadge: string;
    onTrackBadge: string;
    openProfileButton: string;
    profileDialogTitle: string;
    recentActivityTitle: string;
    recordAttendanceTitle: string;
    recordAttendanceDescription: string;
    sessionTitleLabel: string;
    sessionDateLabel: string;
    statusPresent: string;
    statusAbsent: string;
    statusLate: string;
    statusExcused: string;
    saveAttendanceButton: string;
    attendanceSavedToast: string;
    sendFeedbackTitle: string;
    sendFeedbackDescription: string;
    recipientModeLabel: string;
    modePersonalFeedback: string;
    modeCourseAnnouncement: string;
    targetStudentLabel: string;
    targetCourseLabel: string;
    subjectLabel: string;
    messageBodyLabel: string;
    sendDispatchButton: string;
    feedbackSentToast: string;
  };
  aiAssistant: {
    title: string;
    subtitle: string;
    part9NoticeBadge: string;
    part9NoticeDescription: string;
    tabExamGenerator: string;
    tabPdfLessonQuestions: string;
    tabTeachingPlans: string;
    tabPerformanceWeakness: string;
    selectCourseLabel: string;
    selectChapterLessonLabel: string;
    questionCountLabel: string;
    difficultyMixLabel: string;
    uploadPdfSourceLabel: string;
    topicPromptLabel: string;
    prepareBlueprintButton: string;
    blueprintReadyTitle: string;
    examSummaryTitle: string;
    weaknessAnalysisTitle: string;
    assignmentSuggestionsTitle: string;
    learningRecommendationsTitle: string;
  };
  grading: {
    title: string;
    subtitle: string;
    tabExamSubmissions: string;
    tabEssayAiReview: string;
    tabAssignments: string;
    studentLabel: string;
    examLabel: string;
    statusLabel: string;
    scorePercentLabel: string;
    earnedPointsLabel: string;
    publishedLabel: string;
    reviewAnswersButton: string;
    publishResultButton: string;
    unpublishResultButton: string;
    resultPublishedToast: string;
    aiSuggestedPointsLabel: string;
    aiSuggestedFeedbackLabel: string;
    approveAiGradeButton: string;
    customPointsLabel: string;
    teacherFeedbackLabel: string;
    saveEssayGradeButton: string;
    essayGradedToast: string;
    assignmentTitleLabel: string;
    submissionTextLabel: string;
    gradePointsLabel: string;
    saveAssignmentGradeButton: string;
    assignmentGradedToast: string;
  };
  ratings: {
    title: string;
    subtitle: string;
    readOnlySecurityNotice: string;
    averageCourseRating: string;
    averageTeacherRating: string;
    totalCourseReviews: string;
    totalTeacherReviews: string;
    tabCourseReviews: string;
    tabTeacherReviews: string;
    tabRatingHistory: string;
    courseLabel: string;
    studentLabel: string;
    ratingStarsLabel: string;
    reviewCommentLabel: string;
    submittedAtLabel: string;
  };
}

const en: TeacherDictionary = {
  nav: {
    groupTeaching: "Curriculum & Classes",
    groupAssessment: "Examinations & Grading",
    groupIntelligence: "AI & Insights",
    overview: "Overview",
    courses: "Courses",
    exams: "Smart Exam Builder",
    students: "Students",
    meetings: "Online Meetings",
    aiAssistant: "AI Teacher Assistant",
    messages: "Messages",
    analytics: "Analytics",
    grading: "Assignments",
    ratings: "Course Ratings",
    notifications: "Notifications",
    profile: "Profile",
  },
  common: {
    searchPlaceholder: "Search records...",
    allFilter: "All",
    create: "Create",
    edit: "Edit",
    delete: "Delete",
    save: "Save Changes",
    cancel: "Cancel",
    confirm: "Confirm",
    actions: "Actions",
    published: "Published",
    draft: "Draft",
    archived: "Archived",
    pendingApproval: "Pending Approval",
    easy: "Easy",
    medium: "Medium",
    hard: "Hard",
    balanced: "Balanced Mix",
    exportExcel: "Export CSV / Excel",
    exportPdf: "Export PDF Report",
    pageOf: "Page",
    previous: "Previous",
    next: "Next",
    noRecordsTitle: "No records found",
    noRecordsDescription: "There are no matching records assigned to your teaching workspace yet.",
  },
  overview: {
    title: "Teacher Command Center",
    subtitle:
      "Monitor your assigned courses, enrolled students, upcoming schedules, and grading queue.",
    assignedCourses: "Assigned Courses",
    enrolledStudents: "Enrolled Students",
    upcomingClasses: "Upcoming Classes",
    upcomingExams: "Upcoming Examinations",
    recentSubmissions: "Recent Submissions",
    averagePerformance: "Avg. Student Score",
    unreadNotifications: "Unread Notifications",
    performanceChartTitle: "Course Enrollment & Performance Overview",
    performanceChartDescription:
      "Enrolled students and average examination score across your assigned courses.",
    scheduleSectionTitle: "Upcoming Class Schedule",
    scheduleSectionDescription: "Weekly timetable slots assigned to you.",
    examsSectionTitle: "Upcoming & Active Examinations",
    examsSectionDescription: "Scheduled examination windows for your courses.",
    submissionsSectionTitle: "Recent Exam & Assignment Submissions",
    submissionsSectionDescription: "Latest student work awaiting review or recently graded.",
    notificationsSectionTitle: "Recent Notifications",
    notificationsSectionDescription: "Platform alerts and academic updates sent to your account.",
  },
  courses: {
    title: "Course & Curriculum Management",
    subtitle:
      "Create courses, organize chapters, upload videos/PDFs/PowerPoints, schedule lessons, and set quizzes.",
    tabCourses: "My Courses",
    tabChaptersLessons: "Chapters, Lessons & Quizzes",
    tabEnrolledStudents: "Enrolled Students",
    createCourse: "Create Course",
    editCourse: "Edit Course",
    courseTitleLabel: "Course Title",
    courseCodeLabel: "Course Code",
    courseSummaryLabel: "Short Summary",
    courseDescriptionLabel: "Detailed Description",
    departmentLabel: "Department",
    levelLabel: "Educational Level",
    languageLabel: "Language",
    statusLabel: "Course Status",
    estimatedHoursLabel: "Estimated Hours",
    passingScoreLabel: "Passing Score (%)",
    completionRequirementsLabel: "Course Completion Requirements",
    thumbnailUploadLabel: "Upload Course Thumbnail",
    uploadInProgress: "Uploading file to secure storage...",
    uploadSuccessToast: "File uploaded to Supabase Storage.",
    courseSavedToast: "Course saved successfully.",
    selectCoursePrompt: "Select a course to manage its chapters, lessons, and enrolled students",
    addChapter: "Add Chapter",
    chapterTitleLabel: "Chapter Title",
    chapterSummaryLabel: "Chapter Summary",
    chapterOrderLabel: "Position Order",
    chapterPublishedLabel: "Publish Chapter",
    chapterSavedToast: "Chapter saved.",
    chapterDeletedToast: "Chapter deleted.",
    addLesson: "Add Lesson",
    lessonTitleLabel: "Lesson Title",
    lessonTypeLabel: "Content Type",
    typeVideo: "Video Lecture",
    typePdf: "PDF Document",
    typePresentation: "PowerPoint Presentation",
    typeArticle: "Interactive Article",
    typeQuiz: "Post-Lesson Quiz",
    lessonSummaryLabel: "Lesson Summary",
    lessonBodyLabel: "Lesson Notes / Quiz Instructions (Markdown)",
    durationMinutesLabel: "Duration (Minutes)",
    uploadLessonMediaLabel: "Upload Media File (Video / PDF / PPTX)",
    externalResourceUrlLabel: "External Resource URL",
    scheduledPublishAtLabel: "Schedule Publication Date & Time",
    isPreviewLabel: "Free Preview Lesson",
    isPublishedLabel: "Publish Immediately",
    createAfterLessonQuizNote:
      "Select 'Post-Lesson Quiz' to place a comprehension check right after a lesson.",
    lessonSavedToast: "Lesson saved.",
    lessonDeletedToast: "Lesson deleted.",
    enrolledCountLabel: "Enrolled Students",
    progressLabel: "Completion Progress",
    enrolledAtLabel: "Enrolled Date",
  },
  exams: {
    title: "Smart Examination Builder",
    subtitle:
      "Author multi-version examinations with MCQ, True/False, and Essay items, diagrams, and random bank selection.",
    tabExams: "Examinations",
    tabBuilder: "Question Authoring",
    tabQuestionBank: "Reusable Question Bank",
    createExam: "Create Examination",
    editExam: "Edit Examination",
    examTitleLabel: "Examination Title",
    courseLabel: "Assigned Course",
    chapterLabel: "Optional Chapter Scope",
    classLabel: "Assigned Class Cohort",
    assignedStudentsLabel: "Specific Assigned Students (Optional)",
    instructionsLabel: "Examination Instructions",
    durationMinutesLabel: "Duration (Minutes)",
    totalPointsLabel: "Total Marks",
    passingScoreLabel: "Passing Percentage (%)",
    maxAttemptsLabel: "Allowed Attempts",
    attemptsTakenLabel: "Attempts Taken",
    randomQuestionCountLabel: "Random Question Draw Count (0 = All)",
    versionCountLabel: "Exam Versions (A, B, C...)",
    availableFromLabel: "Start Date & Time",
    availableUntilLabel: "End Date & Time",
    shuffleQuestionsLabel: "Shuffle Questions",
    shuffleOptionsLabel: "Shuffle Options",
    strictProctoringLabel: "Strict Anti-Cheat Proctoring",
    showResultsImmediatelyLabel: "Instant Auto-Grade Disclosure",
    statusLabel: "Exam Status",
    examSavedToast: "Examination saved.",
    selectExamPrompt: "Select an examination to manage questions",
    addQuestion: "Add Question",
    questionTypeLabel: "Question Format",
    typeSingleChoice: "Multiple Choice (Single Correct)",
    typeMultipleChoice: "Multiple Choice (Multiple Correct)",
    typeTrueFalse: "True / False",
    typeEssay: "Essay / Long Response",
    typeShortAnswer: "Short Written Answer",
    difficultyLabel: "Difficulty Level",
    pointsLabel: "Question Marks",
    promptLabel: "Question Prompt",
    explanationLabel: "Answer Key Explanation / Grading Rubric",
    mediaUrlLabel: "Image or Diagram URL",
    uploadDiagramLabel: "Upload Image / Diagram",
    saveToQuestionBankLabel: "Include in Reusable Question Bank",
    optionsHeading: "Answer Options",
    addOptionButton: "Add Choice Option",
    correctOptionLabel: "Correct",
    questionSavedToast: "Question saved.",
    questionDeletedToast: "Question removed.",
    importToSelectedExamButton: "Clone into Selected Exam",
    importedFromBankToast: "Question cloned into the selected examination.",
  },
  students: {
    title: "Assigned Student Management",
    subtitle:
      "Monitor progress, identify at-risk learners, and send personal feedback or announcements.",
    tabRoster: "Assigned Students",
    tabFallingBehind: "Falling Behind Alerts",
    tabAttendance: "Attendance Tracking",
    tabFeedbackAnnouncements: "Feedback & Announcements",
    studentNameLabel: "Student",
    enrolledCoursesLabel: "Assigned Courses",
    averageProgressLabel: "Course Progress",
    examAverageLabel: "Exam Average",
    attendanceRateLabel: "Attendance Rate",
    studyTimeLabel: "Study Time",
    fallingBehindBadge: "Needs Attention",
    onTrackBadge: "On Track",
    openProfileButton: "Student Profile",
    profileDialogTitle: "Student Learning Profile & Activity",
    recentActivityTitle: "Recent Lesson & Study Sessions",
    recordAttendanceTitle: "Record Class Attendance Session",
    recordAttendanceDescription:
      "Log attendance status for all students enrolled in your selected course.",
    sessionTitleLabel: "Session Topic",
    sessionDateLabel: "Session Date",
    statusPresent: "Present",
    statusAbsent: "Absent",
    statusLate: "Late",
    statusExcused: "Excused",
    saveAttendanceButton: "Save Attendance Sheet",
    attendanceSavedToast: "Attendance session recorded.",
    sendFeedbackTitle: "Personal Feedback & Course Announcements",
    sendFeedbackDescription:
      "Deliver targeted academic guidance to an individual student or broadcast to an entire course.",
    recipientModeLabel: "Delivery Mode",
    modePersonalFeedback: "Personal Student Feedback",
    modeCourseAnnouncement: "Course-Wide Announcement",
    targetStudentLabel: "Select Assigned Student",
    targetCourseLabel: "Select Assigned Course",
    subjectLabel: "Subject Headline",
    messageBodyLabel: "Feedback / Announcement Message",
    sendDispatchButton: "Send Message",
    feedbackSentToast: "Message delivered to student notifications.",
  },
  aiAssistant: {
    title: "AI Teacher Assistant Workspace",
    subtitle:
      "Structured intelligence workbench for exam generation, PDF/lesson question synthesis, teaching plans, and weakness diagnostics.",
    part9NoticeBadge: "Part 9 AI Engine Ready",
    part9NoticeDescription:
      "Interactive workspace prepared with live course & exam data bindings. Generative LLM provider streaming connects in Part 9.",
    tabExamGenerator: "AI Exam & Quiz Generator",
    tabPdfLessonQuestions: "PDF & Lesson Question Extraction",
    tabTeachingPlans: "Teaching Plan & Assignment Suggestions",
    tabPerformanceWeakness: "Performance & Weakness Analysis",
    selectCourseLabel: "Target Course",
    selectChapterLessonLabel: "Target Chapter / Lesson",
    questionCountLabel: "Number of Questions",
    difficultyMixLabel: "Difficulty Distribution",
    uploadPdfSourceLabel: "Select Lesson PDF / Presentation Source",
    topicPromptLabel: "Pedagogical Focus & Learning Objectives",
    prepareBlueprintButton: "Synthesize Structured Blueprint",
    blueprintReadyTitle: "Structured Pedagogical Blueprint",
    examSummaryTitle: "Course Examination Performance Summary",
    weaknessAnalysisTitle: "Cohort Weakness & Topic Gap Diagnostics",
    assignmentSuggestionsTitle: "Recommended Remedial Assignments",
    learningRecommendationsTitle: "Additional Learning Resource Recommendations",
  },
  grading: {
    title: "Grading, AI Essay Review & Results",
    subtitle:
      "Inspect exam submissions, approve or adjust AI essay scores, publish official results, and export reports.",
    tabExamSubmissions: "Exam Attempts & Results",
    tabEssayAiReview: "Essay & AI Grading Queue",
    tabAssignments: "Assignment Submissions",
    studentLabel: "Student",
    examLabel: "Examination",
    statusLabel: "Status",
    scorePercentLabel: "Score (%)",
    earnedPointsLabel: "Earned Marks",
    publishedLabel: "Result Visibility",
    reviewAnswersButton: "Review Answers",
    publishResultButton: "Publish Result",
    unpublishResultButton: "Hide Result",
    resultPublishedToast: "Result visibility updated.",
    aiSuggestedPointsLabel: "AI Suggested Score",
    aiSuggestedFeedbackLabel: "AI Suggested Feedback",
    approveAiGradeButton: "Approve AI Suggestion",
    customPointsLabel: "Awarded Marks",
    teacherFeedbackLabel: "Official Teacher Feedback",
    saveEssayGradeButton: "Save Grade & Recalculate Result",
    essayGradedToast: "Student answer graded and exam total updated.",
    assignmentTitleLabel: "Assignment",
    submissionTextLabel: "Student Submission",
    gradePointsLabel: "Awarded Points",
    saveAssignmentGradeButton: "Save Assignment Grade",
    assignmentGradedToast: "Assignment submission graded.",
  },
  ratings: {
    title: "Course & Teacher Ratings",
    subtitle: "Review verified student ratings and written feedback across your assigned courses.",
    readOnlySecurityNotice:
      "Integrity Protection: Student ratings and reviews are strictly read-only and protected by database security policies.",
    averageCourseRating: "Average Course Rating",
    averageTeacherRating: "Average Teacher Rating",
    totalCourseReviews: "Course Reviews",
    totalTeacherReviews: "Teacher Reviews",
    tabCourseReviews: "Course Reviews",
    tabTeacherReviews: "Direct Teacher Reviews",
    tabRatingHistory: "Rating Distribution & History",
    courseLabel: "Course",
    studentLabel: "Student Reviewer",
    ratingStarsLabel: "Rating",
    reviewCommentLabel: "Written Review",
    submittedAtLabel: "Submitted Date",
  },
};

const ar: TeacherDictionary = {
  nav: {
    groupTeaching: "المناهج والفصول",
    groupAssessment: "الاختبارات والتصحيح",
    groupIntelligence: "الذكاء الاصطناعي والتحليلات",
    overview: "نظرة عامة",
    courses: "الدورات",
    exams: "منشئ الاختبارات الذكي",
    students: "الطلاب",
    meetings: "اجتماعات عبر الإنترنت",
    aiAssistant: "مساعد المعلم الذكي",
    messages: "الرسائل",
    analytics: "التحليلات",
    grading: "المهام",
    ratings: "تقييمات الدورات",
    notifications: "الإشعارات",
    profile: "الملف الشخصي",
  },
  common: {
    searchPlaceholder: "ابحث في السجلات...",
    allFilter: "الكل",
    create: "إنشاء",
    edit: "تعديل",
    delete: "حذف",
    save: "حفظ التغييرات",
    cancel: "إلغاء",
    confirm: "تأكيد",
    actions: "الإجراءات",
    published: "منشور",
    draft: "مسودة",
    archived: "مؤرشف",
    pendingApproval: "بانتظار الموافقة",
    easy: "سهل",
    medium: "متوسط",
    hard: "صعب",
    balanced: "مزيج متوازن",
    exportExcel: "تصدير CSV / Excel",
    exportPdf: "تصدير تقرير PDF",
    pageOf: "صفحة",
    previous: "السابق",
    next: "التالي",
    noRecordsTitle: "لا توجد سجلات",
    noRecordsDescription: "لا توجد سجلات مطابقة مخصصة لمساحة عملك التدريسية حتى الآن.",
  },
  overview: {
    title: "مركز قيادة المعلم",
    subtitle: "تابع دوراتك المخصصة، الطلاب المسجلين، الحصص القادمة، وطابور التصحيح.",
    assignedCourses: "الدورات المخصصة",
    enrolledStudents: "الطلاب المسجلون",
    upcomingClasses: "الحصص القادمة",
    upcomingExams: "الاختبارات القادمة",
    recentSubmissions: "التسليمات الأخيرة",
    averagePerformance: "متوسط أداء الطلاب",
    unreadNotifications: "إشعارات غير مقروءة",
    performanceChartTitle: "نظرة عامة على التسجيل وأداء الدورات",
    performanceChartDescription: "عدد الطلاب المسجلين ومتوسط درجات الاختبارات في دوراتك.",
    scheduleSectionTitle: "جدول الحصص القادمة",
    scheduleSectionDescription: "المواعيد الأسبوعية المخصصة لك.",
    examsSectionTitle: "الاختبارات القادمة والنشطة",
    examsSectionDescription: "مواعيد الاختبارات المجدولة لدوراتك.",
    submissionsSectionTitle: "أحدث تسليمات الاختبارات والواجبات",
    submissionsSectionDescription: "أحدث أعمال الطلاب بانتظار المراجعة أو التي تم تقييمها مؤخراً.",
    notificationsSectionTitle: "أحدث الإشعارات",
    notificationsSectionDescription: "تنبيهات المنصة والتحديثات الأكاديمية المرسلة لحسابك.",
  },
  courses: {
    title: "إدارة الدورات والمناهج",
    subtitle:
      "أنشئ الدورات، نظّم الفصول، ارفع الفيديوهات وملفات PDF والعروض التقديمية، وجدول نشر الدروس والاختبارات القصيرة.",
    tabCourses: "دوراتي",
    tabChaptersLessons: "الفصول والدروس والاختبارات القصيرة",
    tabEnrolledStudents: "الطلاب المسجلون",
    createCourse: "إنشاء دورة",
    editCourse: "تعديل الدورة",
    courseTitleLabel: "عنوان الدورة",
    courseCodeLabel: "رمز الدورة",
    courseSummaryLabel: "ملخص قصير",
    courseDescriptionLabel: "وصف تفصيلي",
    departmentLabel: "القسم",
    levelLabel: "المستوى التعليمي",
    languageLabel: "اللغة",
    statusLabel: "حالة الدورة",
    estimatedHoursLabel: "الساعات المقدرة",
    passingScoreLabel: "درجة النجاح (%)",
    completionRequirementsLabel: "متطلبات إتمام الدورة",
    thumbnailUploadLabel: "رفع الصورة المصغرة للدورة",
    uploadInProgress: "جارٍ رفع الملف إلى التخزين الآمن...",
    uploadSuccessToast: "تم رفع الملف بنجاح.",
    courseSavedToast: "تم حفظ الدورة بنجاح.",
    selectCoursePrompt: "اختر دورة لإدارة فصولها ودروسها وطلابها المسجلين",
    addChapter: "إضافة فصل",
    chapterTitleLabel: "عنوان الفصل",
    chapterSummaryLabel: "ملخص الفصل",
    chapterOrderLabel: "ترتيب العرض",
    chapterPublishedLabel: "نشر الفصل",
    chapterSavedToast: "تم حفظ الفصل.",
    chapterDeletedToast: "تم حذف الفصل.",
    addLesson: "إضافة درس",
    lessonTitleLabel: "عنوان الدرس",
    lessonTypeLabel: "نوع المحتوى",
    typeVideo: "محاضرة فيديو",
    typePdf: "مستند PDF",
    typePresentation: "عرض بوربوينت",
    typeArticle: "مقال تفاعلي",
    typeQuiz: "اختبار قصير بعد الدرس",
    lessonSummaryLabel: "ملخص الدرس",
    lessonBodyLabel: "ملاحظات الدرس / تعليمات الاختبار القصير",
    durationMinutesLabel: "المدة (دقائق)",
    uploadLessonMediaLabel: "رفع ملف الوسائط (فيديو / PDF / بوربوينت)",
    externalResourceUrlLabel: "رابط مصدر خارجي",
    scheduledPublishAtLabel: "جدولة تاريخ ووقت النشر",
    isPreviewLabel: "درس معاينة مجانية",
    isPublishedLabel: "نشر فوري",
    createAfterLessonQuizNote:
      "اختر 'اختبار قصير بعد الدرس' لإضافة تقييم استيعابي مباشرة بعد الدرس.",
    lessonSavedToast: "تم حفظ الدرس.",
    lessonDeletedToast: "تم حذف الدرس.",
    enrolledCountLabel: "الطلاب المسجلون",
    progressLabel: "نسبة الإنجاز",
    enrolledAtLabel: "تاريخ التسجيل",
  },
  exams: {
    title: "منشئ الاختبارات الذكي",
    subtitle:
      "صمّم اختبارات متعددة النماذج بأسئلة اختيار من متعدد وصح/خطأ ومقالية مع صور توضيحية وسحب عشوائي من بنك الأسئلة.",
    tabExams: "الاختبارات",
    tabBuilder: "إعداد الأسئلة",
    tabQuestionBank: "بنك الأسئلة التشاركي",
    createExam: "إنشاء اختبار",
    editExam: "تعديل الاختبار",
    examTitleLabel: "عنوان الاختبار",
    courseLabel: "الدورة المخصصة",
    chapterLabel: "نطاق الفصل (اختياري)",
    classLabel: "الشعبة / الفصل المخصص",
    assignedStudentsLabel: "طلاب محددون (اختياري)",
    instructionsLabel: "تعليمات الاختبار",
    durationMinutesLabel: "المدة (دقائق)",
    totalPointsLabel: "إجمالي الدرجات",
    passingScoreLabel: "نسبة النجاح (%)",
    maxAttemptsLabel: "عدد المحاولات المسموحة",
    attemptsTakenLabel: "المحاولات المنفذة",
    randomQuestionCountLabel: "عدد الأسئلة العشوائية (0 = الكل)",
    versionCountLabel: "عدد نماذج الاختبار (A, B, C...)",
    availableFromLabel: "تاريخ ووقت البدء",
    availableUntilLabel: "تاريخ ووقت الانتهاء",
    shuffleQuestionsLabel: "خلط ترتيب الأسئلة",
    shuffleOptionsLabel: "خلط ترتيب الخيارات",
    strictProctoringLabel: "مراقبة صارمة لمنع الغش",
    showResultsImmediatelyLabel: "إظهار النتيجة فور التسليم",
    statusLabel: "حالة الاختبار",
    examSavedToast: "تم حفظ الاختبار.",
    selectExamPrompt: "اختر اختباراً لإدارة أسئلته",
    addQuestion: "إضافة سؤال",
    questionTypeLabel: "نوع السؤال",
    typeSingleChoice: "اختيار من متعدد (إجابة واحدة)",
    typeMultipleChoice: "اختيار من متعدد (عدة إجابات)",
    typeTrueFalse: "صح / خطأ",
    typeEssay: "سؤال مقالي",
    typeShortAnswer: "إجابة كتابية قصيرة",
    difficultyLabel: "مستوى الصعوبة",
    pointsLabel: "درجة السؤال",
    promptLabel: "نص السؤال",
    explanationLabel: "شرح الإجابة النموذجية / معايير التصحيح",
    mediaUrlLabel: "رابط صورة أو رسم توضيحي",
    uploadDiagramLabel: "رفع صورة أو رسم توضيحي",
    saveToQuestionBankLabel: "حفظ في بنك الأسئلة لإعادة الاستخدام",
    optionsHeading: "خيارات الإجابة",
    addOptionButton: "إضافة خيار",
    correctOptionLabel: "صحيحة",
    questionSavedToast: "تم حفظ السؤال.",
    questionDeletedToast: "تم حذف السؤال.",
    importToSelectedExamButton: "نسخ إلى الاختبار المحدد",
    importedFromBankToast: "تم نسخ السؤال إلى الاختبار المحدد.",
  },
  students: {
    title: "إدارة الطلاب المخصصين",
    subtitle:
      "راقب التقدم، اكتشف الطلاب المتأخرين، سجّل الحضور، وأرسل ملاحظات شخصية أو إعلانات عامة.",
    tabRoster: "قائمة الطلاب المخصصين",
    tabFallingBehind: "تنبيهات الطلاب المتأخرين",
    tabAttendance: "متابعة الحضور والغياب",
    tabFeedbackAnnouncements: "الملاحظات والإعلانات",
    studentNameLabel: "الطالب",
    enrolledCoursesLabel: "الدورات المسجلة",
    averageProgressLabel: "تقدم الدورة",
    examAverageLabel: "متوسط الاختبارات",
    attendanceRateLabel: "نسبة الحضور",
    studyTimeLabel: "وقت الدراسة",
    fallingBehindBadge: "يحتاج متابعة",
    onTrackBadge: "منتظم",
    openProfileButton: "ملف الطالب",
    profileDialogTitle: "ملف تعلم الطالب ونشاطه",
    recentActivityTitle: "أحدث جلسات الدراسة والدروس",
    recordAttendanceTitle: "تسجيل جلسة حضور الفصل",
    recordAttendanceDescription: "سجّل حالة الحضور لجميع الطلاب المسجلين في الدورة المحددة.",
    sessionTitleLabel: "موضوع الجلسة",
    sessionDateLabel: "تاريخ الجلسة",
    statusPresent: "حاضر",
    statusAbsent: "غائب",
    statusLate: "متأخر",
    statusExcused: "بعذر",
    saveAttendanceButton: "حفظ كشف الحضور",
    attendanceSavedToast: "تم تسجيل جلسة الحضور.",
    sendFeedbackTitle: "الملاحظات الشخصية وإعلانات الدورة",
    sendFeedbackDescription: "أرسل توجيهاً أكاديمياً لطالب محدد أو إعلاناً لجميع طلاب الدورة.",
    recipientModeLabel: "وضع الإرسال",
    modePersonalFeedback: "ملاحظة شخصية لطالب",
    modeCourseAnnouncement: "إعلان عام للدورة",
    targetStudentLabel: "اختر الطالب المخصص",
    targetCourseLabel: "اختر الدورة المخصصة",
    subjectLabel: "عنوان الرسالة",
    messageBodyLabel: "نص الملاحظة أو الإعلان",
    sendDispatchButton: "إرسال الرسالة",
    feedbackSentToast: "تم إرسال الرسالة إلى إشعارات الطلاب.",
  },
  aiAssistant: {
    title: "مساحة عمل مساعد المعلم الذكي",
    subtitle:
      "واجهة ذكية متكاملة لتوليد الاختبارات، استخراج أسئلة من PDF والدروس، خطط التدريس، وتشخيص نقاط الضعف.",
    part9NoticeBadge: "جاهز لمحرك الذكاء الاصطناعي (الجزء 9)",
    part9NoticeDescription:
      "واجهة تفاعلية مرتبطة ببيانات دوراتك واختباراتك الفعلية، ومجهزة للربط المباشر مع نماذج الذكاء الاصطناعي في الجزء 9.",
    tabExamGenerator: "توليد الاختبارات بالذكاء الاصطناعي",
    tabPdfLessonQuestions: "استخراج أسئلة من PDF والدروس",
    tabTeachingPlans: "خطط التدريس واقتراحات الواجبات",
    tabPerformanceWeakness: "ملخصات الأداء وتحليل نقاط الضعف",
    selectCourseLabel: "الدورة المستهدفة",
    selectChapterLessonLabel: "الفصل / الدرس المستهدف",
    questionCountLabel: "عدد الأسئلة المقترحة",
    difficultyMixLabel: "توزيع مستويات الصعوبة",
    uploadPdfSourceLabel: "اختر ملف PDF أو العرض التقديمي للدرس",
    topicPromptLabel: "التركيز التربوي وأهداف التعلم",
    prepareBlueprintButton: "توليد المخطط التربوي المهيكل",
    blueprintReadyTitle: "المخطط التربوي الذكي",
    examSummaryTitle: "ملخص أداء اختبارات الدورة",
    weaknessAnalysisTitle: "تشخيص نقاط الضعف والفجوات المعرفية",
    assignmentSuggestionsTitle: "اقتراحات الواجبات العلاجية",
    learningRecommendationsTitle: "توصيات مصادر التعلم الإضافية",
  },
  grading: {
    title: "التصحيح ومراجعة المقالات الذكية والنتائج",
    subtitle:
      "راجع إجابات الطلاب، اعتمد أو عدّل درجات الذكاء الاصطناعي للأسئلة المقالية، انشر النتائج، وصدّر التقارير.",
    tabExamSubmissions: "محاولات الاختبارات والنتائج",
    tabEssayAiReview: "طابور الأسئلة المقالية وتقييم الذكاء الاصطناعي",
    tabAssignments: "تسليمات الواجبات",
    studentLabel: "الطالب",
    examLabel: "الاختبار",
    statusLabel: "الحالة",
    scorePercentLabel: "النتيجة (%)",
    earnedPointsLabel: "الدرجات المكتسبة",
    publishedLabel: "حالة النشر",
    reviewAnswersButton: "مراجعة الإجابات",
    publishResultButton: "نشر النتيجة",
    unpublishResultButton: "إخفاء النتيجة",
    resultPublishedToast: "تم تحديث حالة نشر النتيجة.",
    aiSuggestedPointsLabel: "الدرجة المقترحة من الذكاء الاصطناعي",
    aiSuggestedFeedbackLabel: "ملاحظات الذكاء الاصطناعي المقترحة",
    approveAiGradeButton: "اعتماد تقييم الذكاء الاصطناعي",
    customPointsLabel: "الدرجة الممنوحة",
    teacherFeedbackLabel: "ملاحظات المعلم الرسمية",
    saveEssayGradeButton: "حفظ الدرجة وإعادة حساب النتيجة",
    essayGradedToast: "تم تصحيح الإجابة وتحديث نتيجة الاختبار.",
    assignmentTitleLabel: "الواجب",
    submissionTextLabel: "إجابة الطالب",
    gradePointsLabel: "الدرجة الممنوحة",
    saveAssignmentGradeButton: "حفظ درجة الواجب",
    assignmentGradedToast: "تم رصد درجة الواجب بنجاح.",
  },
  ratings: {
    title: "تقييمات الدورات والمعلم",
    subtitle: "اطّلع على تقييمات الطلاب الموثقة ومراجعاتهم المكتوبة لدوراتك.",
    readOnlySecurityNotice:
      "حماية النزاهة: تقييمات ومراجعات الطلاب للقراءة فقط ولا يمكن للمعلم تعديلها أو حذفها.",
    averageCourseRating: "متوسط تقييم الدورات",
    averageTeacherRating: "متوسط تقييم المعلم",
    totalCourseReviews: "مراجعات الدورات",
    totalTeacherReviews: "مراجعات المعلم",
    tabCourseReviews: "مراجعات الدورات",
    tabTeacherReviews: "تقييمات المعلم المباشرة",
    tabRatingHistory: "توزيع وسجل التقييمات",
    courseLabel: "الدورة",
    studentLabel: "الطالب المقيّم",
    ratingStarsLabel: "التقييم",
    reviewCommentLabel: "المراجعة المكتوبة",
    submittedAtLabel: "تاريخ التقييم",
  },
};

const de: TeacherDictionary = {
  nav: {
    groupTeaching: "Lehrplan & Kurse",
    groupAssessment: "Prüfungen & Bewertung",
    groupIntelligence: "KI & Erkenntnisse",
    overview: "Übersicht",
    courses: "Kurse",
    exams: "Intelligenter Prüfungsbauer",
    students: "Schüler",
    meetings: "Online-Meetings",
    aiAssistant: "KI-Lehrerassistent",
    messages: "Nachrichten",
    analytics: "Analysen",
    grading: "Aufgaben",
    ratings: "Kursbewertungen",
    notifications: "Benachrichtigungen",
    profile: "Profil",
  },
  common: {
    searchPlaceholder: "Einträge durchsuchen…",
    allFilter: "Alle",
    create: "Erstellen",
    edit: "Bearbeiten",
    delete: "Löschen",
    save: "Änderungen speichern",
    cancel: "Abbrechen",
    confirm: "Bestätigen",
    actions: "Aktionen",
    published: "Veröffentlicht",
    draft: "Entwurf",
    archived: "Archiviert",
    pendingApproval: "Ausstehende Genehmigung",
    easy: "Leicht",
    medium: "Mittel",
    hard: "Schwer",
    balanced: "Ausgewogener Mix",
    exportExcel: "Excel exportieren (CSV)",
    exportPdf: "PDF-Bericht exportieren",
    pageOf: "Seite",
    previous: "Zurück",
    next: "Weiter",
    noRecordsTitle: "Keine Einträge gefunden",
    noRecordsDescription:
      "Es sind noch keine passenden Einträge Ihrem Lehrarbeitsbereich zugewiesen.",
  },
  overview: {
    title: "Lehrer-Kommandozentrale",
    subtitle:
      "Überwachen Sie Ihre zugewiesenen Kurse, eingeschriebenen Studierenden, Termine und Abgaben.",
    assignedCourses: "Zugewiesene Kurse",
    enrolledStudents: "Eingeschriebene Studierende",
    upcomingClasses: "Kommende Klassen",
    upcomingExams: "Kommende Prüfungen",
    recentSubmissions: "Kürzliche Abgaben",
    averagePerformance: "Ø Studierendenpunktzahl",
    unreadNotifications: "Ungelesene Benachrichtigungen",
    performanceChartTitle: "Kurseinschreibung & Leistungsübersicht",
    performanceChartDescription:
      "Eingeschriebene Studierende und durchschnittliche Prüfungsnote über Ihre zugewiesenen Kurse.",
    scheduleSectionTitle: "Kommender Klassenstundenplan",
    scheduleSectionDescription: "Wöchentliche Stundenplanslots, die Ihnen zugewiesen sind.",
    examsSectionTitle: "Kommende & Aktive Prüfungen",
    examsSectionDescription: "Geplante Prüfungsfenster für Ihre Kurse.",
    submissionsSectionTitle: "Kürzliche Prüfungs- & Aufgabenabgaben",
    submissionsSectionDescription:
      "Neueste Studentenarbeiten, die auf Überprüfung warten oder kürzlich bewertet wurden.",
    notificationsSectionTitle: "Kürzliche Benachrichtigungen",
    notificationsSectionDescription:
      "Plattformwarnungen und akademische Updates, die an Ihr Konto gesendet wurden.",
  },
  courses: {
    title: "Kurs- & Lehrplanverwaltung",
    subtitle:
      "Kurse erstellen, Kapitel organisieren, Videos/PDFs/PowerPoints hochladen, Lektionen planen und Quizze setzen.",
    tabCourses: "Meine Kurse",
    tabChaptersLessons: "Kapitel, Lektionen & Quizze",
    tabEnrolledStudents: "Eingeschriebene Studierende",
    createCourse: "Kurs erstellen",
    editCourse: "Kurs bearbeiten",
    courseTitleLabel: "Kurstitel",
    courseCodeLabel: "Kurscode",
    courseSummaryLabel: "Kurze Zusammenfassung",
    courseDescriptionLabel: "Detaillierte Beschreibung",
    departmentLabel: "Fachbereich",
    levelLabel: "Bildungsniveau",
    languageLabel: "Sprache",
    statusLabel: "Kursstatus",
    estimatedHoursLabel: "Geschätzte Stunden",
    passingScoreLabel: "Bestehenspunktzahl (%)",
    completionRequirementsLabel: "Kursabschlussanforderungen",
    thumbnailUploadLabel: "Kurs-Thumbnail hochladen",
    uploadInProgress: "Datei wird in sicheren Speicher hochgeladen…",
    uploadSuccessToast: "Datei in Supabase Storage hochgeladen.",
    courseSavedToast: "Kurs erfolgreich gespeichert.",
    selectCoursePrompt:
      "Einen Kurs auswählen, um dessen Kapitel, Lektionen und eingeschriebenen Studierenden zu verwalten",
    addChapter: "Kapitel hinzufügen",
    chapterTitleLabel: "Kapitel-Titel",
    chapterSummaryLabel: "Kapitelzusammenfassung",
    chapterOrderLabel: "Reihenfolge",
    chapterPublishedLabel: "Kapitel veröffentlichen",
    chapterSavedToast: "Kapitel gespeichert.",
    chapterDeletedToast: "Kapitel gelöscht.",
    addLesson: "Lektion hinzufügen",
    lessonTitleLabel: "Lektionstitel",
    lessonTypeLabel: "Inhaltstyp",
    typeVideo: "Video-Vorlesung",
    typePdf: "PDF-Dokument",
    typePresentation: "PowerPoint-Präsentation",
    typeArticle: "Interaktiver Artikel",
    typeQuiz: "Post-Lektions-Quiz",
    lessonSummaryLabel: "Lektionszusammenfassung",
    lessonBodyLabel: "Lektionsnotizen / Quiz-Anweisungen (Markdown)",
    durationMinutesLabel: "Dauer (Minuten)",
    uploadLessonMediaLabel: "Mediendatei hochladen (Video / PDF / PPTX)",
    externalResourceUrlLabel: "URL externer Ressource",
    scheduledPublishAtLabel: "Veröffentlichungsdatum & Uhrzeit planen",
    isPreviewLabel: "Kostenlose Vorschau-Lektion",
    isPublishedLabel: "Sofort veröffentlichen",
    createAfterLessonQuizNote:
      "Wählen Sie 'Post-Lektions-Quiz', um einen Verständnischeck direkt nach einer Lektion zu platzieren.",
    lessonSavedToast: "Lektion gespeichert.",
    lessonDeletedToast: "Lektion gelöscht.",
    enrolledCountLabel: "Eingeschriebene Studierende",
    progressLabel: "Abschlussfortschritt",
    enrolledAtLabel: "Einschreibungsdatum",
  },
  exams: {
    title: "Intelligenter Prüfungsbauer",
    subtitle:
      "Mehrversionige Prüfungen mit MCQ, Wahr/Falsch und Essay-Artikeln, Diagrammen und zufälliger Bankauswahl verfassen.",
    tabExams: "Prüfungen",
    tabBuilder: "Fragenverfassung",
    tabQuestionBank: "Wiederverwendbare Fragenbank",
    createExam: "Prüfung erstellen",
    editExam: "Prüfung bearbeiten",
    examTitleLabel: "Prüfungstitel",
    courseLabel: "Zugewiesener Kurs",
    chapterLabel: "Optionales Kapitel-Scope",
    classLabel: "Zugewiesene Klassenkohorte",
    assignedStudentsLabel: "Spezifische zugewiesene Studierende (optional)",
    instructionsLabel: "Prüfungsanweisungen",
    durationMinutesLabel: "Dauer (Minuten)",
    totalPointsLabel: "Gesamtpunkte",
    passingScoreLabel: "Bestehensprozentsatz (%)",
    maxAttemptsLabel: "Erlaubte Versuche",
    attemptsTakenLabel: "Durchgeführte Versuche",
    randomQuestionCountLabel: "Zufällige Fragenanzahl (0 = Alle)",
    versionCountLabel: "Prüfungsversionen (A, B, C…)",
    availableFromLabel: "Startdatum & Uhrzeit",
    availableUntilLabel: "Enddatum & Uhrzeit",
    shuffleQuestionsLabel: "Fragen mischen",
    shuffleOptionsLabel: "Optionen mischen",
    strictProctoringLabel: "Strenge Anti-Cheat-Überwachung",
    showResultsImmediatelyLabel: "Sofortige automatische Notenoffenlegung",
    statusLabel: "Prüfungsstatus",
    examSavedToast: "Prüfung gespeichert.",
    selectExamPrompt: "Eine Prüfung auswählen, um Fragen zu verwalten",
    addQuestion: "Frage hinzufügen",
    questionTypeLabel: "Frageformat",
    typeSingleChoice: "Multiple Choice (Einzelne Richtige)",
    typeMultipleChoice: "Multiple Choice (Mehrere Richtige)",
    typeTrueFalse: "Wahr / Falsch",
    typeEssay: "Essay / Langform-Antwort",
    typeShortAnswer: "Kurze schriftliche Antwort",
    difficultyLabel: "Schwierigkeitsgrad",
    pointsLabel: "Fragenpunkte",
    promptLabel: "Fragenstellung",
    explanationLabel: "Antwortschlüssel-Erklärung / Bewertungsrubrik",
    mediaUrlLabel: "Bild- oder Diagramm-URL",
    uploadDiagramLabel: "Bild / Diagramm hochladen",
    saveToQuestionBankLabel: "In wiederverwendbare Fragenbank aufnehmen",
    optionsHeading: "Antwortoptionen",
    addOptionButton: "Auswahloption hinzufügen",
    correctOptionLabel: "Richtig",
    questionSavedToast: "Frage gespeichert.",
    questionDeletedToast: "Frage entfernt.",
    importToSelectedExamButton: "In ausgewählte Prüfung klonen",
    importedFromBankToast: "Frage in die ausgewählte Prüfung geklont.",
  },
  students: {
    title: "Zugewiesene Studentenverwaltung",
    subtitle:
      "Fortschritt überwachen, gefährdete Lernende identifizieren und persönliches Feedback oder Ankündigungen senden.",
    tabRoster: "Zugewiesene Studenten",
    tabFallingBehind: "Warnungen bei Lernrückstand",
    tabAttendance: "Anwesenheitsverfolgung",
    tabFeedbackAnnouncements: "Feedback & Ankündigungen",
    studentNameLabel: "Student",
    enrolledCoursesLabel: "Zugewiesene Kurse",
    averageProgressLabel: "Kursfortschritt",
    examAverageLabel: "Prüfungsdurchschnitt",
    attendanceRateLabel: "Anwesenheitsrate",
    studyTimeLabel: "Studienzeit",
    fallingBehindBadge: "Benötigt Aufmerksamkeit",
    onTrackBadge: "Auf Kurs",
    openProfileButton: "Studentenprofil",
    profileDialogTitle: "Studenten-Lernprofil & Aktivität",
    recentActivityTitle: "Kürzliche Lektions- & Lernsitzungen",
    recordAttendanceTitle: "Klassenanwesenheitssitzung erfassen",
    recordAttendanceDescription:
      "Anwesenheitsstatus für alle in Ihrem ausgewählten Kurs eingeschriebenen Studenten erfassen.",
    sessionTitleLabel: "Sitzungsthema",
    sessionDateLabel: "Sitzungsdatum",
    statusPresent: "Anwesend",
    statusAbsent: "Abwesend",
    statusLate: "Verspätet",
    statusExcused: "Entschuldigt",
    saveAttendanceButton: "Anwesenheitsliste speichern",
    attendanceSavedToast: "Anwesenheitssitzung aufgezeichnet.",
    sendFeedbackTitle: "Persönliches Feedback & Kursankündigungen",
    sendFeedbackDescription:
      "Zielgerichtete akademische Anleitung an einen einzelnen Studenten liefern oder an einen gesamten Kurs senden.",
    recipientModeLabel: "Liefermodus",
    modePersonalFeedback: "Persönliches Studentenfeedback",
    modeCourseAnnouncement: "Kursweite Ankündigung",
    targetStudentLabel: "Zugewiesenen Studenten auswählen",
    targetCourseLabel: "Zugewiesenen Kurs auswählen",
    subjectLabel: "Betreffzeile",
    messageBodyLabel: "Feedback / Ankündigungsnachricht",
    sendDispatchButton: "Nachricht senden",
    feedbackSentToast: "Nachricht an Studenten-Benachrichtigungen zugestellt.",
  },
  aiAssistant: {
    title: "KI-Lehrerassistent Arbeitsbereich",
    subtitle:
      "Strukturierte Intelligenz-Arbeitsbank für Prüfungserstellung, PDF/Lektion-Fragensynthese, Lehrpläne und Schwächediagnostik.",
    part9NoticeBadge: "Part 9 KI-Engine Bereit",
    part9NoticeDescription:
      "Interaktiver Arbeitsbereich vorbereitet mit live Kurs- & Prüfungsdatenbindungen. Generativer LLM-Provider-Streaming verbindet in Teil 9.",
    tabExamGenerator: "KI-Prüfungs & Quiz-Generator",
    tabPdfLessonQuestions: "PDF & Lektion Fragen-Extraktion",
    tabTeachingPlans: "Lehrplan & Aufgaben-Vorschläge",
    tabPerformanceWeakness: "Performance & Schwächeanalyse",
    selectCourseLabel: "Zielkurs",
    selectChapterLessonLabel: "Zielkapitel / Lektion",
    questionCountLabel: "Anzahl der Fragen",
    difficultyMixLabel: "Schwierigkeitsverteilung",
    uploadPdfSourceLabel: "Lektions-PDF / Präsentationsquelle auswählen",
    topicPromptLabel: "Pädagogischer Fokus & Lernziele",
    prepareBlueprintButton: "Strukturierten Blaupausen synthetisieren",
    blueprintReadyTitle: "Strukturierter Pädagogischer Blaupause",
    examSummaryTitle: "Kursprüfungsleistungszusammenfassung",
    weaknessAnalysisTitle: "Kohortenschwäche & Thema-Lückediagnostik",
    assignmentSuggestionsTitle: "Empfohlene Nachhilfeaufgaben",
    learningRecommendationsTitle: "Zusätzliche Lernressourcen-Empfehlungen",
  },
  grading: {
    title: "Bewertung, KI-Essay-Review & Ergebnisse",
    subtitle:
      "Prüfungsabgaben prüfen, KI-Essay-Noten genehmigen oder anpassen, offizielle Ergebnisse veröffentlichen und Berichte exportieren.",
    tabExamSubmissions: "Prüfungsversuche & Ergebnisse",
    tabEssayAiReview: "Essay & KI-Bewertungswarteschlange",
    tabAssignments: "Aufgabenabgaben",
    studentLabel: "Student",
    examLabel: "Prüfung",
    statusLabel: "Status",
    scorePercentLabel: "Punktzahl (%)",
    earnedPointsLabel: "Erhaltene Punkte",
    publishedLabel: "Ergebnissichtbarkeit",
    reviewAnswersButton: "Antworten überprüfen",
    publishResultButton: "Ergebnis veröffentlichen",
    unpublishResultButton: "Ergebnis ausblenden",
    resultPublishedToast: "Ergebnissichtbarkeit aktualisiert.",
    aiSuggestedPointsLabel: "KI-Vorgeschlagene Punktzahl",
    aiSuggestedFeedbackLabel: "KI-Vorgeschlagenes Feedback",
    approveAiGradeButton: "KI-Vorschlag genehmigen",
    customPointsLabel: "Vergebene Punkte",
    teacherFeedbackLabel: "Offizielles Lehrerfeedback",
    saveEssayGradeButton: "Noten speichern & Gesamtergebnis neu berechnen",
    essayGradedToast: "Studentenantwort bewertet und Prüfungsgesamtwert aktualisiert.",
    assignmentTitleLabel: "Aufgabe",
    submissionTextLabel: "Studenteneinreichung",
    gradePointsLabel: "Vergebene Punkte",
    saveAssignmentGradeButton: "Aufgaben-Note speichern",
    assignmentGradedToast: "Aufgabe bewertet.",
  },
  ratings: {
    title: "Kurs- & Lehrerbewertungen",
    subtitle:
      "Verifizierte Studentenbewertungen und schriftliches Feedback über Ihre zugewiesenen Kurse überprüfen.",
    readOnlySecurityNotice:
      "Integritätsschutz: Studentenbewertungen und Rezensionen sind strikt schreibgeschützt und durch Datenbanksicherheitsrichtlinien geschützt.",
    averageCourseRating: "Durchschnittliche Kursbewertung",
    averageTeacherRating: "Durchschnittliche Lehrerbewertung",
    totalCourseReviews: "Kursrezensionen",
    totalTeacherReviews: "Lehrerrezensionen",
    tabCourseReviews: "Kursrezensionen",
    tabTeacherReviews: "Direkte Lehrerrezensionen",
    tabRatingHistory: "Bewertungsverteilung & Historie",
    courseLabel: "Kurs",
    studentLabel: "Student-Rezensent",
    ratingStarsLabel: "Bewertung",
    reviewCommentLabel: "Geschriebene Rezension",
    submittedAtLabel: "Einreichungsdatum",
  },
};

const it: TeacherDictionary = {
  nav: {
    groupTeaching: "Curriculum e Corsi",
    groupAssessment: "Esami e Valutazioni",
    groupIntelligence: "IA e Approfondimenti",
    overview: "Panoramica",
    courses: "Corsi",
    exams: "Generatore di Esami Smart",
    students: "Studenti",
    meetings: "Riunioni Online",
    aiAssistant: "Assistente IA Docente",
    messages: "Messaggi",
    analytics: "Analisi",
    grading: "Compiti",
    ratings: "Valutazioni Corsi",
    notifications: "Notifiche",
    profile: "Profilo",
  },
  common: {
    searchPlaceholder: "Cerca nei record...",
    allFilter: "Tutti",
    create: "Crea",
    edit: "Modifica",
    delete: "Elimina",
    save: "Salva Modifiche",
    cancel: "Annulla",
    confirm: "Conferma",
    actions: "Azioni",
    published: "Pubblicato",
    draft: "Bozza",
    archived: "Archiviato",
    pendingApproval: "In Attesa di Approvazione",
    easy: "Facile",
    medium: "Medio",
    hard: "Difficile",
    balanced: "Mix equilibrato",
    exportExcel: "Esporta CSV / Excel",
    exportPdf: "Esporta Rapporto PDF",
    pageOf: "Pagina",
    previous: "Precedente",
    next: "Successivo",
    noRecordsTitle: "Nessun record trovato",
    noRecordsDescription:
      "Non sono stati trovati record corrispondenti assegnati al tuo spazio di insegnamento ancora.",
  },
  overview: {
    title: "Centro di Controllo Docente",
    subtitle:
      "Monitora i corsi assegnati, gli studenti iscritti, le lezioni imminenti e le consegne da valutare.",
    assignedCourses: "Corsi Assegnati",
    enrolledStudents: "Studenti Iscritti",
    upcomingClasses: "Lezioni Imminenti",
    upcomingExams: "Esami Imminenti",
    recentSubmissions: "Consegne Recenti",
    averagePerformance: "Punteggio Medio Studenti",
    unreadNotifications: "Notifiche Non Lette",
    performanceChartTitle: "Panoramica Iscrizione e Prestazioni Corsi",
    performanceChartDescription: "Studenti iscritti e punteggio medio d'esame nei corsi assegnati.",
    scheduleSectionTitle: "Orario Lezioni Imminenti",
    scheduleSectionDescription: "Slot settimanali assegnati a te.",
    examsSectionTitle: "Esami Imminenti e Attivi",
    examsSectionDescription: "Finestre d'esame programmate per i tuoi corsi.",
    submissionsSectionTitle: "Consegne Recenti di Esami e Compiti",
    submissionsSectionDescription:
      "Ultimo lavoro studentesco in attesa di revisione o recentemente valutato.",
    notificationsSectionTitle: "Notifiche Recenti",
    notificationsSectionDescription:
      "Avvisi di piattaforma e aggiornamenti accademici inviati al tuo account.",
  },
  courses: {
    title: "Gestione Corsi e Curriculum",
    subtitle:
      "Crea corsi, organizza capitoli, carica video/PDF/PowerPoint, programma lezioni e imposta quiz.",
    tabCourses: "I Miei Corsi",
    tabChaptersLessons: "Capitoli, Lezioni e Quiz",
    tabEnrolledStudents: "Studenti Iscritti",
    createCourse: "Crea Corso",
    editCourse: "Modifica Corso",
    courseTitleLabel: "Titolo Corso",
    courseCodeLabel: "Codice Corso",
    courseSummaryLabel: "Breve Riassunto",
    courseDescriptionLabel: "Descrizione Dettagliata",
    departmentLabel: "Dipartimento",
    levelLabel: "Livello Educativo",
    languageLabel: "Lingua",
    statusLabel: "Stato Corso",
    estimatedHoursLabel: "Ore Stimate",
    passingScoreLabel: "Punteggio di Passaggio (%)",
    completionRequirementsLabel: "Requisiti di Completamento Corso",
    thumbnailUploadLabel: "Carica Immagine di Copertina Corso",
    uploadInProgress: "Caricamento file in archivio sicuro...",
    uploadSuccessToast: "File caricato in Supabase Storage.",
    courseSavedToast: "Corso salvato con successo.",
    selectCoursePrompt: "Seleziona un corso per gestirne capitoli, lezioni e studenti iscritti",
    addChapter: "Aggiungi Capitolo",
    chapterTitleLabel: "Titolo Capitolo",
    chapterSummaryLabel: "Riassunto Capitolo",
    chapterOrderLabel: "Ordine di Posizione",
    chapterPublishedLabel: "Pubblica Capitolo",
    chapterSavedToast: "Capitolo salvato.",
    chapterDeletedToast: "Capitolo eliminato.",
    addLesson: "Aggiungi Lezione",
    lessonTitleLabel: "Titolo Lezione",
    lessonTypeLabel: "Tipo di Contenuto",
    typeVideo: "Lezione Video",
    typePdf: "Documento PDF",
    typePresentation: "Presentazione PowerPoint",
    typeArticle: "Articolo Interattivo",
    typeQuiz: "Quiz Post-Lezione",
    lessonSummaryLabel: "Sommario Lezione",
    lessonBodyLabel: "Note Lezione / Istruzioni Quiz (Markdown)",
    durationMinutesLabel: "Durata (Minuti)",
    uploadLessonMediaLabel: "Carica File Multimediale (Video / PDF / PPTX)",
    externalResourceUrlLabel: "URL Risorsa Esterna",
    scheduledPublishAtLabel: "Programma Data e Ora di Pubblicazione",
    isPreviewLabel: "Lezione di Anteprima Gratuita",
    isPublishedLabel: "Pubblica Immediatamente",
    createAfterLessonQuizNote:
      "Seleziona 'Quiz Post-Lezione' per inserire un test di comprensione subito dopo una lezione.",
    lessonSavedToast: "Lezione salvata.",
    lessonDeletedToast: "Lezione eliminata.",
    enrolledCountLabel: "Studenti Iscritti",
    progressLabel: "Progresso di Completamento",
    enrolledAtLabel: "Data di Iscrizione",
  },
  exams: {
    title: "Generatore di Esami Smart",
    subtitle:
      "Redigi esami multi-versione con QCM, Vero/Falso e saggi, diagrammi e selezione casuale da banca domande.",
    tabExams: "Esami",
    tabBuilder: "Creazione Domande",
    tabQuestionBank: "Banca Domande Riutilizzabile",
    createExam: "Crea Esame",
    editExam: "Modifica Esame",
    examTitleLabel: "Titolo Esame",
    courseLabel: "Corso Assegnato",
    chapterLabel: "Capitolo Facoltativo",
    classLabel: "Classe Assegnata",
    assignedStudentsLabel: "Studenti Assegnati Specifici (Facoltativo)",
    instructionsLabel: "Istruzioni Esame",
    durationMinutesLabel: "Durata (Minuti)",
    totalPointsLabel: "Punteggio Totale",
    passingScoreLabel: "Percentuale di Passaggio (%)",
    maxAttemptsLabel: "Tentativi Consentiti",
    attemptsTakenLabel: "Tentativi effettuati",
    randomQuestionCountLabel: "Numero Domande Casuali (0 = Tutte)",
    versionCountLabel: "Versioni Esame (A, B, C...)",
    availableFromLabel: "Data e Ora Inizio",
    availableUntilLabel: "Data e Ora Fine",
    shuffleQuestionsLabel: "Mescola Domande",
    shuffleOptionsLabel: "Mescola Opzioni",
    strictProctoringLabel: "Proctoring Anticorruzione Rigoroso",
    showResultsImmediatelyLabel: "Divulgazione Risultati Automatica Istantanea",
    statusLabel: "Stato Esame",
    examSavedToast: "Esame salvato.",
    selectExamPrompt: "Seleziona un esame per gestire le domande",
    addQuestion: "Aggiungi Domanda",
    questionTypeLabel: "Formato Domanda",
    typeSingleChoice: "Scelta Singola (Una Corretta)",
    typeMultipleChoice: "Scelta Multipla (Più Corrette)",
    typeTrueFalse: "Vero / Falso",
    typeEssay: "Saggio / Risposta Lunga",
    typeShortAnswer: "Risposta scritta breve",
    difficultyLabel: "Livello di Difficoltà",
    pointsLabel: "Punti Domanda",
    promptLabel: "Testo Domanda",
    explanationLabel: "Spiegazione Chiave di Risposta / Rubrica di Valutazione",
    mediaUrlLabel: "URL Immagine o Diagramma",
    uploadDiagramLabel: "Carica Immagine / Diagramma",
    saveToQuestionBankLabel: "Includi nella Banca Domande Riutilizzabile",
    optionsHeading: "Opzioni di Risposta",
    addOptionButton: "Aggiungi Opzione Scelta",
    correctOptionLabel: "Corretta",
    questionSavedToast: "Domanda salvata.",
    questionDeletedToast: "Domanda rimossa.",
    importToSelectedExamButton: "Clona nell'Esame Selezionato",
    importedFromBankToast: "Domanda clonata nell'esame selezionato.",
  },
  students: {
    title: "Gestione Studenti Assegnati",
    subtitle:
      "Monitora il progresso, identifica studenti a rischio e invia feedback personali o annunci.",
    tabRoster: "Studenti Assegnati",
    tabFallingBehind: "Allerta Studenti in Difficoltà",
    tabAttendance: "Tracciamento Presenze",
    tabFeedbackAnnouncements: "Feedback e Annunci",
    studentNameLabel: "Studente",
    enrolledCoursesLabel: "Corsi Assegnati",
    averageProgressLabel: "Progresso Corso",
    examAverageLabel: "Media Esami",
    attendanceRateLabel: "Tasso di Presenza",
    studyTimeLabel: "Tempo di Studio",
    fallingBehindBadge: "Richiede Attenzione",
    onTrackBadge: "In Linea",
    openProfileButton: "Profilo Studente",
    profileDialogTitle: "Profilo di Apprendimento e Attività Studente",
    recentActivityTitle: "Sessioni di Lezione e Studio Recenti",
    recordAttendanceTitle: "Registra Sessione Presenza Classe",
    recordAttendanceDescription:
      "Registra lo stato di presenza per tutti gli studenti iscritti al corso selezionato.",
    sessionTitleLabel: "Argomento Sessione",
    sessionDateLabel: "Data Sessione",
    statusPresent: "Presente",
    statusAbsent: "Assente",
    statusLate: "In Ritardo",
    statusExcused: "Giustificato",
    saveAttendanceButton: "Salva Fogli Presenze",
    attendanceSavedToast: "Sessione di presenza registrata.",
    sendFeedbackTitle: "Feedback Personale e Annunci di Corso",
    sendFeedbackDescription:
      "Fornisci guida accademica mirata a uno studente individuale o trasmetti a un intero corso.",
    recipientModeLabel: "Modalità di Consegna",
    modePersonalFeedback: "Feedback Personale Studente",
    modeCourseAnnouncement: "Annuncio Corso Esteso",
    targetStudentLabel: "Seleziona Studente Assegnato",
    targetCourseLabel: "Seleziona Corso Assegnato",
    subjectLabel: "Oggetto",
    messageBodyLabel: "Messaggio Feedback / Annuncio",
    sendDispatchButton: "Invia Messaggio",
    feedbackSentToast: "Messaggio consegnato alle notifiche studentesche.",
  },
  aiAssistant: {
    title: "Spazio di Lavoro Assistente IA Docente",
    subtitle:
      "Piano di lavoro intelligente strutturato per generazione esami, sintesi domande PDF/lezioni, piani di insegnamento e diagnostica punti deboli.",
    part9NoticeBadge: "Motore IA Parte 9 Pronto",
    part9NoticeDescription:
      "Area di lavoro interattiva preparata con associazioni dati corso/esame live. Streaming generativo LLM si connette in Parte 9.",
    tabExamGenerator: "Generatore di Esami e Quiz IA",
    tabPdfLessonQuestions: "Estrazione Domande PDF e Lezioni",
    tabTeachingPlans: "Piani di Insegnamento e Suggerimenti Compiti",
    tabPerformanceWeakness: "Analisi Prestazioni e Punti Deboli",
    selectCourseLabel: "Corso di Destinazione",
    selectChapterLessonLabel: "Capitolo / Lezione di Destinazione",
    questionCountLabel: "Numero di Domande",
    difficultyMixLabel: "Distribuzione Difficoltà",
    uploadPdfSourceLabel: "Seleziona Fonte PDF / Presentazione Lezione",
    topicPromptLabel: "Focus Pedagogico e Obiettivi di Apprendimento",
    prepareBlueprintButton: "Sintetizza Blueprint Strutturato",
    blueprintReadyTitle: "Blueprint Pedagogico Strutturato",
    examSummaryTitle: "Riepilogo Prestazioni Esami Corso",
    weaknessAnalysisTitle: "Diagnostica Punti Deboli e Lacune Argomenti Cohort",
    assignmentSuggestionsTitle: "Compiti di Recupero Raccomandati",
    learningRecommendationsTitle: "Raccomandazioni Risorse di Apprendimento Aggiuntive",
  },
  grading: {
    title: "Valutazione, Revisione Saggio IA e Risultati",
    subtitle:
      "Ispeziona consegne esami, approva o modifica punteggi saggi IA, pubblica risultati ufficiali ed esporta report.",
    tabExamSubmissions: "Tentativi Esami e Risultati",
    tabEssayAiReview: "Coda Valutazione Saggi e IA",
    tabAssignments: "Consegne Compiti",
    studentLabel: "Studente",
    examLabel: "Esame",
    statusLabel: "Stato",
    scorePercentLabel: "Punteggio (%)",
    earnedPointsLabel: "Punti Guadagnati",
    publishedLabel: "Visibilità Risultato",
    reviewAnswersButton: "Rivedi Risposte",
    publishResultButton: "Pubblica Risultato",
    unpublishResultButton: "Nascondi Risultato",
    resultPublishedToast: "Visibilità risultato aggiornata.",
    aiSuggestedPointsLabel: "Punteggio Suggerito IA",
    aiSuggestedFeedbackLabel: "Feedback Suggerito IA",
    approveAiGradeButton: "Approva Suggerimento IA",
    customPointsLabel: "Punti Assegnati",
    teacherFeedbackLabel: "Feedback Ufficiale Docente",
    saveEssayGradeButton: "Salva Voto e Ricalcola Risultato",
    essayGradedToast: "Risposta studente valutata e totale esame aggiornato.",
    assignmentTitleLabel: "Compito",
    submissionTextLabel: "Consegna Studente",
    gradePointsLabel: "Punti Assegnati",
    saveAssignmentGradeButton: "Salva Voto Compito",
    assignmentGradedToast: "Consegna compito valutata.",
  },
  ratings: {
    title: "Valutazioni Corsi e Docenti",
    subtitle:
      "Recupera valutazioni degli studenti verificate e feedback scritto nei corsi assegnati.",
    readOnlySecurityNotice:
      "Protezione Integrità: Valutazioni e recensioni studenti sono strettamente in sola lettura e protette da criteri di sicurezza database.",
    averageCourseRating: "Valutazione Media Corso",
    averageTeacherRating: "Valutazione Media Docente",
    totalCourseReviews: "Recensioni Corso",
    totalTeacherReviews: "Recensioni Docente",
    tabCourseReviews: "Recensioni Corso",
    tabTeacherReviews: "Recensioni Docente Dirette",
    tabRatingHistory: "Distribuzione e Storia Valutazioni",
    courseLabel: "Corso",
    studentLabel: "Recensore Studente",
    ratingStarsLabel: "Valutazione",
    reviewCommentLabel: "Recensione Scritta",
    submittedAtLabel: "Data Invio",
  },
};

const fr: TeacherDictionary = {
  nav: {
    groupTeaching: "Programme & Cours",
    groupAssessment: "Examens & Notation",
    groupIntelligence: "IA & Analyses",
    overview: "Aperçu",
    courses: "Cours",
    exams: "Générateur d'Examens Intelligent",
    students: "Étudiants",
    meetings: "Réunions en Ligne",
    aiAssistant: "Assistant IA Enseignant",
    messages: "Messages",
    analytics: "Analyses",
    grading: "Devoirs",
    ratings: "Évaluations des Cours",
    notifications: "Notifications",
    profile: "Profil",
  },
  common: {
    searchPlaceholder: "Rechercher des entrées...",
    allFilter: "Tous",
    create: "Créer",
    edit: "Modifier",
    delete: "Supprimer",
    save: "Enregistrer les modifications",
    cancel: "Annuler",
    confirm: "Confirmer",
    actions: "Actions",
    published: "Publié",
    draft: "Brouillon",
    archived: "Archivé",
    pendingApproval: "En attente d'approbation",
    easy: "Facile",
    medium: "Moyen",
    hard: "Difficile",
    balanced: "Mélange équilibré",
    exportExcel: "Exporter CSV / Excel",
    exportPdf: "Exporter Rapport PDF",
    pageOf: "Page",
    previous: "Précédent",
    next: "Suivant",
    noRecordsTitle: "Aucun enregistrement trouvé",
    noRecordsDescription:
      "Aucun enregistrement correspondant affecté à votre espace d'enseignement pour le moment.",
  },
  overview: {
    title: "Centre de Pilotage Enseignant",
    subtitle:
      "Suivez vos cours attribués, les étudiants inscrits, les séances à venir et les copies à corriger.",
    assignedCourses: "Cours Attribués",
    enrolledStudents: "Étudiants Inscrits",
    upcomingClasses: "Séances à Venir",
    upcomingExams: "Examens à Venir",
    recentSubmissions: "Soumissions Récentes",
    averagePerformance: "Score Moyen Étudiants",
    unreadNotifications: "Notifications Non Lues",
    performanceChartTitle: "Vue d'ensemble Inscription et Performance Cours",
    performanceChartDescription:
      "Étudiants inscrits et score moyen d'examen dans vos cours attribués.",
    scheduleSectionTitle: "Emploi du Temps des Séances à Venir",
    scheduleSectionDescription: "Créneaux horaires hebdomadaires vous étant attribués.",
    examsSectionTitle: "Examens à Venir et Actifs",
    examsSectionDescription: "Fenêtres d'examen programmées pour vos cours.",
    submissionsSectionTitle: "Soumissions Récentes d'Examens et Devoirs",
    submissionsSectionDescription:
      "Derniers travaux étudiants en attente de révision ou récemment corrigés.",
    notificationsSectionTitle: "Notifications Récentes",
    notificationsSectionDescription:
      "Alertes de plateforme et mises à jour académiques envoyées à votre compte.",
  },
  courses: {
    title: "Gestion des Cours et du Programme",
    subtitle:
      "Créez des cours, organisez les chapitres, chargez vidéos/PDFs/PowerPoints, planifiez les leçons et configurez les quiz.",
    tabCourses: "Mes Cours",
    tabChaptersLessons: "Chapitres, Leçons et Quiz",
    tabEnrolledStudents: "Étudiants Inscrits",
    createCourse: "Créer un Cours",
    editCourse: "Modifier un Cours",
    courseTitleLabel: "Titre du Cours",
    courseCodeLabel: "Code du Cours",
    courseSummaryLabel: "Résumé Court",
    courseDescriptionLabel: "Description Détaillée",
    departmentLabel: "Département",
    levelLabel: "Niveau Éducatif",
    languageLabel: "Langue",
    statusLabel: "Statut du Cours",
    estimatedHoursLabel: "Heures Estimées",
    passingScoreLabel: "Score de Réussite (%)",
    completionRequirementsLabel: "Exigences de Complétion du Cours",
    thumbnailUploadLabel: "Charger la Vignette du Cours",
    uploadInProgress: "Chargement du fichier vers un stockage sécurisé...",
    uploadSuccessToast: "Fichier chargé dans Supabase Storage.",
    courseSavedToast: "Cours enregistré avec succès.",
    selectCoursePrompt:
      "Sélectionnez un cours pour gérer ses chapitres, leçons et étudiants inscrits",
    addChapter: "Ajouter un Chapitre",
    chapterTitleLabel: "Titre du Chapitre",
    chapterSummaryLabel: "Résumé du Chapitre",
    chapterOrderLabel: "Ordre de Position",
    chapterPublishedLabel: "Publier le Chapitre",
    chapterSavedToast: "Chapitre enregistré.",
    chapterDeletedToast: "Chapitre supprimé.",
    addLesson: "Ajouter une Leçon",
    lessonTitleLabel: "Titre de la Leçon",
    lessonTypeLabel: "Type de Contenu",
    typeVideo: "Cours Vidéo",
    typePdf: "Document PDF",
    typePresentation: "Présentation PowerPoint",
    typeArticle: "Article Interactif",
    typeQuiz: "Quiz Post-Leçon",
    lessonSummaryLabel: "Résumé de la Leçon",
    lessonBodyLabel: "Notes de Leçon / Instructions Quiz (Markdown)",
    durationMinutesLabel: "Durée (Minutes)",
    uploadLessonMediaLabel: "Charger Fichier Multimédia (Vidéo / PDF / PPTX)",
    externalResourceUrlLabel: "URL Ressource Externe",
    scheduledPublishAtLabel: "Programmer Date et Heure de Publication",
    isPreviewLabel: "Leçon d'Aperçu Gratuite",
    isPublishedLabel: "Publier Immédiatement",
    createAfterLessonQuizNote:
      "Sélectionnez 'Quiz Post-Leçon' pour placer un contrôle de compréhension juste après une leçon.",
    lessonSavedToast: "Leçon enregistrée.",
    lessonDeletedToast: "Leçon supprimée.",
    enrolledCountLabel: "Étudiants Inscrits",
    progressLabel: "Progression de Complétion",
    enrolledAtLabel: "Date d'Inscription",
  },
  exams: {
    title: "Générateur d'Examens Intelligent",
    subtitle:
      "Rédigez des examens multi-versions avec QCM, Vrai/Faux et dissertations, diagrammes et sélection aléatoire depuis la banque de questions.",
    tabExams: "Examens",
    tabBuilder: "Rédaction de Questions",
    tabQuestionBank: "Banque de Questions Réutilisable",
    createExam: "Créer un Examen",
    editExam: "Modifier un Examen",
    examTitleLabel: "Titre de l'Examen",
    courseLabel: "Cours Attribué",
    chapterLabel: "Chapitre Facultatif",
    classLabel: "Classe Attribuée",
    assignedStudentsLabel: "Étudiants Attribués Spécifiques (Facultatif)",
    instructionsLabel: "Instructions d'Examen",
    durationMinutesLabel: "Durée (Minutes)",
    totalPointsLabel: "Points Totaux",
    passingScoreLabel: "Pourcentage de Réussite (%)",
    maxAttemptsLabel: "Tentatives Autorisées",
    attemptsTakenLabel: "Tentatives effectuées",
    randomQuestionCountLabel: "Nombre de Questions Aléatoires (0 = Toutes)",
    versionCountLabel: "Versions d'Examen (A, B, C...)",
    availableFromLabel: "Date et Heure de Début",
    availableUntilLabel: "Date et Heure de Fin",
    shuffleQuestionsLabel: "Mélanger les Questions",
    shuffleOptionsLabel: "Mélanger les Options",
    strictProctoringLabel: "Surveillance Antitriche Rigoureuse",
    showResultsImmediatelyLabel: "Divulgation Instantanée des Résultats Auto-évalués",
    statusLabel: "Statut de l'Examen",
    examSavedToast: "Examen enregistré.",
    selectExamPrompt: "Sélectionnez un examen pour gérer les questions",
    addQuestion: "Ajouter une Question",
    questionTypeLabel: "Format de Question",
    typeSingleChoice: "Choix Unique (Une Bonne Réponse)",
    typeMultipleChoice: "Choix Multi (Plusieurs Bonnes Réponses)",
    typeTrueFalse: "Vrai / Faux",
    typeEssay: "Dissertation / Réponse Longue",
    typeShortAnswer: "Réponse écrite courte",
    difficultyLabel: "Niveau de Difficulté",
    pointsLabel: "Points de la Question",
    promptLabel: "Énoncé de Question",
    explanationLabel: "Explication de la Clé de Réponse / Grille d'Évaluation",
    mediaUrlLabel: "URL Image ou Diagramme",
    uploadDiagramLabel: "Charger Image / Diagramme",
    saveToQuestionBankLabel: "Inclure dans la Banque de Questions Réutilisable",
    optionsHeading: "Options de Réponse",
    addOptionButton: "Ajouter une Option de Choix",
    correctOptionLabel: "Correcte",
    questionSavedToast: "Question enregistrée.",
    questionDeletedToast: "Question supprimée.",
    importToSelectedExamButton: "Cloner dans l'Examen Sélectionné",
    importedFromBankToast: "Question clonée dans l'examen sélectionné.",
  },
  students: {
    title: "Gestion des Étudiants Attribués",
    subtitle:
      "Suivez les progrès, identifiez les étudiants à risque et envoyez des feedbacks personnels ou des annonces.",
    tabRoster: "Étudiants Attribués",
    tabFallingBehind: "Alertes Étudiants en Difficulté",
    tabAttendance: "Suivi des Présences",
    tabFeedbackAnnouncements: "Feedbacks et Annonces",
    studentNameLabel: "Étudiant",
    enrolledCoursesLabel: "Cours Attribués",
    averageProgressLabel: "Progression du Cours",
    examAverageLabel: "Moyenne des Examens",
    attendanceRateLabel: "Taux de Présence",
    studyTimeLabel: "Temps d'Étude",
    fallingBehindBadge: "Nécessite de l'Attention",
    onTrackBadge: "Sur la Bonne Voie",
    openProfileButton: "Profil Étudiant",
    profileDialogTitle: "Profil d'Apprentissage et Activité Étudiant",
    recentActivityTitle: "Sessions de Leçon et d'Étude Récentes",
    recordAttendanceTitle: "Enregistrer une Session de Présence de Classe",
    recordAttendanceDescription:
      "Enregistrez le statut de présence de tous les étudiants inscrits au cours sélectionné.",
    sessionTitleLabel: "Sujet de Session",
    sessionDateLabel: "Date de Session",
    statusPresent: "Présent",
    statusAbsent: "Absent",
    statusLate: "En Retard",
    statusExcused: "Excusé",
    saveAttendanceButton: "Enregistrer la Feuille de Présence",
    attendanceSavedToast: "Session de présence enregistrée.",
    sendFeedbackTitle: "Feedback Personnel et Annonces de Cours",
    sendFeedbackDescription:
      "Fournissez un accompagnement académique ciblé à un étudiant individuel ou diffusez à un cours entier.",
    recipientModeLabel: "Mode de Livraison",
    modePersonalFeedback: "Feedback Personnel Étudiant",
    modeCourseAnnouncement: "Annonces de Cours Générales",
    targetStudentLabel: "Sélectionner l'Étudiant Attribué",
    targetCourseLabel: "Sélectionner le Cours Attribué",
    subjectLabel: "Sujet",
    messageBodyLabel: "Message Feedback / Annonce",
    sendDispatchButton: "Envoyer le Message",
    feedbackSentToast: "Message délivré aux notifications étudiantes.",
  },
  aiAssistant: {
    title: "Espace de Travail Assistant IA Enseignant",
    subtitle:
      "Poste de travail intelligent structuré pour génération d'examens, synthèse de questions PDF/leçons, plans d'enseignement et diagnostic des points faibles.",
    part9NoticeBadge: "Moteur IA Partie 9 Prêt",
    part9NoticeDescription:
      "Espace de travail interactif préparé avec les liaisons de données cours/examen en direct. Streaming génératif LLM se connecte dans la Partie 9.",
    tabExamGenerator: "Générateur d'Examens et Quiz IA",
    tabPdfLessonQuestions: "Extraction de Questions PDF et Leçons",
    tabTeachingPlans: "Plans d'Enseignement et Suggestions de Devoirs",
    tabPerformanceWeakness: "Analyse des Performances et des Points Faibles",
    selectCourseLabel: "Cours Cible",
    selectChapterLessonLabel: "Chapitre / Leçon Cible",
    questionCountLabel: "Nombre de Questions",
    difficultyMixLabel: "Répartition des Difficultés",
    uploadPdfSourceLabel: "Sélectionner Source PDF / Présentation de Leçon",
    topicPromptLabel: "Focus Pédagogique et Objectifs d'Apprentissage",
    prepareBlueprintButton: "Synthétiser Blueprint Structuré",
    blueprintReadyTitle: "Blueprint Pédagogique Structuré",
    examSummaryTitle: "Résumé des Performances d'Examens du Cours",
    weaknessAnalysisTitle: "Diagnostic des Points Faibles et Lacunes des Sujets du Groupe",
    assignmentSuggestionsTitle: "Devoirs de Rattrapage Recommandés",
    learningRecommendationsTitle: "Recommandations de Ressources d'Apprentissage Supplémentaires",
  },
  grading: {
    title: "Évaluation, Relecture IA d'Essais et Résultats",
    subtitle:
      "Inspectez les copies d'examen, approuvez ou ajustez les notes d'essais IA, publiez les résultats officiels et exportez les rapports.",
    tabExamSubmissions: "Tentatives d'Examen et Résultats",
    tabEssayAiReview: "File d'Attente Évaluation d'Essais et IA",
    tabAssignments: "Remises de Devoirs",
    studentLabel: "Étudiant",
    examLabel: "Examen",
    statusLabel: "Statut",
    scorePercentLabel: "Score (%)",
    earnedPointsLabel: "Points Obtenus",
    publishedLabel: "Visibilité du Résultat",
    reviewAnswersButton: "Revoir les Réponses",
    publishResultButton: "Publier le Résultat",
    unpublishResultButton: "Masquer le Résultat",
    resultPublishedToast: "Visibilité du résultat mise à jour.",
    aiSuggestedPointsLabel: "Score Suggéré par l'IA",
    aiSuggestedFeedbackLabel: "Feedback Suggéré par l'IA",
    approveAiGradeButton: "Approuver la Suggestion IA",
    customPointsLabel: "Points Attribués",
    teacherFeedbackLabel: "Feedback Officiel de l'Enseignant",
    saveEssayGradeButton: "Enregistrer la Note et Recalculer le Résultat",
    essayGradedToast: "Réponse de l'étudiant corrigée et total de l'examen mis à jour.",
    assignmentTitleLabel: "Devoir",
    submissionTextLabel: "Remise Étudiante",
    gradePointsLabel: "Points Attribués",
    saveAssignmentGradeButton: "Enregistrer la Note du Devoir",
    assignmentGradedToast: "Remise de devoir corrigée.",
  },
  ratings: {
    title: "Évaluations des Cours et des Enseignants",
    subtitle:
      "Consultez les évaluations vérifiées des étudiants et les commentaires écrits sur vos cours attribués.",
    readOnlySecurityNotice:
      "Protection de l'Intégrité : Les évaluations et commentaires des étudiants sont strictement en lecture seule et protégés par des politiques de sécurité de base de données.",
    averageCourseRating: "Évaluation Moyenne du Cours",
    averageTeacherRating: "Évaluation Moyenne de l'Enseignant",
    totalCourseReviews: "Avis sur les Cours",
    totalTeacherReviews: "Avis sur l'Enseignant",
    tabCourseReviews: "Avis sur les Cours",
    tabTeacherReviews: "Avis Directs sur l'Enseignant",
    tabRatingHistory: "Répartition et Historique des Évaluations",
    courseLabel: "Cours",
    studentLabel: "Examinateur Étudiant",
    ratingStarsLabel: "Évaluation",
    reviewCommentLabel: "Commentaire Écrite",
    submittedAtLabel: "Date de Soumission",
  },
};

const TEACHER_DICTIONARIES: Record<Locale, TeacherDictionary> = {
  en,
  ar,
  de,
  it,
  fr,
};

export function getTeacherDictionary(locale: Locale): TeacherDictionary {
  return TEACHER_DICTIONARIES[locale] ?? TEACHER_DICTIONARIES.en;
}
