import { renewListing } from "@/app/actions/listings";
import { formatDate, formatRemaining } from "@/lib/format";
import type { ListingState } from "@/lib/types";
import { ActionButton } from "./action-button";

type Listing = { id: string; created_at: string; expires_at: string; state: ListingState };

export const canRenew = (state: ListingState) => state === "expiring" || state === "expired";

/** What the owner sees: published, expires, and what is left. */
export function ExpiryDates({ listing }: { listing: Listing }) {
  const { state, created_at, expires_at } = listing;
  return (
    <span className="mt-1 flex flex-wrap gap-x-3 text-sm text-muted">
      <span>نُشر {formatDate(created_at)}</span>
      {state !== "sold" && state !== "removed" && (
        <>
          <span>{state === "expired" ? "انتهى" : "ينتهي"} {formatDate(expires_at)}</span>
          {state !== "expired" && <span className={state === "expiring" ? "font-medium text-danger" : ""}>{formatRemaining(expires_at)}</span>}
        </>
      )}
    </span>
  );
}

export function RenewButton({ id, className = "btn btn-gold btn-sm" }: { id: string; className?: string }) {
  return <ActionButton action={renewListing.bind(null, id)} className={className}>تجديد الإعلان</ActionButton>;
}
