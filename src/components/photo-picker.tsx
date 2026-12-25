"use client";

import Image from "next/image";
import { useState } from "react";
import { ImagePlus, Star, X } from "lucide-react";
import { thumbUrl } from "@/lib/format";
import { IMAGE_TYPES, ImageError, preparePhoto, type PreparedPhoto } from "@/lib/images";
import { MAX_IMAGES } from "@/lib/validation";

/** `path` is set once the photo is stored, so a retry does not upload it twice. */
export type Photo = { key: string; preview: string; path?: string; prepared?: PreparedPhoto };

export const existingPhoto = (path: string): Photo => ({ key: path, preview: thumbUrl(path), path });

export function PhotoPicker({ photos, onChange, error, disabled = false }: { photos: Photo[]; disabled?: boolean; onChange: (photos: Photo[]) => void; error?: string }) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");

  async function add(files: File[]) {
    setBusy(true);
    setProblem("");
    const room = MAX_IMAGES - photos.length;
    const added: Photo[] = [];
    // One at a time: phones run out of memory decoding several large photos together.
    for (const file of files.slice(0, room)) {
      try {
        const prepared = await preparePhoto(file);
        added.push({ key: crypto.randomUUID(), preview: URL.createObjectURL(prepared.thumb), prepared });
      } catch (reason) {
        setProblem(reason instanceof ImageError ? reason.message : "تعذرت معالجة الصورة.");
      }
    }
    if (files.length > room) setProblem(`الحد الأقصى ${MAX_IMAGES} صور. أضفنا أول الصور فقط.`);
    onChange([...photos, ...added]);
    setBusy(false);
  }

  const tile = "relative aspect-square overflow-hidden rounded-xl";
  return (
    <fieldset disabled={disabled}>
      <legend className="mb-1.5 font-medium">الصور</legend>
      <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4">
        {photos.map((photo, index) => (
          <li key={photo.key} className={`${tile} bg-sage-100`}>
            <Image src={photo.preview} alt={`الصورة ${index + 1}`} fill className="object-cover" />
            {index === 0
              ? <span className="badge absolute start-1.5 bottom-1.5 bg-gold">الرئيسية</span>
              : (
                <button type="button" onClick={() => onChange([photo, ...photos.filter((p) => p !== photo)])} aria-label={`اجعل الصورة ${index + 1} الرئيسية`} title="اجعلها الرئيسية" className="absolute start-1.5 bottom-1.5 grid size-9 place-items-center rounded-full bg-white/95">
                  <Star className="size-4" />
                </button>
              )}
            <button type="button" onClick={() => onChange(photos.filter((p) => p !== photo))} aria-label={`حذف الصورة ${index + 1}`} className="absolute end-1.5 top-1.5 grid size-9 place-items-center rounded-full bg-white/95 text-danger">
              <X className="size-4" />
            </button>
          </li>
        ))}
        {photos.length < MAX_IMAGES && (
          <li>
            <label className={`${tile} flex cursor-pointer flex-col items-center justify-center gap-2 border border-dashed border-sage bg-white text-sm text-sage-ink focus-within:outline-2 focus-within:outline-sage hover:bg-sage-100`}>
              <ImagePlus className="size-6" aria-hidden="true" />{busy ? "جارٍ التجهيز…" : "أضف صوراً"}
              <input type="file" accept={IMAGE_TYPES} multiple disabled={busy} className="sr-only"
                onChange={(event) => { void add([...(event.target.files ?? [])]); event.target.value = ""; }} />
            </label>
          </li>
        )}
      </ul>
      <p className="mt-1.5 text-sm text-muted">من صورة إلى {MAX_IMAGES} صور. الصورة الأولى تظهر في نتائج البحث.</p>
      {(error || problem) && <p role="alert" className="mt-1.5 text-sm text-danger">{problem || error}</p>}
    </fieldset>
  );
}
