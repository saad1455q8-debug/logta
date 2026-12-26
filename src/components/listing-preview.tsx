"use client";

import { useEffect, useRef, useState } from "react";
import { MapPin } from "lucide-react";
import { listAttributes } from "@/lib/attributes";
import { useT } from "@/lib/i18n/client";
import { CONDITIONS } from "@/lib/labels";
import type { Area, Category, CategoryField, Governorate, Subcategory } from "@/lib/types";
import { listingSchema, type ListingInput } from "@/lib/validation";
import type { Photo } from "./photo-picker";

type Props = {
  input: ListingInput; photos: Photo[]; category: Category; sub?: Subcategory; fields: CategoryField[]; area?: Area; governorate?: Governorate;
  submit: string; onClose: () => void; onSubmit: () => void;
};

/** The listing as buyers will see it. Nothing is sent until the person confirms. */
export function ListingPreview({ input, photos, category, sub, fields, area, governorate, submit, onClose, onSubmit }: Props) {
  const t = useT();
  const dialog = useRef<HTMLDialogElement>(null);
  const [shown, setShown] = useState(0);
  useEffect(() => { dialog.current?.showModal(); }, []);
  const price = Number(listingSchema.shape.price.safeParse(input.price).data ?? 0);
  const facts = [
    [t("القسم"), t.label(category)], ...(sub ? [[t("القسم الفرعي"), t.label(sub)]] : []),
    ...listAttributes(t, fields, category.id, input.attributes),
  ];
  return (
    <dialog ref={dialog} onClose={onClose} aria-label={t("معاينة الإعلان")} className="m-auto max-h-[92dvh] w-[min(34rem,calc(100vw-1.5rem))] overflow-y-auto rounded-3xl bg-surface text-start text-ink shadow-lift">
      <div className="space-y-5 p-5 pb-3">
        <h2 className="text-lg">{t("هكذا يظهر إعلانك")}</h2>
        {/* Still on the device, so there is nothing for the image service to resize. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={photos[shown]?.preview} alt="" className="aspect-[4/3] w-full rounded-2xl bg-tint object-contain" />
        {photos.length > 1 && (
          <ul className="flex gap-2 overflow-x-auto pb-1">
            {photos.map((photo, index) => (
              <li key={photo.key}><button type="button" onClick={() => setShown(index)} aria-label={t("الصورة {0}", index + 1)} aria-pressed={shown === index} className="block overflow-hidden rounded-lg border-2 border-transparent aria-pressed:border-gold">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={photo.preview} alt="" className="size-14 object-cover" />
              </button></li>
            ))}
          </ul>
        )}
        <div>
          <h3 className="text-xl break-words"><bdi>{input.title.trim()}</bdi></h3>
          <p className="mt-1.5 flex flex-wrap items-center gap-2.5">
            <span className="font-display text-2xl font-bold">{t.price(price)}</span>
            {input.negotiable && <span className="badge bg-gold-soft">{t("قابل للتفاوض")}</span>}
            {input.condition && <span className="badge bg-tint">{t(CONDITIONS[input.condition])}</span>}
          </p>
          {area && governorate && <p className="mt-2 flex items-center gap-1.5 text-sm text-muted"><MapPin className="size-4" aria-hidden="true" />{t("{0}، {1}", t.label(area), t.label(governorate))}</p>}
        </div>
        <p dir="auto" className="leading-loose break-words whitespace-pre-line">{input.description.trim()}</p>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-2 rounded-xl bg-tint/60 p-4 text-sm">
          {facts.map(([name, value]) => <div key={name}><dt className="text-xs text-muted">{name}</dt><dd className="font-medium">{value}</dd></div>)}
        </dl>
      </div>
      <div className="sticky bottom-0 flex gap-3 border-t border-line bg-surface p-4">
        <button type="button" onClick={onSubmit} className="btn btn-primary flex-1">{submit}</button>
        <button type="button" onClick={() => dialog.current?.close()} className="btn btn-outline flex-1">{t("رجوع للتعديل")}</button>
      </div>
    </dialog>
  );
}
