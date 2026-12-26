"use client";

import { useActionState, useState } from "react";
import { Star } from "lucide-react";
import { addReview } from "@/app/actions/market";
import { useT } from "@/lib/i18n/client";
import { Notice } from "./ui";

const WORDS = ["سيئ جداً", "سيئ", "مقبول", "جيد", "ممتاز"];

export function StarPicker({ name, legend, words = WORDS }: { name: string; legend: string; words?: string[] }) {
  const t = useT();
  const [chosen, setChosen] = useState(0);
  return (
    <fieldset>
      <legend className="font-medium">{legend}</legend>
      <div className="mt-1 flex items-center">
        {words.map((word, index) => (
          <label key={word} className="grid size-11 cursor-pointer place-items-center rounded-lg focus-within:outline-2 focus-within:outline-gold hover:bg-tint">
            <input type="radio" name={name} value={index + 1} checked={chosen === index + 1} onChange={() => setChosen(index + 1)} className="sr-only" aria-label={t("{0} من 5: {1}", index + 1, t(word))} />
            <Star className={`size-7 ${index < chosen ? "fill-gold text-gold" : "text-muted"}`} strokeWidth={1.6} aria-hidden="true" />
          </label>
        ))}
        <span aria-hidden="true" className="ms-2 text-sm text-muted">{chosen ? t(words[chosen - 1]) : ""}</span>
      </div>
    </fieldset>
  );
}

export function ReviewForm({ dealId, seller }: { dealId: string; seller: string }) {
  const t = useT();
  const [state, send, pending] = useActionState(addReview.bind(null, dealId), null);
  const [comment, setComment] = useState("");
  return (
    <form action={send} className="space-y-3 rounded-xl bg-tint/60 p-4">
      <StarPicker name="rating" legend={t("كيف كان التعامل مع {0}؟", seller)} />
      <label className="block text-sm font-medium">{t("تعليق (اختياري)")}
        <textarea name="comment" value={comment} onChange={(event) => setComment(event.target.value)} rows={2} maxLength={500} placeholder={t("هل كان الغرض كما في الوصف؟ وهل التزم بالموعد؟")} className="input mt-1.5 font-normal" />
      </label>
      <p className="text-sm text-muted">{t("يظهر تقييمك واسمك للجميع في صفحة البائع، ولا يمكن تعديله.")}</p>
      {state && !state.ok && <Notice tone="error">{state.error}</Notice>}
      <button disabled={pending} className="btn btn-primary btn-sm">{pending ? t("جارٍ الإرسال…") : t("نشر التقييم")}</button>
    </form>
  );
}
