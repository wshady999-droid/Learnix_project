import type { Locale } from "@/lib/preferences";

export interface NotificationStrings {
  pageTitle: string;
  pageDescription: string;
  sectionTitle: string;
  sectionDescription: string;
  emptyCaughtUp: string;
  emptyNone: string;
  emptyDescription: string;
  announcementLabel: string;
  markAllRead: string;
  deleteAll: string;
  deleteAllConfirm: string;
  markAsRead: string;
  markAsUnread: string;
  deleteNotification: string;
  openButton: string;
  filterAll: string;
  filterUnread: string;
  preferencesTitle: string;
  preferencesDescription: string;
  bellTitle: (unreadCount: number) => string;
  bellMarkAllRead: string;
  bellEmpty: string;
  bellAllPreferences: string;
  bellCalendar: string;
  bellMessages: string;
  typeGrade: string;
  typeExam: string;
  typeCourse: string;
  typeAssignment: string;
  typeSecurity: string;
  typeAnnouncement: string;
  typeSystem: string;
  typeMessage: string;
  typeReview: string;
  deleteOneSuccess: string;
  deleteAllSuccess: string;
  markAllReadSuccess: string;
  preferencesSavedSuccess: string;
  deleteForEveryoneConfirm: string;
  deleteForEveryoneSuccess: string;
  deleteForEveryone: string;
  deleteForEveryoneAria: (title: string) => string;
  deleteAllAria: string;
  bellAria: string;
  preferenceCourseAlerts: string;
  preferenceCourseAlertsDescription: string;
  preferenceExamReminders: string;
  preferenceExamRemindersDescription: string;
  preferenceGradeNotifications: string;
  preferenceGradeNotificationsDescription: string;
  preferenceEmailUpdates: string;
  preferenceEmailUpdatesDescription: string;
  preferenceSecurityAlerts: string;
  preferenceSecurityAlertsDescription: string;
}

