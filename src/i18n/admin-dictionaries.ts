import type { Locale } from "@/lib/preferences";

export interface AdminDictionary {
  nav: {
    groupGovernance: string;
    groupAcademic: string;
    groupOperations: string;
    overview: string;
    users: string;
    departments: string;
    courses: string;
    schedule: string;
    analytics: string;
    reviews: string;
    security: string;
    notifications: string;
    settings: string;
  };
  common: {
    searchPlaceholder: string;
    allFilter: string;
    active: string;
    suspended: string;
    pending: string;
    approved: string;
    rejected: string;
    published: string;
    draft: string;
    archived: string;
    actions: string;
    confirm: string;
    cancel: string;
    delete: string;
    edit: string;
    create: string;
    save: string;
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
    totalStudents: string;
    totalTeachers: string;
    totalCourses: string;
    activeUsers: string;
    totalExaminations: string;
    completionRate: string;
    platformActivityCount: string;
    activityChartTitle: string;
    activityChartDescription: string;
    completionChartTitle: string;
    completionChartDescription: string;
    recentAuditTitle: string;
    recentAuditDescription: string;
  };
  users: {
    title: string;
    subtitle: string;
    tabUsers: string;
    tabBulkImport: string;
    addUserButton: string;
    addUserDialogTitle: string;
    addUserDialogDescription: string;
    fullNameLabel: string;
    emailLabel: string;
    roleLabel: string;
    phoneLabel: string;
    departmentLabel: string;
    levelLabel: string;
    sendPasswordReset: string;
    passwordResetSentToast: string;
    activateAccount: string;
    suspendAccount: string;
    statusUpdatedToast: string;
    roleUpdatedToast: string;
    viewDetailsAndActivity: string;
    activityHistoryTitle: string;
    customPermissionsTitle: string;
    grantPermission: string;
    revokePermission: string;
    permissionUpdatedToast: string;
    bulkImportTitle: string;
    bulkImportDescription: string;
    bulkTemplateDownload: string;
    bulkUploadLabel: string;
    bulkValidateButton: string;
    bulkImportValidButton: string;
    bulkValidRowsCount: string;
    bulkIssuesCount: string;
    bulkSuccessToast: string;
    bulkServiceKeyRequiredNote: string;
  };
  departments: {
    title: string;
    subtitle: string;
    tabDepartments: string;
    tabLevels: string;
    tabClasses: string;
    tabAssignments: string;
    createDepartment: string;
    createLevel: string;
    createClass: string;
    createAssignment: string;
    codeLabel: string;
    nameLabel: string;
    descriptionLabel: string;
    headTeacherLabel: string;
    rankOrderLabel: string;
    academicYearLabel: string;
    maxCapacityLabel: string;
    advisorTeacherLabel: string;
    studentLabel: string;
    teacherLabel: string;
    classLabel: string;
    safeDeleteConfirmTitle: string;
    safeDeleteConfirmDescription: string;
    savedToast: string;
    deletedToast: string;
  };
  courses: {
    title: string;
    subtitle: string;
    courseTitleCol: string;
    categoryCol: string;
    teacherCol: string;
    statusCol: string;
    enrollmentsCol: string;
    ratingCol: string;
    approvePublish: string;
    setDraft: string;
    archiveCourse: string;
    assignTeacher: string;
    courseUpdatedToast: string;
  };
  schedule: {
    title: string;
    subtitle: string;
    tabTimetable: string;
    tabAttendance: string;
    addScheduleSlot: string;
    dayOfWeekLabel: string;
    startTimeLabel: string;
    endTimeLabel: string;
    roomLabel: string;
    presentCount: string;
    absentCount: string;
    lateCount: string;
    excusedCount: string;
    absenceRate: string;
    days: readonly string[];
  };
  analytics: {
    title: string;
    subtitle: string;
    studentPerformanceTitle: string;
    classComparisonTitle: string;
    difficultSubjectsTitle: string;
    passFailRateTitle: string;
    teacherPerformanceTitle: string;
    monthlyPerformanceTitle: string;
    coursePopularityTitle: string;
    passedLabel: string;
    failedLabel: string;
    avgScoreLabel: string;
    enrollmentsLabel: string;
  };
  security: {
    title: string;
    subtitle: string;
    tabAuditLogs: string;
    tabLoginAttempts: string;
    tabDevices: string;
    tabRolePermissions: string;
    tabBackups: string;
    actorCol: string;
    actionCol: string;
    entityCol: string;
    ipDeviceCol: string;
    timestampCol: string;
    trustDevice: string;
    untrustDevice: string;
    backupStatusHealthy: string;
    backupPitrTitle: string;
    backupPitrDescription: string;
    backupRlsVerificationTitle: string;
    backupRlsVerificationDescription: string;
  };
  notifications: {
    title: string;
    subtitle: string;
    tabAnnouncements: string;
    tabContactMessages: string;
    nonReplyableDescription: string;
    composeTitle: string;
    audienceLabel: string;
    audienceAllStudents: string;
    audienceAllTeachers: string;
    audienceAllUsers: string;
    audienceDepartment: string;
    audienceClass: string;
    audienceIndividual: string;
    audienceOneStudent: string;
    audienceOneTeacher: string;
    typeLabel: string;
    titleLabel: string;
    bodyLabel: string;
    scheduleForLabel: string;
    isAnnouncementLabel: string;
    selectStudentLabel: string;
    selectTeacherLabel: string;
    selectStudentPlaceholder: string;
    selectTeacherPlaceholder: string;
    titlePlaceholder: string;
    bodyPlaceholder: string;
    officialReadOnlyNotice: string;
    sendNotificationButton: string;
    sentSuccessToast: string;
    historyTitle: string;
    historyDescription: string;
    deliveryReadHeader: string;
    sentAtHeader: string;
    actionsHeader: string;
    announcementBadge: string;
    readCountSuffix: string;
    hideAnnouncementAria: string;
    hideAnnouncementTitle: string;
    confirmHideAnnouncement: string;
    announcementHiddenToast: string;
    contactMessagesTitle: string;
    contactMessagesDescription: string;
    noContactInquiries: string;
    contactInquiriesEmptyDescription: string;
    senderHeader: string;
    subjectHeader: string;
    messageHeader: string;
    submittedHeader: string;
    hideContactMessageAria: string;
    hideContactMessageTitle: string;
    confirmHideContactMessage: string;
    contactMessageHiddenToast: string;
  };
  settings: {
    title: string;
    subtitle: string;
    platformIdentityTitle: string;
    platformNameLabel: string;
    taglineLabel: string;
    defaultLocaleLabel: string;
    defaultThemeLabel: string;
    securityPolicyTitle: string;
    maxExamViolationsLabel: string;
    requireTeacherApprovalLabel: string;
    allowStudentSelfEnrollmentLabel: string;
    maintenanceModeLabel: string;
    saveSettingsButton: string;
    settingsSavedToast: string;
  };
}

