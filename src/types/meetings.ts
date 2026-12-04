export type MeetingStatus = "draft" | "scheduled" | "live" | "ended" | "cancelled";

export type Meeting = {
  id: string;
  courseId: string;
  teacherId: string;
  title: string;
  description?: string;
  scheduledStart: string;
  scheduledEnd: string;
  status: MeetingStatus;
  roomName?: string;
  roomUrl?: string;
  createdAt: string;
  updatedAt: string;
};

export type MeetingParticipant = {
  id: string;
  meetingId: string;
  userId: string;
  displayName: string;
  role: "host" | "participant";
  joinedAt?: string;
  leftAt?: string;
  durationSeconds?: number;
  status: "invited" | "joined" | "left";
};
