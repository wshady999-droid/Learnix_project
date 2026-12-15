import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { buildLearnixScopeAndRedirectionPolicy } from "@/lib/ai-assistant-scope";
import {
  cosineSimilarity,
  embedQueryForRag,
  formatPgVector,
  parsePgVector,
  embedTextsWithConfiguredProvider,
} from "@/services/ai/embeddings";
import {
  callServerAiProvider,
  expandSemanticQueryTerms,
  getVerifiedPlatformHelpContext,
  type AiCitation,
  type AiInlineMediaPart,
} from "@/services/ai/engine";
import { syncUnindexedTeacherMaterials } from "@/services/ai/indexer";
import type { Database } from "@/types";

export type TeacherRagPrimaryIntent =
  | "enrollment_stats"
  | "grades_ranking"
  | "exam_performance"
  | "assignment_tracking"
  | "student_profile"
  | "document_rag"
  | "pedagogical_planning"
  | "hybrid_analytics";

export interface TeacherQueryIntentAnalysis {
  primaryIntent: TeacherRagPrimaryIntent;
  needsStructuredSql: boolean;
  needsDocumentRag: boolean;
  focusLowestGrades: boolean;
  focusHighestGrades: boolean;
  focusLastExam: boolean;
  expandedTerms: string[];
}

export interface AuthorizedCourseSummary {
  id: string;
  code: string;
  title: string;
  category: string;
  status: string;
  passingScore: number;
  createdAt: string;
}

export interface AuthorizedStudentSummary {
  id: string;
  fullName: string;
  email: string;
}

export interface TeacherScopeResolution {
  ok: true;
  teacherId: string;
  scopeMode: "all_courses" | "single_course";
  effectiveCourseIds: string[];
  selectedCourse: AuthorizedCourseSummary | null;
  selectedStudent: AuthorizedStudentSummary | null;
  inferredCourseFromQuery: AuthorizedCourseSummary | null;
  inferredStudentFromQuery: AuthorizedStudentSummary | null;
}

export interface TeacherScopeRejection {
  ok: false;
  status: 403 | 404;
  error: string;
}

export interface RawDocumentChunkCandidate {
  chunkId: string;
  courseId: string;
  courseCode: string;
  courseTitle: string;
  lessonId: string | null;
  sourceTitle: string;
  sourceType: string;
  chunkIndex: number;
  content: string;
  embedding?: string | number[] | null;
  semanticScore?: number;
  lexicalScore?: number;
}

export interface RankedTeacherRagChunk {
  chunkId: string;
  courseId: string;
  courseCode: string;
  courseTitle: string;
  lessonId: string | null;
  sourceTitle: string;
  sourceType: string;
  chunkIndex: number;
  content: string;
  semanticScore: number;
  lexicalScore: number;
  combinedScore: number;
}

export interface TeacherStructuredDatasetInput {
  courses: AuthorizedCourseSummary[];
  students: AuthorizedStudentSummary[];
  enrollments: Array<{
    courseId: string;
    studentId: string;
    status: string;
    progressPercent: number;
    enrolledAt: string;
    lastAccessedAt: string | null;
  }>;
  exams: Array<{
    id: string;
    courseId: string;
    title: string;
    status: string;
    totalPoints: number;
    passingScore: number;
    durationMinutes: number;
    createdAt: string;
  }>;
  attempts: Array<{
    id: string;
    examId: string;
    studentId: string;
    status: string;
    isPaused: boolean;
    pausedReason: string | null;
    violationsCount: number;
    startedAt: string;
    submittedAt: string | null;
  }>;
  results: Array<{
    attemptId: string;
    examId: string;
    courseId: string;
    studentId: string;
    earnedPoints: number;
    totalPoints: number;
    scorePercent: number;
    passed: boolean;
    gradedAt: string;
    isPublished: boolean;
  }>;
  assignments: Array<{
    id: string;
    courseId: string;
    title: string;
    maxPoints: number;
    dueAt: string | null;
    isPublished: boolean;
  }>;
  submissions: Array<{
    id: string;
    assignmentId: string;
    studentId: string;
    status: string;
    gradePoints: number | null;
    isGradePublished: boolean;
    submittedAt: string;
  }>;
}

export interface StudentComputedPerformance {
  studentId: string;
  fullName: string;
  email: string;
  enrolledCourseCodes: string[];
  enrolledCourseTitles: string[];
  averageProgressPercent: number;
  examAttemptsCount: number;
  examAveragePercent: number | null;
  assignmentSubmissionsCount: number;
  missingAssignmentsCount: number;
  assignmentAveragePercent: number | null;
  overallGradePercent: number | null;
  violationsCount: number;
}

export interface StructuredTeacherAnalyticsOutput {
  totalAuthorizedCourses: number;
  totalEnrollmentsCount: number;
  uniqueEnrolledStudentsCount: number;
  overallAverageExamScore: number | null;
  overallAverageAssignmentScore: number | null;
  overallAverageCompletionPercent: number;
  perCourseSummary: Array<{
    courseId: string;
    courseCode: string;
    courseTitle: string;
    status: string;
    enrolledCount: number;
    avgCompletionPercent: number;
    examsCount: number;
    examResultsCount: number;
    avgExamScorePercent: number | null;
    assignmentsCount: number;
    submissionRatePercent: number | null;
  }>;
  lastExamAnalysis: {
    examId: string;
    examTitle: string;
    courseCode: string;
    courseTitle: string;
    createdAt: string;
    totalPoints: number;
    passingScore: number;
    attemptsCount: number;
    gradedCount: number;
    passCount: number;
    failCount: number;
    passRatePercent: number | null;
    averageScorePercent: number | null;
    highestScorePercent: number | null;
    lowestScorePercent: number | null;
    pausedOrFlaggedCount: number;
    studentScores: Array<{
      studentName: string;
      studentEmail: string;
      scorePercent: number;
      earnedPoints: number;
      totalPoints: number;
      passed: boolean;
      violationsCount: number;
    }>;
  } | null;
  rankedStudentsLowestFirst: StudentComputedPerformance[];
  rankedStudentsHighestFirst: StudentComputedPerformance[];
  allStudentsRoster: StudentComputedPerformance[];
  structuredContextMarkdown: string;
  structuredCitations: AiCitation[];
}

/**
 * Stage 1: Intent Detection & Query Understanding
 */
