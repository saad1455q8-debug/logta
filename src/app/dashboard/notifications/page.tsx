import type { Metadata } from "next";
import { getT } from "@/lib/i18n/server";
import { NotificationList } from "@/components/notification-list";
import { EmptyState, PageTitle } from "@/components/ui";
import { requireViewer } from "@/lib/auth";
import { getBadges, unwrap } from "@/lib/queries";
import { createClient } from "@/lib/supabase/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("الإشعارات") };
}

export default async function NotificationsPage() {
  const t = await getT();
  await requireViewer();
  // Writes any expiry notices that are due, so they are in the list below.
  await getBadges();
  const supabase = await createClient();
  const items = unwrap(await supabase.from("notifications").select().order("created_at", { ascending: false }).order("id", { ascending: false }).limit(60));
  return (
    <>
      <PageTitle title={t("الإشعارات")} />
      {items.length > 0
        ? <NotificationList items={items} />
        : <EmptyState title={t("لا توجد إشعارات")} text={t("نخبرك هنا بالرسائل الجديدة ومواعيد انتهاء إعلاناتك.")} />}
    </>
  );
}
