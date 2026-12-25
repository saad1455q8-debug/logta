"use client";

import { useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { saveListing } from "@/app/actions/listings";
import { GENERIC_ERROR } from "@/lib/errors";
import { ImageError, uploadPhoto } from "@/lib/images";
import { CONDITIONS } from "@/lib/labels";
import { showToast } from "@/lib/toast";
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

const draftKey = (userId: string) => `logta_draft:${userId}`;
const readDraft = (userId: string) => { try { return localStorage.getItem(draftKey(userId)); } catch { return null; } };
const writeDraft = (userId: string, draft: ListingInput | null) => {
  try {
    if (draft) localStorage.setItem(draftKey(userId), JSON.stringify(draft));
    else localStorage.removeItem(draftKey(userId));
  } catch { /* Storage can be full or disabled; the draft is only a convenience. */ }
};
const never = () => () => {};

/** Offers to bring back an unfinished listing. Drafts stay on this device and hold the text only, not the photos. */
export function NewListing(props: Omit<Props, "initial">) {
  const saved = useSyncExternalStore(never, () => (readDraft(props.userId) ? "yes" : ""), () => "");
  const [choice, setChoice] = useState<{ draft?: ListingInput } | null>(null);
  function restore() {
    try {
      const draft: ListingInput = { ...JSON.parse(readDraft(props.userId) ?? "{}"), id: null, images: [] };
      const area = props.areas.find((a) => a.id === Number(draft.areaId));
      if (area?.governorate_id !== Number(draft.governorateId)) draft.areaId = "";
      setChoice({ draft });
    } catch {
      discard();
    }
  }
  function discard() {
    writeDraft(props.userId, null);
    setChoice({});
  }
  return (
    <>
      {saved && !choice && (
        <div className="mb-7 flex flex-wrap items-center gap-3 rounded-xl bg-gold-300 px-4 py-3">
          <p className="me-auto">لديك إعلان بدأته ولم تنشره.</p>
          <button type="button" onClick={restore} className="btn btn-primary btn-sm">أكمل الكتابة</button>
          <button type="button" onClick={discard} className="btn btn-outline btn-sm">ابدأ من جديد</button>
        </div>
      )}
      <ListingForm key={choice?.draft ? "draft" : "new"} {...props} initial={choice?.draft} onStart={() => setChoice((current) => current ?? {})} />
    </>
  );
}

export function ListingForm({ userId, categories, governorates, areas, whatsappPhone, initial, onStart }: Props & { onStart?: () => void }) {
  const isNew = !initial?.id;
  const router = useRouter();
  const [photos, setPhotos] = useState<Photo[]>(() => (initial?.images ?? []).map(existingPhoto));
  const [categoryId, setCategoryId] = useState(Number(initial?.categoryId ?? 0));
  const [governorateId, setGovernorateId] = useState(Number(initial?.governorateId ?? 0));
  const [whatsapp, setWhatsapp] = useState(initial?.allowWhatsapp ?? false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failure, setFailure] = useState("");
  const [progress, setProgress] = useState("");
  const pending = progress !== "";
  const needsCondition = categories.find((c) => c.id === categoryId)?.requires_condition ?? true;

  function read(form: HTMLFormElement): ListingInput {
    const values = new FormData(form);
    const text = (name: string) => String(values.get(name) ?? "");
    return {
      id: initial?.id ?? null,
      categoryId: Number(text("categoryId")), governorateId: Number(text("governorateId")), areaId: text("areaId"),
      title: text("title"), description: text("description"), price: text("price"),
      negotiable: values.has("negotiable"),
      condition: needsCondition ? ((text("condition") || null) as Condition | null) : null,
      allowWhatsapp: whatsapp,
      images: photos.map((photo) => photo.path ?? photo.key),
    };
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = event.currentTarget;
    const input = read(form);
    const phone = String(new FormData(form).get("whatsapp") ?? "");

    const found: Record<string, string> = {};
    const parsed = listingSchema.safeParse(input);
    for (const issue of parsed.error?.issues ?? []) found[String(issue.path[0])] ??= issue.message;
    if (!categoryId) found.categoryId = "اختر القسم";
    if (!governorateId) found.governorateId = "اختر المحافظة";
    if (!input.areaId) found.areaId = "اختر المنطقة";
    if (needsCondition && !input.condition) found.condition = "اختر حالة الغرض";
    if (whatsapp && !phoneRule.safeParse(phone).success) found.whatsapp = "أدخل رقم واتساب كويتياً من 8 أرقام";
    setErrors(found);
    setFailure("");
    const first = Object.keys(found)[0];
    if (first) {
      (form.querySelector<HTMLElement>(`#${first}`) ?? form).scrollIntoView({ block: "center" });
      form.querySelector<HTMLElement>(`#${first}`)?.focus({ preventScroll: true });
      return;
    }

    try {
      const stored = [...photos];
      const waiting = stored.filter((photo) => !photo.path).length;
      let done = 0;
      for (const [index, photo] of stored.entries()) {
        if (photo.path) continue;
        setProgress(`جارٍ رفع الصورة ${++done} من ${waiting}…`);
        stored[index] = { ...photo, path: await uploadPhoto(userId, photo.prepared!) };
        // Kept one by one, so trying again after a dropped connection continues from here.
        setPhotos([...stored]);
      }
      setProgress(isNew ? "جارٍ نشر الإعلان…" : "جارٍ حفظ التعديلات…");
      const result = await saveListing({ ...input, images: stored.map((photo) => photo.path!) }, phone);
      if (result.ok) {
        if (isNew) writeDraft(userId, null);
        showToast(isNew ? "نُشر إعلانك." : "حُفظت التعديلات.");
        return router.push(`/listing/${result.id}`);
      }
      setFailure(result.error);
    } catch (reason) {
      setFailure(reason instanceof ImageError ? reason.message : GENERIC_ERROR);
    }
    setProgress("");
  }

  const props = (name: string) => ({ id: name, name, "aria-invalid": name in errors || undefined, className: "input" });
  const check = "size-5 accent-navy";

  return (
    <form onSubmit={submit} noValidate className="space-y-7" aria-busy={pending}
      onChange={isNew ? (event) => {
        const { title, description, ...rest } = read(event.currentTarget);
        // Nothing worth keeping until something has been written.
        if (!title.trim() && !description.trim()) return;
        writeDraft(userId, { ...rest, title, description, images: [] });
        onStart?.();
      } : undefined}>
      <div id="images"><PhotoPicker photos={photos} onChange={setPhotos} disabled={pending} error={errors.images} /></div>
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
            defaultValue={governorateId === Number(initial?.governorateId) && initial ? String(initial.areaId) : ""}>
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
      <button disabled={pending} className="btn btn-primary w-full sm:w-auto sm:px-10">{progress || (isNew ? "نشر الإعلان" : "حفظ التعديلات")}</button>
    </form>
  );
}
