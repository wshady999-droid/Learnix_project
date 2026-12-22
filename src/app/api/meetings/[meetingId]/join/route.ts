import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { signJaasJwt } from "@/lib/jaas";

interface MeetingRow {
  id: string;
  room_name: string;
  room_url: string;
  teacher_id: string;
  course_id: string;
  status: string;
  scheduled_end: string;
}

interface ProfileRow {
  id: string;
  role: string;
  full_name: string | null;
  email: string | null;
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ meetingId: string }> },
) {
  const { meetingId } = await params;
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  // Use any for the query chain since meetings table is not in generated types
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: meeting, error: meetingError } = await (supabase as any)
    .from("meetings")
    .select("*")
    .eq("id", meetingId)
    .single();

  if (meetingError || !meeting) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (
    (meeting as MeetingRow).status !== "live" ||
    new Date((meeting as MeetingRow).scheduled_end).getTime() <= Date.now()
  )
    return NextResponse.json({ error: "Meeting not available" }, { status: 403 });

  const { data: profile, error: profileError } = (await supabase
    .from("profiles")
    .select("role, full_name, email")
    .eq("id", user.id)
    .single()) as { data: ProfileRow | null; error: Error | null };

  if (profileError || !profile)
    return NextResponse.json({ error: "Profile not found" }, { status: 404 });

  const isOwner = (meeting as MeetingRow).teacher_id === user.id || profile.role === "admin";

  if (!isOwner) {
    const { data: enrollment } = (await supabase
      .from("course_enrollments")
      .select("id")
      .eq("course_id", (meeting as MeetingRow).course_id)
      .eq("student_id", user.id)
      .maybeSingle()) as { data: { id: string } | null; error: Error | null };
    if (!enrollment) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  let token: string;
  try {
    token = signJaasJwt({
      room: (meeting as MeetingRow).room_name,
      userId: user.id,
      userName: profile.full_name || user.email || "Participant",
      email: profile.email || user.email || undefined,
      moderator: isOwner,
      expSeconds: 60 * 60,
    });
  } catch (error) {
    console.error("Failed to generate JaaS meeting credentials", error);
    const message =
      error instanceof Error && error.message === "Missing JaaS configuration"
        ? "Meeting credentials are not configured on the server."
        : "Unable to generate meeting credentials. Check the JaaS server configuration.";
    return NextResponse.json({ error: message }, { status: 500 });
  }

  return NextResponse.json({ token, roomUrl: (meeting as MeetingRow).room_url });
}
