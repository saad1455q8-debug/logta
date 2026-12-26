import type { Metadata } from "next";
import { getT } from "@/lib/i18n/server";
import { Link } from "@/components/link";
import { Avatar } from "@/components/avatar";
import { InboxRefresher } from "@/components/chat";
import { EmptyState, PageTitle } from "@/components/ui";
import { requireViewer } from "@/lib/auth";
import { unwrap } from "@/lib/queries";
import { createClient } from "@/lib/supabase/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("المحادثات") };
}

export default async function MessagesPage() {
  const t = await getT();
  await requireViewer();
  const supabase = await createClient();
  const conversations = unwrap(await supabase.rpc("my_conversations"));
  return (
    <>
      <PageTitle title={t("المحادثات")} />
      <InboxRefresher />
      {conversations.length === 0 && <EmptyState title={t("لا توجد محادثات")} text={t("عندما تراسل بائعاً أو يراسلك مشترٍ ستظهر المحادثة هنا.")} action={{ href: "/search", label: t("تصفح الإعلانات") }} />}
      {conversations.length > 0 && (
        <ul className="panel divide-y divide-line overflow-hidden">
          {conversations.map((c) => (
            <li key={c.id}>
              <Link href={`/dashboard/messages/${c.id}`} className={`flex items-center gap-4 p-4 hover:bg-tint ${c.unread ? "bg-gold-soft/40" : ""}`}>
                <Avatar name={c.other_name} path={c.other_avatar} size={48} />
                <span className="min-w-0 flex-1">
                  <span className="flex justify-between gap-3"><span className="truncate font-medium">{c.other_name}</span><span className="shrink-0 text-sm text-muted">{t.age(c.last_message_at)}</span></span>
                  <span className="block truncate text-sm text-accent"><bdi>{c.listing_title}</bdi></span>
                  <span className={`block truncate text-sm ${c.unread ? "font-semibold" : "text-muted"}`}>{c.last_message ?? t("اتفقتما على السعر. رتّبا الاستلام هنا.")}{c.unread && <span className="sr-only"> {t("(غير مقروءة)")}</span>}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
