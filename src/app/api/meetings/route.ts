/* eslint-disable @typescript-eslint/no-explicit-any */
import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getJaasConfig } from "@/lib/jaas";

export async function POST(request: Request) {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json();
  const { courseId } = body;

  const { data: course } = await supabase
    .from("courses" as any)
    .select("id, teacher_id")
    .eq("id", courseId)
    .single();

  if (!course || (course as any).teacher_id !== user.id) {
    const { data: profile } = await supabase
      .from("profiles" as any)
      .select("role")
      .eq("id", user.id)
      .single();
    if (!profile || (profile as any).role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
  }

  try {
    const config = getJaasConfig();
    if (!config.appId || !config.domain) throw new Error("Missing JaaS configuration");
    const roomName = `learnix-${courseId}-${Date.now()}`;
    const roomUrl = `https://${config.domain}/${config.appId}/${roomName}`;

    const now = new Date();
    const end = new Date(now.getTime() + 60 * 60 * 1000);

    const { data: meeting, error } = await supabase
      .from("meetings" as any)
      .insert({
        course_id: courseId,
        teacher_id: user.id,
        title: "Instant Meeting",
        description: null,
        scheduled_start: now.toISOString(),
        scheduled_end: end.toISOString(),
        status: "live",
        room_name: roomName,
        room_url: roomUrl,
      })
      .select()
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ meeting });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to create meeting";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function GET(request: Request) {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { data: profile } = await supabase
    .from("profiles" as any)
    .select("role")
    .eq("id", user.id)
    .single();

  const role = (profile as any)?.role;
  const url = new URL(request.url);
  const courseId = url.searchParams.get("courseId");

  let query = supabase.from("meetings" as any).select("*");

  if (role === "admin") {
    if (courseId) query = query.eq("course_id", courseId);
  } else if (role === "teacher") {
    query = query.eq("teacher_id", user.id);
    if (courseId) query = query.eq("course_id", courseId);
  } else {
    query = query.eq("status", "live").gt("scheduled_end", new Date().toISOString());
    if (!courseId) {
      const { data: enrollments } = await supabase
        .from("course_enrollments")
        .select("course_id")
        .eq("student_id", user.id);
      const courseIds = (enrollments ?? [])
        .map((enrollment) => enrollment.course_id)
        .filter((id): id is string => typeof id === "string");
      if (courseIds.length === 0) {
        return NextResponse.json({ meetings: [] });
      }
      query = query.in("course_id", courseIds);
    } else {
      const { data: enrollment } = await supabase
        .from("course_enrollments")
        .select("id")
        .eq("course_id", courseId)
        .eq("student_id", user.id)
        .maybeSingle();
      if (!enrollment) return NextResponse.json({ meetings: [] });
      query = query.eq("course_id", courseId);
    }
  }

  const { data, error } = await query;
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ meetings: data });
}