const en: AdminDictionary = {
  nav: {
    groupGovernance: "Governance",
    groupAcademic: "Academic Operations",
    groupOperations: "Security & System",
    overview: "Overview",
    users: "Users & Approvals",
    departments: "Departments & Classes",
    courses: "Courses Catalog",
    schedule: "Schedule & Attendance",
    analytics: "Analytics & Reports",
    reviews: "Review Moderation",
    security: "Security & Audit",
    notifications: "Notifications",
    settings: "Platform Settings",
  },
  common: {
    searchPlaceholder: "Search records…",
    allFilter: "All",
    active: "Active",
    suspended: "Suspended",
    pending: "Pending",
    approved: "Approved",
    rejected: "Rejected",
    published: "Published",
    draft: "Draft",
    archived: "Archived",
    actions: "Actions",
    confirm: "Confirm",
    cancel: "Cancel",
    delete: "Delete",
    edit: "Edit",
    create: "Create",
    save: "Save Changes",
    exportExcel: "Export Excel (CSV)",
    exportPdf: "Export PDF Report",
    pageOf: "Page",
    previous: "Previous",
    next: "Next",
    noRecordsTitle: "No records found",
    noRecordsDescription:
      "Records from the Supabase database will appear here as soon as they are created.",
  },
  overview: {
    title: "Admin Control Center",
    subtitle: "Live platform metrics, user governance, academic progress, and system telemetry.",
    totalStudents: "Total Students",
    totalTeachers: "Total Teachers",
    totalCourses: "Total Courses",
    activeUsers: "Active Accounts",
    totalExaminations: "Total Examinations",
    completionRate: "Course Completion Rate",
    platformActivityCount: "Logged Audit Events",
    activityChartTitle: "Platform Activity & Study Telemetry",
    activityChartDescription: "Real-time distribution of platform accounts and academic resources.",
    completionChartTitle: "Enrollment & Completion Breakdown",
    completionChartDescription: "Live status of student course enrollments across the platform.",
    recentAuditTitle: "Recent Administrative & Security Activity",
    recentAuditDescription: "Latest verified events recorded in public.audit_logs.",
  },
  users: {
    title: "User & Role Management",
    subtitle:
      "Provision accounts, import student cohorts via Excel/CSV, and manage granular permissions.",
    tabUsers: "All Users",
    tabBulkImport: "Excel / CSV Bulk Import",
    addUserButton: "Add User",
    addUserDialogTitle: "Create Platform User Account",
    addUserDialogDescription:
      "Creates a verified account in Supabase Auth and assigns their authoritative profile role.",
    fullNameLabel: "Full Name",
    emailLabel: "Email Address",
    roleLabel: "Assigned Role",
    phoneLabel: "Phone Number",
    departmentLabel: "Department",
    levelLabel: "Educational Level",
    sendPasswordReset: "Send Password Reset Email",
    passwordResetSentToast: "Password reset email dispatched via Supabase Auth.",
    activateAccount: "Activate Account",
    suspendAccount: "Suspend Account",
    statusUpdatedToast: "User account status updated.",
    roleUpdatedToast: "User role updated.",
    viewDetailsAndActivity: "Inspect & Permissions",
    activityHistoryTitle: "Individual Activity History",
    customPermissionsTitle: "Custom Permission Overrides",
    grantPermission: "Grant",
    revokePermission: "Revoke",
    permissionUpdatedToast: "User permission override updated.",
    bulkImportTitle: "Bulk Student & Teacher Import (Excel / CSV)",
    bulkImportDescription:
      "Upload a spreadsheet (.csv / .txt exported from Excel) with columns: full_name, email, role, phone, department_code, level_code. All rows are validated before import.",
    bulkTemplateDownload: "Download Excel CSV Template",
    bulkUploadLabel: "Select Spreadsheet File (.csv, .tsv) or Paste Rows",
    bulkValidateButton: "Validate Records",
    bulkImportValidButton: "Import Validated Accounts",
    bulkValidRowsCount: "Valid rows ready to import",
    bulkIssuesCount: "Validation errors found",
    bulkSuccessToast: "Bulk user import completed.",
    bulkServiceKeyRequiredNote:
      "Note: Direct Auth account creation without email confirmation requires SUPABASE_SECRET_KEY in .env.local; otherwise standard signup invitations are dispatched.",
  },
  departments: {
    title: "Departments, Levels & Classes",
    subtitle:
      "Manage academic departments, educational levels, student cohorts, and teacher-student assignments.",
    tabDepartments: "Departments",
    tabLevels: "Educational Levels",
    tabClasses: "Classes / Cohorts",
    tabAssignments: "Teacher-Student Assignments",
    createDepartment: "New Department",
    createLevel: "New Educational Level",
    createClass: "New Class",
    createAssignment: "Assign Student to Teacher",
    codeLabel: "Code",
    nameLabel: "Name",
    descriptionLabel: "Description",
    headTeacherLabel: "Head Teacher",
    rankOrderLabel: "Level Order",
    academicYearLabel: "Academic Year",
    maxCapacityLabel: "Max Capacity",
    advisorTeacherLabel: "Advisor Teacher",
    studentLabel: "Student",
    teacherLabel: "Teacher",
    classLabel: "Class Cohort",
    safeDeleteConfirmTitle: "Confirm Safe Deletion",
    safeDeleteConfirmDescription:
      "Are you sure you want to delete this record? Dependent classes or courses referencing it will prevent unsafe deletion.",
    savedToast: "Academic structure record saved.",
    deletedToast: "Record deleted safely.",
  },
  courses: {
    title: "Course Governance & Catalog",
    subtitle:
      "Review all platform courses, approve or archive curricula, reassign instructors, and monitor enrollments and ratings.",
    courseTitleCol: "Course",
    categoryCol: "Category",
    teacherCol: "Instructor",
    statusCol: "Status",
    enrollmentsCol: "Enrollments",
    ratingCol: "Avg Rating",
    approvePublish: "Approve & Publish",
    setDraft: "Move to Draft",
    archiveCourse: "Archive",
    assignTeacher: "Reassign Teacher",
    courseUpdatedToast: "Course governance settings updated.",
  },
  schedule: {
    title: "Schedules & Attendance Monitoring",
    subtitle:
      "Manage weekly class timetables, teacher/student schedules, and monitor attendance and absence metrics.",
    tabTimetable: "Class & Teacher Schedules",
    tabAttendance: "Attendance & Absence Records",
    addScheduleSlot: "Add Timetable Slot",
    dayOfWeekLabel: "Day of Week",
    startTimeLabel: "Start Time",
    endTimeLabel: "End Time",
    roomLabel: "Room / Virtual Link",
    presentCount: "Present",
    absentCount: "Absent",
    lateCount: "Late",
    excusedCount: "Excused",
    absenceRate: "Overall Absence Rate",
    days: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
  },
  analytics: {
    title: "Analytics & Executive Reports",
    subtitle:
      "Comprehensive student performance, class comparisons, difficult subject diagnostics, pass/fail rates, teacher performance, and PDF/Excel exports.",
    studentPerformanceTitle: "Student Performance Summary",
    classComparisonTitle: "Department & Class Cohort Comparison",
    difficultSubjectsTitle: "Difficult Subject & Exam Analysis (Lowest Avg Scores)",
    passFailRateTitle: "Examination Pass vs. Failure Distribution",
    teacherPerformanceTitle: "Instructor Performance & Rating Report",
    monthlyPerformanceTitle: "Monthly Enrollment & Exam Activity",
    coursePopularityTitle: "Course Popularity & Completion Analytics",
    passedLabel: "Passed",
    failedLabel: "Failed",
    avgScoreLabel: "Average Score",
    enrollmentsLabel: "Enrollments",
  },
  security: {
    title: "Security, Sessions & Audit Control",
    subtitle:
      "Monitor login attempts, registered user devices, immutable audit logs, role-permission mappings, and database backup posture.",
    tabAuditLogs: "Audit Trail",
    tabLoginAttempts: "Login & Auth Events",
    tabDevices: "Active Devices & Sessions",
    tabRolePermissions: "Role Permissions Matrix",
    tabBackups: "Backup Status & DR Plan",
    actorCol: "Actor",
    actionCol: "Action",
    entityCol: "Entity",
    ipDeviceCol: "Client / IP",
    timestampCol: "Timestamp (UTC)",
    trustDevice: "Mark Trusted",
    untrustDevice: "Revoke Trust",
    backupStatusHealthy: "PostgreSQL 17 WAL Archiving & Daily Snapshots Active",
    backupPitrTitle: "Automated Backups & Point-in-Time Recovery (PITR)",
    backupPitrDescription:
      "Supabase PostgreSQL maintains automated daily backups and transaction log archiving. Schema migrations are tracked deterministically in supabase/migrations/.",
    backupRlsVerificationTitle: "Row-Level Security & Secret Isolation Posture",
    backupRlsVerificationDescription:
      "100% of public tables enforce Row-Level Security (RLS). Sensitive credentials and service_role keys are isolated strictly on the server.",
  },
  notifications: {
    title: "Notification & Announcement Center",
    subtitle:
      "Broadcast targeted notifications or scheduled announcements to all students, all teachers, specific classes, or individual users.",
    tabAnnouncements: "Announcements & Alerts",
    tabContactMessages: "Public Contact Messages",
    nonReplyableDescription: "Admin announcements cannot be replied to by students or teachers.",
    composeTitle: "Compose Notification / Announcement",
    audienceLabel: "Target Audience",
    audienceAllStudents: "All Students",
    audienceAllTeachers: "All Teachers",
    audienceAllUsers: "All Platform Users",
    audienceDepartment: "Specific Department",
    audienceClass: "Specific Class Cohort",
    audienceIndividual: "Individual User",
    audienceOneStudent: "One Student",
    audienceOneTeacher: "One Teacher",
    typeLabel: "Category",
    titleLabel: "Notification Title",
    bodyLabel: "Message Content",
    scheduleForLabel: "Schedule Delivery (Optional UTC/Local Time)",
    isAnnouncementLabel: "Pin as Official Platform Announcement",
    selectStudentLabel: "Select Student *",
    selectTeacherLabel: "Select Teacher *",
    selectStudentPlaceholder: "— Select a Student —",
    selectTeacherPlaceholder: "— Select a Teacher —",
    titlePlaceholder: "Official Platform Announcement...",
    bodyPlaceholder: "Write your announcement message...",
    officialReadOnlyNotice:
      "Published as an official read-only announcement created by your administrator account.",
    sendNotificationButton: "Dispatch Notification",
    sentSuccessToast: "Notification dispatched to recipients.",
    historyTitle: "Broadcast & Scheduled Notification History",
    historyDescription:
      "Announcements created by your administrator account, with live delivery and read receipt counts.",
    deliveryReadHeader: "Delivery / Read",
    sentAtHeader: "Sent At",
    actionsHeader: "Actions",
    announcementBadge: "Announcement",
    readCountSuffix: "read",
    hideAnnouncementAria: "Hide announcement from my history",
    hideAnnouncementTitle: "Hide from my history",
    confirmHideAnnouncement: "Hide this announcement from your admin history only?",
    announcementHiddenToast: "Announcement hidden from your history.",
    contactMessagesTitle: "Public Contact Form Submissions",
    contactMessagesDescription: "Messages submitted via the public Contact page.",
    noContactInquiries: "No Contact Inquiries",
    contactInquiriesEmptyDescription: "Visitors who submit the public Contact form appear here.",
    senderHeader: "Sender",
    subjectHeader: "Subject",
    messageHeader: "Message",
    submittedHeader: "Submitted",
    hideContactMessageAria: "Hide contact message from my view",
    hideContactMessageTitle: "Hide from my view",
    confirmHideContactMessage: "Hide this contact message from your admin view only?",
    contactMessageHiddenToast: "Contact message hidden from your view.",
  },
  settings: {
    title: "Admin Platform Settings",
    subtitle:
      "Configure global platform identity, language and theme defaults, exam security thresholds, and user registration policies.",
    platformIdentityTitle: "Platform Information & Regional Defaults",
    platformNameLabel: "Platform Name",
    taglineLabel: "Brand Tagline",
    defaultLocaleLabel: "Default Interface Language",
    defaultThemeLabel: "Default Theme Preference",
    securityPolicyTitle: "Security & Academic Policies",
    maxExamViolationsLabel: "Default Max Allowed Exam Violations",
    requireTeacherApprovalLabel: "Require Admin Approval for Teacher Registrations",
    allowStudentSelfEnrollmentLabel: "Allow Students to Self-Enroll in Published Courses",
    maintenanceModeLabel: "Enable Maintenance Banner",
    saveSettingsButton: "Save Platform Settings",
    settingsSavedToast: "Global platform settings updated and audited.",
  },
};

