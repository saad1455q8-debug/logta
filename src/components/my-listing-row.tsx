import { getT } from "@/lib/i18n/server";
import { Link } from "@/components/link";
import { Eye } from "lucide-react";
import { deleteListing, setListingStatus } from "@/app/actions/listings";
import { formatNumber } from "@/lib/format";
import { STATES } from "@/lib/labels";
import type { ListingCard, ListingState } from "@/lib/types";
import { ActionButton } from "./action-button";
import { Cover } from "./listing-card";
import { canRenew, ExpiryDates, RenewButton } from "./listing-expiry";

const TONES: Record<ListingState, string> = {
  active: "bg-success-soft text-success", expiring: "bg-gold text-navy", expired: "bg-danger-soft text-danger", paused: "bg-canvas text-muted", sold: "bg-gold-soft text-ink", removed: "bg-danger-soft text-danger",
};

export async function StatusBadge({ state }: { state: ListingState }) {
  const t = await getT();
  return <span className={`badge ${TONES[state]}`}>{t(STATES[state])}</span>;
}

export async function MyListingRow({ listing }: { listing: ListingCard }) {
  const t = await getT();
  const { id, status, state } = listing;
  return (
    <li className="flex flex-wrap items-center gap-4 p-4">
      <Link href={`/listing/${id}`} className="flex min-w-0 flex-1 basis-72 items-center gap-4">
        <Cover path={listing.cover_path} alt="" className="size-20 shrink-0 rounded-xl" />
        <span className="min-w-0">
          <span className="line-clamp-2 font-medium"><bdi>{listing.title}</bdi></span>
          <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
            <span className="font-medium text-ink">{t.price(listing.price)}</span><StatusBadge state={state} />
            <span className="inline-flex items-center gap-1"><Eye className="size-4" aria-label={t("المشاهدات")} />{formatNumber(listing.views_count)}</span>
          </span>
          <ExpiryDates listing={listing} />
          {listing.removal_reason && <span className="mt-1 block text-sm text-danger">{t("السبب:")} {listing.removal_reason}</span>}
        </span>
      </Link>
      <div className="flex flex-wrap gap-2">
        {canRenew(state) && <RenewButton id={id} />}
        {status !== "removed" && <Link href={`/dashboard/listings/${id}/edit`} className="btn btn-outline btn-sm">{t("تعديل")}</Link>}
        {status === "active" && (
          <>
            {state !== "expired" && <ActionButton action={setListingStatus.bind(null, id, "paused")}>{t("إيقاف")}</ActionButton>}
            <ActionButton action={setListingStatus.bind(null, id, "sold")}>{t("تم البيع")}</ActionButton>
          </>
        )}
        {(status === "paused" || status === "sold") && <ActionButton action={setListingStatus.bind(null, id, "active")}>{t("إعادة النشر")}</ActionButton>}
        <ActionButton action={deleteListing.bind(null, id)} className="btn btn-sm text-danger hover:bg-danger-soft"
          confirm={{ title: t("حذف الإعلان؟"), text: t("سيُحذف الإعلان وصوره نهائياً. إذا أردت إخفاءه مؤقتاً فاختر «إيقاف»."), button: t("حذف الإعلان") }}>{t("حذف")}</ActionButton>
      </div>
    </li>
  );
}
