import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";

import { AdminNotificationsClient } from "@/components/admin/admin-notifications-client";
import { ErrorState } from "@/components/feedback/error-state";
import { LoadingState } from "@/components/feedback/loading-state";
import { getAdminNotificationsData } from "@/services/admin/queries";

type AdminNotificationsTab = "announcements" | "inquiries";

export const metadata: Metadata = {
  title: "Notifications & Announcements",
  description: "Broadcast targeted notifications and scheduled announcements across Learnix.",
};

async function AdminNotificationsLoader({ initialTab }: { initialTab: AdminNotificationsTab }) {
  await connection();
  const result = await getAdminNotificationsData();
  if (!result.ok) {
    return <ErrorState title="Unable to load Notification Center" description={result.error} />;
  }

  return <AdminNotificationsClient key={initialTab} data={result.data} initialTab={initialTab} />;
}

export default async function AdminNotificationsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string | string[] }>;
}) {
  const params = await searchParams;
  const tab = Array.isArray(params.tab) ? params.tab[0] : params.tab;
  const initialTab: AdminNotificationsTab = tab === "inquiries" ? "inquiries" : "announcements";

  return (
    <Suspense fallback={<LoadingState />}>
      <AdminNotificationsLoader initialTab={initialTab} />
    </Suspense>
  );
}