const ar: AdminDictionary = {
  nav: {
    groupGovernance: "الحوكمة والإدارة",
    groupAcademic: "العمليات الأكاديمية",
    groupOperations: "الأمان والنظام",
    overview: "نظرة عامة",
    users: "المستخدمون والموافقات",
    departments: "الأقسام والفصول",
    courses: "إدارة الدورات",
    schedule: "الجداول والحضور",
    analytics: "التحليلات والتقارير",
    reviews: "إشراف المراجعات",
    security: "الأمان وسجل التدقيق",
    notifications: "الإشعارات والإعلانات",
    settings: "إعدادات المنصة",
  },
  common: {
    searchPlaceholder: "بحث في السجلات…",
    allFilter: "الكل",
    active: "نشط",
    suspended: "موقوف",
    pending: "قيد الانتظار",
    approved: "معتمد",
    rejected: "مرفوض",
    published: "منشور",
    draft: "مسودة",
    archived: "مؤرشف",
    actions: "الإجراءات",
    confirm: "تأكيد",
    cancel: "إلغاء",
    delete: "حذف",
    edit: "تعديل",
    create: "إنشاء",
    save: "حفظ التغييرات",
    exportExcel: "تصدير Excel (CSV)",
    exportPdf: "تصدير تقرير PDF",
    pageOf: "صفحة",
    previous: "السابق",
    next: "التالي",
    noRecordsTitle: "لا توجد سجلات",
    noRecordsDescription: "ستظهر السجلات من قاعدة بيانات Supabase هنا فور إنشائها.",
  },
  overview: {
    title: "مركز تحكم مدير النظام",
    subtitle: "مؤشرات المنصة المباشرة، حوكمة المستخدمين، التقدم الأكاديمي، ومراقبة الأداء.",
    totalStudents: "إجمالي الطلاب",
    totalTeachers: "إجمالي المعلمين",
    totalCourses: "إجمالي الدورات",
    activeUsers: "الحسابات النشطة",
    totalExaminations: "إجمالي الاختبارات",
    completionRate: "معدل إكمال الدورات",
    platformActivityCount: "أحداث التدقيق المسجلة",
    activityChartTitle: "نشاط المنصة وقياسات الدراسة",
    activityChartDescription: "توزيع فوري لحسابات المنصة والمصادر الأكاديمية.",
    completionChartTitle: "تفصيل التسجيل وإكمال الدورات",
    completionChartDescription: "الحالة المباشرة لتسجيل الطلاب في الدورات عبر المنصة.",
    recentAuditTitle: "النشاط الإداري والأمني الأخير",
    recentAuditDescription: "أحدث الأحداث المؤكدة المسجلة في السجل العام لتدقيق المنصة.",
  },
  users: {
    title: "إدارة المستخدمين والأدوار",
    subtitle: "توفير الحسابات، واستيراد مجموعات الطلاب عبر Excel/CSV، وإدارة الأذونات التفصيلية.",
    tabUsers: "جميع المستخدمين",
    tabBulkImport: "استيراد جماعي Excel / CSV",
    addUserButton: "إضافة مستخدم",
    addUserDialogTitle: "إنشاء حساب مستخدم منصة",
    addUserDialogDescription: "ينشئ حساباً موثقاً في Supabase auth ويassign دورًا رسميًا لملف التعريف.",
    fullNameLabel: "الاسم الكامل",
    emailLabel: "البريد الإلكتروني",
    roleLabel: "الدور المعين",
    phoneLabel: "رقم الهاتف",
    departmentLabel: "القسم",
    levelLabel: "المستوى التعليمي",
    sendPasswordReset: "إرسال بريد إلكتروني لإعادة تعيين كلمة المرور",
    passwordResetSentToast: "تم إرسال بريد إعادة تعيين كلمة المرور عبر Supabase auth.",
    activateAccount: "تفعيل الحساب",
    suspendAccount: "تعليق الحساب",
    statusUpdatedToast: "تم تحديث حالة حساب المستخدم.",
    roleUpdatedToast: "تم تحديث دور المستخدم.",
    viewDetailsAndActivity: "عرض التفاصيل والأذونات",
    activityHistoryTitle: "سجل النشاط الفردي",
    customPermissionsTitle: "تجاوز الأذونات المخصصة",
    grantPermission: "منح",
    revokePermission: "سحب",
    permissionUpdatedToast: "تم تحديث تجاوز إذن المستخدم.",
    bulkImportTitle: "استيراد جماعي للطلاب والمعلمين (Excel / CSV)",
    bulkImportDescription:
      "ارفع جدول بيانات (.csv / .txt صدر من Excel) بأعمدة: full_name, email, role, phone, department_code, level_code. يتم التحقق من جميع الصفوف قبل الاستيراد.",
    bulkTemplateDownload: "تحميل قالب Excel CSV",
    bulkUploadLabel: "اختر ملف جدول بيانات (.csv, .tsv) أو ألصق الصفوف",
    bulkValidateButton: "التحقق من السجلات",
    bulkImportValidButton: "استيراد الحسابات المؤكدة",
    bulkValidRowsCount: "صفوف صالحة جاهزة للاستيراد",
    bulkIssuesCount: "أخطاء التحقق موجودة",
    bulkSuccessToast: "اكتمل الاستيراد الجماعي للمستخدمين.",
    bulkServiceKeyRequiredNote:
      "ملاحظة: إنشاء حساب auth مباشر دون تأكيد بريد إلكتروني يتطلب SUPABASE_SECRET_KEY في .env.local; وإلا يتم إرسال دعوات التسجيل القياسية.",
  },
  departments: {
    title: "الأقسام، المستويات والفصول",
    subtitle:
      "إدارة الأقسام الأكاديمية، المستويات التعليمية، مجموعات الطلاب، وتعيينات المعلم-الطالب.",
    tabDepartments: "الأقسام",
    tabLevels: "المستويات التعليمية",
    tabClasses: "الفصول / المجموعات",
    tabAssignments: "تعيينات المعلم-الطالب",
    createDepartment: "قسم جديد",
    createLevel: "مستوى تعليمي جديد",
    createClass: "فصل جديد",
    createAssignment: "تعيين طالب لمعلم",
    codeLabel: "الكود",
    nameLabel: "الاسم",
    descriptionLabel: "الوصف",
    headTeacherLabel: "رئيس المعلمين",
    rankOrderLabel: "ترتيب المستوى",
    academicYearLabel: "السنة الدراسية",
    maxCapacityLabel: "السعة القصوى",
    advisorTeacherLabel: "المعلم المرشد",
    studentLabel: "الطالب",
    teacherLabel: "المعلم",
    classLabel: "مجموعة الفصل",
    safeDeleteConfirmTitle: "تأكيد الحذف الآمن",
    safeDeleteConfirmDescription:
      "هل أنت متأكد أنك تريد حذف هذا السجل؟ الفصول أو الدورات المرتبطة به ستمنع الحذف غير الآمن.",
    savedToast: "تم حفظ سجل الهيكل الأكاديمي.",
    deletedToast: "تم حذف السجل بأمان.",
  },
  courses: {
    title: "إدارة وحوكمة الدورات والفهرس",
    subtitle:
      "مراجعة جميع دورات المنصة، اعتماد أو أرشفة المناهج، إعادة تعيين المدربين، ومراقبة التسجيلات والتقييمات.",
    courseTitleCol: "الدورة",
    categoryCol: "الفئة",
    teacherCol: "المدرب",
    statusCol: "الحالة",
    enrollmentsCol: "التسجيلات",
    ratingCol: "متوسط التقييم",
    approvePublish: "اعتماد ونشر",
    setDraft: "نقل إلى مسودة",
    archiveCourse: "أرشفة",
    assignTeacher: "إعادة تعيين معلم",
    courseUpdatedToast: "تم تحديث إعدادات حوكمة الدورة.",
  },
  schedule: {
    title: "الجداول ومراقبة الحضور",
    subtitle: "إدارة الجداول الأسبوعية للفصول، وجداول المعلم/الطالب، ومراقبة الحضور والغياب.",
    tabTimetable: "جداول الفصول والمعلمين",
    tabAttendance: "سجلات الحضور والغياب",
    addScheduleSlot: "إضافة فراغ جدول",
    dayOfWeekLabel: "يوم الأسبوع",
    startTimeLabel: "وقت البداية",
    endTimeLabel: "وقت النهاية",
    roomLabel: "الغرفة / الرابط الافتراضي",
    presentCount: "حاضر",
    absentCount: "غائب",
    lateCount: "متأخر",
    excusedCount: "بعذر",
    absenceRate: "معدل الغياب الإجمالي",
    days: ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"],
  },
  analytics: {
    title: "التحليلات والتقارير التنفيذية",
    subtitle:
      "أداء الطلاب الشامل، مقارنة الفصول، تشخيص المواد الصعبة، معدلات النجاح/الرسوب، أداء المعلم، وتصدير PDF/Excel.",
    studentPerformanceTitle: "ملخص أداء الطلاب",
    classComparisonTitle: "مقارنة الأقسام ومجموعات الفصول",
    difficultSubjectsTitle: "تحليل المواد والاختبارات الصعبة (أقل متوسط درجات)",
    passFailRateTitle: "توزيع النجاح مقابل الرسوب في الاختبارات",
    teacherPerformanceTitle: "تقرير أداء المعلم والتقييم",
    monthlyPerformanceTitle: "النشاط الشهري للتسجيل والاختبارات",
    coursePopularityTitle: "الشعبية وإكمال الدورات التحليلات",
    passedLabel: "نجح",
    failedLabel: "رسب",
    avgScoreLabel: "المتوسط",
    enrollmentsLabel: "التسجيلات",
  },
  security: {
    title: "الأمن، الجلسات والتدقيق",
    subtitle:
      "مراقبة محاولات تسجيل الدخول، أجهزة المستخدمين المسجلة، سجلات التدقيق غير القابلة للتغيير، تعاريح الأدوار، ووضع النسخ الاحتياطية لقاعدة البيانات.",
    tabAuditLogs: "مسار التدقيق",
    tabLoginAttempts: "أحداث تسجيل الدخول والمصادقة",
    tabDevices: "الأجهزة النشطة والجلسات",
    tabRolePermissions: "مصفوفة أذونات الأدوار",
    tabBackups: "حالة النسخ الاحتياطي وخطة الاسترداد من الكوارث",
    actorCol: "الفاعل",
    actionCol: "الإجراء",
    entityCol: "الكيان",
    ipDeviceCol: "العميل / الـ IP",
    timestampCol: "الطابع الزمني (UTC)",
    trustDevice: "تحديد كموثوق",
    untrustDevice: "إلغاء الثقة",
    backupStatusHealthy: "أرشفة WAL لـ PostgreSQL 17 واللقطات اليومية نشطة",
    backupPitrTitle: "النسخ الاحتياطية الآلية واستعادة نقطة في الزمن (PITR)",
    backupPitrDescription:
      "تحتوي PostgreSQL من Supabase على نسخ احتياطية يومية وأرشفة سجل المعاملات. تتم تتبع ترحيلات المخططات بشكل محدد في supabase/migrations/.",
    backupRlsVerificationTitle: "وضع أمان مستوى الصف (RLS) وعزل الأسرار",
    backupRlsVerificationDescription:
      "100% من الجداول العامة تفرض أمان مستوى الصف (RLS). بيانات الاعتماد الحساسة ومفاتيح الخدمة معزولة بشكل صارم على الخادم.",
  },
  notifications: {
    title: "مركز الإشعارات والإعلانات",
    subtitle:
      "بث الإشعارات المستهدفة أو الإعلانات المجدولة إلى جميع الطلاب، جميع المعلمين، فصول محددة، أو مستخدمين فرديين.",
    tabAnnouncements: "الإعلانات والتنبيهات",
    tabContactMessages: "رسائل التواصل العامة",
    nonReplyableDescription: "إعلانات الإدارة لا يمكن للطلاب أو المعلمين الرد عليها.",
    composeTitle: "تأليف إشعار / إعلان",
    audienceLabel: "الجمهور المستهدف",
    audienceAllStudents: "جميع الطلاب",
    audienceAllTeachers: "جميع المعلمين",
    audienceAllUsers: "جميع مستخدمي المنصة",
    audienceDepartment: "قسم محدد",
    audienceClass: "مجموعة فصل محددة",
    audienceIndividual: "مستخدم فردي",
    audienceOneStudent: "طالب واحد",
    audienceOneTeacher: "معلم واحد",
    typeLabel: "الفئة",
    titleLabel: "عنوان الإشعار",
    bodyLabel: "محتوى الرسالة",
    scheduleForLabel: "جدولة التسليم (UTC/وقت محلي اختياري)",
    isAnnouncementLabel: "تثبيت كإعلان رسمي للمنصة",
    selectStudentLabel: "اختر الطالب *",
    selectTeacherLabel: "اختر المعلم *",
    selectStudentPlaceholder: "— اختر طالبًا —",
    selectTeacherPlaceholder: "— اختر معلمًا —",
    titlePlaceholder: "إعلان رسمي للمنصة...",
    bodyPlaceholder: "اكتب رسالة الإعلان...",
    officialReadOnlyNotice: "سيُنشر كإعلان رسمي للقراءة فقط من حساب مدير المنصة.",
    sendNotificationButton: "إرسال الإشعار",
    sentSuccessToast: "تم إرسال الإشعار إلى المستلمين.",
    historyTitle: "تاريخ البث والإشعارات المجدولة",
    historyDescription: "إعلانات حساب الإدارة مع أعداد التسليم وإيصالات القراءة المباشرة.",
    deliveryReadHeader: "التسليم / القراءة",
    sentAtHeader: "تاريخ الإرسال",
    actionsHeader: "الإجراءات",
    announcementBadge: "إعلان",
    readCountSuffix: "مقروء",
    hideAnnouncementAria: "إخفاء الإعلان من سجلي",
    hideAnnouncementTitle: "إخفاء من سجلي",
    confirmHideAnnouncement: "هل تريد إخفاء هذا الإعلان من سجل الإدارة لديك فقط؟",
    announcementHiddenToast: "تم إخفاء الإعلان من سجلك.",
    contactMessagesTitle: "رسائل نموذج التواصل العام",
    contactMessagesDescription: "الرسائل المرسلة عبر صفحة التواصل العامة.",
    noContactInquiries: "لا توجد استفسارات تواصل",
    contactInquiriesEmptyDescription: "تظهر هنا رسائل الزوار المرسلة عبر نموذج التواصل العام.",
    senderHeader: "المرسل",
    subjectHeader: "الموضوع",
    messageHeader: "الرسالة",
    submittedHeader: "تاريخ الإرسال",
    hideContactMessageAria: "إخفاء رسالة التواصل من العرض",
    hideContactMessageTitle: "إخفاء من العرض",
    confirmHideContactMessage: "هل تريد إخفاء رسالة التواصل من عرض الإدارة لديك فقط؟",
    contactMessageHiddenToast: "تم إخفاء رسالة التواصل من عرضك.",
  },
  settings: {
    title: "إعدادات المنصة للمدير",
    subtitle:
      "تكوين هوية المنصة العالمية، الافتراضات اللغوية والسمة، عتبات أمن الاختبار، وسياسات تسجيل المستخدمين.",
    platformIdentityTitle: "معلومات المنصة والإعدادات الإقليمية الافتراضية",
    platformNameLabel: "اسم المنصة",
    taglineLabel: "الشعار التجاري",
    defaultLocaleLabel: "لغة واجهة افتراضية",
    defaultThemeLabel: "تفضيل السمة الافتراضي",
    securityPolicyTitle: "سياسات الأمن والأكاديمية",
    maxExamViolationsLabel: "الحد الأقصى الافتراضي للمخالفات المسموح بها في الاختبار",
    requireTeacherApprovalLabel: "طلب اعتماد مسؤول لتسجيل المعلمين",
    allowStudentSelfEnrollmentLabel: "السماح للطلاب بالتسجيل الذاتي في الدورات المنشورة",
    maintenanceModeLabel: "تفعيل لافتة الصيانة",
    saveSettingsButton: "حفظ إعدادات المنصة",
    settingsSavedToast: "تم تحديث وتدقيل إعدادات المنصة العالمية.",
  },
};

