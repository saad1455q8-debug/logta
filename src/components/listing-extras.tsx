"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Check, Link as LinkIcon, Share2 } from "lucide-react";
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

const never = () => () => {};

/**
 * Shares or copies the listing's own address, without whatever the visitor's address bar has added to it.
 * Nothing is sent from here: the phone's share sheet opens, and the person chooses whom to send to.
 */
export function ShareListing({ title, url }: { title: string; url: string }) {
  const t = useT();
  const canShare = useSyncExternalStore(never, () => !!navigator.share, () => true);
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setFailed(false);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch { setFailed(true); }
  }
  async function share() {
    try { await navigator.share({ title, url }); } catch (error) {
      // Closing the share sheet is not a problem; anything else leaves the link to copy.
      if ((error as Error).name !== "AbortError") await copy();
    }
  }
  return (
    <>
      {canShare && <button type="button" onClick={share} className="btn btn-outline flex-1"><Share2 className="size-5" aria-hidden="true" />{t("مشاركة")}</button>}
      <button type="button" onClick={copy} className="btn btn-outline flex-1">
        {copied ? <Check className="size-5 text-success" aria-hidden="true" /> : <LinkIcon className="size-5" aria-hidden="true" />}
        <span aria-live="polite">{copied ? t("نُسخ الرابط") : t("نسخ الرابط")}</span>
      </button>
      {failed && (
        <label className="block w-full text-sm" role="alert"><span className="mb-1.5 block">{t("تعذر النسخ تلقائياً. انسخ الرابط من هنا:")}</span>
          <input readOnly value={url} dir="ltr" onFocus={(event) => event.currentTarget.select()} className="input" />
        </label>
      )}
    </>
  );
}
