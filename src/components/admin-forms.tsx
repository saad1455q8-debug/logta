"use client";

import { startTransition, useActionState, useState } from "react";
import { addBannedTerm, saveArea, saveCategory, saveGovernorate, saveLimits, savePage, saveSettings, sendNotice } from "@/app/actions/admin";
import type { ActionResult, Area, Category, Governorate } from "@/lib/types";
import { CATEGORY_ICONS } from "./category-icon";
import { ResultNotice } from "./settings-forms";
import { Field } from "./ui";

type Action = (state: ActionResult | null, form: FormData) => Promise<ActionResult>;

/** Submits through the action but keeps what was typed; React would otherwise reset the fields. */
function AdminForm({ action, submit, className = "space-y-4", children, clearOnSuccess = false }: { action: Action; submit: string; className?: string; children: React.ReactNode; clearOnSuccess?: boolean }) {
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
      <button disabled={pending} className="btn btn-primary">{pending ? "جارٍ الحفظ…" : submit}</button>
      <div className="w-full empty:hidden"><ResultNotice state={state} /></div>
    </form>
  );
}

function Check({ name, label, checked }: { name: string; label: string; checked: boolean }) {
  return <label className="flex min-h-11 items-center gap-2.5"><input type="checkbox" name={name} defaultChecked={checked} className="size-5 accent-navy" />{label}</label>;
}

