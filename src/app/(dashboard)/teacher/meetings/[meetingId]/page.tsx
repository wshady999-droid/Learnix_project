import { JitsiMeetingRoom } from "@/components/meetings/jitsi-meeting-room";

type PageProps = { params: Promise<{ meetingId: string }>; };

export default async function StudentMeetingRoomPage({ params }: PageProps) {
  const { meetingId } = await params;
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Online Meetings</h1>
      <JitsiMeetingRoom meetingId={meetingId} />
    </div>
  );
}
