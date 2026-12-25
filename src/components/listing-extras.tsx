"use client";

import { useEffect, useState } from "react";
import { Check, Share2 } from "lucide-react";
import { useT } from "@/lib/i18n/client";
import { createClient } from "@/lib/supabase/client";

/** Counts one view per browser session. */
export function RecordView({ listingId }: { listingId: string }) {
  useEffect(() => {
    const key = `viewed:${listingId}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch { /* Storage can be disabled; count the view anyway. */ }
    void createClient().rpc("record_view", { p_listing: listingId }).then();
  }, [listingId]);
  return null;
}

export function ShareButton({ title }: { title: string }) {
  const t = useT();
  const [copied, setCopied] = useState(false);
  async function share() {
    const url = window.location.href;
    try {
      if (navigator.share) return await navigator.share({ title, url });
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch { /* The user closed the share sheet. */ }
  }
  return (
    <button type="button" onClick={share} className="btn btn-outline flex-1">
      {copied ? <Check className="size-5" aria-hidden="true" /> : <Share2 className="size-5" aria-hidden="true" />}
      <span aria-live="polite">{copied ? t("نُسخ الرابط") : t("مشاركة")}</span>
    </button>
  );
}