const de: AdminDictionary = {
  nav: {
    groupGovernance: "Governance",
    groupAcademic: "Akademische Verwaltung",
    groupOperations: "Sicherheit & System",
    overview: "Übersicht",
    users: "Benutzer & Freigaben",
    departments: "Fachbereiche & Klassen",
    courses: "Kurskatalog",
    schedule: "Stundenplan & Anwesenheit",
    analytics: "Analysen & Berichte",
    reviews: "Rezensions-Moderation",
    security: "Sicherheit & Audit",
    notifications: "Benachrichtigungen",
    settings: "Plattform-Einstellungen",
  },
  common: {
    searchPlaceholder: "Einträge durchsuchen…",
    allFilter: "Alle",
    active: "Aktiv",
    suspended: "Gesperrt",
    pending: "Ausstehend",
    approved: "Freigegeben",
    rejected: "Abgelehnt",
    published: "Veröffentlicht",
    draft: "Entwurf",
    archived: "Archiviert",
    actions: "Aktionen",
    confirm: "Bestätigen",
    cancel: "Abbrechen",
    delete: "Löschen",
    edit: "Bearbeiten",
    create: "Erstellen",
    save: "Änderungen speichern",
    exportExcel: "Excel exportieren (CSV)",
    exportPdf: "PDF-Bericht exportieren",
    pageOf: "Seite",
    previous: "Zurück",
    next: "Weiter",
    noRecordsTitle: "Keine Einträge gefunden",
    noRecordsDescription:
      "Einträge aus der Supabase-Datenbank erscheinen hier, sobald sie erstellt wurden.",
  },
  overview: {
    title: "Admin-Kontrollzentrum",
    subtitle:
      "Live-Plattformkennzahlen, Benutzerverwaltung, akademischer Fortschritt und Systemtelemetrie.",
    totalStudents: "Gesamtzahl Studierender",
    totalTeachers: "Gesamtzahl Lehrkräfte",
    totalCourses: "Gesamtzahl Kurse",
    activeUsers: "Aktive Konten",
    totalExaminations: "Gesamtzahl Prüfungen",
    completionRate: "Kursabschlussrate",
    platformActivityCount: "Protokollierte Audit-Ereignisse",
    activityChartTitle: "Plattformaktivität & Lerntelemetrie",
    activityChartDescription: "Echtzeitverteilung von Plattformkonten und akademischen Ressourcen.",
    completionChartTitle: "Einschreibungs- & Abschlussaufschlüsselung",
    completionChartDescription:
      "Aktueller Status der Kursregistrierungen Studierender auf der Plattform.",
    recentAuditTitle: "Letzte administrative & sicherheitsrelevante Aktivität",
    recentAuditDescription: "Neueste verifizierte Ereignisse, aufgezeichnet in public.audit_logs.",
  },
  users: {
    title: "Benutzer- & Rollenverwaltung",
    subtitle:
      "Konten bereitstellen, Studierende via Excel/CSV importieren und detaillierte Berechtigungen verwalten.",
    tabUsers: "Alle Benutzer",
    tabBulkImport: "Excel / CSV Stapelimport",
    addUserButton: "Benutzer hinzufügen",
    addUserDialogTitle: "Plattform-Benutzerkonto erstellen",
    addUserDialogDescription:
      "Erstellt ein verifiziertes Konto in Supabase Auth und weist die maßgebliche Profilrolle zu.",
    fullNameLabel: "Vollständiger Name",
    emailLabel: "E-Mail-Adresse",
    roleLabel: "Zugewiesene Rolle",
    phoneLabel: "Telefonnummer",
    departmentLabel: "Fachbereich",
    levelLabel: "Bildungsniveau",
    sendPasswordReset: "E-Mail zum Zurücksetzen des Passworts senden",
    passwordResetSentToast: "E-Mail zum Zurücksetzen des Passworts über Supabase Auth versandt.",
    activateAccount: "Konto aktivieren",
    suspendAccount: "Konto sperren",
    statusUpdatedToast: "Status des Benutzerkontos aktualisiert.",
    roleUpdatedToast: "Rolle des Benutzers aktualisiert.",
    viewDetailsAndActivity: "Details & Berechtigungen",
    activityHistoryTitle: "Individuelle Aktivitätshistorie",
    customPermissionsTitle: "Benutzerdefinierte Berechtigungsüberschreibungen",
    grantPermission: "Gewähren",
    revokePermission: "Entziehen",
    permissionUpdatedToast: "Berechtigungsüberschreibung des Benutzers aktualisiert.",
    bulkImportTitle: "Stapelimport von Studierenden & Lehrkräften (Excel / CSV)",
    bulkImportDescription:
      "Tabellenkalkulation (.csv / .txt aus Excel exportiert) mit Spalten hochladen: full_name, email, role, phone, department_code, level_code. Alle Zeilen werden vor dem Import validiert.",
    bulkTemplateDownload: "Excel CSV-Vorlage herunterladen",
    bulkUploadLabel: "Tabellenkalkulationsdatei (.csv, .tsv) auswählen oder Zeilen einfügen",
    bulkValidateButton: "Einträge validieren",
    bulkImportValidButton: "Validierte Konten importieren",
    bulkValidRowsCount: "Bereit zum Import gültige Zeilen",
    bulkIssuesCount: "Validierungsfehler gefunden",
    bulkSuccessToast: "Stapelimport von Benutzern abgeschlossen.",
    bulkServiceKeyRequiredNote:
      "Hinweis: Die direkte Erstellung von Auth-Konten ohne E-Mail-Bestätigung erfordert SUPABASE_SECRET_KEY in .env.local; andernfalls werden Standard-Registrierungseinladungen versandt.",
  },
  departments: {
    title: "Fachbereiche, Niveaus & Klassen",
    subtitle:
      "Akademische Fachbereiche, Bildungsniveaus, Studierendenkohorten und Lehrkraft-Studenten-Zuweisungen verwalten.",
    tabDepartments: "Fachbereiche",
    tabLevels: "Bildungsniveaus",
    tabClasses: "Klassen / Kohorten",
    tabAssignments: "Lehrkraft-Studenten-Zuweisungen",
    createDepartment: "Neuer Fachbereich",
    createLevel: "Neues Bildungsniveau",
    createClass: "Neue Klasse",
    createAssignment: "Student/in Lehrkraft zuweisen",
    codeLabel: "Code",
    nameLabel: "Name",
    descriptionLabel: "Beschreibung",
    headTeacherLabel: "Fachbereichsleitung",
    rankOrderLabel: "Reihenfolge Niveau",
    academicYearLabel: "Akademisches Jahr",
    maxCapacityLabel: "Max. Kapazität",
    advisorTeacherLabel: "Betreuende Lehrkraft",
    studentLabel: "Student/in",
    teacherLabel: "Lehrkraft",
    classLabel: "Klassenkohorte",
    safeDeleteConfirmTitle: "Sicheres Löschen bestätigen",
    safeDeleteConfirmDescription:
      "Sind Sie sicher, dass Sie diesen Datensatz löschen möchten? Abhängige Klassen oder darauf verweisende Kurse verhindern unsicheres Löschen.",
    savedToast: "Datensatz der akademischen Struktur gespeichert.",
    deletedToast: "Datensatz sicher gelöscht.",
  },
  courses: {
    title: "Kursgovernance & Katalog",
    subtitle:
      "Alle Plattformkurse prüfen, Lehrpläne genehmigen oder archivieren, Dozenten neu zuweisen und Einschreibungen sowie Bewertungen überwachen.",
    courseTitleCol: "Kurs",
    categoryCol: "Kategorie",
    teacherCol: "Dozent/in",
    statusCol: "Status",
    enrollmentsCol: "Einschreibungen",
    ratingCol: "Ø Bewertung",
    approvePublish: "Genehmigen & Veröffentlichen",
    setDraft: "In Entwurf überführen",
    archiveCourse: "Archivieren",
    assignTeacher: "Dozent/in neu zuweisen",
    courseUpdatedToast: "Kursgovernance-Einstellungen aktualisiert.",
  },
  schedule: {
    title: "Stundenpläne & Anwesenheitsmonitoring",
    subtitle:
      "Wöchentliche Klassenstundenpläne, Lehrkraft/Studenten-Stundenpläne verwalten und Anwesenheits- und Abwesenheitsmetriken überwachen.",
    tabTimetable: "Klassen- & Lehrkräftepläne",
    tabAttendance: "Anwesenheits- & Abwesenheitsaufzeichnungen",
    addScheduleSlot: "Stundenplan-Slot hinzufügen",
    dayOfWeekLabel: "Wochentag",
    startTimeLabel: "Beginn",
    endTimeLabel: "Ende",
    roomLabel: "Raum / Virtual Link",
    presentCount: "Anwesend",
    absentCount: "Abwesend",
    lateCount: "Verspätet",
    excusedCount: "Entschuldigt",
    absenceRate: "Gesamtfehlzeitenrate",
    days: ["Sonntag", "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag"],
  },
  analytics: {
    title: "Analysen & Executivberichte",
    subtitle:
      "Umfassende Studierendenleistung, Klassenvergleiche, schwierige Fächer-Diagnostik, Bestehens-/Durchfallquoten, Lehrkräfteleistung und PDF/Excel-Exporte.",
    studentPerformanceTitle: "Zusammenfassung Studierendenleistung",
    classComparisonTitle: "Vergleich Fachbereich & Klassenkohorte",
    difficultSubjectsTitle: "Schwierige Fächer & Prüfungsanalyse (niedrigste Durchschnittswerte)",
    passFailRateTitle: "Prüfungsbestehens- vs. -durchfallverteilung",
    teacherPerformanceTitle: "Dozentenleistung & Bewertungsbericht",
    monthlyPerformanceTitle: "Monatliche Einschreibungs- & Prüfungsaktivität",
    coursePopularityTitle: "Kursbeliebtheit & Abschlussanalysen",
    passedLabel: "Bestanden",
    failedLabel: "Durchgefallen",
    avgScoreLabel: "Durchschnittliche Punktzahl",
    enrollmentsLabel: "Einschreibungen",
  },
  security: {
    title: "Sicherheit, Sitzungen & Audit-Kontrolle",
    subtitle:
      "Anmeldeversuche, registrierte Benutzergeräte, unveränderliche Audit-Logs, Rollen-Berechtigungs-Mappings und Datenbank-Backup-Haltung überwachen.",
    tabAuditLogs: "Audit-Spur",
    tabLoginAttempts: "Anmelde- & Auth-Ereignisse",
    tabDevices: "Aktive Geräte & Sitzungen",
    tabRolePermissions: "Rollen-Berechtigungs-Matrix",
    tabBackups: "Backup-Status & Notfallplan",
    actorCol: "Akteur/in",
    actionCol: "Aktion",
    entityCol: "Entität",
    ipDeviceCol: "Client / IP",
    timestampCol: "Zeitstempel (UTC)",
    trustDevice: "Als vertrauenswürdig markieren",
    untrustDevice: "Vertrauen entziehen",
    backupStatusHealthy: "PostgreSQL 17 WAL-Archivierung & tägliche Snapshots aktiv",
    backupPitrTitle: "Automatisierte Backups & Point-in-Time Recovery (PITR)",
    backupPitrDescription:
      "Supabase PostgreSQL führt automatisierte tägliche Backups und Transaktionsprotokoll-Archivierung durch. Schema-Migrationen werden deterministisch in supabase/migrations/ nachverfolgt.",
    backupRlsVerificationTitle: "Row-Level Security & Geheimnis-Isolationshaltung",
    backupRlsVerificationDescription:
      "100 % der öffentlichen Tabellen erzwingen Row-Level Security (RLS). Sensible Anmeldeinformationen und service_role-Schlüssel werden strikt serverseitig isoliert.",
  },
  notifications: {
    title: "Benachrichtigungs- & Ankündigungszentrum",
    subtitle:
      "Zielgerichtete Benachrichtigungen oder geplante Ankündigungen an alle Studierenden, alle Lehrkräfte, bestimmte Klassen oder einzelne Benutzer senden.",
    tabAnnouncements: "Ankündigungen & Hinweise",
    tabContactMessages: "Öffentliche Kontaktanfragen",
    nonReplyableDescription: "Admin-Ankündigungen können von Studierenden und Lehrkräften nicht beantwortet werden.",
    composeTitle: "Benachrichtigung / Ankündigung verfassen",
    audienceLabel: "Zielgruppe",
    audienceAllStudents: "Alle Studierenden",
    audienceAllTeachers: "Alle Lehrkräfte",
    audienceAllUsers: "Alle Plattformbenutzer",
    audienceDepartment: "Bestimmter Fachbereich",
    audienceClass: "Bestimmte Klassenkohorte",
    audienceIndividual: "Einzelner Benutzer",
    audienceOneStudent: "Ein Studierender",
    audienceOneTeacher: "Eine Lehrkraft",
    typeLabel: "Kategorie",
    titleLabel: "Benachrichtigungstitel",
    bodyLabel: "Nachrichteninhalt",
    scheduleForLabel: "Zustellung planen (optional UTC/Lokalzeit)",
    isAnnouncementLabel: "Als offizielle Plattformankündigung festpinnen",
    selectStudentLabel: "Studierenden auswählen *",
    selectTeacherLabel: "Lehrkraft auswählen *",
    selectStudentPlaceholder: "— Studierenden auswählen —",
    selectTeacherPlaceholder: "— Lehrkraft auswählen —",
    titlePlaceholder: "Offizielle Plattformankündigung...",
    bodyPlaceholder: "Ankündigungstext verfassen...",
    officialReadOnlyNotice: "Wird als offizielle, schreibgeschützte Ankündigung Ihres Admin-Kontos veröffentlicht.",
    sendNotificationButton: "Benachrichtigung versenden",
    sentSuccessToast: "Benachrichtigung an Empfänger versandt.",
    historyTitle: "Verlauf gesendeter & geplanter Benachrichtigungen",
    historyDescription: "Ankündigungen Ihres Admin-Kontos mit Live-Zustell- und Lesebestätigungen.",
    deliveryReadHeader: "Zugestellt / Gelesen",
    sentAtHeader: "Gesendet am",
    actionsHeader: "Aktionen",
    announcementBadge: "Ankündigung",
    readCountSuffix: "gelesen",
    hideAnnouncementAria: "Ankündigung aus meinem Verlauf ausblenden",
    hideAnnouncementTitle: "Aus meinem Verlauf ausblenden",
    confirmHideAnnouncement: "Diese Ankündigung nur aus Ihrem Admin-Verlauf ausblenden?",
    announcementHiddenToast: "Ankündigung aus Ihrem Verlauf ausgeblendet.",
    contactMessagesTitle: "Öffentliche Kontaktformular-Nachrichten",
    contactMessagesDescription: "Nachrichten über die öffentliche Kontaktseite.",
    noContactInquiries: "Keine Kontaktanfragen",
    contactInquiriesEmptyDescription: "Hier erscheinen Nachrichten aus dem öffentlichen Kontaktformular.",
    senderHeader: "Absender",
    subjectHeader: "Betreff",
    messageHeader: "Nachricht",
    submittedHeader: "Eingereicht",
    hideContactMessageAria: "Kontaktnachricht aus meiner Ansicht ausblenden",
    hideContactMessageTitle: "Aus meiner Ansicht ausblenden",
    confirmHideContactMessage: "Diese Kontaktnachricht nur aus Ihrer Admin-Ansicht ausblenden?",
    contactMessageHiddenToast: "Kontaktnachricht aus Ihrer Ansicht ausgeblendet.",
  },
  settings: {
    title: "Admin-Plattform-Einstellungen",
    subtitle:
      "Globale Plattformidentität, Sprach- und Designstandards, Prüfungsschwellenwerte und Registrierungsrichtlinien konfigurieren.",
    platformIdentityTitle: "Plattforminformationen & regionale Standardeinstellungen",
    platformNameLabel: "Plattformname",
    taglineLabel: "Marken-Slogan",
    defaultLocaleLabel: "Standard-Sprache der Benutzeroberfläche",
    defaultThemeLabel: "Standard-Theme-Einstellung",
    securityPolicyTitle: "Sicherheits- & akademische Richtlinien",
    maxExamViolationsLabel: "Standardmaximal erlaubte Prüfungsverstöße",
    requireTeacherApprovalLabel: "Admin-Zulassung für Lehrkräfte-Registrierungen erforderlich",
    allowStudentSelfEnrollmentLabel:
      "Studierenden Selbst-Einschreibung in veröffentlichte Kurse erlauben",
    maintenanceModeLabel: "Wartungsbanner aktivieren",
    saveSettingsButton: "Plattform-Einstellungen speichern",
    settingsSavedToast: "Globale Plattform-Einstellungen aktualisiert und geprüft.",
  },
};