const base: Record<Locale, Omit<NotificationStrings, "bellTitle">> = {
  en: {
    pageTitle: "Notifications | Learnix",
    pageDescription: "Realtime academic notifications and alert preferences.",
    sectionTitle: "Notification History",
    sectionDescription: "Notifications remain in your history until you explicitly delete them.",
    emptyCaughtUp: "You're all caught up!",
    emptyNone: "No notifications yet",
    emptyDescription:
      "New assignments, quizzes, grades, and messages will appear here in real time.",
    announcementLabel: "Announcement",
    markAllRead: "Mark All Read",
    deleteAll: "Delete All",
    deleteAllConfirm: "Delete all notifications permanently? This only removes them from your inbox.",
    markAsRead: "Mark as read",
    markAsUnread: "Mark as unread",
    deleteNotification: "Delete notification",
    openButton: "Open",
    filterAll: "All",
    filterUnread: "Unread",
    preferencesTitle: "Notification Preferences",
    preferencesDescription: "Control which realtime academic alerts are delivered to you.",
    bellMarkAllRead: "Mark all read",
    bellEmpty: "No notifications yet.",
    bellAllPreferences: "All & Preferences",
    bellCalendar: "Calendar",
    bellMessages: "Messages",
    typeGrade: "Grade",
    typeExam: "Exam",
    typeCourse: "Course",
    typeAssignment: "Assignment",
    typeSecurity: "Security",
    typeAnnouncement: "Announcement",
    typeSystem: "System",
    typeMessage: "Message",
    typeReview: "Review",
    deleteOneSuccess: "Notification deleted.",
    deleteAllSuccess: "All notifications deleted.",
    markAllReadSuccess: "All notifications marked as read.",
    preferencesSavedSuccess: "Notification preferences saved.",
    deleteForEveryoneConfirm: "Delete this notification for every recipient? This cannot be undone.",
    deleteForEveryoneSuccess: "Notification deleted for all recipients.",
    deleteForEveryone: "Delete for all recipients",
    deleteForEveryoneAria: (title) => `Delete ${title} for all recipients`,
    deleteAllAria: "Delete all notifications",
    bellAria: "Notifications",
    preferenceCourseAlerts: "Course & Assignment Alerts",
    preferenceCourseAlertsDescription:
      "New lessons, resources, published assignments, and course updates.",
    preferenceExamReminders: "Quiz & Deadline Reminders",
    preferenceExamRemindersDescription:
      "Published quizzes, upcoming assessment windows, and integrity alerts.",
    preferenceGradeNotifications: "Grades & Instructor Feedback",
    preferenceGradeNotificationsDescription:
      "Published quiz scores, assignment grades, and teacher feedback.",
    preferenceEmailUpdates: "Academic Digest Updates",
    preferenceEmailUpdatesDescription: "Summary updates for course milestones and messages.",
    preferenceSecurityAlerts: "Account & Security Alerts",
    preferenceSecurityAlertsDescription: "Important account status and authentication alerts.",
  },
  ar: {
    pageTitle: "الإشعارات | Learnix",
    pageDescription: "التنبيهات الأكاديمية المباشرة وتفضيلات الإشعارات.",
    sectionTitle: "سجل الإشعارات",
    sectionDescription: "تبقى الإشعارات في سجلحك حتى تحذفها بشكل صريح.",
    emptyCaughtUp: "لقد اطلعت على كل شيء!",
    emptyNone: "لا توجد إشعارات بعد",
    emptyDescription: "ستظهر الواجبات والاختبارات والدرجات والرسائل الجديدة هنا بشكل فوري.",
    announcementLabel: "إعلان",
    markAllRead: "تحديد الكل كمقروء",
    deleteAll: "حذف الكل",
    deleteAllConfirm: "هل تريد حذف كل الإشعارات نهائيًا؟ سيؤدي ذلك إلى حذفها من صندوق الوارد لديك فقط.",
    markAsRead: "تحديد كمقروء",
    markAsUnread: "تحديد كغير مقروء",
    deleteNotification: "حذف الإشعار",
    openButton: "افتح",
    filterAll: "الكل",
    filterUnread: "غير مقروء",
    preferencesTitle: "تفضيلات الإشعارات",
    preferencesDescription: "تحكم في التنبيهات الأكاديمية المباشرة التي تصلك.",
    bellMarkAllRead: "تحديد الكل كمقروء",
    bellEmpty: "لا توجد إشعارات بعد.",
    bellAllPreferences: "الكل و التفضيلات",
    bellCalendar: "التقويم",
    bellMessages: "الرسائل",
    typeGrade: "درجة",
    typeExam: "اختبار",
    typeCourse: "دورة",
    typeAssignment: "واجب",
    typeSecurity: "أمان",
    typeAnnouncement: "إعلان",
    typeSystem: "نظام",
    typeMessage: "رسالة",
    typeReview: "مراجعة",
    deleteOneSuccess: "تم حذف الإشعار.",
    deleteAllSuccess: "تم حذف جميع الإشعارات.",
    markAllReadSuccess: "تم تحديد جميع الإشعارات كمقروءة.",
    preferencesSavedSuccess: "تم حفظ تفضيلات الإشعارات.",
    deleteForEveryoneConfirm: "هل تريد حذف هذا الإشعار لدى جميع المستلمين؟ لا يمكن التراجع عن ذلك.",
    deleteForEveryoneSuccess: "تم حذف الإشعار لدى جميع المستلمين.",
    deleteForEveryone: "حذف لدى جميع المستلمين",
    deleteForEveryoneAria: (title) => `حذف إشعار ${title} لدى جميع المستلمين`,
    deleteAllAria: "حذف جميع الإشعارات",
    bellAria: "الإشعارات",
    preferenceCourseAlerts: "تنبيهات الدورات والواجبات",
    preferenceCourseAlertsDescription: "الدروس والموارد الجديدة والواجبات المنشورة وتحديثات الدورات.",
    preferenceExamReminders: "تذكيرات الاختبارات والمواعيد",
    preferenceExamRemindersDescription: "الاختبارات المنشورة ومواعيد التقييم والتنبيهات الأكاديمية.",
    preferenceGradeNotifications: "الدرجات وملاحظات المعلم",
    preferenceGradeNotificationsDescription: "درجات الاختبارات والواجبات وملاحظات المعلمين.",
    preferenceEmailUpdates: "ملخصات التحديثات الأكاديمية",
    preferenceEmailUpdatesDescription: "ملخصات إنجازات الدورات والرسائل.",
    preferenceSecurityAlerts: "تنبيهات الحساب والأمان",
    preferenceSecurityAlertsDescription: "تنبيهات مهمة حول حالة الحساب وتسجيل الدخول.",
  },
  de: {
    pageTitle: "Benachrichtigungen | Learnix",
    pageDescription: "Echtzeit-Akademische Benachrichtigungen und Einstellungen.",
    sectionTitle: "Benachrichtigungshistorie",
    sectionDescription:
      "Benachrichtigungen bleiben in Ihrem Verlauf, bis Sie sie explizit löschen.",
    emptyCaughtUp: "Sie sind auf dem neuesten Stand!",
    emptyNone: "Noch keine Benachrichtigungen",
    emptyDescription: "Neue Aufgaben, Quizze, Noten und Nachrichten erscheinen hier in Echtzeit.",
    announcementLabel: "Ankündigung",
    markAllRead: "Alle als gelesen markieren",
    deleteAll: "Alle löschen",
    deleteAllConfirm: "Alle Benachrichtigungen dauerhaft löschen? Sie werden nur aus Ihrem Posteingang entfernt.",
    markAsRead: "Als gelesen markieren",
    markAsUnread: "Als ungelesen markieren",
    deleteNotification: "Benachrichtigung löschen",
    openButton: "Öffnen",
    filterAll: "Alle",
    filterUnread: "Ungelesen",
    preferencesTitle: "Benachrichtigungseinstellungen",
    preferencesDescription:
      "Steuern Sie, welche akademischen Echtzeit-Benachrichtigungen Ihnen zugestellt werden.",
    bellMarkAllRead: "Alle als gelesen markieren",
    bellEmpty: "Noch keine Benachrichtigungen.",
    bellAllPreferences: "Alle & Einstellungen",
    bellCalendar: "Kalender",
    bellMessages: "Nachrichten",
    typeGrade: "Note",
    typeExam: "Prüfung",
    typeCourse: "Kurs",
    typeAssignment: "Aufgabe",
    typeSecurity: "Sicherheit",
    typeAnnouncement: "Ankündigung",
    typeSystem: "System",
    typeMessage: "Nachricht",
    typeReview: "Bewertung",
    deleteOneSuccess: "Benachrichtigung gelöscht.",
    deleteAllSuccess: "Alle Benachrichtigungen gelöscht.",
    markAllReadSuccess: "Alle Benachrichtigungen als gelesen markiert.",
    preferencesSavedSuccess: "Benachrichtigungseinstellungen gespeichert.",
    deleteForEveryoneConfirm:
      "Diese Benachrichtigung für alle Empfänger löschen? Dies kann nicht rückgängig gemacht werden.",
    deleteForEveryoneSuccess: "Benachrichtigung für alle Empfänger gelöscht.",
    deleteForEveryone: "Für alle Empfänger löschen",
    deleteForEveryoneAria: (title) => `${title} für alle Empfänger löschen`,
    deleteAllAria: "Alle Benachrichtigungen löschen",
    bellAria: "Benachrichtigungen",
    preferenceCourseAlerts: "Kurs- und Aufgabenbenachrichtigungen",
    preferenceCourseAlertsDescription: "Neue Lektionen, Materialien, Aufgaben und Kursupdates.",
    preferenceExamReminders: "Quiz- und Fristerinnerungen",
    preferenceExamRemindersDescription: "Veröffentlichte Quizze, Prüfungszeiträume und Integritätshinweise.",
    preferenceGradeNotifications: "Noten und Lehrenden-Feedback",
    preferenceGradeNotificationsDescription: "Quiznoten, Aufgabennoten und Rückmeldungen der Lehrenden.",
    preferenceEmailUpdates: "Akademische Zusammenfassungen",
    preferenceEmailUpdatesDescription: "Zusammenfassungen zu Kursmeilensteinen und Nachrichten.",
    preferenceSecurityAlerts: "Konto- und Sicherheitswarnungen",
    preferenceSecurityAlertsDescription: "Wichtige Konto- und Authentifizierungshinweise.",
  },
  it: {
    pageTitle: "Notifiche | Learnix",
    pageDescription: "Notifiche accademiche in tempo reale e preferenze di avviso.",
    sectionTitle: "Cronologia Notifiche",
    sectionDescription:
      "Le notifiche rimangono nella tua cronologia finché non le elimini esplicitamente.",
    emptyCaughtUp: "Sei aggiornato!",
    emptyNone: "Nessuna notifica ancora",
    emptyDescription: "Nuovi compiti, verifiche, voti e messaggi appariranno qui in tempo reale.",
    announcementLabel: "Annuncio",
    markAllRead: "Segna tutto come letto",
    deleteAll: "Elimina tutto",
    deleteAllConfirm: "Eliminare definitivamente tutte le notifiche? Verranno rimosse solo dalla tua casella.",
    markAsRead: "Segna come letto",
    markAsUnread: "Segna come non letto",
    deleteNotification: "Elimina notifica",
    openButton: "Apri",
    filterAll: "Tutti",
    filterUnread: "Non letti",
    preferencesTitle: "Preferenze Notifiche",
    preferencesDescription: "Controlla quali avvisi accademici in tempo reale ti vengono inviati.",
    bellMarkAllRead: "Segna tutto come letto",
    bellEmpty: "Nessuna notifica ancora.",
    bellAllPreferences: "Tutti & Preferenze",
    bellCalendar: "Calendario",
    bellMessages: "Messaggi",
    typeGrade: "Voto",
    typeExam: "Esame",
    typeCourse: "Corso",
    typeAssignment: "Compito",
    typeSecurity: "Sicurezza",
    typeAnnouncement: "Annuncio",
    typeSystem: "Sistema",
    typeMessage: "Messaggio",
    typeReview: "Recensione",
    deleteOneSuccess: "Notifica eliminata.",
    deleteAllSuccess: "Tutte le notifiche sono state eliminate.",
    markAllReadSuccess: "Tutte le notifiche sono state segnate come lette.",
    preferencesSavedSuccess: "Preferenze di notifica salvate.",
    deleteForEveryoneConfirm:
      "Eliminare questa notifica per tutti i destinatari? L'operazione non può essere annullata.",
    deleteForEveryoneSuccess: "Notifica eliminata per tutti i destinatari.",
    deleteForEveryone: "Elimina per tutti i destinatari",
    deleteForEveryoneAria: (title) => `Elimina ${title} per tutti i destinatari`,
    deleteAllAria: "Elimina tutte le notifiche",
    bellAria: "Notifiche",
    preferenceCourseAlerts: "Avvisi su corsi e compiti",
    preferenceCourseAlertsDescription: "Nuove lezioni, risorse, compiti pubblicati e aggiornamenti dei corsi.",
    preferenceExamReminders: "Promemoria di verifiche e scadenze",
    preferenceExamRemindersDescription: "Verifiche pubblicate, periodi di valutazione e avvisi di integrità.",
    preferenceGradeNotifications: "Voti e feedback degli insegnanti",
    preferenceGradeNotificationsDescription: "Voti delle verifiche, dei compiti e feedback degli insegnanti.",
    preferenceEmailUpdates: "Riepiloghi accademici",
    preferenceEmailUpdatesDescription: "Riepiloghi dei progressi del corso e dei messaggi.",
    preferenceSecurityAlerts: "Avvisi account e sicurezza",
    preferenceSecurityAlertsDescription: "Avvisi importanti sullo stato dell'account e sull'autenticazione.",
  },
  fr: {
    pageTitle: "Notifications | Learnix",
    pageDescription: "Alertes académiques en temps réel et préférences de notification.",
    sectionTitle: "Historique des Notifications",
    sectionDescription:
      "Les notifications restent dans votre historique jusqu'à ce que vous les supprimiez explicitement.",
    emptyCaughtUp: "Vous êtes à jour !",
    emptyNone: "Aucune notification pour l'instant",
    emptyDescription:
      "De nouveaux devoirs, quiz, notes et messages apparaîtront ici en temps réel.",
    announcementLabel: "Annonce",
    markAllRead: "Marquer tout comme lu",
    deleteAll: "Supprimer tout",
    deleteAllConfirm: "Supprimer définitivement toutes les notifications ? Elles seront retirées uniquement de votre boîte de réception.",
    markAsRead: "Marquer comme lu",
    markAsUnread: "Marquer comme non lu",
    deleteNotification: "Supprimer la notification",
    openButton: "Ouvrir",
    filterAll: "Tous",
    filterUnread: "Non lus",
    preferencesTitle: "Préférences de Notification",
    preferencesDescription:
      "Contrôlez quelles alertes académiques en temps réel vous sont envoyées.",
    bellMarkAllRead: "Marquer tout comme lu",
    bellEmpty: "Aucune notification pour l'instant.",
    bellAllPreferences: "Tous & Préférences",
    bellCalendar: "Calendrier",
    bellMessages: "Messages",
    typeGrade: "Note",
    typeExam: "Examen",
    typeCourse: "Cours",
    typeAssignment: "Devoir",
    typeSecurity: "Sécurité",
    typeAnnouncement: "Annonce",
    typeSystem: "Système",
    typeMessage: "Message",
    typeReview: "Avis",
    deleteOneSuccess: "Notification supprimée.",
    deleteAllSuccess: "Toutes les notifications ont été supprimées.",
    markAllReadSuccess: "Toutes les notifications ont été marquées comme lues.",
    preferencesSavedSuccess: "Préférences de notification enregistrées.",
    deleteForEveryoneConfirm:
      "Supprimer cette notification pour tous les destinataires ? Cette action est irréversible.",
    deleteForEveryoneSuccess: "Notification supprimée pour tous les destinataires.",
    deleteForEveryone: "Supprimer pour tous les destinataires",
    deleteForEveryoneAria: (title) => `Supprimer ${title} pour tous les destinataires`,
    deleteAllAria: "Supprimer toutes les notifications",
    bellAria: "Notifications",
    preferenceCourseAlerts: "Alertes de cours et de devoirs",
    preferenceCourseAlertsDescription: "Nouvelles leçons, ressources, devoirs publiés et actualités des cours.",
    preferenceExamReminders: "Rappels de quiz et d'échéances",
    preferenceExamRemindersDescription: "Quiz publiés, périodes d'évaluation et alertes d'intégrité.",
    preferenceGradeNotifications: "Notes et commentaires des enseignants",
    preferenceGradeNotificationsDescription: "Notes de quiz, de devoirs et retours des enseignants.",
    preferenceEmailUpdates: "Résumés académiques",
    preferenceEmailUpdatesDescription: "Résumés des étapes du cours et des messages.",
    preferenceSecurityAlerts: "Alertes de compte et de sécurité",
    preferenceSecurityAlertsDescription: "Alertes importantes sur le compte et l'authentification.",
  },
};

export function getNotificationStrings(locale: Locale): NotificationStrings {
  const strings = base[locale];
  const bellBase =
    locale === "ar"
      ? "الإشعارات"
      : locale === "de"
        ? "Benachrichtigungen"
        : locale === "it"
          ? "Notifiche"
          : locale === "fr"
            ? "Notifications"
            : "Notifications";
  return {
    ...strings,
    bellTitle: (unreadCount: number) =>
      unreadCount > 0 ? `${bellBase} (${unreadCount})` : bellBase,
  };
}

export function formatNotificationDate(locale: Locale, timestamp: string): string {
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return timestamp;
  return new Intl.DateTimeFormat(locale, {
    dateStyle: "short",
    timeStyle: "short",
  }).format(date);
}

export function translateNotificationType(locale: Locale, type: string | null | undefined): string {
  if (!type) return "";
  const t = base[locale];
  const key = `type${type.charAt(0).toUpperCase()}${type.slice(1)}` as
    | "typeGrade"
    | "typeExam"
    | "typeCourse"
    | "typeAssignment"
    | "typeSecurity"
    | "typeAnnouncement"
    | "typeSystem"
    | "typeMessage"
    | "typeReview";
  return t[key] ?? type;
}