export function detectTeacherRagIntent(
  prompt: string,
  mode = "performance_analyzer",
): TeacherQueryIntentAnalysis {
  const q = prompt.toLowerCase();
  const expandedTermsResult = expandSemanticQueryTerms(prompt);
  const expandedTerms = [...expandedTermsResult.directTerms, ...expandedTermsResult.semanticTerms];

  const mentionsEnrollments =
    /\b(how many students|enrolled|enrollment|enrollments|roster|students in my|database|total students)\b/i.test(
      q,
    ) || /(كم عدد الطلاب|الطلاب المسجلين|المسجلين|عدد الطلاب|طلابي|قاعدة البيانات)/.test(q);

  const focusLowestGrades =
    /\b(lowest|weakest|weak|failing|failed|behind|at-risk|at risk|struggling|poor|worst|bottom)\b/i.test(
      q,
    ) || /(أقل|اقل|أضعف|اضعف|متعثر|راسب|متأخر|الدرجات المنخفضة)/.test(q);

  const focusHighestGrades =
    /\b(highest|top|best|leading|excellent|first)\b/i.test(q) ||
    /(أعلى|اعلى|أفضل|افضل|المتفوقين|الأوائل)/.test(q);

  const mentionsGrades =
    focusLowestGrades ||
    focusHighestGrades ||
    /\b(grade|grades|score|scores|marks|gpa|average|performance)\b/i.test(q) ||
    /(درجة|درجات|علامات|نتائج|معدل|متوسط|أداء|اداء)/.test(q);

  const focusLastExam =
    /\b(last exam|latest exam|recent exam|last quiz|latest quiz|previous exam)\b/i.test(q) ||
    /(آخر امتحان|اخر امتحان|أحدث امتحان|آخر اختبار|اخر اختبار|الامتحان الأخير)/.test(q);

  const mentionsExams =
    focusLastExam ||
    /\b(exam|exams|examination|quiz|quizzes|midterm|final|proctoring|violation|violations)\b/i.test(
      q,
    ) ||
    /(امتحان|امتحانات|اختبار|اختبارات|كويز|مخالفة|مخالفات)/.test(q);

  const mentionsAssignments =
    /\b(assignment|assignments|homework|submission|submissions|missing|overdue|ungraded)\b/i.test(
      q,
    ) || /(واجب|واجبات|تكليف|تسليم|تسليمات|لم يسلم)/.test(q);

  const mentionsDocuments =
    /\b(pdf|docx|word|pptx|slides|document|file|uploaded|chapter|lecture|lesson|explain|summarize|summary|concept|topic|syllabus|according to)\b/i.test(
      q,
    ) || /(ملف|مستند|محاضرة|درس|فصل|اشرح|لخص|ملخص|مفهوم|حسب الملف|المرفوع)/.test(q);

  const isPlanningMode =
    mode === "teaching_plan" ||
    mode === "assignment_assistant" ||
    mode === "course_summary" ||
    /\b(lesson plan|teaching plan|rubric|syllabus plan|schedule)\b/i.test(q);

  let primaryIntent: TeacherRagPrimaryIntent = "hybrid_analytics";
  if (focusLastExam || (mentionsExams && !mentionsEnrollments && !mentionsAssignments)) {
    primaryIntent = "exam_performance";
  } else if (focusLowestGrades || focusHighestGrades || (mentionsGrades && !mentionsEnrollments)) {
    primaryIntent = "grades_ranking";
  } else if (mentionsEnrollments && !mentionsDocuments) {
    primaryIntent = "enrollment_stats";
  } else if (mentionsAssignments && !mentionsDocuments) {
    primaryIntent = "assignment_tracking";
  } else if (mentionsDocuments && !mentionsGrades && !mentionsEnrollments && !mentionsExams) {
    primaryIntent = "document_rag";
  } else if (isPlanningMode) {
    primaryIntent = "pedagogical_planning";
  }

  const needsStructuredSql =
    primaryIntent !== "document_rag" ||
    mentionsEnrollments ||
    mentionsGrades ||
    mentionsExams ||
    mentionsAssignments;

  const needsDocumentRag =
    mentionsDocuments ||
    isPlanningMode ||
    primaryIntent === "document_rag" ||
    primaryIntent === "hybrid_analytics" ||
    mode === "weakness_detector" ||
    mode === "learning_recommendations";

  return {
    primaryIntent,
    needsStructuredSql,
    needsDocumentRag,
    focusLowestGrades,
    focusHighestGrades,
    focusLastExam,
    expandedTerms,
  };
}

/**
 * Stage 2: Strict Server-Side Teacher Scope & Filter Resolution.
 * Never trusts client-supplied teacher IDs and rejects unauthorized course/student filters.
 */
export function resolveTeacherEntityFilters(params: {
  teacherId: string;
  prompt: string;
  authorizedCourses: AuthorizedCourseSummary[];
  authorizedStudents: AuthorizedStudentSummary[];
  selectedCourseId?: string | null;
  selectedStudentId?: string | null;
}): TeacherScopeResolution | TeacherScopeRejection {
  const cleanCourseId =
    params.selectedCourseId &&
    params.selectedCourseId.trim() !== "" &&
    params.selectedCourseId.trim().toLowerCase() !== "all"
      ? params.selectedCourseId.trim()
      : null;

  const cleanStudentId =
    params.selectedStudentId &&
    params.selectedStudentId.trim() !== "" &&
    params.selectedStudentId.trim().toLowerCase() !== "all"
      ? params.selectedStudentId.trim()
      : null;

  let selectedCourse: AuthorizedCourseSummary | null = null;
  if (cleanCourseId) {
    selectedCourse = params.authorizedCourses.find((c) => c.id === cleanCourseId) ?? null;
    if (!selectedCourse) {
      return {
        ok: false,
        status: 403,
        error:
          "Forbidden: the requested course does not belong to your authenticated teacher account.",
      };
    }
  }

  let selectedStudent: AuthorizedStudentSummary | null = null;
  if (cleanStudentId) {
    selectedStudent = params.authorizedStudents.find((s) => s.id === cleanStudentId) ?? null;
    if (!selectedStudent) {
      return {
        ok: false,
        status: 403,
        error:
          "Forbidden: the requested student is not enrolled in any of your authorized courses.",
      };
    }
  }

  // Detect natural-language mentions of a specific authorized course or student when dropdown is "All"
  const qLower = params.prompt.toLowerCase();
  let inferredCourseFromQuery: AuthorizedCourseSummary | null = null;
  if (!selectedCourse) {
    for (const c of params.authorizedCourses) {
      const codeLow = c.code.toLowerCase().trim();
      const titleLow = c.title.toLowerCase().trim();
      if (
        (codeLow.length >= 3 && qLower.includes(codeLow)) ||
        (titleLow.length >= 5 && qLower.includes(titleLow))
      ) {
        inferredCourseFromQuery = c;
        break;
      }
    }
  }

  let inferredStudentFromQuery: AuthorizedStudentSummary | null = null;
  if (!selectedStudent) {
    for (const stu of params.authorizedStudents) {
      const nameLow = stu.fullName.toLowerCase().trim();
      const emailLow = stu.email.toLowerCase().trim();
      if (
        (emailLow.length >= 5 && qLower.includes(emailLow)) ||
        (nameLow.length >= 4 && qLower.includes(nameLow))
      ) {
        inferredStudentFromQuery = stu;
        break;
      }
    }
  }

  const effectiveCourseIds = selectedCourse
    ? [selectedCourse.id]
    : params.authorizedCourses.map((c) => c.id);

  return {
    ok: true,
    teacherId: params.teacherId,
    scopeMode: selectedCourse ? "single_course" : "all_courses",
    effectiveCourseIds,
    selectedCourse,
    selectedStudent,
    inferredCourseFromQuery,
    inferredStudentFromQuery,
  };
}

/**
 * Stage 3A: Deterministic SQL-Grounded Academic Aggregations across Authorized Courses & Students.
 * Guarantees 100% accurate counts, averages, lowest/highest student rankings, and last-exam statistics.
 */
