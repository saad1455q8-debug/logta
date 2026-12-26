"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import { Eye } from "lucide-react";
import { useRouter, useT } from "@/lib/i18n/client";
import { saveListing } from "@/app/actions/listings";
import { fieldsFor } from "@/lib/attributes";
import { readDraftPhotos, saveDraftPhotos } from "@/lib/draft-photos";
import { GENERIC_ERROR } from "@/lib/errors";
import { returnTo } from "@/lib/history";
import { ImageError, uploadPhoto } from "@/lib/images";
import { CONDITIONS } from "@/lib/labels";
import { showToast } from "@/lib/toast";
import type { Area, Attributes, Category, CategoryField, Condition, Governorate, Subcategory } from "@/lib/types";
import { listingSchema, phone as phoneRule, toLatinDigits, type ListingInput } from "@/lib/validation";
import { ListingChecklist, ListingTips } from "./listing-help";
import { ListingPreview } from "./listing-preview";
import { existingPhoto, PhotoPicker, type Photo } from "./photo-picker";
import { Field, Notice } from "./ui";

type Props = {
  userId: string;
  categories: Category[];
  subcategories: Subcategory[];
  fields: CategoryField[];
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
    else {
      localStorage.removeItem(draftKey(userId));
      void saveDraftPhotos(userId, []);
    }
  } catch { /* Storage can be full or disabled; the draft is only a convenience. */ }
};
const never = () => () => {};

/** Offers to bring back an unfinished listing. Drafts, photos included, stay on this device. */
export function NewListing(props: Omit<Props, "initial">) {
  const t = useT();
  const saved = useSyncExternalStore(never, () => (readDraft(props.userId) ? "yes" : ""), () => "");
  const [choice, setChoice] = useState<{ draft?: ListingInput; photos?: Photo[] } | null>(null);
  async function restore() {
    try {
      const draft: ListingInput = { ...JSON.parse(readDraft(props.userId) ?? "{}"), id: null, images: [] };
      const area = props.areas.find((a) => a.id === Number(draft.areaId));
      if (area?.governorate_id !== Number(draft.governorateId)) draft.areaId = "";
      const photos = (await readDraftPhotos(props.userId)).map((prepared) => ({ key: crypto.randomUUID(), preview: URL.createObjectURL(prepared.thumb), prepared }));
      setChoice({ draft: { ...draft, attributes: draft.attributes ?? {} }, photos });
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
        <div className="mb-7 flex flex-wrap items-center gap-3 rounded-xl bg-gold-soft px-4 py-3">
          <p className="me-auto">{t("لديك إعلان بدأته ولم تنشره.")}</p>
          <button type="button" onClick={() => void restore()} className="btn btn-primary btn-sm">{t("أكمل الكتابة")}</button>
          <button type="button" onClick={discard} className="btn btn-outline btn-sm">{t("ابدأ من جديد")}</button>
        </div>
      )}
      <ListingForm key={choice?.draft ? "draft" : "new"} {...props} initial={choice?.draft} draftPhotos={choice?.photos} onStart={() => setChoice((current) => current ?? {})} />
    </>
  );
}