const it: AdminDictionary = {
  nav: {
    groupGovernance: "Governance",
    groupAcademic: "Operazioni Accademiche",
    groupOperations: "Sicurezza e Sistema",
    overview: "Panoramica",
    users: "Utenti e Approvazioni",
    departments: "Dipartimenti e Classi",
    courses: "Catalogo Corsi",
    schedule: "Orari e Presenze",
    analytics: "Analisi e Report",
    reviews: "Moderazione Recensioni",
    security: "Sicurezza e Audit",
    notifications: "Notifiche",
    settings: "Impostazioni Piattaforma",
  },
  common: {
    searchPlaceholder: "Cerca record…",
    allFilter: "Tutti",
    active: "Attivo",
    suspended: "Sospeso",
    pending: "In attesa",
    approved: "Approvato",
    rejected: "Rifiutato",
    published: "Pubblicato",
    draft: "Bozza",
    archived: "Archiviato",
    actions: "Azioni",
    confirm: "Conferma",
    cancel: "Annulla",
    delete: "Elimina",
    edit: "Modifica",
    create: "Crea",
    save: "Salva modifiche",
    exportExcel: "Esporta Excel (CSV)",
    exportPdf: "Esporta Report PDF",
    pageOf: "Pagina",
    previous: "Precedente",
    next: "Successivo",
    noRecordsTitle: "Nessun record trovato",
    noRecordsDescription: "I record dal database Supabase appariranno qui non appena creati.",
  },
  overview: {
    title: "Centro di Controllo Admin",
    subtitle:
      "Metriche piattaforma in tempo reale, gestione utenti, progresso accademico e telemetria di sistema.",
    totalStudents: "Totale Studenti",
    totalTeachers: "Totale Docenti",
    totalCourses: "Totale Corsi",
    activeUsers: "Account Attivi",
    totalExaminations: "Totale Esami",
    completionRate: "Tasso di Completamento Corsi",
    platformActivityCount: "Eventi di Audit Registrati",
    activityChartTitle: "Attività Piattaforma e Telemetria di Studio",
    activityChartDescription:
      "Distribuzione in tempo reale di account della piattaforma e risorse accademiche.",
    completionChartTitle: "Dettaglio Iscrizioni e Completamenti",
    completionChartDescription:
      "Stato attuale delle iscrizioni studentesche ai corsi sulla piattaforma.",
    recentAuditTitle: "Attività Amministrativa e di Sicurezza Recente",
    recentAuditDescription: "Ultimi eventi verificati registrati in public.audit_logs.",
  },
  users: {
    title: "Gestione Utenti e Ruoli",
    subtitle:
      "Provisioning account, importazione studenti via Excel/CSV e gestione permessi granulari.",
    tabUsers: "Tutti gli Utenti",
    tabBulkImport: "Importazione Massiva Excel / CSV",
    addUserButton: "Aggiungi Utente",
    addUserDialogTitle: "Crea Account Utente Piattaforma",
    addUserDialogDescription:
      "Crea un account verificato in Supabase Auth e assegna il ruolo autoritativo del profilo.",
    fullNameLabel: "Nome e Cognome",
    emailLabel: "Indirizzo Email",
    roleLabel: "Ruolo Assegnato",
    phoneLabel: "Numero di Telefono",
    departmentLabel: "Dipartimento",
    levelLabel: "Livello Educativo",
    sendPasswordReset: "Invia Email di Reimpostazione Password",
    passwordResetSentToast: "Email di reimpostazione password inviata tramite Supabase Auth.",
    activateAccount: "Attiva Account",
    suspendAccount: "Sospendi Account",
    statusUpdatedToast: "Stato account utente aggiornato.",
    roleUpdatedToast: "Ruolo utente aggiornato.",
    viewDetailsAndActivity: "Dettagli e Autorizzazioni",
    activityHistoryTitle: "Cronologia Attività Individuale",
    customPermissionsTitle: "Override Autorizzazioni Personalizzate",
    grantPermission: "Concedi",
    revokePermission: "Revoca",
    permissionUpdatedToast: "Override autorizzazione utente aggiornato.",
    bulkImportTitle: "Importazione Massiva Studenti e Docenti (Excel / CSV)",
    bulkImportDescription:
      "Carica un foglio di calcolo (.csv / .txt esportato da Excel) con colonne: full_name, email, role, phone, department_code, level_code. Tutte le righe vengono validate prima dell'importazione.",
    bulkTemplateDownload: "Scarica Modello Excel CSV",
    bulkUploadLabel: "Seleziona Foglio di Calcolo (.csv, .tsv) o Incolla Righe",
    bulkValidateButton: "Valida Record",
    bulkImportValidButton: "Importa Account Validati",
    bulkValidRowsCount: "Righe valide pronte per l'importazione",
    bulkIssuesCount: "Errori di validazione trovati",
    bulkSuccessToast: "Importazione massiva utenti completata.",
    bulkServiceKeyRequiredNote:
      "Nota: La creazione diretta di account Auth senza conferma email richiede SUPABASE_SECRET_KEY in .env.local; altrimenti vengono inviate inviti di registrazione standard.",
  },
  departments: {
    title: "Dipartimenti, Livelli e Classi",
    subtitle:
      "Gestisci dipartimenti accademici, livelli educativi, coorti studentesche e assegnazioni insegnante-studente.",
    tabDepartments: "Dipartimenti",
    tabLevels: "Livelli Educativi",
    tabClasses: "Classi / Coorti",
    tabAssignments: "Assegnazioni Insegnante-Studente",
    createDepartment: "Nuovo Dipartimento",
    createLevel: "Nuovo Livello Educativo",
    createClass: "Nuova Classe",
    createAssignment: "Assegna Studente a Docente",
    codeLabel: "Codice",
    nameLabel: "Nome",
    descriptionLabel: "Descrizione",
    headTeacherLabel: "Docente Referente",
    rankOrderLabel: "Ordine Livello",
    academicYearLabel: "Anno Accademico",
    maxCapacityLabel: "Capacità Massima",
    advisorTeacherLabel: "Docente Tutor",
    studentLabel: "Studente",
    teacherLabel: "Docente",
    classLabel: "Classe Coorte",
    safeDeleteConfirmTitle: "Conferma Eliminazione Sicura",
    safeDeleteConfirmDescription:
      "Sei sicuro di voler eliminare questo record? Classi dipendenti o corsi che vi fanno riferimento impediranno l'eliminazione non sicura.",
    savedToast: "Record struttura accademica salvato.",
    deletedToast: "Record eliminato in sicurezza.",
  },
  courses: {
    title: "Governance Corsi e Catalogo",
    subtitle:
      "Esamina tutti i corsi della piattaforma, approva o archivia curricula, riassegna insegnanti e monitora iscrizioni e valutazioni.",
    courseTitleCol: "Corso",
    categoryCol: "Categoria",
    teacherCol: "Insegnante",
    statusCol: "Stato",
    enrollmentsCol: "Iscrizioni",
    ratingCol: "Valutazione Media",
    approvePublish: "Approva e Pubblica",
    setDraft: "Sposta in Bozza",
    archiveCourse: "Archivia",
    assignTeacher: "Riassegna Docente",
    courseUpdatedToast: "Impostazioni governance corso aggiornate.",
  },
  schedule: {
    title: "Orari e Monitoraggio Presenze",
    subtitle:
      "Gestisci orari settimanali delle classi, orari insegnanti/studenti e monitora presenze e assenze.",
    tabTimetable: "Orari Classi e Insegnanti",
    tabAttendance: "Registro Presenze e Assenze",
    addScheduleSlot: "Aggiungi Slot Orario",
    dayOfWeekLabel: "Giorno della Settimana",
    startTimeLabel: "Inizio",
    endTimeLabel: "Fine",
    roomLabel: "Aula / Link Virtuale",
    presentCount: "Presenti",
    absentCount: "Assenti",
    lateCount: "In Ritardo",
    excusedCount: "Giustificati",
    absenceRate: "Tasso di Assenza Complessivo",
    days: ["Domenica", "Lunedì", "Martedì", "Mercoledì", "Giovedì", "Venerdì", "Sabato"],
  },
  analytics: {
    title: "Analisi e Report Esecutivi",
    subtitle:
      "Performance studenti completa, comparazione classi, diagnosi materie difficili, tassi promozione/bocciatura, performance docenti ed esportazioni PDF/Excel.",
    studentPerformanceTitle: "Riepilogo Performance Studenti",
    classComparisonTitle: "Confronto Dipartimento e Classe Coorte",
    difficultSubjectsTitle: "Analisi Materie Difficili e Esami (Voti Medi Più Bassi)",
    passFailRateTitle: "Distribuzione Promossi vs Bocciati agli Esami",
    teacherPerformanceTitle: "Report Performance e Valutazione Insegnanti",
    monthlyPerformanceTitle: "Attività Mensile Iscrizioni ed Esami",
    coursePopularityTitle: "Popolarità Corsi e Analisi di Completamento",
    passedLabel: "Promossi",
    failedLabel: "Bocciati",
    avgScoreLabel: "Voto Medio",
    enrollmentsLabel: "Iscrizioni",
  },
  security: {
    title: "Sicurezza, Sessioni e Controllo Audit",
    subtitle:
      "Monitora tentativi di accesso, dispositivi utente registrati, log di audit immutabili, mappature permessi-ruolo e stato backup del database.",
    tabAuditLogs: "Pista di Audit",
    tabLoginAttempts: "Eventi di Accesso e Autenticazione",
    tabDevices: "Dispositivi e Sessioni Attive",
    tabRolePermissions: "Matrice Autorizzazioni Ruoli",
    tabBackups: "Stato Backup e Piano di Ripristino",
    actorCol: "Attore",
    actionCol: "Azione",
    entityCol: "Entità",
    ipDeviceCol: "Client / IP",
    timestampCol: "Timestamp (UTC)",
    trustDevice: "Segna come Affidabile",
    untrustDevice: "Revoca Affidabilità",
    backupStatusHealthy: "Archiviazione WAL PostgreSQL 17 e Snapshot Giornalieri Attivi",
    backupPitrTitle: "Backup Automatizzati e Point-in-Time Recovery (PITR)",
    backupPitrDescription:
      "Supabase PostgreSQL mantiene backup automatizzati giornalieri e archiviazione dei log delle transazioni. Le migrazioni dello schema sono tracciate deterministicamente in supabase/migrations/.",
    backupRlsVerificationTitle: "Protezione Row-Level Security e Isolamento Segreti",
    backupRlsVerificationDescription:
      "Il 100% delle tabelle pubbliche applica la Row-Level Security (RLS). Credenziali sensibili e chiavi service_role sono isolate strettamente sul server.",
  },
  notifications: {
    title: "Centro Notifiche e Annunci",
    subtitle:
      "Invia notifiche mirate o annunci programmati a tutti gli studenti, tutti i docenti, classi specifiche o singoli utenti.",
    tabAnnouncements: "Annunci e avvisi",
    tabContactMessages: "Messaggi dal modulo di contatto",
    nonReplyableDescription: "Gli studenti e i docenti non possono rispondere agli annunci dell'amministratore.",
    composeTitle: "Componi Notifica / Annuncio",
    audienceLabel: "Pubblico di Riferimento",
    audienceAllStudents: "Tutti gli Studenti",
    audienceAllTeachers: "Tutti i Docenti",
    audienceAllUsers: "Tutti gli Utenti della Piattaforma",
    audienceDepartment: "Dipartimento Specifico",
    audienceClass: "Classe Coorte Specifica",
    audienceIndividual: "Utente Singolo",
    audienceOneStudent: "Uno studente",
    audienceOneTeacher: "Un docente",
    typeLabel: "Categoria",
    titleLabel: "Titolo Notifica",
    bodyLabel: "Contenuto Messaggio",
    scheduleForLabel: "Programma Consegna (Orario UTC/Locale Opzionale)",
    isAnnouncementLabel: "Fissa come Annuncio Ufficiale della Piattaforma",
    selectStudentLabel: "Seleziona studente *",
    selectTeacherLabel: "Seleziona docente *",
    selectStudentPlaceholder: "— Seleziona uno studente —",
    selectTeacherPlaceholder: "— Seleziona un docente —",
    titlePlaceholder: "Annuncio ufficiale della piattaforma...",
    bodyPlaceholder: "Scrivi il testo dell'annuncio...",
    officialReadOnlyNotice: "Pubblicato come annuncio ufficiale di sola lettura dal tuo account amministratore.",
    sendNotificationButton: "Invia Notifica",
    sentSuccessToast: "Notifica inviata ai destinatari.",
    historyTitle: "Cronologia Annunci e Notifiche Programmate",
    historyDescription: "Annunci creati dall'amministratore, con conteggi in tempo reale di consegna e lettura.",
    deliveryReadHeader: "Consegnate / lette",
    sentAtHeader: "Inviato il",
    actionsHeader: "Azioni",
    announcementBadge: "Annuncio",
    readCountSuffix: "lette",
    hideAnnouncementAria: "Nascondi annuncio dalla mia cronologia",
    hideAnnouncementTitle: "Nascondi dalla cronologia",
    confirmHideAnnouncement: "Nascondere questo annuncio solo dalla cronologia amministrativa?",
    announcementHiddenToast: "Annuncio nascosto dalla cronologia.",
    contactMessagesTitle: "Invii del modulo di contatto pubblico",
    contactMessagesDescription: "Messaggi inviati tramite la pagina Contatti pubblica.",
    noContactInquiries: "Nessuna richiesta di contatto",
    contactInquiriesEmptyDescription: "Qui appariranno i messaggi inviati dal modulo Contatti pubblico.",
    senderHeader: "Mittente",
    subjectHeader: "Oggetto",
    messageHeader: "Messaggio",
    submittedHeader: "Inviato",
    hideContactMessageAria: "Nascondi messaggio di contatto dalla mia vista",
    hideContactMessageTitle: "Nascondi dalla mia vista",
    confirmHideContactMessage: "Nascondere questo messaggio solo dalla vista amministrativa?",
    contactMessageHiddenToast: "Messaggio di contatto nascosto dalla tua vista.",
  },
  settings: {
    title: "Impostazioni Piattaforma Admin",
    subtitle:
      "Configura identità globale della piattaforma, valori predefiniti lingua e tema, soglie di sicurezza esami e politiche di registrazione utenti.",
    platformIdentityTitle: "Informazioni Piattaforma e Valori Predefiniti Regionali",
    platformNameLabel: "Nome Piattaforma",
    taglineLabel: "Slogan del Marchio",
    defaultLocaleLabel: "Lingua Predefinita dell'Interfaccia",
    defaultThemeLabel: "Preferenza Tema Predefinita",
    securityPolicyTitle: "Politiche di Sicurezza e Accademiche",
    maxExamViolationsLabel: "Numero Max Consentito di Violazioni d'Esame Predefinito",
    requireTeacherApprovalLabel: "Richiedi Approvazione Admin per Registrazioni Docenti",
    allowStudentSelfEnrollmentLabel: "Consenti agli Studenti l'Autoiiscrizione in Corsi Pubblicati",
    maintenanceModeLabel: "Abilita Banner di Manutenzione",
    saveSettingsButton: "Salva Impostazioni Piattaforma",
    settingsSavedToast: "Impostazioni globali della piattaforma aggiornate e controllate.",
  },
};