export function assembleStructuredTeacherAnalytics(
  dataset: TeacherStructuredDatasetInput,
  options?: {
    filterStudentId?: string | null;
    focusCourseId?: string | null;
  },
): StructuredTeacherAnalyticsOutput {
  const courseMap = new Map(dataset.courses.map((c) => [c.id, c]));
  const studentMap = new Map(dataset.students.map((s) => [s.id, s]));

  const scopedEnrollments = options?.filterStudentId
    ? dataset.enrollments.filter((e) => e.studentId === options.filterStudentId)
    : dataset.enrollments;

  const scopedResults = options?.filterStudentId
    ? dataset.results.filter((r) => r.studentId === options.filterStudentId)
    : dataset.results;

  const scopedAttempts = options?.filterStudentId
    ? dataset.attempts.filter((a) => a.studentId === options.filterStudentId)
    : dataset.attempts;

  const scopedSubmissions = options?.filterStudentId
    ? dataset.submissions.filter((s) => s.studentId === options.filterStudentId)
    : dataset.submissions;

  const uniqueStudentIds = Array.from(
    new Set<string>([
      ...scopedEnrollments.map((e) => e.studentId),
      ...(options?.filterStudentId ? [options.filterStudentId] : []),
    ]),
  ).filter((id) => studentMap.has(id));

  const overallAverageCompletionPercent =
    scopedEnrollments.length > 0
      ? Number(
          (
            scopedEnrollments.reduce((s, e) => s + Number(e.progressPercent ?? 0), 0) /
            scopedEnrollments.length
          ).toFixed(1),
        )
      : 0;

  const overallAverageExamScore =
    scopedResults.length > 0
      ? Number(
          (
            scopedResults.reduce((s, r) => s + Number(r.scorePercent ?? 0), 0) /
            scopedResults.length
          ).toFixed(1),
        )
      : null;

  const assignmentMap = new Map(dataset.assignments.map((a) => [a.id, a]));
  const gradedSubmissions = scopedSubmissions.filter(
    (s) => s.status !== "draft" && s.gradePoints !== null && assignmentMap.has(s.assignmentId),
  );
  const overallAverageAssignmentScore =
    gradedSubmissions.length > 0
      ? Number(
          (
            gradedSubmissions.reduce((sum, s) => {
              const maxPts = Math.max(1, assignmentMap.get(s.assignmentId)?.maxPoints ?? 100);
              return sum + (Number(s.gradePoints ?? 0) / maxPts) * 100;
            }, 0) / gradedSubmissions.length
          ).toFixed(1),
        )
      : null;

  // Per-course breakdown across ALL authorized courses in scope
  const perCourseSummary = dataset.courses.map((course) => {
    const cEnrollments = scopedEnrollments.filter((e) => e.courseId === course.id);
    const cExams = dataset.exams.filter((ex) => ex.courseId === course.id);
    const cResults = scopedResults.filter((r) => r.courseId === course.id);
    const cAssignments = dataset.assignments.filter(
      (a) => a.courseId === course.id && a.isPublished,
    );
    const cAssignmentIds = new Set(cAssignments.map((a) => a.id));
    const cSubs = scopedSubmissions.filter(
      (s) => cAssignmentIds.has(s.assignmentId) && s.status !== "draft",
    );

    const avgComp =
      cEnrollments.length > 0
        ? Number(
            (
              cEnrollments.reduce((s, e) => s + Number(e.progressPercent ?? 0), 0) /
              cEnrollments.length
            ).toFixed(1),
          )
        : 0;

    const avgExam =
      cResults.length > 0
        ? Number(
            (
              cResults.reduce((s, r) => s + Number(r.scorePercent ?? 0), 0) / cResults.length
            ).toFixed(1),
          )
        : null;

    const expectedSubTotal = cEnrollments.length * cAssignments.length;
    const subRate =
      expectedSubTotal > 0
        ? Number(Math.min(100, (cSubs.length / expectedSubTotal) * 100).toFixed(1))
        : null;

    return {
      courseId: course.id,
      courseCode: course.code,
      courseTitle: course.title,
      status: course.status,
      enrolledCount: cEnrollments.length,
      avgCompletionPercent: avgComp,
      examsCount: cExams.length,
      examResultsCount: cResults.length,
      avgExamScorePercent: avgExam,
      assignmentsCount: cAssignments.length,
      submissionRatePercent: subRate,
    };
  });

  // Per-student consolidated performance across all authorized courses in scope
  const allStudentsRoster: StudentComputedPerformance[] = uniqueStudentIds.map((studentId) => {
    const profile = studentMap.get(studentId)!;
    const stuEnrollments = scopedEnrollments.filter((e) => e.studentId === studentId);
    const enrolledCourseIds = Array.from(new Set(stuEnrollments.map((e) => e.courseId)));
    const enrolledCourses = enrolledCourseIds
      .map((cid) => courseMap.get(cid))
      .filter((c): c is AuthorizedCourseSummary => Boolean(c));

    const stuResults = scopedResults.filter((r) => r.studentId === studentId);
    const stuAttempts = scopedAttempts.filter((a) => a.studentId === studentId);
    const publishedAssignmentsForStudent = dataset.assignments.filter(
      (a) => a.isPublished && enrolledCourseIds.includes(a.courseId),
    );
    const stuSubs = scopedSubmissions.filter(
      (s) => s.studentId === studentId && s.status !== "draft",
    );
    const submittedAsgIds = new Set(stuSubs.map((s) => s.assignmentId));
    const missingAssignmentsCount = publishedAssignmentsForStudent.filter(
      (a) => !submittedAsgIds.has(a.id),
    ).length;

    const stuGradedSubs = stuSubs.filter(
      (s) => s.gradePoints !== null && assignmentMap.has(s.assignmentId),
    );

    const avgProgress =
      stuEnrollments.length > 0
        ? Number(
            (
              stuEnrollments.reduce((s, e) => s + Number(e.progressPercent ?? 0), 0) /
              stuEnrollments.length
            ).toFixed(1),
          )
        : 0;

    const examAvg =
      stuResults.length > 0
        ? Number(
            (
              stuResults.reduce((s, r) => s + Number(r.scorePercent ?? 0), 0) / stuResults.length
            ).toFixed(1),
          )
        : null;

    const assignAvg =
      stuGradedSubs.length > 0
        ? Number(
            (
              stuGradedSubs.reduce((sum, s) => {
                const maxPts = Math.max(1, assignmentMap.get(s.assignmentId)?.maxPoints ?? 100);
                return sum + (Number(s.gradePoints ?? 0) / maxPts) * 100;
              }, 0) / stuGradedSubs.length
            ).toFixed(1),
          )
        : null;

    const buckets: number[] = [];
    if (examAvg !== null) buckets.push(examAvg);
    if (assignAvg !== null) buckets.push(assignAvg);
    const overallGradePercent =
      buckets.length > 0
        ? Number((buckets.reduce((a, b) => a + b, 0) / buckets.length).toFixed(1))
        : null;

    const violationsCount = stuAttempts.reduce((sum, a) => sum + Number(a.violationsCount ?? 0), 0);

    return {
      studentId,
      fullName: profile.fullName,
      email: profile.email,
      enrolledCourseCodes: enrolledCourses.map((c) => c.code),
      enrolledCourseTitles: enrolledCourses.map((c) => c.title),
      averageProgressPercent: avgProgress,
      examAttemptsCount: stuAttempts.length,
      examAveragePercent: examAvg,
      assignmentSubmissionsCount: stuSubs.length,
      missingAssignmentsCount,
      assignmentAveragePercent: assignAvg,
      overallGradePercent,
      violationsCount,
    };
  });

  const studentsWithGrades = allStudentsRoster.filter((s) => s.overallGradePercent !== null);
  const rankedStudentsLowestFirst = [...studentsWithGrades].sort(
    (a, b) => (a.overallGradePercent ?? 999) - (b.overallGradePercent ?? 999),
  );
  const rankedStudentsHighestFirst = [...studentsWithGrades].sort(
    (a, b) => (b.overallGradePercent ?? -1) - (a.overallGradePercent ?? -1),
  );

  // Latest Exam Analysis (prefers the latest exam that has attempts/results, falling back to most recently created exam)
  const sortedExams = [...dataset.exams]
    .filter((ex) => !options?.focusCourseId || ex.courseId === options.focusCourseId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const latestExamWithActivity =
    sortedExams.find(
      (ex) =>
        scopedResults.some((r) => r.examId === ex.id) ||
        scopedAttempts.some((a) => a.examId === ex.id),
    ) ??
    sortedExams[0] ??
    null;

  let lastExamAnalysis: StructuredTeacherAnalyticsOutput["lastExamAnalysis"] = null;
  if (latestExamWithActivity) {
    const exCourse = courseMap.get(latestExamWithActivity.courseId);
    const exAttempts = scopedAttempts.filter((a) => a.examId === latestExamWithActivity.id);
    const exResults = scopedResults.filter((r) => r.examId === latestExamWithActivity.id);
    const scores = exResults.map((r) => Number(r.scorePercent ?? 0));
    const passCount = exResults.filter((r) => r.passed).length;
    const failCount = exResults.length - passCount;
    const attemptViolationMap = new Map(
      exAttempts.map((a) => [a.id, Number(a.violationsCount ?? 0)]),
    );

    lastExamAnalysis = {
      examId: latestExamWithActivity.id,
      examTitle: latestExamWithActivity.title,
      courseCode: exCourse?.code ?? "COURSE",
      courseTitle: exCourse?.title ?? "Course",
      createdAt: latestExamWithActivity.createdAt,
      totalPoints: Number(latestExamWithActivity.totalPoints ?? 100),
      passingScore: Number(latestExamWithActivity.passingScore ?? 60),
      attemptsCount: exAttempts.length,
      gradedCount: exResults.length,
      passCount,
      failCount,
      passRatePercent:
        exResults.length > 0 ? Number(((passCount / exResults.length) * 100).toFixed(1)) : null,
      averageScorePercent:
        scores.length > 0
          ? Number((scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(1))
          : null,
      highestScorePercent: scores.length > 0 ? Number(Math.max(...scores).toFixed(1)) : null,
      lowestScorePercent: scores.length > 0 ? Number(Math.min(...scores).toFixed(1)) : null,
      pausedOrFlaggedCount: exAttempts.filter((a) => a.isPaused || a.violationsCount > 0).length,
      studentScores: exResults
        .map((r) => {
          const st = studentMap.get(r.studentId);
          return {
            studentName: st?.fullName ?? "Student",
            studentEmail: st?.email ?? "",
            scorePercent: Number(r.scorePercent ?? 0),
            earnedPoints: Number(r.earnedPoints ?? 0),
            totalPoints: Number(r.totalPoints ?? latestExamWithActivity.totalPoints ?? 100),
            passed: Boolean(r.passed),
            violationsCount: attemptViolationMap.get(r.attemptId) ?? 0,
          };
        })
        .sort((a, b) => a.scorePercent - b.scorePercent),
    };
  }

  // Assemble compact, authoritative Markdown context + structured source citations
  const lines: string[] = [];
  const structuredCitations: AiCitation[] = [];

  lines.push("### AUTHORIZED TEACHER DATABASE RECORDS (EXACT SQL AGGREGATIONS)");
  lines.push(
    `- Total Courses in Scope: ${dataset.courses.length}`,
    `- Unique Enrolled Students Across Scope: ${uniqueStudentIds.length}`,
    `- Total Course Enrollment Records: ${scopedEnrollments.length}`,
    `- Average Course Completion: ${overallAverageCompletionPercent}%`,
    `- Overall Average Exam Score: ${overallAverageExamScore !== null ? `${overallAverageExamScore}%` : "No graded exam attempts yet"}`,
    `- Overall Average Assignment Score: ${overallAverageAssignmentScore !== null ? `${overallAverageAssignmentScore}%` : "No graded assignment submissions yet"}`,
  );

  if (perCourseSummary.length > 0) {
    lines.push("\n#### Per-Course Breakdown:");
    for (const c of perCourseSummary) {
      lines.push(
        `- [${c.courseCode}] "${c.courseTitle}" (${c.status}): ${c.enrolledCount} enrolled students | avg completion ${c.avgCompletionPercent}% | ${c.examsCount} exams (${c.examResultsCount} graded results, avg ${c.avgExamScorePercent !== null ? `${c.avgExamScorePercent}%` : "N/A"}) | ${c.assignmentsCount} published assignments (submission rate: ${c.submissionRatePercent !== null ? `${c.submissionRatePercent}%` : "N/A"})`,
      );
      structuredCitations.push({
        sourceType: "lesson",
        sourceTitle: `Course Record: ${c.courseCode} — ${c.courseTitle}`,
        excerpt: `${c.enrolledCount} enrolled students, avg completion ${c.avgCompletionPercent}%, avg exam score ${c.avgExamScorePercent !== null ? `${c.avgExamScorePercent}%` : "N/A"}.`,
      });
    }
  }

  if (lastExamAnalysis) {
    lines.push(
      `\n#### Most Recent Exam Analysis ("${lastExamAnalysis.examTitle}" in ${lastExamAnalysis.courseCode} — ${lastExamAnalysis.courseTitle}):`,
      `- Created: ${lastExamAnalysis.createdAt.slice(0, 10)} | Total Marks: ${lastExamAnalysis.totalPoints} | Passing Threshold: ${lastExamAnalysis.passingScore}%`,
      `- Attempts: ${lastExamAnalysis.attemptsCount} (${lastExamAnalysis.gradedCount} graded, ${lastExamAnalysis.pausedOrFlaggedCount} paused/proctoring-flagged)`,
      `- Average Score: ${lastExamAnalysis.averageScorePercent !== null ? `${lastExamAnalysis.averageScorePercent}%` : "N/A"} | Highest: ${lastExamAnalysis.highestScorePercent !== null ? `${lastExamAnalysis.highestScorePercent}%` : "N/A"} | Lowest: ${lastExamAnalysis.lowestScorePercent !== null ? `${lastExamAnalysis.lowestScorePercent}%` : "N/A"} | Pass Rate: ${lastExamAnalysis.passRatePercent !== null ? `${lastExamAnalysis.passRatePercent}% (${lastExamAnalysis.passCount} passed, ${lastExamAnalysis.failCount} failed)` : "N/A"}`,
    );
    if (lastExamAnalysis.studentScores.length > 0) {
      lines.push("- Individual Student Results on Most Recent Exam (lowest to highest):");
      for (const sr of lastExamAnalysis.studentScores.slice(0, 25)) {
        lines.push(
          `  * ${sr.studentName} (${sr.studentEmail}): ${sr.scorePercent}% (${sr.earnedPoints}/${sr.totalPoints}) — ${sr.passed ? "PASSED" : "FAILED"}${sr.violationsCount > 0 ? ` [${sr.violationsCount} proctoring violation(s)]` : ""}`,
        );
      }
    }
    structuredCitations.push({
      sourceType: "resource",
      sourceTitle: `Exam Analytics: ${lastExamAnalysis.examTitle} (${lastExamAnalysis.courseCode})`,
      excerpt: `${lastExamAnalysis.gradedCount} graded attempts, avg ${lastExamAnalysis.averageScorePercent ?? 0}%, pass rate ${lastExamAnalysis.passRatePercent ?? 0}%.`,
    });
  }

  if (dataset.exams.length > 1) {
    lines.push("\n#### All Authorized Exams Overview:");
    for (const ex of sortedExams.slice(0, 15)) {
      const exCourse = courseMap.get(ex.courseId);
      const exRes = scopedResults.filter((r) => r.examId === ex.id);
      const avg =
        exRes.length > 0
          ? Number((exRes.reduce((s, r) => s + r.scorePercent, 0) / exRes.length).toFixed(1))
          : null;
      lines.push(
        `- "${ex.title}" (${exCourse?.code ?? "COURSE"}, ${ex.status}, ${ex.createdAt.slice(0, 10)}): ${exRes.length} graded results, avg ${avg !== null ? `${avg}%` : "N/A"}`,
      );
    }
  }

  if (rankedStudentsLowestFirst.length > 0) {
    lines.push("\n#### Students Ranked by Overall Grade (Lowest to Highest):");
    for (const st of rankedStudentsLowestFirst.slice(0, 25)) {
      lines.push(
        `- ${st.fullName} (${st.email}) | Courses: [${st.enrolledCourseCodes.join(", ")}] | Overall Grade: ${st.overallGradePercent}% (Exam Avg: ${st.examAveragePercent !== null ? `${st.examAveragePercent}%` : "N/A"}, Assignment Avg: ${st.assignmentAveragePercent !== null ? `${st.assignmentAveragePercent}%` : "N/A"}) | Progress: ${st.averageProgressPercent}% | Missing Assignments: ${st.missingAssignmentsCount}${st.violationsCount > 0 ? ` | Violations: ${st.violationsCount}` : ""}`,
      );
    }
    structuredCitations.push({
      sourceType: "resource",
      sourceTitle: `Authorized Student Gradebook (${uniqueStudentIds.length} unique students)`,
      excerpt: `Consolidated grades, exam averages, assignment submissions, and course completion across ${dataset.courses.length} course(s).`,
    });
  }

  const ungradedOrNewStudents = allStudentsRoster.filter((s) => s.overallGradePercent === null);
  if (ungradedOrNewStudents.length > 0) {
    lines.push(
      `\n#### Enrolled Students Without Graded Assessments Yet (${ungradedOrNewStudents.length}):`,
    );
    for (const st of ungradedOrNewStudents.slice(0, 30)) {
      lines.push(
        `- ${st.fullName} (${st.email}) | Courses: [${st.enrolledCourseCodes.join(", ")}] | Completion Progress: ${st.averageProgressPercent}% | Submitted Assignments: ${st.assignmentSubmissionsCount} | Missing Assignments: ${st.missingAssignmentsCount}`,
      );
    }
  }

  return {
    totalAuthorizedCourses: dataset.courses.length,
    totalEnrollmentsCount: scopedEnrollments.length,
    uniqueEnrolledStudentsCount: uniqueStudentIds.length,
    overallAverageExamScore,
    overallAverageAssignmentScore,
    overallAverageCompletionPercent,
    perCourseSummary,
    lastExamAnalysis,
    rankedStudentsLowestFirst,
    rankedStudentsHighestFirst,
    allStudentsRoster,
    structuredContextMarkdown: lines.join("\n"),
    structuredCitations: structuredCitations.slice(0, 6),
  };
}

/**
 * Stage 3B: Hybrid Semantic Vector + Lexical Chunk Ranking & Token Budget Assembly
 */
export function rankAndFilterRagChunks(params: {
  chunks: RawDocumentChunkCandidate[];
  queryEmbedding: readonly number[];
  queryText: string;
  expandedTerms: string[];
  preferredCourseId?: string | null;
  maxChunks?: number;
  maxContextChars?: number;
}): {
  rankedChunks: RankedTeacherRagChunk[];
  documentContextMarkdown: string;
  documentCitations: AiCitation[];
} {
  const maxChunks = params.maxChunks ?? 10;
  const maxContextChars = params.maxContextChars ?? 7500;
  const qLower = params.queryText.toLowerCase().trim();
  const terms = params.expandedTerms.filter((t) => t.length >= 2);

  const scored: RankedTeacherRagChunk[] = params.chunks.map((c) => {
    let semanticScore = typeof c.semanticScore === "number" ? c.semanticScore : 0;
    if (semanticScore === 0 && c.embedding) {
      const vec = Array.isArray(c.embedding) ? c.embedding : parsePgVector(c.embedding);
      if (vec) {
        semanticScore = Math.max(0, cosineSimilarity(params.queryEmbedding, vec));
      }
    }

    let lexicalScore = typeof c.lexicalScore === "number" ? c.lexicalScore : 0;
    if (lexicalScore === 0 && terms.length > 0) {
      const hay = `${c.sourceTitle} ${c.content}`.toLowerCase();
      let hits = 0;
      for (const term of terms) {
        if (hay.includes(term)) hits += 1;
      }
      if (qLower.length >= 4 && hay.includes(qLower)) {
        hits += 2.5;
      }
      lexicalScore = Math.min(1, hits / Math.max(2, Math.min(6, terms.length)));
    }

    const courseBoost =
      params.preferredCourseId && c.courseId === params.preferredCourseId ? 0.08 : 0;

    const combinedScore = Number(
      (semanticScore * 0.62 + lexicalScore * 0.38 + courseBoost).toFixed(4),
    );

    return {
      chunkId: c.chunkId,
      courseId: c.courseId,
      courseCode: c.courseCode,
      courseTitle: c.courseTitle,
      lessonId: c.lessonId,
      sourceTitle: c.sourceTitle,
      sourceType: c.sourceType,
      chunkIndex: c.chunkIndex,
      content: c.content,
      semanticScore: Number(semanticScore.toFixed(4)),
      lexicalScore: Number(lexicalScore.toFixed(4)),
      combinedScore,
    };
  });

  scored.sort((a, b) => b.combinedScore - a.combinedScore || a.chunkIndex - b.chunkIndex);

  // Deduplicate near-identical chunk contents and enforce context character budget
  const seenContentFingerprints = new Set<string>();
  const selected: RankedTeacherRagChunk[] = [];
  const docLines: string[] = [];
  const documentCitations: AiCitation[] = [];
  const citedTitles = new Set<string>();
  let usedChars = 0;

  for (const item of scored) {
    if (selected.length >= maxChunks) break;
    if (item.combinedScore < 0.09 && selected.length >= 2) break;

    const fingerprint = item.content.slice(0, 180).toLowerCase().replace(/\s+/g, " ");
    if (seenContentFingerprints.has(fingerprint)) continue;
    seenContentFingerprints.add(fingerprint);

    const snippet = item.content.slice(0, 1100);
    if (usedChars + snippet.length > maxContextChars && selected.length > 0) break;

    selected.push(item);
    usedChars += snippet.length;

    docLines.push(
      `[Document Source: "${item.sourceTitle}" | Course: ${item.courseCode} — ${item.courseTitle} | Relevance: ${(item.combinedScore * 100).toFixed(0)}%]\n${snippet}`,
    );

    const citationKey = `${item.courseCode}::${item.sourceTitle}`;
    if (!citedTitles.has(citationKey) && documentCitations.length < 6) {
      citedTitles.add(citationKey);
      documentCitations.push({
        sourceType:
          item.sourceType === "pdf" ? "pdf" : item.sourceType === "lesson" ? "lesson" : "resource",
        sourceTitle: `${item.courseCode}: ${item.sourceTitle}`,
        lessonId: item.lessonId,
        excerpt: snippet.slice(0, 160),
      });
    }
  }

  return {
    rankedChunks: selected,
    documentContextMarkdown:
      docLines.length > 0
        ? `### RETRIEVED EDUCATIONAL DOCUMENTS & COURSE MATERIALS\n\n${docLines.join("\n\n---\n\n")}`
        : "### RETRIEVED EDUCATIONAL DOCUMENTS & COURSE MATERIALS\n(No matching uploaded PDFs, Word documents, slides, or lesson texts were found for this query.)",
    documentCitations,
  };
}

function buildDeterministicGroundedTeacherFallback(params: {
  intent: TeacherQueryIntentAnalysis;
  scope: TeacherScopeResolution;
  analytics: StructuredTeacherAnalyticsOutput;
  rankedChunks: RankedTeacherRagChunk[];
}): string {
  const scopeHeading = params.scope.selectedCourse
    ? `${params.scope.selectedCourse.code} — ${params.scope.selectedCourse.title}`
    : `All Authorized Courses (${params.analytics.totalAuthorizedCourses})`;

  const lines: string[] = [
    `### Grounded Teacher Analytics — ${scopeHeading}`,
    "",
    `- **Authorized Courses in Scope:** ${params.analytics.totalAuthorizedCourses}`,
    `- **Unique Enrolled Students:** ${params.analytics.uniqueEnrolledStudentsCount} (${params.analytics.totalEnrollmentsCount} total course enrollments)`,
    `- **Average Course Completion:** ${params.analytics.overallAverageCompletionPercent}%`,
    `- **Average Exam Score:** ${params.analytics.overallAverageExamScore !== null ? `${params.analytics.overallAverageExamScore}%` : "No graded exam attempts yet"}`,
    `- **Average Assignment Score:** ${params.analytics.overallAverageAssignmentScore !== null ? `${params.analytics.overallAverageAssignmentScore}%` : "No graded assignments yet"}`,
  ];

  if (params.analytics.perCourseSummary.length > 0) {
    lines.push("", "#### Enrollment & Performance by Course:");
    for (const c of params.analytics.perCourseSummary) {
      lines.push(
        `- **${c.courseCode} — ${c.courseTitle}**: ${c.enrolledCount} student(s), ${c.avgCompletionPercent}% completion, exam avg ${c.avgExamScorePercent !== null ? `${c.avgExamScorePercent}%` : "N/A"}`,
      );
    }
  }

  if (params.intent.focusLowestGrades && params.analytics.rankedStudentsLowestFirst.length > 0) {
    lines.push("", "#### Students With the Lowest Grades:");
    for (const st of params.analytics.rankedStudentsLowestFirst.slice(0, 8)) {
      lines.push(
        `- **${st.fullName}** (${st.enrolledCourseCodes.join(", ")}): **${st.overallGradePercent}%** overall`,
      );
    }
  }

  if (params.intent.focusLastExam && params.analytics.lastExamAnalysis) {
    const ex = params.analytics.lastExamAnalysis;
    lines.push(
      "",
      `#### Latest Exam: ${ex.examTitle} (${ex.courseCode})`,
      `- **Graded Attempts:** ${ex.gradedCount} | **Average Score:** ${ex.averageScorePercent ?? "N/A"}% | **Pass Rate:** ${ex.passRatePercent ?? "N/A"}%`,
    );
  }

  if (params.rankedChunks.length > 0) {
    lines.push("", "#### Retrieved Course Material Excerpts:");
    for (const ch of params.rankedChunks.slice(0, 3)) {
      lines.push(`- **${ch.courseCode} — ${ch.sourceTitle}**: ${ch.content.slice(0, 220)}...`);
    }
  }

  return lines.join("\n");
}

/**
 * End-to-End Authenticated Teacher Hybrid RAG Execution Pipeline
 */
export async function executeTeacherHybridRagPipeline(params: {
  supabase: SupabaseClient<Database>;
  authenticatedTeacherId: string;
  prompt: string;
  mode: string;
  selectedCourseId?: string | null;
  selectedStudentId?: string | null;
  selectedLessonId?: string | null;
  mediaParts?: AiInlineMediaPart[];
}): Promise<
  | {
      ok: true;
      answer: string;
      citations: AiCitation[];
      provider: string;
      resolvedCourseIdForConversation: string | null;
      intent: TeacherQueryIntentAnalysis;
    }
  | {
      ok: false;
      status: number;
      error: string;
    }
> {
  // 1. Fetch ALL non-deleted courses belonging strictly to the authenticated teacher
  const { data: teacherCoursesRaw, error: coursesErr } = await params.supabase
    .from("courses")
    .select("id, code, title, category, status, passing_score, created_at")
    .eq("teacher_id", params.authenticatedTeacherId)
    .is("deleted_at", null)
    .order("created_at", { ascending: false });

  if (coursesErr) {
    return { ok: false, status: 500, error: coursesErr.message };
  }

  const authorizedCourses: AuthorizedCourseSummary[] = (teacherCoursesRaw ?? []).map((c) => ({
    id: c.id,
    code: c.code,
    title: c.title,
    category: c.category,
    status: c.status,
    passingScore: Number(c.passing_score ?? 60),
    createdAt: c.created_at,
  }));

  const allTeacherCourseIds = authorizedCourses.map((c) => c.id);

  // Fetch all enrollments & direct student assignments across the teacher's courses to verify student scope
  const [allEnrollmentsRes, directAssignedRes] = await Promise.all([
    allTeacherCourseIds.length > 0
      ? params.supabase
          .from("course_enrollments")
          .select("course_id, student_id, status, progress_percent, enrolled_at, last_accessed_at")
          .in("course_id", allTeacherCourseIds)
      : Promise.resolve({ data: [], error: null }),
    params.supabase
      .from("student_teacher_assignments")
      .select("student_id")
      .eq("teacher_id", params.authenticatedTeacherId),
  ]);

  const allEnrollments = allEnrollmentsRes.data ?? [];
  const allAuthorizedStudentIds = Array.from(
    new Set<string>([
      ...allEnrollments.map((e) => e.student_id),
      ...(directAssignedRes.data ?? []).map((a) => a.student_id),
    ]),
  );

  const studentProfilesRes =
    allAuthorizedStudentIds.length > 0
      ? await params.supabase
          .from("profiles")
          .select("id, full_name, email")
          .in("id", allAuthorizedStudentIds)
      : { data: [] as Array<{ id: string; full_name: string | null; email: string }> };

  const authorizedStudents: AuthorizedStudentSummary[] = (studentProfilesRes.data ?? []).map(
    (p) => ({
      id: p.id,
      fullName: p.full_name?.trim() || p.email,
      email: p.email,
    }),
  );

  // 2. Validate explicit courseId & studentId filters against teacher's authorized scope
  const scopeRes = resolveTeacherEntityFilters({
    teacherId: params.authenticatedTeacherId,
    prompt: params.prompt,
    authorizedCourses,
    authorizedStudents,
    selectedCourseId: params.selectedCourseId,
    selectedStudentId: params.selectedStudentId,
  });

  if (!scopeRes.ok) {
    return scopeRes;
  }

  // 3. Intent Detection & Query Understanding
  const intent = detectTeacherRagIntent(params.prompt, params.mode);
  const scopedCourses = scopeRes.selectedCourse ? [scopeRes.selectedCourse] : authorizedCourses;
  const effectiveCourseIds = scopeRes.effectiveCourseIds;
  const activeStudentFilter =
    scopeRes.selectedStudent?.id ?? scopeRes.inferredStudentFromQuery?.id ?? null;

  // 4. Incrementally index any un-indexed lessons/resources/assignment materials once (bounded & deduplicated)
  if (intent.needsDocumentRag && effectiveCourseIds.length > 0) {
    await syncUnindexedTeacherMaterials({
      supabase: params.supabase,
      teacherId: params.authenticatedTeacherId,
      courseIds: effectiveCourseIds,
      maxFilesPerSync: 3,
    }).catch(() => undefined);
  }

  // 5. Parallel Hybrid Retrieval: Structured SQL Records + Vector/FTS Document Chunks
  const realQueryEmbedding = await embedTextsWithConfiguredProvider([params.prompt], "query");
  const usesRealEmbeddings =
    realQueryEmbedding?.embeddings.length === 1 && realQueryEmbedding.embeddings[0]?.length === 1024;
  const queryEmbedding = usesRealEmbeddings
    ? realQueryEmbedding.embeddings[0]!
    : await embedQueryForRag(params.prompt);
  const rpcCourseFilter = scopeRes.selectedCourse?.id ?? null;

  const [examsRes, resultsRes, assignmentsRes, vectorRpcRes, lessonsFallbackRes] =
    await Promise.all([
      effectiveCourseIds.length > 0
        ? params.supabase
            .from("exams")
            .select(
              "id, course_id, title, status, total_points, passing_score, duration_minutes, created_at",
            )
            .in("course_id", effectiveCourseIds)
            .order("created_at", { ascending: false })
        : Promise.resolve({ data: [], error: null }),
      effectiveCourseIds.length > 0
        ? params.supabase
            .from("results")
            .select(
              "attempt_id, exam_id, course_id, student_id, earned_points, total_points, score_percent, passed, graded_at, is_published",
            )
            .in("course_id", effectiveCourseIds)
        : Promise.resolve({ data: [], error: null }),
      effectiveCourseIds.length > 0
        ? params.supabase
            .from("assignments")
            .select("id, course_id, title, max_points, due_at, is_published")
            .in("course_id", effectiveCourseIds)
        : Promise.resolve({ data: [], error: null }),
      effectiveCourseIds.length > 0
        ? usesRealEmbeddings
          ? params.supabase.rpc("match_teacher_document_chunks_v2", {
              p_query_embedding: formatPgVector(queryEmbedding),
              p_query_text: params.prompt,
              p_course_id: rpcCourseFilter,
              p_match_count: 14,
            })
          : params.supabase.rpc("match_teacher_document_chunks", {
              p_query_embedding: formatPgVector(queryEmbedding),
              p_query_text: params.prompt,
              p_course_id: rpcCourseFilter,
              p_match_count: 14,
            })
        : Promise.resolve({ data: null, error: null }),
      effectiveCourseIds.length > 0
        ? params.supabase
            .from("lessons")
            .select("id, course_id, title, summary, content_markdown")
            .in("course_id", effectiveCourseIds)
            .limit(80)
        : Promise.resolve({ data: [], error: null }),
    ]);

  const exams = examsRes.data ?? [];
  const examIds = exams.map((e) => e.id);
  const assignments = assignmentsRes.data ?? [];
  const assignmentIds = assignments.map((a) => a.id);

  const [attemptsRes, submissionsRes, directChunksRes] = await Promise.all([
    examIds.length > 0
      ? params.supabase
          .from("exam_attempts")
          .select(
            "id, exam_id, student_id, status, is_paused, paused_reason, violations_count, started_at, submitted_at",
          )
          .in("exam_id", examIds)
      : Promise.resolve({ data: [], error: null }),
    assignmentIds.length > 0
      ? params.supabase
          .from("assignment_submissions")
          .select(
            "id, assignment_id, student_id, status, grade_points, is_grade_published, submitted_at",
          )
          .in("assignment_id", assignmentIds)
      : Promise.resolve({ data: [], error: null }),
    // Fallback direct teacher-scoped chunk fetch when Migration 28 RPC is pending manual execution or returns 0 lexical matches
    effectiveCourseIds.length > 0 &&
    (Boolean(vectorRpcRes.error) || (vectorRpcRes.data ?? []).length < 4)
      ? params.supabase
          .from("ai_document_chunks")
          .select(
            "id, course_id, lesson_id, source_title, source_type, chunk_index, content, embedding",
          )
          .in("course_id", effectiveCourseIds)
          .limit(220)
      : Promise.resolve({ data: [], error: null }),
  ]);

  const scopedEnrollments = allEnrollments
    .filter((e) => effectiveCourseIds.includes(e.course_id))
    .map((e) => ({
      courseId: e.course_id,
      studentId: e.student_id,
      status: e.status,
      progressPercent: Number(e.progress_percent ?? 0),
      enrolledAt: e.enrolled_at,
      lastAccessedAt: e.last_accessed_at,
    }));

  const structuredAnalytics = assembleStructuredTeacherAnalytics(
    {
      courses: scopedCourses,
      students: authorizedStudents,
      enrollments: scopedEnrollments,
      exams: exams.map((ex) => ({
        id: ex.id,
        courseId: ex.course_id,
        title: ex.title,
        status: ex.status,
        totalPoints: Number(ex.total_points ?? 100),
        passingScore: Number(ex.passing_score ?? 60),
        durationMinutes: Number(ex.duration_minutes ?? 30),
        createdAt: ex.created_at,
      })),
      attempts: (attemptsRes.data ?? []).map((a) => ({
        id: a.id,
        examId: a.exam_id,
        studentId: a.student_id,
        status: a.status,
        isPaused: Boolean(a.is_paused),
        pausedReason: a.paused_reason,
        violationsCount: Number(a.violations_count ?? 0),
        startedAt: a.started_at,
        submittedAt: a.submitted_at,
      })),
      results: (resultsRes.data ?? []).map((r) => ({
        attemptId: r.attempt_id,
        examId: r.exam_id,
        courseId: r.course_id,
        studentId: r.student_id,
        earnedPoints: Number(r.earned_points ?? 0),
        totalPoints: Number(r.total_points ?? 100),
        scorePercent: Number(r.score_percent ?? 0),
        passed: Boolean(r.passed),
        gradedAt: r.graded_at,
        isPublished: Boolean(r.is_published),
      })),
      assignments: assignments.map((a) => ({
        id: a.id,
        courseId: a.course_id,
        title: a.title,
        maxPoints: Number(a.max_points ?? 100),
        dueAt: a.due_at,
        isPublished: Boolean(a.is_published),
      })),
      submissions: (submissionsRes.data ?? []).map((s) => ({
        id: s.id,
        assignmentId: s.assignment_id,
        studentId: s.student_id,
        status: s.status,
        gradePoints: s.grade_points !== null ? Number(s.grade_points) : null,
        isGradePublished: Boolean(s.is_grade_published),
        submittedAt: s.submitted_at,
      })),
    },
    {
      filterStudentId: activeStudentFilter,
      focusCourseId: scopeRes.selectedCourse?.id ?? scopeRes.inferredCourseFromQuery?.id ?? null,
    },
  );

  // Combine RPC vector chunks + fallback chunks + lesson summaries
  const courseLookup = new Map(scopedCourses.map((c) => [c.id, c]));
  const rawChunkMap = new Map<string, RawDocumentChunkCandidate>();

  for (const row of vectorRpcRes.data ?? []) {
    if (!courseLookup.has(row.course_id)) continue; // Double-verify teacher course ownership!
    if (params.selectedLessonId && row.lesson_id && row.lesson_id !== params.selectedLessonId) {
      continue;
    }
    rawChunkMap.set(row.chunk_id, {
      chunkId: row.chunk_id,
      courseId: row.course_id,
      courseCode: row.course_code,
      courseTitle: row.course_title,
      lessonId: row.lesson_id,
      sourceTitle: row.source_title,
      sourceType: row.source_type,
      chunkIndex: row.chunk_index,
      content: row.content,
      semanticScore: Number(row.semantic_score ?? 0),
      lexicalScore: Number(row.lexical_score ?? 0),
    });
  }

  for (const ch of directChunksRes.data ?? []) {
    if (rawChunkMap.has(ch.id)) continue;
    const cMeta = courseLookup.get(ch.course_id);
    if (!cMeta) continue;
    if (params.selectedLessonId && ch.lesson_id && ch.lesson_id !== params.selectedLessonId) {
      continue;
    }
    rawChunkMap.set(ch.id, {
      chunkId: ch.id,
      courseId: ch.course_id,
      courseCode: cMeta.code,
      courseTitle: cMeta.title,
      lessonId: ch.lesson_id,
      sourceTitle: ch.source_title,
      sourceType: ch.source_type,
      chunkIndex: ch.chunk_index,
      content: ch.content,
      embedding: ch.embedding,
    });
  }

  for (const les of lessonsFallbackRes.data ?? []) {
    if (params.selectedLessonId && les.id !== params.selectedLessonId) continue;
    const cMeta = courseLookup.get(les.course_id);
    if (!cMeta) continue;
    const text = [les.summary, les.content_markdown].filter(Boolean).join("\n").trim();
    if (text.length < 20) continue;
    const syntheticId = `lesson-inline:${les.id}`;
    if (!rawChunkMap.has(syntheticId)) {
      rawChunkMap.set(syntheticId, {
        chunkId: syntheticId,
        courseId: les.course_id,
        courseCode: cMeta.code,
        courseTitle: cMeta.title,
        lessonId: les.id,
        sourceTitle: `Lesson: ${les.title}`,
        sourceType: "lesson",
        chunkIndex: 0,
        content: text.slice(0, 1400),
      });
    }
  }

  const rankedDocs = rankAndFilterRagChunks({
    chunks: Array.from(rawChunkMap.values()),
    queryEmbedding,
    queryText: params.prompt,
    expandedTerms: intent.expandedTerms,
    preferredCourseId: scopeRes.selectedCourse?.id ?? scopeRes.inferredCourseFromQuery?.id ?? null,
    maxChunks: intent.primaryIntent === "document_rag" ? 12 : 7,
    maxContextChars: intent.primaryIntent === "document_rag" ? 9500 : 5500,
  });

  // Merge citations cleanly based on intent relevance
  const combinedCitations: AiCitation[] = [];
  if (intent.needsDocumentRag && rankedDocs.documentCitations.length > 0) {
    combinedCitations.push(...rankedDocs.documentCitations);
  }
  if (intent.needsStructuredSql) {
    combinedCitations.push(...structuredAnalytics.structuredCitations);
  }
  if (combinedCitations.length === 0) {
    combinedCitations.push(...structuredAnalytics.structuredCitations);
  }
  const finalCitations = combinedCitations.slice(0, 8);

  // 6. Context Assembly & Grounded Groq Generation
  const platformHelp = getVerifiedPlatformHelpContext();
  const scopeBanner = [
    `Active Retrieval Scope: ${
      scopeRes.selectedCourse
        ? `SINGLE COURSE FILTER (${scopeRes.selectedCourse.code} — "${scopeRes.selectedCourse.title}")`
        : `ALL AUTHORIZED TEACHER COURSES (${authorizedCourses.length} courses)`
    }`,
    scopeRes.selectedStudent
      ? `Explicit Student Filter: ${scopeRes.selectedStudent.fullName} (${scopeRes.selectedStudent.email})`
      : scopeRes.inferredStudentFromQuery
        ? `Detected Student Mention in Question: ${scopeRes.inferredStudentFromQuery.fullName} (${scopeRes.inferredStudentFromQuery.email})`
        : "Student Filter: All Enrolled Students",
    `Detected Query Intent: ${intent.primaryIntent} (Mode: ${params.mode})`,
  ].join("\n");

  const systemInstruction = [
    "You are Learnix AI Teacher Assistant — an authoritative, data-grounded academic RAG assistant.",
    "Respond in the exact same language used by the teacher (Arabic -> Arabic, English -> English, French -> French, German -> German, Italian -> Italian).",
    "CRITICAL GROUNDING & ANTI-FABRICATION RULES:",
    "1. Answer strictly using the AUTHORIZED TEACHER DATABASE RECORDS and RETRIEVED EDUCATIONAL DOCUMENTS provided below.",
    "2. When no specific course filter is active, use data across ALL of the teacher's authorized courses — NEVER limit your answer to only the most recently created course.",
    "3. Distinguish clearly between unique enrolled students across courses vs total course enrollment rows when a student is enrolled in multiple courses.",
    "4. NEVER invent or fabricate student names, grades, exam scores, enrollment counts, or document facts. If no exams, grades, or uploaded documents exist for what the teacher asked, state clearly what is missing.",
    "5. Reference the specific course codes/titles, exam titles, student names, or document titles that support your answer.",
    buildLearnixScopeAndRedirectionPolicy(),
  ].join("\n");

  const assembledPrompt = [
    scopeBanner,
    "",
    structuredAnalytics.structuredContextMarkdown,
    "",
    rankedDocs.documentContextMarkdown,
    "",
    platformHelp.contextBlock,
    "",
    `Teacher Question / Request:\n${params.prompt}`,
  ].join("\n");

  const fallbackResponse = buildDeterministicGroundedTeacherFallback({
    intent,
    scope: scopeRes,
    analytics: structuredAnalytics,
    rankedChunks: rankedDocs.rankedChunks,
  });

  const aiResult = await callServerAiProvider({
    systemInstruction,
    userPrompt: assembledPrompt,
    fallbackResponse,
    mediaParts: params.mediaParts,
  });

  return {
    ok: true,
    answer: aiResult.text,
    citations: finalCitations,
    provider: aiResult.provider,
    resolvedCourseIdForConversation:
      scopeRes.selectedCourse?.id ?? scopeRes.inferredCourseFromQuery?.id ?? null,
    intent,
  };
}
