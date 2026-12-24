import type { Metadata } from "next";
import Link from "next/link";
import { Avatar } from "@/components/avatar";
import { InboxRefresher } from "@/components/chat";
import { EmptyState, PageTitle } from "@/components/ui";
import { requireViewer } from "@/lib/auth";
import { formatAge } from "@/lib/format";
import { unwrap } from "@/lib/queries";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "المحادثات" };

export default async function MessagesPage() {
  await requireViewer("/dashboard/messages");
  const supabase = await createClient();
  const conversations = unwrap(await supabase.rpc("my_conversations"));
  return (
    <>
      <PageTitle title="المحادثات" />
      <InboxRefresher />
      {conversations.length === 0 && <EmptyState title="لا توجد محادثات" text="عندما تراسل بائعاً أو يراسلك مشترٍ ستظهر المحادثة هنا." action={{ href: "/search", label: "تصفح الإعلانات" }} />}
      {conversations.length > 0 && (
        <ul className="panel divide-y divide-line overflow-hidden">
          {conversations.map((c) => (
            <li key={c.id}>
              <Link href={`/dashboard/messages/${c.id}`} className={`flex items-center gap-4 p-4 hover:bg-sage-100 ${c.unread ? "bg-gold-300/40" : ""}`}>
                <Avatar name={c.other_name} path={c.other_avatar} size={48} />
                <span className="min-w-0 flex-1">
                  <span className="flex justify-between gap-3"><span className="truncate font-medium">{c.other_name}</span><span className="shrink-0 text-sm text-muted">{formatAge(c.last_message_at)}</span></span>
                  <span className="block truncate text-sm text-sage-ink">{c.listing_title}</span>
                  <span className={`block truncate text-sm ${c.unread ? "font-semibold" : "text-muted"}`}>{c.last_message}{c.unread && <span className="sr-only"> (غير مقروءة)</span>}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
