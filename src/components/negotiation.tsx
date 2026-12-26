import { CircleCheck, Handshake, MessageCircle } from "lucide-react";
import { cancelDeal, confirmDeal } from "@/app/actions/market";
import { getT } from "@/lib/i18n/server";
import { OFFER_STATES } from "@/lib/labels";
import { canReview, pendingOffer, type Negotiation } from "@/lib/negotiations";
import { ActionButton } from "./action-button";
import { Link } from "./link";
import { OfferActions } from "./offers";
import { ReviewForm } from "./review-form";

/** Where the two stand now, and what this person can do next. */
export async function NegotiationStatus({ negotiation, viewerId, inChat = false }: { negotiation: Negotiation; viewerId: string; inChat?: boolean }) {
  const t = await getT();
  const { deal, seller, buyer, offers, listing, chatId } = negotiation;
  const isSeller = seller.id === viewerId;
  const other = isSeller ? buyer : seller;
  const chat = !inChat && chatId && <Link href={`/dashboard/messages/${chatId}`} className="btn btn-outline btn-sm"><MessageCircle className="size-4" aria-hidden="true" />{t("المحادثة")}</Link>;

  if (deal && !deal.cancelled_at) {
    if (deal.completed_at) {
      return (
        <div className="space-y-3">
          <p className="flex items-center gap-2 font-medium text-success"><CircleCheck className="size-5 shrink-0" aria-hidden="true" />{t("تم البيع بتأكيد الطرفين.")}</p>
          {canReview(negotiation, viewerId) && <ReviewForm dealId={deal.id} seller={other.display_name} />}
          {negotiation.reviewed && !isSeller && <p className="text-sm text-muted">{t("نشرت تقييمك لهذا التعامل.")}</p>}
        </div>
      );
    }
    const mine = isSeller ? deal.seller_confirmed_at : deal.buyer_confirmed_at;
    const theirs = isSeller ? deal.buyer_confirmed_at : deal.seller_confirmed_at;
    return (
      <div className="space-y-3">
        <p className="flex items-center gap-2 font-medium"><Handshake className="size-5 shrink-0 text-accent" aria-hidden="true" />{t("اتفقتما على {0}", t.price(deal.price))}</p>
        <p className="text-sm text-muted">
          {mine ? t("سجّلنا تأكيدك، وننتظر تأكيد الطرف الآخر.")
            : theirs ? (isSeller ? t("يقول المشتري إنه استلم الغرض. هل تم البيع؟") : t("يقول البائع إنه باعك الغرض. هل استلمته؟"))
            : t("رتّبا الاستلام من المحادثة، ثم أكّدا بعد التسليم.")}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          {!mine && (
            <ActionButton action={confirmDeal.bind(null, deal.id)} className="btn btn-primary btn-sm"
              confirm={isSeller
                ? { title: t("تأكيد البيع؟"), text: t("أكّد بعد تسليم الغرض واستلام المبلغ. سيظهر إعلانك «تم البيع»."), button: t("نعم، تم البيع"), tone: "primary" }
                : { title: t("تأكيد الاستلام؟"), text: t("أكّد بعد أن تستلم الغرض وتفحصه فقط."), button: t("نعم، استلمته"), tone: "primary" }}>
              {isSeller ? t("تم البيع") : t("استلمت الغرض")}
            </ActionButton>
          )}
          {chat}
          <ActionButton action={cancelDeal.bind(null, deal.id)} className="btn btn-sm text-danger hover:bg-danger-soft"
            confirm={{ title: t("إلغاء الاتفاق؟"), text: t("نخبر الطرف الآخر، ويستطيع البائع قبول عرض غيره."), button: t("إلغاء الاتفاق") }}>{t("إلغاء الاتفاق")}</ActionButton>
        </div>
      </div>
    );
  }

  const offer = pendingOffer(negotiation);
  if (offer && listing) {
    const mine = offer.by_seller === isSeller;
    return (
      <div className="space-y-3">
        <p className="font-medium">
          {mine ? t("عرضك {0} بانتظار الرد", t.price(offer.amount)) : isSeller ? t("سوم المشتري: {0}", t.price(offer.amount)) : t("يعرض البائع: {0}", t.price(offer.amount))}
          {" "}<span className="ms-1 text-sm font-normal text-muted">{t.remaining(offer.expires_at)}</span>
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <OfferActions offerId={offer.id} amount={offer.amount} mine={mine} isSeller={isSeller} price={listing.price} />{chat}
        </div>
      </div>
    );
  }
  const last = offers.at(-1);
  return (
    <div className="flex flex-wrap items-center gap-3">
      <p className="text-muted">{deal?.cancelled_at ? t("أُلغي الاتفاق.") : last ? t("آخر عرض {0}: {1}", t.price(last.amount), t(OFFER_STATES[last.status])) : ""}</p>{chat}
    </div>
  );
}

export async function OfferHistory({ negotiation, viewerId }: { negotiation: Negotiation; viewerId: string }) {
  const t = await getT();
  const { offers, seller } = negotiation;
  if (offers.length < 2) return null;
  const isSeller = seller.id === viewerId;
  return (
    <details className="mt-3 text-sm">
      <summary className="link w-fit cursor-pointer">{t("كل العروض ({0})", offers.length)}</summary>
      <ol className="mt-2 space-y-1.5 border-s-2 border-line ps-3">
        {offers.map((offer) => (
          <li key={offer.id} className="flex flex-wrap gap-x-2 text-muted">
            <span className="font-medium text-ink">{t.price(offer.amount)}</span>
            <span>{offer.by_seller === isSeller ? t("منك") : offer.by_seller ? t("من البائع") : t("من المشتري")}</span><span aria-hidden="true">·</span>
            <span>{t(OFFER_STATES[offer.status])}</span><span aria-hidden="true">·</span>
            <span>{t.age(offer.created_at)}</span>
          </li>
        ))}
      </ol>
    </details>
  );
}
