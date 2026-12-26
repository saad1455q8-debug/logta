import type { Metadata } from "next";
import { getT } from "@/lib/i18n/server";
import { Link } from "@/components/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ShieldAlert } from "lucide-react";
import { sellToBuyer } from "@/app/actions/market";
import { setBlocked } from "@/app/actions/social";
import { ActionButton } from "@/components/action-button";
import { Avatar } from "@/components/avatar";
import { UpLink } from "@/components/back-button";
import { Chat } from "@/components/chat";
import { NegotiationStatus } from "@/components/negotiation";
import { ReportButton } from "@/components/report-button";
import { requireViewer } from "@/lib/auth";
import { getNegotiations } from "@/lib/negotiations";
import { unwrap } from "@/lib/queries";
import { createClient } from "@/lib/supabase/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("محادثة") };
}

export default async function ConversationPage({ params }: { params: Promise<{ id: string }> }) {
  const t = await getT();
  const { id } = await params;
  const viewer = await requireViewer();
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await createClient();
  const { data: conversation, error } = await supabase.from("conversations").select(`*,
    buyer:profiles!conversations_buyer_id_fkey(id, username, display_name, avatar_path),
    seller:profiles!conversations_seller_id_fkey(id, username, display_name, avatar_path),
    listing:listings(id, title, price, status)`).eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  if (!conversation) notFound();
  const { buyer, seller, listing } = conversation;
  const isBuyer = buyer.id === viewer.id;
  const other = isBuyer ? seller : buyer;
  const [messages, block, negotiations] = await Promise.all([
    supabase.from("messages").select().eq("conversation_id", id).order("id", { ascending: false }).limit(50),
    supabase.from("blocks").select("blocked_id").eq("blocked_id", other.id).maybeSingle(),
    conversation.listing_id ? getNegotiations(viewer.id, conversation.listing_id) : [],
  ]);
  const negotiation = negotiations.find((n) => n.buyer.id === buyer.id);
  const open = negotiation && (negotiation.deal ? !negotiation.deal.cancelled_at : negotiation.offers.at(-1)?.status === "pending");
  // Both have written, so there is a buyer to name.
  const talked = new Set((messages.data ?? []).map((m) => m.sender_id)).size === 2;
  const canSell = !isBuyer && !open && talked && listing && (listing.status === "active" || listing.status === "paused" || listing.status === "sold") && !negotiations.some((n) => n.deal && !n.deal.cancelled_at);
  const blocked = !!block.data;
  const lastRead = isBuyer ? conversation.buyer_last_read_at : conversation.seller_last_read_at;
  // A seller who has never opened the chat has "-infinity", which is not a date.
  const unread = lastRead === "-infinity" || Date.parse(conversation.last_message_at) > Date.parse(lastRead);
  const closedReason = viewer.isBanned ? t("حسابك موقوف، ولا يمكنك إرسال الرسائل.") : blocked ? t("حظرت هذا المستخدم. ألغِ الحظر لمتابعة المحادثة.") : null;

  return (
    <div className="panel flex h-[calc(100dvh-15.5rem)] min-h-96 flex-col overflow-hidden lg:h-[calc(100dvh-9rem)]">
      <header className="flex flex-wrap items-center gap-3 border-b border-line p-3">
        <UpLink href="/dashboard/messages" aria-label={t("كل المحادثات")} className="grid size-10 place-items-center rounded-lg hover:bg-tint"><ArrowLeft className="size-5 rtl:rotate-180" /></UpLink>
        <Link href={`/u/${other.username}`} aria-label={other.display_name}><Avatar name={other.display_name} path={other.avatar_path} /></Link>
        <div className="min-w-0 flex-1">
          <h1 className="truncate font-sans text-base"><Link href={`/u/${other.username}`}><bdi>{other.display_name}</bdi></Link></h1>
          {listing
            ? <Link href={`/listing/${listing.id}`} className="link block truncate text-sm"><bdi>{listing.title}</bdi>{t("،")} {t.price(listing.price)}</Link>
            : <span className="block truncate text-sm text-muted"><bdi>{conversation.listing_title}</bdi> {t("(الإعلان غير متاح)")}</span>}
        </div>
        <div className="flex">
          <ReportButton target="user" id={other.id} signedIn compact />
          {blocked
            ? <ActionButton action={setBlocked.bind(null, other.id, false)}>{t("إلغاء الحظر")}</ActionButton>
            : <ActionButton action={setBlocked.bind(null, other.id, true)} className="btn btn-sm text-danger max-sm:px-1.5"
                confirm={{ title: t("حظر المستخدم؟"), text: t("لن يتمكن أي منكما من مراسلة الآخر. يمكنك إلغاء الحظر لاحقاً."), button: t("حظر") }}>{t("حظر")}</ActionButton>}
        </div>
      </header>
      <p className="flex items-center gap-2 bg-gold-soft/50 px-4 py-2 text-sm"><ShieldAlert className="size-4 shrink-0" aria-hidden="true" />{t("لا ترسل رمز تحقق أو بيانات بنكية، ولا تدفع قبل فحص الغرض.")}</p>
      {open && <section aria-label={t("السوم والتعاملات")} className="max-h-[45%] shrink-0 overflow-y-auto border-b border-line px-4 py-3"><NegotiationStatus negotiation={negotiation} viewerId={viewer.id} inChat /></section>}
      {canSell && !viewer.isBanned && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-2 text-sm">
          <span className="text-muted">{t("بعت الغرض لهذا الشخص؟")}</span>
          <ActionButton action={sellToBuyer.bind(null, id)} confirm={{ title: t("تأكيد البيع؟"), text: t("أكّد بعد تسليم الغرض واستلام المبلغ. سيظهر إعلانك «تم البيع»، ونطلب من المشتري تأكيد الاستلام ليتمكن من تقييمك."), button: t("نعم، تم البيع"), tone: "primary" }}>{t("سجّل البيع")}</ActionButton>
        </div>
      )}
      <Chat key={id} conversationId={id} viewerId={viewer.id} initial={unwrap(messages).reverse()} unread={unread} closedReason={closedReason} />
    </div>
  );
}
