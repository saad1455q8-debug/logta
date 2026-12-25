import Link from "next/link";
import { Eye } from "lucide-react";
import { deleteListing, setListingStatus } from "@/app/actions/listings";
import { formatNumber, formatPrice } from "@/lib/format";
import { STATES } from "@/lib/labels";
import type { ListingCard, ListingState } from "@/lib/types";
import { ActionButton } from "./action-button";
import { Cover } from "./listing-card";
import { canRenew, ExpiryDates, RenewButton } from "./listing-expiry";

const TONES: Record<ListingState, string> = {
  active: "bg-sage-100 text-sage-ink", expiring: "bg-gold text-navy", expired: "bg-danger-100 text-danger", paused: "bg-ivory text-muted", sold: "bg-gold-300 text-navy", removed: "bg-danger-100 text-danger",
};

export function StatusBadge({ state }: { state: ListingState }) {
  return <span className={`badge ${TONES[state]}`}>{STATES[state]}</span>;
}

export function MyListingRow({ listing }: { listing: ListingCard }) {
  const { id, status, state } = listing;
  return (
    <li className="flex flex-wrap items-center gap-4 p-4">
      <Link href={`/listing/${id}`} className="flex min-w-0 flex-1 basis-72 items-center gap-4">
        <Cover path={listing.cover_path} alt="" className="size-20 shrink-0 rounded-xl" />
        <span className="min-w-0">
          <span className="line-clamp-2 font-medium">{listing.title}</span>
          <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
            <span className="font-medium text-navy">{formatPrice(listing.price)}</span><StatusBadge state={state} />
            <span className="inline-flex items-center gap-1"><Eye className="size-4" aria-label="المشاهدات" />{formatNumber(listing.views_count)}</span>
          </span>
          <ExpiryDates listing={listing} />
          {listing.removal_reason && <span className="mt-1 block text-sm text-danger">السبب: {listing.removal_reason}</span>}
        </span>
      </Link>
      <div className="flex flex-wrap gap-2">
        {canRenew(state) && <RenewButton id={id} />}
        {status !== "removed" && <Link href={`/dashboard/listings/${id}/edit`} className="btn btn-outline btn-sm">تعديل</Link>}
        {status === "active" && (
          <>
            {state !== "expired" && <ActionButton action={setListingStatus.bind(null, id, "paused")}>إيقاف</ActionButton>}
            <ActionButton action={setListingStatus.bind(null, id, "sold")}>تم البيع</ActionButton>
          </>
        )}
        {(status === "paused" || status === "sold") && <ActionButton action={setListingStatus.bind(null, id, "active")}>إعادة النشر</ActionButton>}
        <ActionButton action={deleteListing.bind(null, id)} className="btn btn-sm text-danger hover:bg-danger-100"
          confirm={{ title: "حذف الإعلان؟", text: "سيُحذف الإعلان وصوره نهائياً. إذا أردت إخفاءه مؤقتاً فاختر «إيقاف».", button: "حذف الإعلان" }}>حذف</ActionButton>
      </div>
    </li>
  );
}
