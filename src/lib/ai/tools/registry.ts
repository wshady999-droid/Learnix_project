export type LearnixToolAccess = "public" | "student" | "teacher" | "admin";

export interface LearnixToolMetadata {
  name: string;
  access: LearnixToolAccess[];
  write: boolean;
  confirmationRequired: boolean;
  authorization: string;
}

export const LEARNIX_TOOL_REGISTRY: readonly LearnixToolMetadata[] = [
  { name: "search_published_courses", access: ["public", "student", "teacher", "admin"], write: false, confirmationRequired: false, authorization: "Public catalog only." },
  { name: "get_published_course_details", access: ["public", "student", "teacher", "admin"], write: false, confirmationRequired: false, authorization: "Public published metadata only." },
  { name: "search_enrolled_course_content", access: ["student"], write: false, confirmationRequired: false, authorization: "Authenticated enrollment membership is required." },
  { name: "get_my_grades", access: ["student"], write: false, confirmationRequired: false, authorization: "Owner-only private results." },
  { name: "get_my_academic_report", access: ["student"], write: false, confirmationRequired: false, authorization: "Owner-only academic snapshot." },
  { name: "get_my_assignments", access: ["student"], write: false, confirmationRequired: false, authorization: "Owner-only assignment scope." },
  { name: "get_my_exams", access: ["student"], write: false, confirmationRequired: false, authorization: "Owner-only exam scope." },
  { name: "get_course_duration", access: ["public", "student", "teacher", "admin"], write: false, confirmationRequired: false, authorization: "Published or authorized course scope." },
  { name: "get_platform_help_and_navigation", access: ["public", "student", "teacher", "admin"], write: false, confirmationRequired: false, authorization: "Static verified platform guide." },
  { name: "teacher_rag", access: ["teacher", "admin"], write: false, confirmationRequired: false, authorization: "Course ownership or admin scope." },
];

export function isToolAllowedForRole(
  toolName: string,
  role: LearnixToolAccess,
): boolean {
  return LEARNIX_TOOL_REGISTRY.some(
    (tool) => tool.name === toolName && tool.access.includes(role),
  );
}
