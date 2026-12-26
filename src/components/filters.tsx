"use client";

import { useState, useTransition } from "react";
import { SlidersHorizontal } from "lucide-react";
import { useRouter, useT } from "@/lib/i18n/client";
import { fieldsFor } from "@/lib/attributes";
import { CONDITIONS } from "@/lib/labels";
import { parseFilters, searchHref, SORTS, type SearchFilters } from "@/lib/search";
import type { Area, Category, CategoryField, Governorate, Subcategory } from "@/lib/types";

type Props = { filters: SearchFilters; categories: Category[]; subcategories: Subcategory[]; fields: CategoryField[]; governorates: Governorate[]; areas: Area[] };

export function Filters({ filters, categories, subcategories, fields, governorates, areas }: Props) {
  const t = useT();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
  const [governorate, setGovernorate] = useState(filters.governorate);
  const [slug, setSlug] = useState(filters.category);
  const [sub, setSub] = useState(filters.sub);
  const category = categories.find((c) => c.slug === slug);
  const subs = subcategories.filter((s) => s.category_id === category?.id);
  const details = category ? fieldsFor(fields, category.id, sub) : [];

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>;
    setOpen(false);
    startTransition(() => router.push(searchHref(parseFilters(values))));
  }

  const active = [filters.category, filters.sub, filters.governorate, filters.min, filters.max, filters.condition].filter((v) => v !== null && v !== "").length + Object.keys(filters.fields).length;
  const label = "mb-1.5 block text-sm font-medium";

  return (
    // The plain form also works before JavaScript loads.
    <form action={t.path("/search")} role="search" onSubmit={submit} className="space-y-4">
      <div className="flex gap-2 lg:block">
        <label className="flex-1"><span className={`${label} max-lg:sr-only`}>{t("كلمة البحث")}</span>
          <input name="q" type="search" defaultValue={filters.q} placeholder={t("ماذا تبحث عنه؟")} className="input" />
        </label>
        <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls="filters" className="btn btn-outline lg:hidden">
          <SlidersHorizontal className="size-4.5" aria-hidden="true" />{t("الفلاتر")}{active > 0 && ` (${active})`}
        </button>
      </div>
      <div id="filters" className={`grid gap-4 sm:grid-cols-2 lg:grid-cols-1 ${open ? "" : "max-lg:hidden"}`}>
        <label><span className={label}>{t("القسم")}</span>
          <select name="category" value={slug} onChange={(e) => { setSlug(e.target.value); setSub(""); }} className="input">
            <option value="">{t("كل الأقسام")}</option>
            {categories.map((c) => <option key={c.id} value={c.slug}>{t.label(c)}</option>)}
          </select>
        </label>
        {subs.length > 0 && (
          <label><span className={label}>{t("القسم الفرعي")}</span>
            <select name="sub" value={sub} onChange={(e) => setSub(e.target.value)} className="input">
              <option value="">{t("الكل")}</option>
              {subs.map((s) => <option key={s.id} value={s.slug}>{t.label(s)}</option>)}
            </select>
          </label>
        )}
        {details.map((field) => {
          const name = `f_${field.key}`;
          const text = t.pick(field.label_ar, field.label_en);
          const chosen = slug === filters.category ? filters.fields[field.key] : undefined;
          const unit = t.pick(field.unit_ar, field.unit_en);
          if (field.kind === "choice") {
            return (
              <label key={field.id}><span className={label}>{text}</span>
                <select name={name} defaultValue={typeof chosen === "string" ? chosen : ""} className="input">
                  <option value="">{t("الكل")}</option>
                  {field.options.map((o) => <option key={o.value} value={o.value}>{t.pick(o.ar, o.en)}</option>)}
                </select>
              </label>
            );
          }
          const range = typeof chosen === "object" ? chosen : {};
          return (
            <fieldset key={field.id}>
              <legend className={label}>{unit ? `${text} (${unit})` : text}</legend>
              <div className="flex gap-2">
                <input name={`${name}_min`} inputMode="numeric" aria-label={t("{0} من", text)} placeholder={t("من")} defaultValue={range.min ?? ""} className="input" />
                <input name={`${name}_max`} inputMode="numeric" aria-label={t("{0} إلى", text)} placeholder={t("إلى")} defaultValue={range.max ?? ""} className="input" />
              </div>
            </fieldset>
          );
        })}
        <label><span className={label}>{t("المحافظة")}</span>
          <select name="governorate" defaultValue={filters.governorate ?? ""} onChange={(e) => setGovernorate(Number(e.target.value) || null)} className="input">
            <option value="">{t("كل المحافظات")}</option>
            {governorates.map((g) => <option key={g.id} value={g.id}>{t.label(g)}</option>)}
          </select>
        </label>
        <label><span className={label}>{t("المنطقة")}</span>
          <select key={governorate} name="area" defaultValue={governorate === filters.governorate ? (filters.area ?? "") : ""} disabled={!governorate} className="input disabled:opacity-60">
            <option value="">{governorate ? t("كل المناطق") : t("اختر المحافظة أولاً")}</option>
            {areas.filter((a) => a.governorate_id === governorate).map((a) => <option key={a.id} value={a.id}>{t.label(a)}</option>)}
          </select>
        </label>
        <fieldset>
          <legend className={label}>{t("السعر (د.ك)")}</legend>
          <div className="flex gap-2">
            <input name="min" inputMode="decimal" aria-label={t("السعر من")} placeholder={t("من")} defaultValue={filters.min ?? ""} className="input" />
            <input name="max" inputMode="decimal" aria-label={t("السعر إلى")} placeholder={t("إلى")} defaultValue={filters.max ?? ""} className="input" />
          </div>
        </fieldset>
        {(category?.requires_condition ?? true) && (
          <label><span className={label}>{t("الحالة")}</span>
            <select name="condition" defaultValue={filters.condition ?? ""} className="input">
              <option value="">{t("كل الحالات")}</option>
              {Object.entries(CONDITIONS).map(([key, text]) => <option key={key} value={key}>{t(text)}</option>)}
            </select>
          </label>
        )}
        <label><span className={label}>{t("الترتيب")}</span>
          <select name="sort" defaultValue={filters.sort} className="input">
            {Object.entries(SORTS).map(([key, text]) => <option key={key} value={key}>{t(text)}</option>)}
          </select>
        </label>
      </div>
      <button disabled={pending} className={`btn btn-primary w-full ${open ? "" : "max-lg:sr-only"}`}>{pending ? t("جارٍ البحث…") : t("عرض النتائج")}</button>
    </form>
  );
}
