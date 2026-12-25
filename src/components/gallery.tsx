"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { imageUrl, thumbUrl } from "@/lib/format";

export function Gallery({ paths, title }: { paths: string[]; title: string }) {
  const [index, setIndex] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const move = (step: number) => setIndex((index + step + paths.length) % paths.length);
  const onKey = (event: React.KeyboardEvent) => {
    // Right to left: the left arrow moves forward.
    if (event.key === "ArrowLeft") move(1);
    if (event.key === "ArrowRight") move(-1);
  };
  const start = useRef<{ x: number; y: number } | null>(null);
  const swipe = {
    onTouchStart: (event: React.TouchEvent) => { start.current = event.touches.length === 1 ? { x: event.touches[0].clientX, y: event.touches[0].clientY } : null; },
    onTouchEnd: (event: React.TouchEvent) => {
      if (!start.current || paths.length < 2) return;
      const [dx, dy] = [event.changedTouches[0].clientX - start.current.x, event.changedTouches[0].clientY - start.current.y];
      // A mostly vertical movement is the page being scrolled.
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.5) move(dx > 0 ? 1 : -1);
    },
  };
  const arrow = "absolute top-1/2 z-10 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-navy shadow-sm hover:bg-white";
  const arrows = paths.length > 1 && (
    <>
      <button type="button" onClick={() => move(-1)} aria-label="الصورة السابقة" className={`${arrow} start-3`}><ChevronRight className="size-5" /></button>
      <button type="button" onClick={() => move(1)} aria-label="الصورة التالية" className={`${arrow} end-3`}><ChevronLeft className="size-5" /></button>
    </>
  );
  const alt = `${title}، صورة ${index + 1} من ${paths.length}`;

  return (
    <div onKeyDown={onKey}>
      <div {...swipe} className="relative overflow-hidden rounded-2xl bg-sage-100">
        <button type="button" onClick={() => dialog.current?.showModal()} aria-label="تكبير الصورة" className="block w-full cursor-zoom-in">
          <Image src={imageUrl(paths[index])} alt={alt} width={1200} height={900} loading="eager" fetchPriority="high" className="aspect-[4/3] w-full object-contain" />
        </button>
        {arrows}
        {paths.length > 1 && <span aria-hidden="true" className="absolute start-3 top-3 rounded-lg bg-navy/75 px-2.5 py-1 text-xs text-white tabular-nums">{index + 1} / {paths.length}</span>}
      </div>
      {paths.length > 1 && (
        <ul className="mt-3 flex gap-2 overflow-x-auto p-0.5 pb-2">
          {paths.map((path, i) => (
            <li key={path} className="shrink-0">
              <button type="button" onClick={() => setIndex(i)} aria-label={`عرض الصورة ${i + 1}`} aria-current={i === index} className="block overflow-hidden rounded-lg border-2 border-transparent aria-[current=true]:border-navy">
                <Image src={thumbUrl(path)} alt="" width={80} height={60} className="h-15 w-20 object-cover" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <dialog ref={dialog} {...swipe} aria-label="عرض الصور" className="m-0 h-dvh max-h-none w-dvw max-w-none bg-navy">
        <Image src={imageUrl(paths[index])} alt={alt} fill className="object-contain" />
        {arrows}
        <button type="button" onClick={() => dialog.current?.close()} aria-label="إغلاق" className="absolute end-3 top-3 z-10 grid size-11 place-items-center rounded-full bg-white text-navy"><X className="size-5" /></button>
      </dialog>
    </div>
  );
}
