"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { describeError } from "@/lib/errors";
import { thumbPath } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/lib/types";
import { firstIssue } from "@/lib/validation";

// Every action checks the role here, and the database checks it again.

function finish(error: { message: string; code?: string } | null, message?: string): ActionResult {
  if (error) return { ok: false, error: describeError(error) };
  revalidatePath("/", "layout");
  return { ok: true, message };
}

export async function banUser(userId: string, banned: boolean, reason: string): Promise<ActionResult> {
  await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_set_ban", { p_user: userId, p_banned: banned, p_reason: reason });
  return finish(error);
}

export async function setListingRemoved(listingId: string, removed: boolean, reason: string): Promise<ActionResult> {
  await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_set_listing_removed", { p_listing: listingId, p_removed: removed, p_reason: reason });
  return finish(error);
}

export async function deleteListingAsAdmin(listingId: string): Promise<ActionResult> {
  await requireAdmin();
  const supabase = await createClient();
  const { data: images } = await supabase.from("listing_images").select("path").eq("listing_id", listingId);
  const { error } = await supabase.rpc("admin_delete_listing", { p_listing: listingId });
  if (!error && images?.length) {
    await supabase.storage.from("listing-images").remove(images.flatMap(({ path }) => [path, thumbPath(path)]));
  }
  return finish(error);
}

export async function featureListing(listingId: string, days: number): Promise<ActionResult> {
  await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_set_featured", { p_listing: listingId, p_days: days });
  return finish(error);
}

export async function closeReport(reportId: number, status: "resolved" | "dismissed", note: string): Promise<ActionResult> {
  await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_close_report", { p_report: reportId, p_status: status, p_note: note });
  return finish(error);
}

const name = z.string().trim().min(2, "اكتب اسماً من حرفين على الأقل").max(60, "الاسم أطول من 60 حرفاً");
const checkbox = z.literal("on").optional().transform(Boolean);
const optionalId = z.coerce.number().int().positive().optional();

const categorySchema = z.object({
  id: optionalId,
  name_ar: name,
  slug: z.string().trim().regex(/^[a-z0-9-]{2,40}$/, "الرابط بأحرف إنجليزية صغيرة وأرقام و - فقط"),
  icon: z.string().max(30),
  sort_order: z.coerce.number().int().min(0).max(999),
  requires_condition: checkbox,
  is_active: checkbox,
});

export async function saveCategory(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  await requireAdmin();
  const parsed = categorySchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };
  const { id, ...values } = parsed.data;
  const supabase = await createClient();
  const { error } = id
    ? await supabase.from("categories").update(values).eq("id", id)
    : await supabase.from("categories").insert(values);
  return finish(error, "حُفظ القسم.");
}

export async function deleteCategory(id: number): Promise<ActionResult> {
  await requireAdmin();
  const supabase = await createClient();
  return finish((await supabase.from("categories").delete().eq("id", id)).error);
}

const governorateSchema = z.object({ id: optionalId, name_ar: name, is_active: checkbox });

export async function saveGovernorate(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  await requireAdmin();
  const parsed = governorateSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };
  const { id, ...values } = parsed.data;
  const supabase = await createClient();
  const { error } = id
    ? await supabase.from("governorates").update(values).eq("id", id)
    : await supabase.from("governorates").insert({ ...values, sort_order: 99 });
  return finish(error, "حُفظت المحافظة.");
}

const areaSchema = z.object({ id: optionalId, governorate_id: z.coerce.number().int().positive(), name_ar: name, is_active: checkbox });

export async function saveArea(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  await requireAdmin();
  const parsed = areaSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };
  const { id, ...values } = parsed.data;
  const supabase = await createClient();
  const { error } = id
    ? await supabase.from("areas").update(values).eq("id", id)
    : await supabase.from("areas").insert(values);
  return finish(error, "حُفظت المنطقة.");
}

export async function deleteArea(id: number): Promise<ActionResult> {
  await requireAdmin();
  const supabase = await createClient();
  return finish((await supabase.from("areas").delete().eq("id", id)).error);
}

