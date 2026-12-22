import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const siteUrl = "https://learnix-project-delta.vercel.app";
const title = "Learnix | Live Meeting";
const description = "Join the live class on Learnix.";
const image = { url: `${siteUrl}/learnix-hero.jpg`, width: 1200, height: 720 };

export const metadata: Metadata = {
  title: { absolute: title },
  description,
  openGraph: { title, description, siteName: "Learnix", type: "website", images: [image] },
  twitter: { card: "summary_large_image", title, description, images: [image.url] },
  robots: { index: false },
};

export default async function MeetPage({ params }: { params: Promise<{ meetingId: string }> }) {
  const { meetingId } = await params;
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    const { data } = await supabase.from("profiles").select("role").eq("id", user.id).single();
    const role = (data as { role: string } | null)?.role;
    const base = role === "teacher" || role === "admin" ? "teacher" : "student";
    // اللينك اللي جاي من دعوة المكالمة فيه اسم الغرفة، مش رقم الميتنج
    let id = meetingId;
    if (meetingId.startsWith("learnix-")) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { data: meeting } = await (supabase as any)
        .from("meetings")
        .select("id")
        .eq("room_name", meetingId)
        .maybeSingle();
      if (meeting) id = meeting.id;
    }
    redirect(`/${base}/meetings/${encodeURIComponent(id)}`);
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center">
      <h1 className="text-2xl font-bold">Learnix</h1>
      <p>سجل دخولك، وبعدين افتح لينك الميتنج تاني.</p>
      <Link href="/login" className="rounded-md border px-4 py-2">
        تسجيل الدخول
      </Link>
    </main>
  );
}
