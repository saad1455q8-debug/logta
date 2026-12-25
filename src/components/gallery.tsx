"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Expand, X, ZoomIn, ZoomOut } from "lucide-react";
import { useT } from "@/lib/i18n/client";

export type GalleryPhoto = { full: string; thumb: string };

export function Gallery({ photos, title }: { photos: GalleryPhoto[]; title: string }) {
  const t = useT();
  const [index, setIndex] = useState(0);
  const [zoomed, setZoomed] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const many = photos.length > 1;
  const move = (step: number) => {
    setZoomed(false);
    setIndex((index + step + photos.length) % photos.length);
  };
  // In Arabic the pages turn to the left, in English to the right.
  const forward = t.locale === "ar" ? 1 : -1;
  const onKey = (event: React.KeyboardEvent) => {
    if (event.key === "ArrowLeft") move(forward);
    if (event.key === "ArrowRight") move(-forward);
  };
  const start = useRef<{ x: number; y: number } | null>(null);
  const swipe = {
    onTouchStart: (event: React.TouchEvent) => { start.current = event.touches.length === 1 ? { x: event.touches[0].clientX, y: event.touches[0].clientY } : null; },
    onTouchEnd: (event: React.TouchEvent) => {
      // While zoomed in, a finger moves around the photo.
      if (!start.current || !many || zoomed) return;
      const [dx, dy] = [event.changedTouches[0].clientX - start.current.x, event.changedTouches[0].clientY - start.current.y];
      // A mostly vertical movement is the page being scrolled.
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.5) move(dx > 0 ? forward : -forward);
    },
  };
  const round = "grid size-11 place-items-center rounded-full bg-surface/90 text-ink shadow-card transition hover:bg-surface";
  const arrows = many && (
    <>
      <button type="button" onClick={() => move(-1)} aria-label={t("الصورة السابقة")} className={`${round} absolute start-3 top-1/2 z-10 -translate-y-1/2`}><ChevronLeft className="size-5 rtl:rotate-180" /></button>
      <button type="button" onClick={() => move(1)} aria-label={t("الصورة التالية")} className={`${round} absolute end-3 top-1/2 z-10 -translate-y-1/2`}><ChevronRight className="size-5 rtl:rotate-180" /></button>
    </>
  );
  const alt = t("{0}، صورة {1} من {2}", title, index + 1, photos.length);
  const counter = many && <span aria-hidden="true" className="absolute start-3 top-3 z-10 rounded-full bg-navy/75 px-3 py-1 text-xs text-white tabular-nums">{index + 1} / {photos.length}</span>;

  return (
    <div onKeyDown={onKey}>
      <div {...swipe} className="group relative overflow-hidden rounded-3xl border border-line bg-tint">
        <button type="button" onClick={() => { setZoomed(false); dialog.current?.showModal(); }} aria-label={t("تكبير الصورة")} className="block w-full cursor-zoom-in">
          <Image src={photos[index].full} alt={alt} width={1200} height={900} loading="eager" fetchPriority="high" className="aspect-[4/3] w-full object-contain" />
          <span aria-hidden="true" className="absolute end-3 bottom-3 grid size-10 place-items-center rounded-full bg-navy/75 text-white"><Expand className="size-4.5" /></span>
        </button>
        {arrows}
        {counter}
      </div>
      {many && (
        <ul className="mt-3 flex gap-2 overflow-x-auto p-0.5 pb-2">
          {photos.map((photo, i) => (
            <li key={photo.thumb} className="shrink-0">
              <button type="button" onClick={() => setIndex(i)} aria-label={t("عرض الصورة {0}", i + 1)} aria-current={i === index} className="block overflow-hidden rounded-xl border-2 border-transparent opacity-70 transition hover:opacity-100 aria-[current=true]:border-gold aria-[current=true]:opacity-100">
                <Image src={photo.thumb} alt="" width={88} height={66} loading="lazy" className="h-16 w-21 object-cover" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <dialog ref={dialog} {...swipe} aria-label={t("عرض الصور")} className="m-0 h-dvh max-h-none w-dvw max-w-none bg-navy">
        <div className={`grid size-full ${zoomed ? "overflow-auto" : "place-items-center overflow-hidden"}`} dir="ltr">
          <Image src={photos[index].full} alt={alt} width={1600} height={1200} loading="lazy" onClick={() => setZoomed(!zoomed)}
            className={zoomed ? "w-[250vw] max-w-none cursor-zoom-out md:w-[180vw]" : "size-full cursor-zoom-in object-contain"} />
        </div>
        {!zoomed && arrows}
        {counter}
        <div className="absolute end-3 top-3 z-10 flex gap-2">
          <button type="button" onClick={() => setZoomed(!zoomed)} aria-pressed={zoomed} aria-label={zoomed ? t("تصغير") : t("تقريب")} className={round}>{zoomed ? <ZoomOut className="size-5" /> : <ZoomIn className="size-5" />}</button>
          <button type="button" onClick={() => dialog.current?.close()} aria-label={t("إغلاق")} className={round}><X className="size-5" /></button>
        </div>
      </dialog>
    </div>
  );
}
