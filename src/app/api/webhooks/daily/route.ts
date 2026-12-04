/* eslint-disable @typescript-eslint/no-explicit-any */
import { NextResponse } from "next/server";
import crypto from "crypto";
import { createSupabaseServiceRoleClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const secret = process.env.DAILY_WEBHOOK_SECRET;
  if (!secret) return NextResponse.json({ error: "Missing webhook secret" }, { status: 500 });

  const raw = await request.text();
  const signature = request.headers.get("x-daily-signature") || "";
  const expected = crypto.createHmac("sha256", secret).update(raw).digest("hex");
  const sigBuf = Buffer.from(signature, "hex");
  const expBuf = Buffer.from(expected, "hex");
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  const payload = JSON.parse(raw);
  const supabase = createSupabaseServiceRoleClient();
  if (!supabase) return NextResponse.json({ error: "Service role unavailable" }, { status: 500 });

  const type = payload?.type;
  const roomName = payload?.payload?.room_name || payload?.room_name;
  const userId = payload?.payload?.participant?.user_id || payload?.participant?.user_id;

  if (!roomName || !userId) return NextResponse.json({ ok: true });

  const { data: meeting } = await supabase
    .from("meetings" as any)
    .select("id")
    .eq("room_name", roomName)
    .maybeSingle();

  if (!meeting) return NextResponse.json({ ok: true });

  if (type === "participant-joined") {
    await supabase.from("meeting_participants" as any).upsert(
      {
        meeting_id: (meeting as any).id,
        user_id: userId,
        status: "joined",
        joined_at: new Date().toISOString(),
      },
      { onConflict: "meeting_id,user_id" },
    );
  } else if (type === "participant-left") {
    const { data: existing } = await supabase
      .from("meeting_participants" as any)
      .select("joined_at")
      .eq("meeting_id", (meeting as any).id)
      .eq("user_id", userId)
      .maybeSingle();

    const existingJoinedAt = (existing as any)?.joined_at;
    const joinedAt = existingJoinedAt ? new Date(existingJoinedAt).getTime() : Date.now();
    const duration = Math.max(0, Math.floor((Date.now() - joinedAt) / 1000));

    await supabase
      .from("meeting_participants" as any)
      .update({ status: "left", left_at: new Date().toISOString(), duration_seconds: duration })
      .eq("meeting_id", (meeting as any).id)
      .eq("user_id", userId);
  }

  return NextResponse.json({ ok: true });
}