const fr: AdminDictionary = {
  nav: {
    groupGovernance: "Gouvernance",
    groupAcademic: "Opérations Académiques",
    groupOperations: "Sécurité et Système",
    overview: "Vue d'ensemble",
    users: "Utilisateurs et Approbations",
    departments: "Départements et Classes",
    courses: "Catalogue des Cours",
    schedule: "Emploi du temps et Présences",
    analytics: "Analyses et Rapports",
    reviews: "Modération des Avis",
    security: "Sécurité et Audit",
    notifications: "Notifications",
    settings: "Paramètres de la Plateforme",
  },
  common: {
    searchPlaceholder: "Rechercher…",
    allFilter: "Tous",
    active: "Actif",
    suspended: "Suspendu",
    pending: "En attente",
    approved: "Approuvé",
    rejected: "Refusé",
    published: "Publié",
    draft: "Brouillon",
    archived: "Archivé",
    actions: "Actions",
    confirm: "Confirmer",
    cancel: "Annuler",
    delete: "Supprimer",
    edit: "Modifier",
    create: "Créer",
    save: "Enregistrer les modifications",
    exportExcel: "Exporter Excel (CSV)",
    exportPdf: "Exporter Rapport PDF",
    pageOf: "Page",
    previous: "Précédent",
    next: "Suivant",
    noRecordsTitle: "Aucun enregistrement trouvé",
    noRecordsDescription:
      "Les enregistrements de la base de données Supabase apparaîtront ici dès qu'ils seront créés.",
  },
  overview: {
    title: "Centre de Contrôle Admin",
    subtitle:
      "Métriques de plateforme en temps réel, gestion des utilisateurs, progression académique et télémétrie système.",
    totalStudents: "Total Étudiants",
    totalTeachers: "Total Enseignants",
    totalCourses: "Total Cours",
    activeUsers: "Comptes Actifs",
    totalExaminations: "Total Examens",
    completionRate: "Taux de Complétion des Cours",
    platformActivityCount: "Événements d'Audit Enregistrés",
    activityChartTitle: "Activité de Plateforme et Télémétrie d'Étude",
    activityChartDescription:
      "Répartition en temps réel des comptes de plateforme et ressources académiques.",
    completionChartTitle: "Répartition Inscriptions et Complétions",
    completionChartDescription:
      "Statut en direct des inscriptions étudiantes aux cours sur la plateforme.",
    recentAuditTitle: "Activité Administrative et de Sécurité Récente",
    recentAuditDescription: "Derniers événements vérifiés enregistrés dans public.audit_logs.",
  },
  users: {
    title: "Gestion des Utilisateurs et des Rôles",
    subtitle:
      "Provisionez les comptes, importez des cohortes d'étudiants via Excel/CSV et gérez les autorisations granulaires.",
    tabUsers: "Tous les Utilisateurs",
    tabBulkImport: "Importation Groupée Excel / CSV",
    addUserButton: "Ajouter un Utilisateur",
    addUserDialogTitle: "Créer un Compte Utilisateur de Plateforme",
    addUserDialogDescription:
      "Crée un compte vérifié dans Supabase Auth et attribue le rôle de profil faisant autorité.",
    fullNameLabel: "Nom complet",
    emailLabel: "Adresse e-mail",
    roleLabel: "Rôle Attribué",
    phoneLabel: "Numéro de téléphone",
    departmentLabel: "Département",
    levelLabel: "Niveau Éducatif",
    sendPasswordReset: "Envoyer l'E-mail de Réinitialisation du Mot de Passe",
    passwordResetSentToast: "E-mail de réinitialisation du mot de passe envoyé via Supabase Auth.",
    activateAccount: "Activer le Compte",
    suspendAccount: "Suspendre le Compte",
    statusUpdatedToast: "Statut du compte utilisateur mis à jour.",
    roleUpdatedToast: "Rôle de l'utilisateur mis à jour.",
    viewDetailsAndActivity: "Détails et Autorisations",
    activityHistoryTitle: "Historique d'Activité Individuel",
    customPermissionsTitle: "Remplacements d'Autorisations Personnalisés",
    grantPermission: "Accorder",
    revokePermission: "Révoquer",
    permissionUpdatedToast: "Remplacement d'autorisation utilisateur mis à jour.",
    bulkImportTitle: "Importation Groupée d'Étudiants et d'Enseignants (Excel / CSV)",
    bulkImportDescription:
      "Téléchargez une feuille de calcul (.csv / .txt exporté depuis Excel) avec les colonnes: full_name, email, role, phone, department_code, level_code. Toutes les lignes sont validées avant l'importation.",
    bulkTemplateDownload: "Télécharger le Modèle Excel CSV",
    bulkUploadLabel: "Sélectionner une Feuille de Calcul (.csv, .tsv) ou Coller des Lignes",
    bulkValidateButton: "Valider les Enregistrements",
    bulkImportValidButton: "Importer les Comptes Validés",
    bulkValidRowsCount: "Lignes valides prêtes à importer",
    bulkIssuesCount: "Erreurs de validation trouvées",
    bulkSuccessToast: "Importation groupée d'utilisateurs terminée.",
    bulkServiceKeyRequiredNote:
      "Note: La création directe de comptes Auth sans confirmation d'e-mail requiert SUPABASE_SECRET_KEY dans .env.local ; sinon des invitations d'inscription standard sont envoyées.",
  },
  departments: {
    title: "Départements, Niveaux et Classes",
    subtitle:
      "Gérez les départements académiques, les niveaux éducatifs, les cohortes d'étudiants et les affectations enseignant-étudiant.",
    tabDepartments: "Départements",
    tabLevels: "Niveaux Éducatifs",
    tabClasses: "Classes / Cohortes",
    tabAssignments: "Affectations Enseignant-Étudiant",
    createDepartment: "Nouveau Département",
    createLevel: "Nouveau Niveau Éducatif",
    createClass: "Nouvelle Classe",
    createAssignment: "Affecter un Étudiant à un Enseignant",
    codeLabel: "Code",
    nameLabel: "Nom",
    descriptionLabel: "Description",
    headTeacherLabel: "Enseignant Référent",
    rankOrderLabel: "Ordre de Niveau",
    academicYearLabel: "Année Scolaire",
    maxCapacityLabel: "Capacité Maximale",
    advisorTeacherLabel: "Enseignant Conseiller",
    studentLabel: "Étudiant",
    teacherLabel: "Enseignant",
    classLabel: "Cohorte de Classe",
    safeDeleteConfirmTitle: "Confirmer la Suppression Sécurisée",
    safeDeleteConfirmDescription:
      "Êtes-vous sûr de vouloir supprimer cet enregistrement ? Les classes dépendantes ou les cours qui y font référence empêcheront toute suppression non sécurisée.",
    savedToast: "Enregistrement de la structure académique enregistré.",
    deletedToast: "Enregistrement supprimé en toute sécurité.",
  },
  courses: {
    title: "Gouvernance et Catalogue des Cours",
    subtitle:
      "Examinez tous les cours de la plateforme, approuvez ou archivez les programmes, réassignez les formateurs et surveillez les inscriptions et les évaluations.",
    courseTitleCol: "Cours",
    categoryCol: "Catégorie",
    teacherCol: "Formateur",
    statusCol: "Statut",
    enrollmentsCol: "Inscriptions",
    ratingCol: "Note Moyenne",
    approvePublish: "Approuver et Publier",
    setDraft: "Passer en Brouillon",
    archiveCourse: "Archiver",
    assignTeacher: "Réaffecter l'Enseignant",
    courseUpdatedToast: "Paramètres de gouvernance du cours mis à jour.",
  },
  schedule: {
    title: "Emplois du temps et Suivi des Présences",
    subtitle:
      "Gérez les emplois du temps hebdomadaires des classes, les horaires enseignants/étudiants et suivez les mesures de présence et d'absence.",
    tabTimetable: "Emplois du temps des Classes et Enseignants",
    tabAttendance: "Registre des Présences et Absences",
    addScheduleSlot: "Ajouter un Creneau d'Emploi du temps",
    dayOfWeekLabel: "Jour de la Semaine",
    startTimeLabel: "Début",
    endTimeLabel: "Fin",
    roomLabel: "Salle / Lien Virtuel",
    presentCount: "Présents",
    absentCount: "Absents",
    lateCount: "En Retard",
    excusedCount: "Excusés",
    absenceRate: "Taux d'Absence Global",
    days: ["Dimanche", "Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi"],
  },
  analytics: {
    title: "Analyses et Rapports Exécutifs",
    subtitle:
      "Performance complète des étudiants, comparaisons de classes, diagnostic des matières difficiles, taux de réussite/échec, performance des enseignants et exportations PDF/Excel.",
    studentPerformanceTitle: "Résumé de la Performance des Étudiants",
    classComparisonTitle: "Comparaison Départements et Cohortes de Classe",
    difficultSubjectsTitle:
      "Analyse des Matières Difficiles et des Examens (Moyennes les Plus Basses)",
    passFailRateTitle: "Répartition Réussite vs Échec aux Examens",
    teacherPerformanceTitle: "Rapport de Performance des Formateurs",
    monthlyPerformanceTitle: "Activité Mensuelle d'Inscriptions et d'Examens",
    coursePopularityTitle: "Popularité des Cours et Analyses de Complétion",
    passedLabel: "Réussis",
    failedLabel: "Échoués",
    avgScoreLabel: "Score Moyen",
    enrollmentsLabel: "Inscriptions",
  },
  security: {
    title: "Sécurité, Sessions et Contrôle d'Audit",
    subtitle:
      "Surveillez les tentatives de connexion, les appareils utilisateurs enregistrés, les logs d'audit immuables, les correspondances rôle-autorisation et l'état de sauvegarde de la base de données.",
    tabAuditLogs: "Piste d'Audit",
    tabLoginAttempts: "Événements de Connexion et d'Authentification",
    tabDevices: "Appareils et Sessions Actifs",
    tabRolePermissions: "Matrice Autorisations par Rôle",
    tabBackups: "État de Sauvegarde et Plan de Reprise",
    actorCol: "Acteur",
    actionCol: "Action",
    entityCol: "Entité",
    ipDeviceCol: "Client / IP",
    timestampCol: "Horodatage (UTC)",
    trustDevice: "Marquer comme de Confiance",
    untrustDevice: "Révoquer la Confiance",
    backupStatusHealthy: "Archivage WAL PostgreSQL 17 et Snapshots Quotidiens Actifs",
    backupPitrTitle: "Sauvegardes Automatisées et Récupération à un Instant T (PITR)",
    backupPitrDescription:
      "Supabase PostgreSQL maintient des sauvegardes automatisées quotidiennes et l'archivage des journaux de transactions. Les migrations de schéma sont suivies de manière déterministe dans supabase/migrations/.",
    backupRlsVerificationTitle: "Posture Sécurité au Niveau des Lignes et Isolation des Secrets",
    backupRlsVerificationDescription:
      "100 % des tables publiques appliquent la sécurité au niveau des lignes (RLS). Les informations d'identification sensibles et les clés service_role sont isolées strictement côté serveur.",
  },
  notifications: {
    title: "Centre de Notifications et d'Annonces",
    subtitle:
      "Diffusez des notifications ciblées ou des annonces programmées à tous les étudiants, tous les enseignants, des classes spécifiques ou des utilisateurs individuels.",
    tabAnnouncements: "Annonces et alertes",
    tabContactMessages: "Messages du formulaire de contact",
    nonReplyableDescription: "Les étudiants et les enseignants ne peuvent pas répondre aux annonces administratives.",
    composeTitle: "Rédiger une Notification / Annonce",
    audienceLabel: "Public Cible",
    audienceAllStudents: "Tous les Étudiants",
    audienceAllTeachers: "Tous les Enseignants",
    audienceAllUsers: "Tous les Utilisateurs de la Plateforme",
    audienceDepartment: "Département Spécifique",
    audienceClass: "Cohorte de Classe Spécifique",
    audienceIndividual: "Utilisateur Individuel",
    audienceOneStudent: "Un étudiant",
    audienceOneTeacher: "Un enseignant",
    typeLabel: "Catégorie",
    titleLabel: "Titre de la Notification",
    bodyLabel: "Contenu du Message",
    scheduleForLabel: "Planifier la Livraison (Heure UTC/Locale Optionnelle)",
    isAnnouncementLabel: "Épingler comme Annonce Officielle de la Plateforme",
    selectStudentLabel: "Sélectionner un étudiant *",
    selectTeacherLabel: "Sélectionner un enseignant *",
    selectStudentPlaceholder: "— Sélectionner un étudiant —",
    selectTeacherPlaceholder: "— Sélectionner un enseignant —",
    titlePlaceholder: "Annonce officielle de la plateforme...",
    bodyPlaceholder: "Rédigez le message de l'annonce...",
    officialReadOnlyNotice: "Publiée comme annonce officielle en lecture seule depuis votre compte administrateur.",
    sendNotificationButton: "Envoyer la Notification",
    sentSuccessToast: "Notification envoyée aux destinataires.",
    historyTitle: "Historique des Annonces et Notifications Programmées",
    historyDescription: "Annonces créées par l'administration, avec les statistiques de livraison et de lecture.",
    deliveryReadHeader: "Livrées / lues",
    sentAtHeader: "Envoyé le",
    actionsHeader: "Actions",
    announcementBadge: "Annonce",
    readCountSuffix: "lues",
    hideAnnouncementAria: "Masquer l'annonce de mon historique",
    hideAnnouncementTitle: "Masquer de mon historique",
    confirmHideAnnouncement: "Masquer cette annonce uniquement de votre historique administrateur ?",
    announcementHiddenToast: "Annonce masquée de votre historique.",
    contactMessagesTitle: "Messages du formulaire de contact public",
    contactMessagesDescription: "Messages envoyés via la page Contact publique.",
    noContactInquiries: "Aucune demande de contact",
    contactInquiriesEmptyDescription: "Les messages du formulaire Contact public apparaîtront ici.",
    senderHeader: "Expéditeur",
    subjectHeader: "Sujet",
    messageHeader: "Message",
    submittedHeader: "Envoyé le",
    hideContactMessageAria: "Masquer le message de contact de ma vue",
    hideContactMessageTitle: "Masquer de ma vue",
    confirmHideContactMessage: "Masquer ce message uniquement de votre vue administrateur ?",
    contactMessageHiddenToast: "Message de contact masqué de votre vue.",
  },
  settings: {
    title: "Paramètres de la Plateforme Admin",
    subtitle:
      "Configurez l'identité globale de la plateforme, les valeurs par défaut de langue et de thème, les seuils de sécurité des examens et les politiques d'inscription des utilisateurs.",
    platformIdentityTitle: "Informations sur la Plateforme et Valeurs par Défaut Régionales",
    platformNameLabel: "Nom de la Plateforme",
    taglineLabel: "Slogan de la Marque",
    defaultLocaleLabel: "Langue par Défaut de l'Interface",
    defaultThemeLabel: "Préférence de Thème par Défaut",
    securityPolicyTitle: "Politiques de Sécurité et Académiques",
    maxExamViolationsLabel: "Nombre Max de Violations d'Examen Autorisé par Défaut",
    requireTeacherApprovalLabel: "Exiger l'Approbation Admin pour les Inscriptions d'Enseignants",
    allowStudentSelfEnrollmentLabel: "Autoriser les Étudiants à S'Auto-Inscrire aux Cours Publiés",
    maintenanceModeLabel: "Activer la Bannière de Maintenance",
    saveSettingsButton: "Enregistrer les Paramètres de la Plateforme",
    settingsSavedToast: "Paramètres globaux de la plateforme mis à jour et audités.",
  },
};

export const ADMIN_DICTIONARIES: Readonly<Record<Locale, AdminDictionary>> = {
  en,
  ar,
  de,
  it,
  fr,
};

export function getAdminDictionary(locale: Locale): AdminDictionary {
  return ADMIN_DICTIONARIES[locale] ?? ADMIN_DICTIONARIES.en;
}