export function ListingForm({ userId, categories, subcategories, fields, governorates, areas, whatsappPhone, initial, draftPhotos, onStart }: Props & { draftPhotos?: Photo[]; onStart?: () => void }) {
  const t = useT();
  const isNew = !initial?.id;
  const router = useRouter();
  const [photos, setPhotos] = useState<Photo[]>(() => draftPhotos ?? (initial?.images ?? []).map(existingPhoto));
  const [categoryId, setCategoryId] = useState(Number(initial?.categoryId ?? 0));
  const [subcategoryId, setSubcategoryId] = useState(Number(initial?.subcategoryId ?? 0));
  const [governorateId, setGovernorateId] = useState(Number(initial?.governorateId ?? 0));
  const [whatsapp, setWhatsapp] = useState(initial?.allowWhatsapp ?? false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failure, setFailure] = useState("");
  const [progress, setProgress] = useState("");
  const [draftSaved, setDraftSaved] = useState(false);
  const [preview, setPreview] = useState<ListingInput | null>(null);
  const [written, setWritten] = useState({ title: initial?.title.length ?? 0, description: initial?.description.length ?? 0, details: Object.keys(initial?.attributes ?? {}).length });
  const formRef = useRef<HTMLFormElement>(null);
  const pending = progress !== "";
  const category = categories.find((c) => c.id === categoryId);
  const needsCondition = category?.requires_condition ?? true;
  const subs = subcategories.filter((s) => s.category_id === categoryId);
  const sub = subs.find((s) => s.id === subcategoryId);
  const details = category && (sub || !subs.length) ? fieldsFor(fields, categoryId, sub?.slug) : [];

  function read(form: HTMLFormElement): ListingInput {
    const values = new FormData(form);
    const text = (name: string) => String(values.get(name) ?? "");
    const attributes: Attributes = {};
    for (const field of details) {
      const value = text(`f_${field.key}`).trim();
      if (value) attributes[field.key] = field.kind === "number" ? Number(toLatinDigits(value).replace(/[,،\s]/g, "")) : value;
    }
    return {
      id: initial?.id ?? null, subcategoryId: sub?.id ?? null, attributes,
      categoryId: Number(text("categoryId")), governorateId: Number(text("governorateId")), areaId: text("areaId"),
      title: text("title"), description: text("description"), price: text("price"),
      negotiable: values.has("negotiable"),
      condition: needsCondition ? ((text("condition") || null) as Condition | null) : null,
      allowWhatsapp: whatsapp,
      images: photos.map((photo) => photo.path ?? photo.key),
    };
  }

  /** Notes what is written so far, and keeps a new listing as a draft. */
  function track(form: HTMLFormElement, images = photos) {
    const input = read(form);
    setWritten({ title: input.title.trim().length, description: input.description.trim().length, details: Object.keys(input.attributes).length });
    // Nothing worth keeping until something has been written or photographed.
    if (!isNew || (!input.title.trim() && !input.description.trim() && !images.length)) return;
    writeDraft(userId, { ...input, images: [] });
    setDraftSaved(true);
    onStart?.();
  }

  function changePhotos(next: Photo[]) {
    setPhotos(next);
    if (!isNew) return;
    void saveDraftPhotos(userId, next.flatMap((photo) => photo.prepared ?? []));
    if (formRef.current) track(formRef.current, next);
  }

  /** Marks what is missing and moves to the first of it. */
  function check(form: HTMLFormElement): ListingInput | null {
    const input = read(form);
    const phone = String(new FormData(form).get("whatsapp") ?? "");
    const found: Record<string, string> = {};
    const parsed = listingSchema.safeParse(input);
    for (const issue of parsed.error?.issues ?? []) found[String(issue.path[0])] ??= issue.message;
    if (!categoryId) found.categoryId = t("اختر القسم");
    if (subs.length && !sub) found.subcategoryId = t("اختر القسم الفرعي");
    for (const field of details) {
      const value = input.attributes[field.key];
      if (typeof value === "number" && !(Number.isInteger(value) && value >= field.min_value! && value <= field.max_value!))
        found[`f_${field.key}`] = t("اكتب رقماً صحيحاً من {0} إلى {1}", field.min_value!, field.max_value!);
    }
    delete found.attributes;
    if (!governorateId) found.governorateId = t("اختر المحافظة");
    if (!input.areaId) found.areaId = t("اختر المنطقة");
    if (needsCondition && !input.condition) found.condition = t("اختر حالة الغرض");
    if (whatsapp && !phoneRule.safeParse(phone).success) found.whatsapp = t("أدخل رقم واتساب كويتياً من 8 أرقام");
    setErrors(found);
    setFailure("");
    const first = Object.keys(found)[0];
    if (first) {
      (form.querySelector<HTMLElement>(`#${first}`) ?? form).scrollIntoView({ block: "center" });
      form.querySelector<HTMLElement>(`#${first}`)?.focus({ preventScroll: true });
      return null;
    }
    return input;
  }

  async function submit(event?: React.FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    const form = formRef.current;
    const input = !pending && form && check(form);
    if (!input) return;
    const phone = String(new FormData(form).get("whatsapp") ?? "");

    try {
      const stored = [...photos];
      const waiting = stored.filter((photo) => !photo.path).length;
      let done = 0;
      for (const [index, photo] of stored.entries()) {
        if (photo.path) continue;
        setProgress(t("جارٍ رفع الصورة {0} من {1}…", ++done, waiting));
        stored[index] = { ...photo, path: await uploadPhoto(userId, photo.prepared!) };
        // Kept one by one, so trying again after a dropped connection continues from here.
        setPhotos([...stored]);
      }
      setProgress(isNew ? t("جارٍ نشر الإعلان…") : t("جارٍ حفظ التعديلات…"));
      const result = await saveListing({ ...input, images: stored.map((photo) => photo.path!) }, phone);
      if (result.ok) {
        if (isNew) writeDraft(userId, null);
        showToast(isNew ? t("نُشر إعلانك.") : t("حُفظت التعديلات."));
        return returnTo(router, `/listing/${result.id}`);
      }
      setFailure(result.error);
    } catch (reason) {
      setFailure(reason instanceof ImageError ? reason.message : GENERIC_ERROR);
    }
    setProgress("");
  }

  const props = (name: string) => ({ id: name, name, "aria-invalid": name in errors || undefined, className: "input" });
  const box = "size-5 accent-brand";

  return (
    <>
    <form ref={formRef} onSubmit={submit} noValidate className="space-y-7" aria-busy={pending} onChange={(event) => track(event.currentTarget)}>
      <ListingTips slug={category?.slug} />
      <div id="images"><PhotoPicker photos={photos} onChange={changePhotos} disabled={pending} error={errors.images} /></div>
      <Field id="title" label={t("العنوان")} error={errors.title}>
        <input {...props("title")} defaultValue={initial?.title} maxLength={80} placeholder={t("مثال: آيفون 15 برو 256 جيجا")} />
      </Field>
      <div className="grid gap-7 sm:grid-cols-2">
        <Field id="categoryId" label={t("القسم")} error={errors.categoryId}>
          <select {...props("categoryId")} value={categoryId || ""} onChange={(e) => { setCategoryId(Number(e.target.value)); setSubcategoryId(0); }}>
            <option value="" disabled>{t("اختر القسم")}</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{t.label(c)}</option>)}
          </select>
        </Field>
        {subs.length > 0 && (
          <Field id="subcategoryId" label={t("القسم الفرعي")} error={errors.subcategoryId}>
            <select {...props("subcategoryId")} value={sub?.id ?? ""} onChange={(e) => setSubcategoryId(Number(e.target.value))}>
              <option value="" disabled>{t("اختر القسم الفرعي")}</option>
              {subs.map((s) => <option key={s.id} value={s.id}>{t.label(s)}</option>)}
            </select>
          </Field>
        )}
        {needsCondition && (
          <Field id="condition" label={t("الحالة")} error={errors.condition}>
            <select {...props("condition")} defaultValue={initial?.condition ?? ""}>
              <option value="" disabled>{t("اختر الحالة")}</option>
              {Object.entries(CONDITIONS).map(([key, label]) => <option key={key} value={key}>{t(label)}</option>)}
            </select>
          </Field>
        )}
      </div>
      {details.length > 0 && (
        <fieldset className="panel p-5">
          <legend className="float-start mb-1 w-full font-medium">{t("المواصفات")} <span className="text-sm font-normal text-muted">{t("(اختيارية، وتساعد المشترين في الوصول إلى إعلانك)")}</span></legend>
          <div className="clear-both grid gap-5 pt-3 sm:grid-cols-2">
            {details.map((field) => {
              const name = `f_${field.key}`;
              const unit = t.pick(field.unit_ar, field.unit_en);
              const text = t.pick(field.label_ar, field.label_en);
              const value = initial?.categoryId === categoryId ? initial.attributes[field.key] : undefined;
              return (
                <Field key={field.id} id={name} label={unit ? `${text} (${unit})` : text} error={errors[name]}>
                  {field.kind === "number"
                    ? <input {...props(name)} defaultValue={value} inputMode="numeric" maxLength={9} />
                    : (
                      <select {...props(name)} defaultValue={value ?? ""}>
                        <option value="">{t("غير محدد")}</option>
                        {field.options.map((o) => <option key={o.value} value={o.value}>{t.pick(o.ar, o.en)}</option>)}
                      </select>
                    )}
                </Field>
              );
            })}
          </div>
        </fieldset>
      )}
      <Field id="price" label={t("السعر بالدينار الكويتي")} hint={t("اكتب 0 إذا كان الغرض مجاناً.")} error={errors.price}>
        <input {...props("price")} defaultValue={initial?.price} inputMode="decimal" className="input sm:max-w-56" />
        <label className="mt-3 flex w-fit items-center gap-2.5"><input type="checkbox" name="negotiable" defaultChecked={initial?.negotiable} className={box} />{t("السعر قابل للتفاوض")}</label>
        <p className="mt-1 text-sm text-muted">{t("يتيح للمشترين زر «قدّم سومك»، ولك أن تقبل أو ترفض أو ترد بعرض.")}</p>
      </Field>
      <Field id="description" label={t("الوصف")} hint={t("اذكر مدة الاستخدام وأي عيوب وما يأتي مع الغرض.")} error={errors.description}>
        <textarea {...props("description")} defaultValue={initial?.description} rows={6} maxLength={3000} />
      </Field>
      <div className="grid gap-7 sm:grid-cols-2">
        <Field id="governorateId" label={t("المحافظة")} error={errors.governorateId}>
          <select {...props("governorateId")} value={governorateId || ""} onChange={(e) => setGovernorateId(Number(e.target.value))}>
            <option value="" disabled>{t("اختر المحافظة")}</option>
            {governorates.map((g) => <option key={g.id} value={g.id}>{t.label(g)}</option>)}
          </select>
        </Field>
        <Field id="areaId" label={t("المنطقة")} error={errors.areaId}>
          <select key={governorateId} {...props("areaId")} disabled={!governorateId}
            defaultValue={governorateId === Number(initial?.governorateId) && initial ? String(initial.areaId) : ""}>
            <option value="" disabled>{governorateId ? t("اختر المنطقة") : t("اختر المحافظة أولاً")}</option>
            {areas.filter((a) => a.governorate_id === governorateId).map((a) => <option key={a.id} value={a.id}>{t.label(a)}</option>)}
          </select>
        </Field>
      </div>
      <div className="panel p-5">
        <label className="flex items-start gap-3">
          <input type="checkbox" checked={whatsapp} onChange={(e) => setWhatsapp(e.target.checked)} className={`${box} mt-1 shrink-0`} />
          <span><span className="font-medium">{t("أوافق على التواصل عبر واتساب")}</span>
            <span className="block text-sm text-muted">{t("يظهر رقمك للمستخدمين المسجلين الذين يضغطون زر واتساب في هذا الإعلان. محادثة الموقع متاحة دائماً.")}</span></span>
        </label>
        {whatsapp && (
          <div className="mt-4"><Field id="whatsapp" label={t("رقم واتساب")} error={errors.whatsapp}>
            <input {...props("whatsapp")} type="tel" defaultValue={whatsappPhone} placeholder="5XXX XXXX" dir="ltr" className="input rtl:text-end sm:max-w-56" />
          </Field></div>
        )}
      </div>
      <ListingChecklist photos={photos.length} {...written} asked={details.length} />
      {failure && <Notice tone="error">{failure}</Notice>}
      {Object.keys(errors).length > 0 && <Notice tone="error">{t("أكمل الحقول المحددة ثم حاول مرة أخرى.")}</Notice>}
      <div className="flex flex-wrap items-center gap-3">
        <button disabled={pending} className="btn btn-primary max-sm:w-full sm:px-10">{progress || (isNew ? t("نشر الإعلان") : t("حفظ التعديلات"))}</button>
        <button type="button" disabled={pending} onClick={() => { if (formRef.current) setPreview(check(formRef.current)); }} className="btn btn-outline max-sm:w-full"><Eye className="size-5" aria-hidden="true" />{t("معاينة")}</button>
        {isNew && draftSaved && <p role="status" className="text-sm text-muted">{t("المسودة محفوظة على هذا الجهاز.")}</p>}
      </div>
    </form>
    {preview && category && (
      <ListingPreview input={preview} photos={photos} category={category} sub={sub} fields={fields} area={areas.find((a) => a.id === Number(preview.areaId))}
        governorate={governorates.find((g) => g.id === governorateId)} submit={isNew ? t("نشر الإعلان") : t("حفظ التعديلات")}
        onClose={() => setPreview(null)} onSubmit={() => { setPreview(null); void submit(); }} />
    )}
    </>
  );
}
