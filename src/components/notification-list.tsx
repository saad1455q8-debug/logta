"use client";

import { useRouter, useT } from "@/lib/i18n/client";
import { Link } from "@/components/link";
import { useState } from "react";
import { Ban, BellRing, CircleCheck, CircleX, Clock, Flag, HandCoins, Handshake, Megaphone, MessageCircle, RefreshCw, RotateCcw, Star, TimerOff, TrendingDown, UserPlus, type LucideIcon } from "lucide-react";
import type { T } from "@/lib/i18n/core";
import { createClient } from "@/lib/supabase/client";
import { showToast } from "@/lib/toast";
import type { Notification } from "@/lib/types";
import { useBadges } from "./badges";

type View = { icon: LucideIcon; text: string; detail?: string; href?: string };

function describe({ kind, title, body, amount, link, listing_id, conversation_id }: Notification, t: T): View {
  const listing = listing_id ? `/listing/${listing_id}` : undefined;
  const price = amount === null ? "" : t.price(amount);
  const offers = "/dashboard/offers";
  switch (kind) {
    case "message": return { icon: MessageCircle, text: t("رسالة جديدة من {0}", body), detail: title, href: `/dashboard/messages/${conversation_id}` };
    case "listing_expiring": return { icon: Clock, text: t("إعلانك «{0}» قارب على الانتهاء", title), detail: t("جدّده مجاناً بضغطة واحدة."), href: listing };
    case "listing_expired": return { icon: TimerOff, text: t("انتهت مدة إعلانك «{0}»", title), detail: t("لم يعد يظهر للناس. يمكنك تجديده مجاناً."), href: listing };
    case "listing_renewed": return { icon: RefreshCw, text: t("تم تجديد إعلانك «{0}»", title), href: listing };
    case "listing_removed": return { icon: Ban, text: t("أزالت الإدارة إعلانك «{0}»", title), detail: body && t("السبب: {0}", body), href: listing };
    case "listing_restored": return { icon: RotateCcw, text: t("أعادت الإدارة إعلانك «{0}»", title), href: listing };
    case "admin_notice": return { icon: Megaphone, text: t("رسالة من إدارة لُقطة"), detail: body };
    case "new_report": return { icon: Flag, text: t("بلاغ جديد يحتاج مراجعة"), detail: title, href: "/admin/reports" };
    case "offer_received": return { icon: HandCoins, text: t("{0} قدّم سوماً بمبلغ {1}", body, price), detail: title, href: offers };
    case "offer_countered": return { icon: HandCoins, text: t("{0} يعرض عليك {1}", body, price), detail: title, href: offers };
    case "offer_accepted": return { icon: Handshake, text: t("قبل {0} عرضك بمبلغ {1}", body, price), detail: title, href: offers };
    case "offer_rejected": return { icon: CircleX, text: t("لم يُقبل عرضك بمبلغ {0}", price), detail: title, href: listing ?? offers };
    case "offer_closed": return { icon: CircleX, text: body === "deal" ? t("ألغى الطرف الآخر اتفاقكما") : t("أُغلق سومك بمبلغ {0} لأن الإعلان تغيّر أو لم يعد معروضاً", price), detail: title, href: offers };
    case "deal_confirm": return { icon: Handshake, text: t("{0} أكّد إتمام البيع، وينتظر تأكيدك", body), detail: title, href: offers };
    case "deal_completed": return { icon: CircleCheck, text: body === "buyer" ? t("تم الشراء. قيّم تعاملك مع البائع") : t("تم البيع بتأكيد الطرفين"), detail: title, href: offers };
    case "review_received": return { icon: Star, text: t("{0} قيّمك بـ {1} من 5", body, amount ?? ""), detail: title };
    case "search_match": return { icon: BellRing, text: t("إعلانات جديدة تطابق بحثك: {0}", amount ?? ""), detail: title, href: link ?? undefined };
    case "price_drop": return { icon: TrendingDown, text: t("انخفض سعر «{0}» إلى {1}", title, price), detail: t("كان {0}", t.price(Number(body))), href: listing };
    case "new_listings": return { icon: UserPlus, text: t("إعلانات جديدة من {0}: {1}", title, amount ?? ""), detail: body, href: amount === 1 ? listing : (link ?? undefined) };
    // A kind added by a newer version of the database.
    default: return { icon: BellRing, text: title, detail: body };
  }
}

export function NotificationList({ items }: { items: Notification[] }) {
  const t = useT();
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
      return showToast(t("تعذر تحديث الإشعارات. حاول مرة أخرى."), "error");
    }
    refresh(true);
    if (id === undefined) router.refresh();
  }

  return (
    <>
      {items.some(isUnread) && (
        <div className="mb-4"><button type="button" disabled={pending} className="btn btn-outline btn-sm" onClick={() => { setPending(true); void mark().finally(() => setPending(false)); }}>{t("تحديد الكل كمقروء")}</button></div>
      )}
      <ul className="panel divide-y divide-line overflow-hidden">
        {items.map((item) => {
          const { icon: Icon, text, detail, href } = describe(item, t);
          const unread = isUnread(item);
          const content = (
            <>
              <span className={`grid size-10 shrink-0 place-items-center rounded-full ${unread ? "bg-gold text-navy" : "bg-tint"}`}><Icon className="size-5" aria-hidden="true" /></span>
              <span className="min-w-0 flex-1">
                <span className={`block break-words ${unread ? "font-semibold" : ""}`}>{unread && <span className="sr-only">{t("غير مقروء:")} </span>}{text}</span>
                {detail && <span className="block text-sm break-words text-muted">{detail}</span>}
                <span suppressHydrationWarning className="block text-xs text-muted">{t.age(item.created_at)}</span>
              </span>
            </>
          );
          return (
            <li key={item.id} className={`flex items-center gap-2 ${unread ? "bg-gold-soft/30" : ""}`}>
              {href
                ? <Link href={href} onClick={() => { if (unread) void mark(item.id); }} className="flex min-w-0 flex-1 items-center gap-3 p-4 hover:bg-tint">{content}</Link>
                : <div className="flex min-w-0 flex-1 items-center gap-3 p-4">{content}</div>}
              {unread && <button type="button" onClick={() => void mark(item.id)} className="btn btn-sm me-2 shrink-0 text-muted hover:text-ink">{t("مقروء")}</button>}
            </li>
          );
        })}
      </ul>
    </>
  );
}
