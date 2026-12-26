"use client";

import { useRef, useState, useTransition } from "react";
import { HandCoins } from "lucide-react";
import { answerOffer, makeOffer } from "@/app/actions/market";
import { GENERIC_ERROR } from "@/lib/errors";
import { useT } from "@/lib/i18n/client";
import { showToast } from "@/lib/toast";
import type { ActionResult } from "@/lib/types";
import { ActionButton } from "./action-button";
import { Notice } from "./ui";

/** Asks for an amount in a dialog. */
function AmountDialog({ send, label, title, hint, low, high, suggestions = [], submit, className }: {
  send: (amount: string) => Promise<ActionResult>; label: React.ReactNode; title: string; hint: string; low?: number; high: number; suggestions?: number[]; submit: string; className: string;
}) {
  const t = useT();
  const dialog = useRef<HTMLDialogElement>(null);
  const [value, setValue] = useState("");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    startTransition(async () => {
      setError("");
      const result = await send(value).catch((): ActionResult => ({ ok: false, error: GENERIC_ERROR }));
      if (!result.ok) return setError(result.error);
      dialog.current?.close();
      if (result.message) showToast(result.message);
    });
  }

  return (
    <>
      <button type="button" onClick={() => dialog.current?.showModal()} className={className}>{label}</button>
      <dialog ref={dialog} className="m-auto w-[min(26rem,calc(100vw-2rem))] rounded-3xl bg-surface p-6 text-start text-ink shadow-lift">
        <h2 className="text-xl">{title}</h2>
        <p className="mt-1.5 text-muted">{hint}</p>
        <form onSubmit={onSubmit} noValidate className="mt-4 space-y-4">
          <label className="block font-medium">{t("المبلغ بالدينار الكويتي")}
            <input value={value} onChange={(event) => setValue(event.target.value)} inputMode="decimal" required autoComplete="off"
              placeholder={low === undefined ? String(high) : `${low} – ${high}`} dir="ltr" className="input mt-1.5 text-lg rtl:text-end" />
          </label>
          {suggestions.length > 0 && (
            <div role="group" aria-label={t("مبالغ مقترحة")} className="flex flex-wrap gap-2">
              {suggestions.map((n) => <button key={n} type="button" onClick={() => setValue(String(n))} aria-pressed={value === String(n)} className="btn btn-outline btn-sm aria-pressed:border-gold aria-pressed:bg-gold-soft">{t.price(n)}</button>)}
            </div>
          )}
          {error && <Notice tone="error">{error}</Notice>}
          <div className="flex gap-3">
            <button disabled={pending || !value.trim()} className="btn btn-primary flex-1">{pending ? t("جارٍ الإرسال…") : submit}</button>
            <button type="button" onClick={() => dialog.current?.close()} className="btn btn-outline flex-1">{t("تراجع")}</button>
          </div>
        </form>
      </dialog>
    </>
  );
}

/** Whole dinars for anything but small prices. */
const round = (value: number) => (value >= 20 ? Math.round(value) : Math.round(value * 4) / 4);

export function MakeOffer({ listingId, price, above = 0 }: { listingId: string; price: number; /** The person's last refused offer. */ above?: number }) {
  const t = useT();
  const low = Math.max(Math.ceil(price * 0.3 * 1000) / 1000, above);
  const suggestions = [...new Set([0.85, 0.9, 0.95].map((part) => round(price * part)))].filter((n) => n > low && n < price);
  return (
    <AmountDialog send={(amount) => makeOffer(listingId, amount)} className="btn btn-gold w-full" label={<><HandCoins className="size-5" aria-hidden="true" />{t("قدّم سومك")}</>}
      title={t("قدّم سومك")} hint={t("السعر المطلوب {0}. يصل عرضك إلى البائع وحده، ويبقى 3 أيام، ولا يلزم أياً منكما بالدفع.", t.price(price))}
      low={low} high={price} suggestions={suggestions} submit={t("إرسال السوم")} />
  );
}

export function OfferActions({ offerId, amount, mine, isSeller, price }: { offerId: string; amount: number; mine: boolean; isSeller: boolean; price: number }) {
  const t = useT();
  if (mine) return <ActionButton action={answerOffer.bind(null, offerId, "withdraw", undefined)}>{t("سحب العرض")}</ActionButton>;
  // Nothing fits between an offer at the full price and the price.
  const canCounter = isSeller ? amount < price : true;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <ActionButton action={answerOffer.bind(null, offerId, "accept", undefined)} className="btn btn-primary btn-sm">{t("قبول {0}", t.price(amount))}</ActionButton>
      {canCounter && (
        <AmountDialog send={(value) => answerOffer(offerId, "counter", value)} className="btn btn-outline btn-sm" label={t("عرض مقابل")} title={t("عرض مقابل")}
          hint={isSeller ? t("اكتب مبلغاً أعلى من {0} ولا يتجاوز {1}.", t.price(amount), t.price(price)) : t("اكتب مبلغاً أقل من {0}.", t.price(amount))}
          low={isSeller ? amount : undefined} high={isSeller ? price : amount} submit={t("إرسال العرض")} />
      )}
      <ActionButton action={answerOffer.bind(null, offerId, "reject", undefined)} className="btn btn-sm text-danger hover:bg-danger-soft">{t("رفض")}</ActionButton>
    </div>
  );
}
