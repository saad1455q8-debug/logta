"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Ban, Clock, Flag, Megaphone, MessageCircle, RefreshCw, RotateCcw, TimerOff, type LucideIcon } from "lucide-react";
import { formatAge } from "@/lib/format";
import { createClient } from "@/lib/supabase/client";
import { showToast } from "@/lib/toast";
import type { Notification } from "@/lib/types";
import { useBadges } from "./badges";

type View = { icon: LucideIcon; text: string; detail?: string; href?: string };

function describe({ kind, title, body, listing_id, conversation_id }: Notification): View {
  const listing = listing_id ? `/listing/${listing_id}` : undefined;
  switch (kind) {
    case "message": return { icon: MessageCircle, text: `رسالة جديدة من ${body}`, detail: title, href: `/dashboard/messages/${conversation_id}` };
    case "listing_expiring": return { icon: Clock, text: `إعلانك «${title}» قارب على الانتهاء`, detail: "جدّده مجاناً بضغطة واحدة.", href: listing };
    case "listing_expired": return { icon: TimerOff, text: `انتهت مدة إعلانك «${title}»`, detail: "لم يعد يظهر للناس. يمكنك تجديده مجاناً.", href: listing };
    case "listing_renewed": return { icon: RefreshCw, text: `تم تجديد إعلانك «${title}»`, href: listing };
    case "listing_removed": return { icon: Ban, text: `أزالت الإدارة إعلانك «${title}»`, detail: body && `السبب: ${body}`, href: listing };
    case "listing_restored": return { icon: RotateCcw, text: `أعادت الإدارة إعلانك «${title}»`, href: listing };
    case "admin_notice": return { icon: Megaphone, text: "رسالة من إدارة لُقطة", detail: body };
    case "new_report": return { icon: Flag, text: "بلاغ جديد يحتاج مراجعة", detail: title, href: "/admin/reports" };
  }
}

export function NotificationList({ items }: { items: Notification[] }) {
  const router = useRouter();
  const { refresh } = useBadges();
  const [read, setRead] = useState<ReadonlySet<number>>(new Set());
  const [pending, setPending] = useState(false);
  const isUnread = (item: Notification) => !item.read_at && !read.has(item.id);

  async function mark(id?: number) {
    const before = read;
    setRead(new Set([...read, ...(id === undefined ? items.map((item) => item.id) : [id])]));
    const { error } = await createClient().rpc("mark_notifications_read", id === undefined ? {} : { p_id: id });
    if (error) {
      setRead(before);
      return showToast("تعذر تحديث الإشعارات. حاول مرة أخرى.", "error");
    }
    refresh(true);
    if (id === undefined) router.refresh();
  }

  return (
    <>
      {items.some(isUnread) && (
        <div className="mb-4"><button type="button" disabled={pending} className="btn btn-outline btn-sm" onClick={() => { setPending(true); void mark().finally(() => setPending(false)); }}>تحديد الكل كمقروء</button></div>
      )}
      <ul className="panel divide-y divide-line overflow-hidden">
        {items.map((item) => {
          const { icon: Icon, text, detail, href } = describe(item);
          const unread = isUnread(item);
          const content = (
            <>
              <span className={`grid size-10 shrink-0 place-items-center rounded-full ${unread ? "bg-gold" : "bg-sage-100"}`}><Icon className="size-5" aria-hidden="true" /></span>
              <span className="min-w-0 flex-1">
                <span className={`block break-words ${unread ? "font-semibold" : ""}`}>{unread && <span className="sr-only">غير مقروء: </span>}{text}</span>
                {detail && <span className="block text-sm break-words text-muted">{detail}</span>}
                <span suppressHydrationWarning className="block text-xs text-muted">{formatAge(item.created_at)}</span>
              </span>
            </>
          );
          return (
            <li key={item.id} className={`flex items-center gap-2 ${unread ? "bg-gold-300/30" : ""}`}>
              {href
                ? <Link href={href} onClick={() => { if (unread) void mark(item.id); }} className="flex min-w-0 flex-1 items-center gap-3 p-4 hover:bg-sage-100">{content}</Link>
                : <div className="flex min-w-0 flex-1 items-center gap-3 p-4">{content}</div>}
              {unread && <button type="button" onClick={() => void mark(item.id)} className="btn btn-sm me-2 shrink-0 text-muted hover:text-navy">مقروء</button>}
            </li>
          );
        })}
      </ul>
    </>
  );
}
