"use client";

import { startTransition, useActionState, useState } from "react";
import { useT } from "@/lib/i18n/client";
import { addBannedTerm, saveArea, saveCategory, saveDemo, saveGovernorate, saveLimits, savePage, saveSettings, saveSubcategory, sendNotice } from "@/app/actions/admin";
import { CONDITIONS } from "@/lib/labels";
import type { ActionResult, Area, Category, Demo, Governorate, Subcategory } from "@/lib/types";
import { CATEGORY_ICONS } from "./category-icon";
import { ResultNotice } from "./settings-forms";
import { Field } from "./ui";

type Action = (state: ActionResult | null, form: FormData) => Promise<ActionResult>;

/** Submits through the action but keeps what was typed; React would otherwise reset the fields. */
function AdminForm({ action, submit, className = "space-y-4", children, clearOnSuccess = false }: { action: Action; submit: string; className?: string; children: React.ReactNode; clearOnSuccess?: boolean }) {
  const t = useT();
  const [version, setVersion] = useState(0);
  const [state, run, pending] = useActionState(async (previous: ActionResult | null, form: FormData) => {
    const result = await action(previous, form);
    if (result.ok && clearOnSuccess) setVersion((v) => v + 1);
    return result;
  }, null);
  return (
    <form key={version} className={className} onSubmit={(event) => {
      event.preventDefault();
      const data = new FormData(event.currentTarget);
      startTransition(() => run(data));
    }}>
      {children}
      <button disabled={pending} className="btn btn-primary">{pending ? t("جارٍ الحفظ…") : submit}</button>
      <div className="w-full empty:hidden"><ResultNotice state={state} /></div>
    </form>
  );
}

function Check({ name, label, checked }: { name: string; label: string; checked: boolean }) {
  return <label className="flex min-h-11 items-center gap-2.5"><input type="checkbox" name={name} defaultChecked={checked} className="size-5 accent-brand" />{label}</label>;
}

/** The same texts in English. An empty one shows the Arabic on English pages. */
function EnglishPart({ children }: { children: React.ReactNode }) {
  const t = useT();
  return <fieldset className="space-y-4 rounded-xl border border-line p-4"><legend className="px-2 text-sm font-medium text-accent">{t("النسخة الإنجليزية")}</legend>{children}</fieldset>;
}

