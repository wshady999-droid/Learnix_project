import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { signJaasJwt } from "@/lib/jaas";

export async function POST(request: Request, { params }: { params: Promise<{ meetingId: string }> }) {
  const { meetingId } = await params;
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { data: meeting } = await supabase
    .from("meetings" as any)
    .select("*")
    .eq("id", meetingId)
    .single();

  if (!meeting) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if ((meeting as any).status !== "live") return NextResponse.json({ error: "Meeting not available" }, { status: 403 });

  const { data: profile } = await supabase.from("profiles" as any).select("role, full_name, email").eq("id", user.id).single();
  const isOwner = (meeting as any).teacher_id === user.id || (profile as any)?.role === "admin";

  if (!isOwner) {
    const { data: enrollment } = await supabase
      .from("course_enrollments" as any)
      .select("id")
      .eq("course_id", (meeting as any).course_id)
      .eq("student_id", user.id)
      .maybeSingle();
    if (!enrollment) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const token = signJaasJwt({
    room: (meeting as any).room_name,
    userId: user.id,
    userName: (profile as any)?.full_name || user.email || "Participant",
    email: (profile as any)?.email || user.email || undefined,
    moderator: isOwner,
    expSeconds: 60 * 60,
  });

  return NextResponse.json({ token, roomUrl: (meeting as any).room_url });
}
