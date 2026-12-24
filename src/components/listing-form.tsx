"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { saveListing } from "@/app/actions/listings";
import { GENERIC_ERROR } from "@/lib/errors";
import { ImageError, uploadPhoto } from "@/lib/images";
import { CONDITIONS } from "@/lib/labels";
import type { Area, Category, Condition, Governorate } from "@/lib/types";
import { listingSchema, phone as phoneRule, type ListingInput } from "@/lib/validation";
import { existingPhoto, PhotoPicker, type Photo } from "./photo-picker";
import { Field, Notice } from "./ui";

type Props = {
  userId: string;
  categories: Category[];
  governorates: Governorate[];
  areas: Area[];
  whatsappPhone: string;
  initial?: ListingInput;
};

export function ListingForm({ userId, categories, governorates, areas, whatsappPhone, initial }: Props) {
  const router = useRouter();
  const [photos, setPhotos] = useState<Photo[]>(() => (initial?.images ?? []).map(existingPhoto));
  const [categoryId, setCategoryId] = useState(Number(initial?.categoryId ?? 0));
  const [governorateId, setGovernorateId] = useState(Number(initial?.governorateId ?? 0));
  const [whatsapp, setWhatsapp] = useState(initial?.allowWhatsapp ?? false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failure, setFailure] = useState("");
  const [pending, setPending] = useState(false);
  const needsCondition = categories.find((c) => c.id === categoryId)?.requires_condition ?? true;

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const text = (name: string) => String(values.get(name) ?? "");
    const input: ListingInput = {
      id: initial?.id ?? null,
      categoryId, governorateId, areaId: text("areaId"),
      title: text("title"), description: text("description"), price: text("price"),
      negotiable: values.has("negotiable"),
      condition: needsCondition ? ((text("condition") || null) as Condition | null) : null,
      allowWhatsapp: whatsapp,
      images: photos.map((photo) => photo.path ?? photo.key),
    };

    const found: Record<string, string> = {};
    const parsed = listingSchema.safeParse(input);
    for (const issue of parsed.error?.issues ?? []) found[String(issue.path[0])] ??= issue.message;
    if (!categoryId) found.categoryId = "اختر القسم";
    if (!governorateId) found.governorateId = "اختر المحافظة";
    if (!text("areaId")) found.areaId = "اختر المنطقة";
    if (needsCondition && !input.condition) found.condition = "اختر حالة الغرض";
    if (whatsapp && !phoneRule.safeParse(text("whatsapp")).success) found.whatsapp = "أدخل رقم واتساب كويتياً من 8 أرقام";
    setErrors(found);
    setFailure("");
    const first = Object.keys(found)[0];
    if (first) {
      (form.querySelector<HTMLElement>(`#${first}`) ?? form).scrollIntoView({ block: "center" });
      form.querySelector<HTMLElement>(`#${first}`)?.focus({ preventScroll: true });
      return;
    }

    setPending(true);
    try {
      const stored: Photo[] = [];
      for (const photo of photos) stored.push(photo.path ? photo : { ...photo, path: await uploadPhoto(userId, photo.prepared!) });
      setPhotos(stored);
      const result = await saveListing({ ...input, images: stored.map((photo) => photo.path!) }, text("whatsapp"));
      if (result.ok) return router.push(`/listing/${result.id}`);
      setFailure(result.error);
    } catch (reason) {
      setFailure(reason instanceof ImageError ? reason.message : GENERIC_ERROR);
    }
    setPending(false);
  }

  const props = (name: string) => ({ id: name, name, "aria-invalid": name in errors || undefined, className: "input" });
  const check = "size-5 accent-navy";

  return (
    <form onSubmit={submit} noValidate className="space-y-7">
      <div id="images"><PhotoPicker photos={photos} onChange={setPhotos} error={errors.images} /></div>
      <Field id="title" label="العنوان" error={errors.title}>
        <input {...props("title")} defaultValue={initial?.title} maxLength={80} placeholder="مثال: آيفون 15 برو 256 جيجا" />
      </Field>
      <div className="grid gap-7 sm:grid-cols-2">
        <Field id="categoryId" label="القسم" error={errors.categoryId}>
          <select {...props("categoryId")} value={categoryId || ""} onChange={(e) => setCategoryId(Number(e.target.value))}>
            <option value="" disabled>اختر القسم</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name_ar}</option>)}
          </select>
        </Field>
        {needsCondition && (
          <Field id="condition" label="الحالة" error={errors.condition}>
            <select {...props("condition")} defaultValue={initial?.condition ?? ""}>
              <option value="" disabled>اختر الحالة</option>
              {Object.entries(CONDITIONS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select>
          </Field>
        )}
      </div>
      <Field id="price" label="السعر بالدينار الكويتي" hint="اكتب 0 إذا كان الغرض مجاناً." error={errors.price}>
        <input {...props("price")} defaultValue={initial?.price} inputMode="decimal" className="input sm:max-w-56" />
        <label className="mt-3 flex w-fit items-center gap-2.5"><input type="checkbox" name="negotiable" defaultChecked={initial?.negotiable} className={check} />السعر قابل للتفاوض</label>
      </Field>
      <Field id="description" label="الوصف" hint="اذكر مدة الاستخدام وأي عيوب وما يأتي مع الغرض." error={errors.description}>
        <textarea {...props("description")} defaultValue={initial?.description} rows={6} maxLength={3000} />
      </Field>
      <div className="grid gap-7 sm:grid-cols-2">
        <Field id="governorateId" label="المحافظة" error={errors.governorateId}>
          <select {...props("governorateId")} value={governorateId || ""} onChange={(e) => setGovernorateId(Number(e.target.value))}>
            <option value="" disabled>اختر المحافظة</option>
            {governorates.map((g) => <option key={g.id} value={g.id}>{g.name_ar}</option>)}
          </select>
        </Field>
        <Field id="areaId" label="المنطقة" error={errors.areaId}>
          <select key={governorateId} {...props("areaId")} disabled={!governorateId}
            defaultValue={governorateId === initial?.governorateId ? String(initial.areaId) : ""}>
            <option value="" disabled>{governorateId ? "اختر المنطقة" : "اختر المحافظة أولاً"}</option>
            {areas.filter((a) => a.governorate_id === governorateId).map((a) => <option key={a.id} value={a.id}>{a.name_ar}</option>)}
          </select>
        </Field>
      </div>
      <div className="panel p-5">
        <label className="flex items-start gap-3">
          <input type="checkbox" checked={whatsapp} onChange={(e) => setWhatsapp(e.target.checked)} className={`${check} mt-1 shrink-0`} />
          <span><span className="font-medium">أوافق على التواصل عبر واتساب</span>
            <span className="block text-sm text-muted">يظهر رقمك للمستخدمين المسجلين الذين يضغطون زر واتساب في هذا الإعلان. محادثة الموقع متاحة دائماً.</span></span>
        </label>
        {whatsapp && (
          <div className="mt-4"><Field id="whatsapp" label="رقم واتساب" error={errors.whatsapp}>
            <input {...props("whatsapp")} type="tel" defaultValue={whatsappPhone} placeholder="5XXX XXXX" dir="ltr" className="input text-end sm:max-w-56" />
          </Field></div>
        )}
      </div>
      {failure && <Notice tone="error">{failure}</Notice>}
      {Object.keys(errors).length > 0 && <Notice tone="error">أكمل الحقول المحددة ثم حاول مرة أخرى.</Notice>}
      <button disabled={pending} className="btn btn-primary w-full sm:w-auto sm:px-10">{pending ? "جارٍ الحفظ…" : initial ? "حفظ التعديلات" : "نشر الإعلان"}</button>
    </form>
  );
}