export function CategoryForm({ category }: { category?: Category }) {
  const id = `category-${category?.id ?? "new"}`;
  return (
    <AdminForm action={saveCategory} submit={category ? "حفظ" : "إضافة القسم"} clearOnSuccess={!category}>
      {category && <input type="hidden" name="id" value={category.id} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id={`${id}-name`} label="الاسم"><input id={`${id}-name`} name="name_ar" required maxLength={60} defaultValue={category?.name_ar} className="input" /></Field>
        <Field id={`${id}-slug`} label="الرابط بالإنجليزية"><input id={`${id}-slug`} name="slug" required maxLength={40} dir="ltr" defaultValue={category?.slug} placeholder="books" className="input" /></Field>
        <Field id={`${id}-icon`} label="الأيقونة">
          <select id={`${id}-icon`} name="icon" defaultValue={category?.icon ?? "package"} className="input">
            {Object.entries(CATEGORY_ICONS).map(([key, { label }]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </Field>
        <Field id={`${id}-order`} label="الترتيب"><input id={`${id}-order`} name="sort_order" type="number" min={0} max={999} required defaultValue={category?.sort_order ?? 10} className="input" /></Field>
      </div>
      <div className="flex flex-wrap gap-x-8"><Check name="is_active" label="ظاهر في الموقع" checked={category?.is_active ?? true} /><Check name="requires_condition" label="يطلب حالة الغرض" checked={category?.requires_condition ?? true} /></div>
    </AdminForm>
  );
}

export function GovernorateForm({ governorate }: { governorate?: Governorate }) {
  return (
    <AdminForm action={saveGovernorate} submit={governorate ? "حفظ" : "إضافة"} clearOnSuccess={!governorate} className="flex flex-wrap items-center gap-3">
      {governorate && <input type="hidden" name="id" value={governorate.id} />}
      <input name="name_ar" required maxLength={60} defaultValue={governorate?.name_ar} aria-label="اسم المحافظة" placeholder="اسم المحافظة" className="input max-w-56" />
      <Check name="is_active" label="ظاهرة" checked={governorate?.is_active ?? true} />
    </AdminForm>
  );
}

export function AreaForm({ area, governorateId }: { area?: Area; governorateId: number }) {
  return (
    <AdminForm action={saveArea} submit={area ? "حفظ" : "إضافة منطقة"} clearOnSuccess={!area} className="flex flex-wrap items-center gap-3">
      {area && <input type="hidden" name="id" value={area.id} />}
      <input type="hidden" name="governorate_id" value={governorateId} />
      <input name="name_ar" required maxLength={60} defaultValue={area?.name_ar} aria-label="اسم المنطقة" placeholder="اسم المنطقة" className="input max-w-56" />
      <Check name="is_active" label="ظاهرة" checked={area?.is_active ?? true} />
    </AdminForm>
  );
}

export function SettingsForm({ settings }: { settings: { announcement: string; hero_title: string; hero_subtitle: string } }) {
  return (
    <AdminForm action={saveSettings} submit="حفظ النصوص">
      <Field id="announcement" label="شريط الإعلان أعلى الموقع" hint="اتركه فارغاً لإخفائه."><input id="announcement" name="announcement" maxLength={200} defaultValue={settings.announcement} className="input" /></Field>
      <Field id="hero_title" label="عنوان الصفحة الرئيسية"><input id="hero_title" name="hero_title" required maxLength={100} defaultValue={settings.hero_title} className="input" /></Field>
      <Field id="hero_subtitle" label="النص تحت العنوان"><textarea id="hero_subtitle" name="hero_subtitle" rows={2} maxLength={200} defaultValue={settings.hero_subtitle} className="input" /></Field>
    </AdminForm>
  );
}

export function LimitsForm({ settings }: { settings: Record<"listing_days" | "renew_days" | "notice_days" | "user_storage_mb", number> }) {
  const input = (name: keyof typeof settings, min: number, max: number) =>
    <input id={name} name={name} type="number" inputMode="numeric" required min={min} max={max} defaultValue={settings[name]} className="input" />;
  return (
    <AdminForm action={saveLimits} submit="حفظ المدد">
      <div className="grid gap-5 sm:grid-cols-2">
        <Field id="listing_days" label="مدة الإعلان (بالأيام)">{input("listing_days", 2, 365)}</Field>
        <Field id="renew_days" label="مدة التجديد (بالأيام)">{input("renew_days", 2, 365)}</Field>
        <Field id="notice_days" label="التنبيه قبل الانتهاء (بالأيام)" hint="وهي أيضاً المدة التي يُسمح فيها بالتجديد المبكر.">{input("notice_days", 1, 30)}</Field>
        <Field id="user_storage_mb" label="مساحة الصور لكل مستخدم (ميجابايت)">{input("user_storage_mb", 5, 500)}</Field>
      </div>
    </AdminForm>
  );
}

export function NoticeForm() {
  return (
    <AdminForm action={sendNotice} submit="إرسال الإشعار" clearOnSuccess>
      <Field id="username" label="اسم المستخدم (اختياري)"><input id="username" name="username" maxLength={20} dir="ltr" autoCapitalize="none" className="input text-end sm:max-w-64" /></Field>
      <Field id="body" label="نص الإشعار"><textarea id="body" name="body" required minLength={3} maxLength={300} rows={3} className="input" /></Field>
    </AdminForm>
  );
}

export function PageForm({ page }: { page: { slug: string; title: string; body: string } }) {
  return (
    <AdminForm action={savePage} submit="حفظ الصفحة">
      <input type="hidden" name="slug" value={page.slug} />
      <Field id={`${page.slug}-title`} label="العنوان"><input id={`${page.slug}-title`} name="title" required maxLength={100} defaultValue={page.title} className="input" /></Field>
      <Field id={`${page.slug}-body`} label="المحتوى" hint="ابدأ السطر بـ ## لعنوان فرعي، وبـ - لقائمة نقاط."><textarea id={`${page.slug}-body`} name="body" required rows={14} maxLength={20000} defaultValue={page.body} className="input" /></Field>
    </AdminForm>
  );
}

export function BannedTermForm() {
  return (
    <AdminForm action={addBannedTerm} submit="إضافة" clearOnSuccess className="flex flex-wrap gap-3">
      <input name="term" required maxLength={60} aria-label="العبارة الممنوعة" placeholder="كلمة أو عبارة" className="input max-w-64" />
    </AdminForm>
  );
}