const settingsSchema = z.object({
  announcement: z.string().trim().max(200, "الشريط أطول من 200 حرف"),
  hero_title: z.string().trim().min(2, "اكتب عنوان الصفحة الرئيسية").max(100, "العنوان أطول من 100 حرف"),
  hero_subtitle: z.string().trim().max(200, "النص أطول من 200 حرف"),
});

export async function saveSettings(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  await requireAdmin();
  const parsed = settingsSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };
  const supabase = await createClient();
  return finish((await supabase.from("site_settings").update(parsed.data).eq("id", true)).error, "حُفظت النصوص.");
}

const days = (min: number, max: number) => z.coerce.number({ error: "اكتب رقماً صحيحاً" }).int("اكتب رقماً صحيحاً").min(min, `أقل قيمة ${min}`).max(max, `أعلى قيمة ${max}`);
const limitsSchema = z.object({ listing_days: days(2, 365), renew_days: days(2, 365), notice_days: days(1, 30), user_storage_mb: days(5, 500) })
  .refine((v) => v.notice_days < Math.min(v.listing_days, v.renew_days), "مدة التنبيه يجب أن تكون أقصر من مدة الإعلان ومدة التجديد");

export async function saveLimits(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  await requireAdmin();
  const parsed = limitsSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };
  const supabase = await createClient();
  return finish((await supabase.from("site_settings").update(parsed.data).eq("id", true)).error, "حُفظت المدد.");
}

export async function sendNotice(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  await requireAdmin();
  const body = z.string().trim().min(3).max(300).safeParse(form.get("body"));
  if (!body.success) return { ok: false, error: "اكتب نصاً من 3 إلى 300 حرف" };
  const username = String(form.get("username") ?? "").trim().replace(/^@/, "");
  const supabase = await createClient();
  let user: string | undefined;
  if (username) {
    const { data } = await supabase.from("profiles").select("id").eq("username", username).maybeSingle();
    if (!data) return { ok: false, error: "لا يوجد مستخدم بهذا الاسم" };
    user = data.id;
  }
  const { data: count, error } = await supabase.rpc("admin_send_notice", { p_body: body.data, p_user: user });
  return finish(error, user ? "أُرسل الإشعار." : `أُرسل الإشعار إلى ${count} مستخدم.`);
}

/** Deletes photos no listing or profile uses, a few hundred at a time. */
export async function cleanUnusedFiles(): Promise<ActionResult> {
  await requireAdmin();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_unused_files", {});
  if (error) return finish(error);
  let removed = 0;
  for (const bucket of ["listing-images", "avatars"]) {
    const names = data.filter((file) => file.bucket === bucket).map((file) => file.name);
    if (!names.length) continue;
    const result = await supabase.storage.from(bucket).remove(names);
    if (result.error) return { ok: false, error: describeError(result.error) };
    removed += result.data.length;
  }
  return finish(null, removed ? `حُذفت الملفات غير المستخدمة، وعددها ${removed}.` : "لا توجد ملفات غير مستخدمة.");
}

const pageSchema = z.object({
  slug: z.string(),
  title: z.string().trim().min(2, "اكتب عنوان الصفحة").max(100, "العنوان أطول من 100 حرف"),
  body: z.string().trim().min(1, "اكتب محتوى الصفحة").max(20_000, "المحتوى أطول من 20000 حرف").transform((text) => text.replace(/\r\n/g, "\n")),
});

export async function savePage(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  await requireAdmin();
  const parsed = pageSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };
  const { slug, ...values } = parsed.data;
  const supabase = await createClient();
  return finish((await supabase.from("site_pages").update({ ...values, updated_at: new Date().toISOString() }).eq("slug", slug)).error, "حُفظت الصفحة.");
}

export async function addBannedTerm(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  await requireAdmin();
  const parsed = name.safeParse(form.get("term"));
  if (!parsed.success) return { ok: false, error: "اكتب عبارة من حرفين إلى 60 حرفاً" };
  const supabase = await createClient();
  return finish((await supabase.from("banned_terms").insert({ term: parsed.data })).error, "أُضيفت العبارة.");
}

export async function deleteBannedTerm(id: number): Promise<ActionResult> {
  await requireAdmin();
  const supabase = await createClient();
  return finish((await supabase.from("banned_terms").delete().eq("id", id)).error);
}
