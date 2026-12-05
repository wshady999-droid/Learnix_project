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
}

const base: Record<Locale, Omit<NotificationStrings, "bellTitle">> = {
  en: {
    pageTitle: "Notifications | Learnix",
    pageDescription:
      "Realtime academic notifications and alert preferences.",
    sectionTitle: "Notification History",
    sectionDescription:
      "Notifications remain in your history until you explicitly delete them.",
    emptyCaughtUp: "You're all caught up!",
    emptyNone: "No notifications yet",
    emptyDescription:
      "New assignments, quizzes, grades, and messages will appear here in real time.",
    announcementLabel: "Announcement",
    markAllRead: "Mark All Read",
    deleteAll: "Delete All",
    deleteAllConfirm: "Confirm",
    markAsRead: "Mark as read",
    markAsUnread: "Mark as unread",
    deleteNotification: "Delete notification",
    openButton: "Open",
    filterAll: "All",
    filterUnread: "Unread",
    preferencesTitle: "Notification Preferences",
    preferencesDescription:
      "Control which realtime academic alerts are delivered to you.",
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
  },
  ar: {
    pageTitle: "الإشعارات | Learnix",
    pageDescription:
      "التنبيهات الأكاديمية المباشرة وتفضيلات الإشعارات.",
    sectionTitle: "سجل الإشعارات",
    sectionDescription:
      "تبقى الإشعارات في سجلحك حتى تحذفها بشكل صريح.",
    emptyCaughtUp: "لقد اطلعت على كل شيء!",
    emptyNone: "لا توجد إشعارات بعد",
    emptyDescription:
      "ستظهر الواجبات والاختبارات والدرجات والرسائل الجديدة هنا بشكل فوري.",
    announcementLabel: "إعلان",
    markAllRead: "تحديد الكل كمقروء",
    deleteAll: "حذف الكل",
    deleteAllConfirm: "تأكيد",
    markAsRead: "تحديد كمقروء",
    markAsUnread: "تحديد كغير مقروء",
    deleteNotification: "حذف الإشعار",
    openButton: "افتح",
    filterAll: "الكل",
    filterUnread: "غير مقروء",
    preferencesTitle: "تفضيلات الإشعارات",
    preferencesDescription:
      "تحكم في التنبيهات الأكاديمية المباشرة التي تصلك.",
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
  },
  de: {
    pageTitle: "Benachrichtigungen | Learnix",
    pageDescription:
      "Echtzeit-Akademische Benachrichtigungen und Einstellungen.",
    sectionTitle: "Benachrichtigungshistorie",
    sectionDescription:
      "Benachrichtigungen bleiben in Ihrem Verlauf, bis Sie sie explizit löschen.",
    emptyCaughtUp: "Sie sind auf dem neuesten Stand!",
    emptyNone: "Noch keine Benachrichtigungen",
    emptyDescription:
      "Neue Aufgaben, Quizze, Noten und Nachrichten erscheinen hier in Echtzeit.",
    announcementLabel: "Ankündigung",
    markAllRead: "Alle als gelesen markieren",
    deleteAll: "Alle löschen",
    deleteAllConfirm: "Bestätigen",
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
  },
  it: {
    pageTitle: "Notifiche | Learnix",
    pageDescription:
      "Notifiche accademiche in tempo reale e preferenze di avviso.",
    sectionTitle: "Cronologia Notifiche",
    sectionDescription:
      "Le notifiche rimangono nella tua cronologia finché non le elimini esplicitamente.",
    emptyCaughtUp: "Sei aggiornato!",
    emptyNone: "Nessuna notifica ancora",
    emptyDescription:
      "Nuovi compiti, verifiche, voti e messaggi appariranno qui in tempo reale.",
    announcementLabel: "Annuncio",
    markAllRead: "Segna tutto come letto",
    deleteAll: "Elimina tutto",
    deleteAllConfirm: "Conferma",
    markAsRead: "Segna come letto",
    markAsUnread: "Segna come non letto",
    deleteNotification: "Elimina notifica",
    openButton: "Apri",
    filterAll: "Tutti",
    filterUnread: "Non letti",
    preferencesTitle: "Preferenze Notifiche",
    preferencesDescription:
      "Controlla quali avvisi accademici in tempo reale ti vengono inviati.",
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
  },
  fr: {
    pageTitle: "Notifications | Learnix",
    pageDescription:
      "Alertes académiques en temps réel et préférences de notification.",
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
    deleteAllConfirm: "Confirmer",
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
  },
};

export function getNotificationStrings(locale: Locale): NotificationStrings {
  const strings = base[locale];
  const bellBase = locale === "ar" ? "الإشعارات" : locale === "de" ? "Benachrichtigungen" : locale === "it" ? "Notifiche" : locale === "fr" ? "Notifications" : "Notifications";
  return {
    ...strings,
    bellTitle: (unreadCount: number) =>
      unreadCount > 0 ? `${bellBase} (${unreadCount})` : bellBase,
  };
}

export function translateNotificationType(
  locale: Locale,
  type: string | null | undefined,
): string {
  if (!type) return "";
  const t = base[locale];
  const key = `type${type.charAt(0).toUpperCase()}${type.slice(1)}` as
    | "typeGrade"
    | "typeExam"
    | "typeCourse"
    | "typeAssignment"
    | "typeSecurity"
    | "typeAnnouncement"
    | "typeSystem";
  return t[key] ?? type;
}