export function CategoryForm({ category }: { category?: Category }) {
  const t = useT();
  const id = `category-${category?.id ?? "new"}`;
  return (
    <AdminForm action={saveCategory} submit={category ? t("حفظ") : t("إضافة القسم")} clearOnSuccess={!category}>
      {category && <input type="hidden" name="id" value={category.id} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id={`${id}-name`} label={t("الاسم")}><input id={`${id}-name`} name="name_ar" required maxLength={60} defaultValue={category?.name_ar} className="input" /></Field>
        <Field id={`${id}-name-en`} label={t("الاسم بالإنجليزية")}><input id={`${id}-name-en`} name="name_en" maxLength={60} dir="ltr" defaultValue={category?.name_en} className="input" /></Field>
        <Field id={`${id}-slug`} label={t("الرابط بالإنجليزية")}><input id={`${id}-slug`} name="slug" required maxLength={40} dir="ltr" defaultValue={category?.slug} placeholder="books" className="input" /></Field>
        <Field id={`${id}-icon`} label={t("الأيقونة")}>
          <select id={`${id}-icon`} name="icon" defaultValue={category?.icon ?? "package"} className="input">
            {Object.entries(CATEGORY_ICONS).map(([key, { label }]) => <option key={key} value={key}>{t(label)}</option>)}
          </select>
        </Field>
        <Field id={`${id}-order`} label={t("الترتيب")}><input id={`${id}-order`} name="sort_order" type="number" min={0} max={999} required defaultValue={category?.sort_order ?? 10} className="input" /></Field>
      </div>
      <div className="flex flex-wrap gap-x-8"><Check name="is_active" label={t("ظاهر في الموقع")} checked={category?.is_active ?? true} /><Check name="requires_condition" label={t("يطلب حالة الغرض")} checked={category?.requires_condition ?? true} /></div>
    </AdminForm>
  );
}

export function SubcategoryForm({ categoryId, subcategory }: { categoryId: number; subcategory?: Subcategory }) {
  const t = useT();
  return (
    <AdminForm action={saveSubcategory} submit={subcategory ? t("حفظ") : t("إضافة")} clearOnSuccess={!subcategory} className="flex flex-wrap items-center gap-3">
      <input type="hidden" name="category_id" value={categoryId} />
      {subcategory && <input type="hidden" name="id" value={subcategory.id} />}
      <input name="name_ar" required maxLength={60} defaultValue={subcategory?.name_ar} aria-label={t("اسم القسم الفرعي")} placeholder={t("اسم القسم الفرعي")} className="input max-w-44" />
      <input name="name_en" maxLength={60} dir="ltr" defaultValue={subcategory?.name_en} aria-label={t("الاسم بالإنجليزية")} placeholder="English name" className="input max-w-44" />
      <input name="slug" required maxLength={40} dir="ltr" defaultValue={subcategory?.slug} aria-label={t("الرابط بالإنجليزية")} placeholder="link-name" className="input max-w-36" />
      <Check name="is_active" label={t("ظاهر")} checked={subcategory?.is_active ?? true} />
    </AdminForm>
  );
}

export function GovernorateForm({ governorate }: { governorate?: Governorate }) {
  const t = useT();
  return (
    <AdminForm action={saveGovernorate} submit={governorate ? t("حفظ") : t("إضافة")} clearOnSuccess={!governorate} className="flex flex-wrap items-center gap-3">
      {governorate && <input type="hidden" name="id" value={governorate.id} />}
      <input name="name_ar" required maxLength={60} defaultValue={governorate?.name_ar} aria-label={t("اسم المحافظة")} placeholder={t("اسم المحافظة")} className="input max-w-48" />
      <input name="name_en" maxLength={60} dir="ltr" defaultValue={governorate?.name_en} aria-label={t("الاسم بالإنجليزية")} placeholder="English name" className="input max-w-48" />
      <Check name="is_active" label={t("ظاهرة")} checked={governorate?.is_active ?? true} />
    </AdminForm>
  );
}

export function AreaForm({ area, governorateId }: { area?: Area; governorateId: number }) {
  const t = useT();
  return (
    <AdminForm action={saveArea} submit={area ? t("حفظ") : t("إضافة منطقة")} clearOnSuccess={!area} className="flex flex-wrap items-center gap-3">
      {area && <input type="hidden" name="id" value={area.id} />}
      <input type="hidden" name="governorate_id" value={governorateId} />
      <input name="name_ar" required maxLength={60} defaultValue={area?.name_ar} aria-label={t("اسم المنطقة")} placeholder={t("اسم المنطقة")} className="input max-w-48" />
      <input name="name_en" maxLength={60} dir="ltr" defaultValue={area?.name_en} aria-label={t("الاسم بالإنجليزية")} placeholder="English name" className="input max-w-48" />
      <Check name="is_active" label={t("ظاهرة")} checked={area?.is_active ?? true} />
    </AdminForm>
  );
}

export function SettingsForm({ settings }: { settings: Record<`${"announcement" | "hero_title" | "hero_subtitle"}${"" | "_en"}`, string> }) {
  const t = useT();
  return (
    <AdminForm action={saveSettings} submit={t("حفظ النصوص")}>
      <Field id="announcement" label={t("شريط الإعلان أعلى الموقع")} hint={t("اتركه فارغاً لإخفائه.")}><input id="announcement" name="announcement" maxLength={200} defaultValue={settings.announcement} className="input" /></Field>
      <Field id="hero_title" label={t("عنوان الصفحة الرئيسية")}><input id="hero_title" name="hero_title" required maxLength={100} defaultValue={settings.hero_title} className="input" /></Field>
      <Field id="hero_subtitle" label={t("النص تحت العنوان")}><textarea id="hero_subtitle" name="hero_subtitle" rows={2} maxLength={200} defaultValue={settings.hero_subtitle} className="input" /></Field>
      <EnglishPart>
        <Field id="announcement_en" label={t("شريط الإعلان أعلى الموقع")}><input id="announcement_en" name="announcement_en" dir="ltr" maxLength={200} defaultValue={settings.announcement_en} className="input" /></Field>
        <Field id="hero_title_en" label={t("عنوان الصفحة الرئيسية")}><input id="hero_title_en" name="hero_title_en" dir="ltr" maxLength={100} defaultValue={settings.hero_title_en} className="input" /></Field>
        <Field id="hero_subtitle_en" label={t("النص تحت العنوان")}><textarea id="hero_subtitle_en" name="hero_subtitle_en" dir="ltr" rows={2} maxLength={200} defaultValue={settings.hero_subtitle_en} className="input" /></Field>
      </EnglishPart>
    </AdminForm>
  );
}

export function LimitsForm({ settings }: { settings: Record<"listing_days" | "renew_days" | "notice_days" | "user_storage_mb", number> }) {
  const t = useT();
  const input = (name: keyof typeof settings, min: number, max: number) =>
    <input id={name} name={name} type="number" inputMode="numeric" required min={min} max={max} defaultValue={settings[name]} className="input" />;
  return (
    <AdminForm action={saveLimits} submit={t("حفظ المدد")}>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field id="listing_days" label={t("مدة الإعلان (بالأيام)")}>{input("listing_days", 2, 365)}</Field>
        <Field id="renew_days" label={t("مدة التجديد (بالأيام)")}>{input("renew_days", 2, 365)}</Field>
        <Field id="notice_days" label={t("التنبيه قبل الانتهاء (بالأيام)")} hint={t("وهي أيضاً المدة التي يُسمح فيها بالتجديد المبكر.")}>{input("notice_days", 1, 30)}</Field>
        <Field id="user_storage_mb" label={t("مساحة الصور لكل مستخدم (ميجابايت)")}>{input("user_storage_mb", 5, 500)}</Field>
      </div>
    </AdminForm>
  );
}

export function NoticeForm() {
  const t = useT();
  return (
    <AdminForm action={sendNotice} submit={t("إرسال الإشعار")} clearOnSuccess>
      <Field id="username" label={t("اسم المستخدم (اختياري)")}><input id="username" name="username" maxLength={20} dir="ltr" autoCapitalize="none" className="input rtl:text-end sm:max-w-64" /></Field>
      <Field id="body" label={t("نص الإشعار")}><textarea id="body" name="body" required minLength={3} maxLength={300} rows={3} className="input" /></Field>
    </AdminForm>
  );
}

export function PageForm({ page }: { page: Record<"slug" | "title" | "body" | "title_en" | "body_en", string> }) {
  const t = useT();
  return (
    <AdminForm action={savePage} submit={t("حفظ الصفحة")}>
      <input type="hidden" name="slug" value={page.slug} />
      <Field id={`${page.slug}-title`} label={t("العنوان")}><input id={`${page.slug}-title`} name="title" required maxLength={100} defaultValue={page.title} className="input" /></Field>
      <Field id={`${page.slug}-body`} label={t("المحتوى")} hint={t("ابدأ السطر بـ ## لعنوان فرعي، وبـ - لقائمة نقاط.")}><textarea id={`${page.slug}-body`} name="body" required rows={14} maxLength={20000} defaultValue={page.body} className="input" /></Field>
      <EnglishPart>
        <Field id={`${page.slug}-title-en`} label={t("العنوان")}><input id={`${page.slug}-title-en`} name="title_en" dir="ltr" maxLength={100} defaultValue={page.title_en} className="input" /></Field>
        <Field id={`${page.slug}-body-en`} label={t("المحتوى")}><textarea id={`${page.slug}-body-en`} name="body_en" dir="ltr" rows={14} maxLength={20000} defaultValue={page.body_en} className="input" /></Field>
      </EnglishPart>
    </AdminForm>
  );
}

export function BannedTermForm() {
  const t = useT();
  return (
    <AdminForm action={addBannedTerm} submit={t("إضافة")} clearOnSuccess className="flex flex-wrap gap-3">
      <input name="term" required maxLength={60} aria-label={t("العبارة الممنوعة")} placeholder={t("كلمة أو عبارة")} className="input max-w-64" />
    </AdminForm>
  );
}

export function DemoForm({ demo, categories, governorates, areas }: { demo: Demo; categories: Category[]; governorates: Governorate[]; areas: Area[] }) {
  const t = useT();
  return (
    <AdminForm action={saveDemo} submit={t("حفظ")}>
      <input type="hidden" name="id" value={demo.id} />
      <Field id="title_ar" label={t("العنوان")}><input id="title_ar" name="title_ar" dir="rtl" required maxLength={80} defaultValue={demo.title_ar} className="input" /></Field>
      <Field id="description_ar" label={t("الوصف")}><textarea id="description_ar" name="description_ar" dir="rtl" required rows={4} maxLength={2000} defaultValue={demo.description_ar} className="input" /></Field>
      <EnglishPart>
        <Field id="title_en" label={t("العنوان")}><input id="title_en" name="title_en" dir="ltr" required maxLength={80} defaultValue={demo.title_en} className="input" /></Field>
        <Field id="description_en" label={t("الوصف")}><textarea id="description_en" name="description_en" dir="ltr" required rows={4} maxLength={2000} defaultValue={demo.description_en} className="input" /></Field>
      </EnglishPart>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="price" label={t("السعر بالدينار الكويتي")}><input id="price" name="price" type="number" min={0} max={5000000} step="0.001" required defaultValue={demo.price} className="input" /></Field>
        <Field id="condition" label={t("الحالة")}>
          <select id="condition" name="condition" defaultValue={demo.condition ?? ""} className="input"><option value="">{t("بدون")}</option>{Object.entries(CONDITIONS).map(([key, label]) => <option key={key} value={key}>{t(label)}</option>)}</select>
        </Field>
        <Field id="category_id" label={t("القسم")}><select id="category_id" name="category_id" defaultValue={demo.category_id} className="input">{categories.map((c) => <option key={c.id} value={c.id}>{t.label(c)}</option>)}</select></Field>
        <Field id="area_id" label={t("المنطقة")}>
          <select id="area_id" name="area_id" defaultValue={demo.area_id ?? undefined} className="input">
            {governorates.map((g) => <optgroup key={g.id} label={t.label(g)}>{areas.filter((a) => a.governorate_id === g.id).map((a) => <option key={a.id} value={a.id}>{t.label(a)}</option>)}</optgroup>)}
          </select>
        </Field>
      </div>
      <Check name="is_visible" label={t("ظاهر في الموقع")} checked={demo.is_visible} />
    </AdminForm>
  );
}
