import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, ShieldAlert } from "lucide-react";
import { setBlocked } from "@/app/actions/social";
import { ActionButton } from "@/components/action-button";
import { Avatar } from "@/components/avatar";
import { Chat } from "@/components/chat";
import { ReportButton } from "@/components/report-button";
import { requireViewer } from "@/lib/auth";
import { formatPrice } from "@/lib/format";
import { unwrap } from "@/lib/queries";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "محادثة" };

export default async function ConversationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const viewer = await requireViewer(`/dashboard/messages/${id}`);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await createClient();
  const { data: conversation, error } = await supabase.from("conversations").select(`*,
    buyer:profiles!conversations_buyer_id_fkey(id, username, display_name, avatar_path),
    seller:profiles!conversations_seller_id_fkey(id, username, display_name, avatar_path),
    listing:listings(id, title, price)`).eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  if (!conversation) notFound();
  const { buyer, seller, listing } = conversation;
  const isBuyer = buyer.id === viewer.id;
  const other = isBuyer ? seller : buyer;
  const [messages, block] = await Promise.all([
    supabase.from("messages").select().eq("conversation_id", id).order("id", { ascending: false }).limit(50),
    supabase.from("blocks").select("blocked_id").eq("blocked_id", other.id).maybeSingle(),
  ]);
  const blocked = !!block.data;
  const lastRead = isBuyer ? conversation.buyer_last_read_at : conversation.seller_last_read_at;
  // A seller who has never opened the chat has "-infinity", which is not a date.
  const unread = lastRead === "-infinity" || Date.parse(conversation.last_message_at) > Date.parse(lastRead);
  const closedReason = viewer.isBanned ? "حسابك موقوف، ولا يمكنك إرسال الرسائل." : blocked ? "حظرت هذا المستخدم. ألغِ الحظر لمتابعة المحادثة." : null;

  return (
    <div className="panel flex h-[calc(100dvh-15.5rem)] min-h-96 flex-col overflow-hidden lg:h-[calc(100dvh-9rem)]">
      <header className="flex flex-wrap items-center gap-3 border-b border-line p-3">
        <Link href="/dashboard/messages" aria-label="كل المحادثات" className="grid size-10 place-items-center rounded-lg hover:bg-sage-100"><ArrowRight className="size-5" /></Link>
        <Link href={`/u/${other.username}`}><Avatar name={other.display_name} path={other.avatar_path} /></Link>
        <div className="min-w-0 flex-1">
          <h1 className="truncate font-sans text-base"><Link href={`/u/${other.username}`}>{other.display_name}</Link></h1>
          {listing
            ? <Link href={`/listing/${listing.id}`} className="link block truncate text-sm">{listing.title}، {formatPrice(listing.price)}</Link>
            : <span className="block truncate text-sm text-muted">{conversation.listing_title} (الإعلان غير متاح)</span>}
        </div>
        <div className="flex">
          <ReportButton target="user" id={other.id} signedIn compact />
          {blocked
            ? <ActionButton action={setBlocked.bind(null, other.id, false)}>إلغاء الحظر</ActionButton>
            : <ActionButton action={setBlocked.bind(null, other.id, true)} className="btn btn-sm text-danger max-sm:px-1.5"
                confirm={{ title: "حظر المستخدم؟", text: "لن يتمكن أي منكما من مراسلة الآخر. يمكنك إلغاء الحظر لاحقاً.", button: "حظر" }}>حظر</ActionButton>}
        </div>
      </header>
      <p className="flex items-center gap-2 bg-gold-300/50 px-4 py-2 text-sm"><ShieldAlert className="size-4 shrink-0" aria-hidden="true" />لا ترسل رمز تحقق أو بيانات بنكية، ولا تدفع قبل فحص الغرض.</p>
      <Chat key={id} conversationId={id} viewerId={viewer.id} initial={unwrap(messages).reverse()} unread={unread} closedReason={closedReason} />
    </div>
  );
}
