import { getT } from "@/lib/i18n/server";
import { renewListing } from "@/app/actions/listings";
import type { ListingState } from "@/lib/types";
import { ActionButton } from "./action-button";

type Listing = { id: string; created_at: string; expires_at: string; state: ListingState };

export const canRenew = (state: ListingState) => state === "expiring" || state === "expired";

/** What the owner sees: published, expires, and what is left. */
export async function ExpiryDates({ listing }: { listing: Listing }) {
  const t = await getT();
  const { state, created_at, expires_at } = listing;
  return (
    <span className="mt-1 flex flex-wrap gap-x-3 text-sm text-muted">
      <span>{t("نُشر")} {t.date(created_at)}</span>
      {state !== "sold" && state !== "removed" && (
        <>
          <span>{state === "expired" ? t("انتهى") : t("ينتهي")} {t.date(expires_at)}</span>
          {state !== "expired" && <span className={state === "expiring" ? "font-medium text-danger" : ""}>{t.remaining(expires_at)}</span>}
        </>
      )}
    </span>
  );
}

export async function RenewButton({ id, className = "btn btn-gold btn-sm" }: { id: string; className?: string }) {
  const t = await getT();
  return <ActionButton action={renewListing.bind(null, id)} className={className}>{t("تجديد الإعلان")}</ActionButton>;
}
