"use client";

import { useState, useTransition } from "react";
import { Heart } from "lucide-react";
import { useRouter, useT } from "@/lib/i18n/client";
import { setFavorite } from "@/app/actions/social";
import { GENERIC_ERROR } from "@/lib/errors";
import { showToast } from "@/lib/toast";
import type { ActionResult } from "@/lib/types";

export function FavoriteButton({ listingId, initial, signedIn, withLabel = false }: { listingId: string; initial: boolean; signedIn: boolean; withLabel?: boolean }) {
  const t = useT();
  const [saved, setSaved] = useState(initial);
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  function toggle() {
    if (!signedIn) return router.push(`/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`);
    const next = !saved;
    setSaved(next);
    startTransition(async () => {
      const result = await setFavorite(listingId, next).catch((): ActionResult => ({ ok: false, error: GENERIC_ERROR }));
      if (result.ok) return showToast(next ? t("أُضيف الإعلان إلى المفضلة.") : t("أُزيل الإعلان من المفضلة."));
      setSaved(!next);
      showToast(result.error, "error");
    });
  }

  const label = saved ? t("إزالة من المفضلة") : t("أضف إلى المفضلة");
  return (
    <button
      type="button" onClick={toggle} disabled={pending} aria-pressed={saved} aria-label={withLabel ? undefined : label}
      className={withLabel ? "btn btn-outline flex-1" : "grid size-10 place-items-center rounded-full bg-surface/95 shadow-sm transition hover:scale-105 hover:bg-surface"}
    >
      <Heart className={`size-5 ${saved ? "fill-danger text-danger" : "text-ink"}`} strokeWidth={1.8} aria-hidden="true" />
      {withLabel && (saved ? t("في المفضلة") : t("أضف للمفضلة"))}
    </button>
  );
}
