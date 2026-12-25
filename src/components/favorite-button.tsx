"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Heart } from "lucide-react";
import { setFavorite } from "@/app/actions/social";
import { GENERIC_ERROR } from "@/lib/errors";
import { showToast } from "@/lib/toast";
import type { ActionResult } from "@/lib/types";

export function FavoriteButton({ listingId, initial, signedIn, withLabel = false }: { listingId: string; initial: boolean; signedIn: boolean; withLabel?: boolean }) {
  const [saved, setSaved] = useState(initial);
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  function toggle() {
    if (!signedIn) return router.push(`/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`);
    const next = !saved;
    setSaved(next);
    startTransition(async () => {
      const result = await setFavorite(listingId, next).catch((): ActionResult => ({ ok: false, error: GENERIC_ERROR }));
      if (result.ok) return showToast(next ? "أُضيف الإعلان إلى المفضلة." : "أُزيل الإعلان من المفضلة.");
      setSaved(!next);
      showToast(result.error, "error");
    });
  }

  const label = saved ? "إزالة من المفضلة" : "أضف إلى المفضلة";
  return (
    <button
      type="button" onClick={toggle} disabled={pending} aria-pressed={saved} aria-label={withLabel ? undefined : label}
      className={withLabel ? "btn btn-outline flex-1" : "grid size-10 place-items-center rounded-full bg-white/95 shadow-sm hover:bg-white"}
    >
      <Heart className={`size-5 ${saved ? "fill-danger text-danger" : "text-navy"}`} strokeWidth={1.8} aria-hidden="true" />
      {withLabel && (saved ? "في المفضلة" : "أضف للمفضلة")}
    </button>
  );
}
