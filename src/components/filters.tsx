"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { SlidersHorizontal } from "lucide-react";
import { CONDITIONS } from "@/lib/labels";
import { parseFilters, searchHref, SORTS, type SearchFilters } from "@/lib/search";
import type { Area, Category, Governorate } from "@/lib/types";

type Props = { filters: SearchFilters; categories: Category[]; governorates: Governorate[]; areas: Area[] };

export function Filters({ filters, categories, governorates, areas }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
  const [governorate, setGovernorate] = useState(filters.governorate);

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>;
    setOpen(false);
    startTransition(() => router.push(searchHref(parseFilters(values))));
  }

  const active = [filters.category, filters.governorate, filters.min, filters.max, filters.condition].filter((v) => v !== null && v !== "").length;
  const label = "mb-1.5 block text-sm font-medium";

  return (
    // The plain form also works before JavaScript loads.
    <form action="/search" role="search" onSubmit={submit} className="space-y-4">
      <div className="flex gap-2 lg:block">
        <label className="flex-1"><span className={`${label} max-lg:sr-only`}>كلمة البحث</span>
          <input name="q" type="search" defaultValue={filters.q} placeholder="ماذا تبحث عنه؟" className="input" />
        </label>
        <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls="filters" className="btn btn-outline lg:hidden">
          <SlidersHorizontal className="size-4.5" aria-hidden="true" />الفلاتر{active > 0 && ` (${active})`}
        </button>
      </div>
      <div id="filters" className={`grid gap-4 sm:grid-cols-2 lg:grid-cols-1 ${open ? "" : "max-lg:hidden"}`}>
        <label><span className={label}>القسم</span>
          <select name="category" defaultValue={filters.category} className="input">
            <option value="">كل الأقسام</option>
            {categories.map((c) => <option key={c.id} value={c.slug}>{c.name_ar}</option>)}
          </select>
        </label>
        <label><span className={label}>المحافظة</span>
          <select name="governorate" defaultValue={filters.governorate ?? ""} onChange={(e) => setGovernorate(Number(e.target.value) || null)} className="input">
            <option value="">كل المحافظات</option>
            {governorates.map((g) => <option key={g.id} value={g.id}>{g.name_ar}</option>)}
          </select>
        </label>
        <label><span className={label}>المنطقة</span>
          <select key={governorate} name="area" defaultValue={governorate === filters.governorate ? (filters.area ?? "") : ""} disabled={!governorate} className="input disabled:opacity-60">
            <option value="">{governorate ? "كل المناطق" : "اختر المحافظة أولاً"}</option>
            {areas.filter((a) => a.governorate_id === governorate).map((a) => <option key={a.id} value={a.id}>{a.name_ar}</option>)}
          </select>
        </label>
        <fieldset>
          <legend className={label}>السعر (د.ك)</legend>
          <div className="flex gap-2">
            <input name="min" inputMode="decimal" aria-label="السعر من" placeholder="من" defaultValue={filters.min ?? ""} className="input" />
            <input name="max" inputMode="decimal" aria-label="السعر إلى" placeholder="إلى" defaultValue={filters.max ?? ""} className="input" />
          </div>
        </fieldset>
        <label><span className={label}>الحالة</span>
          <select name="condition" defaultValue={filters.condition ?? ""} className="input">
            <option value="">كل الحالات</option>
            {Object.entries(CONDITIONS).map(([key, text]) => <option key={key} value={key}>{text}</option>)}
          </select>
        </label>
        <label><span className={label}>الترتيب</span>
          <select name="sort" defaultValue={filters.sort} className="input">
            {Object.entries(SORTS).map(([key, text]) => <option key={key} value={key}>{text}</option>)}
          </select>
        </label>
      </div>
      <button disabled={pending} className={`btn btn-primary w-full ${open ? "" : "max-lg:sr-only"}`}>{pending ? "جارٍ البحث…" : "عرض النتائج"}</button>
    </form>
  );
}
