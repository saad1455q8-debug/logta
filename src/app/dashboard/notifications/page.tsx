import type { Metadata } from "next";
import { NotificationList } from "@/components/notification-list";
import { EmptyState, PageTitle } from "@/components/ui";
import { requireViewer } from "@/lib/auth";
import { getBadges, unwrap } from "@/lib/queries";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "الإشعارات" };

export default async function NotificationsPage() {
  await requireViewer("/dashboard/notifications");
  // Writes any expiry notices that are due, so they are in the list below.
  await getBadges();
  const supabase = await createClient();
  const items = unwrap(await supabase.from("notifications").select().order("created_at", { ascending: false }).order("id", { ascending: false }).limit(60));
  return (
    <>
      <PageTitle title="الإشعارات" />
      {items.length > 0
        ? <NotificationList items={items} />
        : <EmptyState title="لا توجد إشعارات" text="نخبرك هنا بالرسائل الجديدة ومواعيد انتهاء إعلاناتك." />}
    </>
  );
}
