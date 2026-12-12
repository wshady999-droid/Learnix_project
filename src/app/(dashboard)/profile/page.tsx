import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";

import { ProfileSettingsClient } from "@/components/auth/profile-settings-client";
import { RoleDashboardShell } from "@/components/navigation/role-dashboard-shell";
import { Skeleton } from "@/components/ui/skeleton";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Profile & Security",
  description: "Manage your Learnix profile, preferences, and account security.",
};

async function ProfileDataLoader() {
  await connection();
  const supabase = await createSupabaseServerClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub;

  if (!userId) {
    redirect("/login?reason=session_expired");
  }

  const [profileRes, teacherReqRes] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", userId).maybeSingle(),
    supabase
      .from("teacher_requests")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  if (!profileRes.data) {
    redirect("/login?reason=session_expired");
  }

  if (profileRes.data.status === "suspended") {
    redirect("/login?reason=suspended");
  }

  return (
    <ProfileSettingsClient
      profile={profileRes.data}
      teacherRequest={teacherReqRes.data ?? null}
      embedded
    />
  );
}

function ProfileSettingsLoading() {
  return (
    <div aria-busy="true" aria-label="Loading profile settings" className="min-h-[70vh] space-y-6">
      <div className="space-y-2">
        <Skeleton className="h-8 w-56 max-w-full rounded-lg" />
        <Skeleton className="h-4 w-80 max-w-full rounded-md" />
      </div>
      <div className="space-y-6">
        {[0, 1, 2].map((section) => (
          <div key={section} className="space-y-5 rounded-2xl border border-border p-5">
            <Skeleton className="h-6 w-40 max-w-full rounded-md" />
            {section === 0 && <Skeleton className="size-20 rounded-full" />}
            <div className="grid gap-4 sm:grid-cols-2">
              <Skeleton className="h-11 w-full rounded-lg" />
              <Skeleton className="h-11 w-full rounded-lg" />
              {section === 0 && <Skeleton className="h-11 w-full rounded-lg sm:col-span-2" />}
            </div>
            <Skeleton className="h-10 w-36 max-w-full rounded-lg" />
          </div>
        ))}
      </div>
    </div>
  );
}

export default function ProfilePage() {
  return (
    <RoleDashboardShell>
      <Suspense fallback={<ProfileSettingsLoading />}>
        <ProfileDataLoader />
      </Suspense>
    </RoleDashboardShell>
  );
}
