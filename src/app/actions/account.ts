"use server";

import { revalidatePath } from "next/cache";
import { getViewer } from "@/lib/auth";
import { describeError } from "@/lib/errors";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/lib/types";
import { firstIssue, phone, profileSchema } from "@/lib/validation";

const SIGNED_OUT: ActionResult = { ok: false, error: "انتهت الجلسة. سجّل الدخول مرة أخرى." };

export async function updateProfile(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  const viewer = await getViewer();
  if (!viewer) return SIGNED_OUT;
  const parsed = profileSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };
  const supabase = await createClient();
  const { data, error } = await supabase.from("profiles").update(parsed.data).eq("id", viewer.id).select("id");
  if (error?.code === "23505") return { ok: false, error: "اسم المستخدم محجوز. اختر اسماً آخر." };
  if (error) return { ok: false, error: describeError(error) };
  if (!data.length) return { ok: false, error: "لا يمكن تعديل هذا الحساب." };
  revalidatePath("/", "layout");
  return { ok: true, message: "حُفظت بيانات الملف." };
}

/** The browser uploads the file first; this links it and removes the previous one. */
export async function setAvatar(path: string | null): Promise<ActionResult> {
  const viewer = await getViewer();
  if (!viewer) return SIGNED_OUT;
  const supabase = await createClient();
  const { data, error } = await supabase.from("profiles").update({ avatar_path: path }).eq("id", viewer.id).select("id");
  if (error) return { ok: false, error: describeError(error) };
  if (!data.length) return { ok: false, error: "لا يمكن تعديل هذا الحساب." };
  if (viewer.avatarPath && viewer.avatarPath !== path) await supabase.storage.from("avatars").remove([viewer.avatarPath]);
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function updateContact(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  const viewer = await getViewer();
  if (!viewer) return SIGNED_OUT;
  const share = form.get("share") === "on";
  const raw = String(form.get("phone") ?? "").trim();
  let number: string | null = null;
  if (raw || share) {
    const parsed = phone.safeParse(raw);
    if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };
    number = parsed.data;
  }
  const supabase = await createClient();
  const { error } = await supabase.from("profile_contacts")
    .update({ whatsapp_phone: number, share_whatsapp: share }).eq("user_id", viewer.id);
  if (error) return { ok: false, error: describeError(error) };
  revalidatePath("/dashboard/settings");
  return { ok: true, message: "حُفظت إعدادات واتساب." };
}

export async function deleteAccount(): Promise<ActionResult> {
  const viewer = await getViewer();
  if (!viewer) return SIGNED_OUT;
  if (viewer.isBanned) return { ok: false, error: "لا يمكن حذف حساب موقوف." };
  const supabase = await createClient();
  // Listings go first because a photo in use cannot be deleted, then files, then the account:
  // once it is gone nobody is allowed to delete them.
  const listings = await supabase.from("listings").delete().eq("seller_id", viewer.id);
  if (listings.error) return { ok: false, error: describeError(listings.error) };
  for (const bucket of ["listing-images", "avatars"]) {
    for (;;) {
      const { data: files, error } = await supabase.storage.from(bucket).list(viewer.id, { limit: 100 });
      if (error) return { ok: false, error: describeError(error) };
      if (!files.length) break;
      const { data: removed, error: failed } = await supabase.storage.from(bucket).remove(files.map((file) => `${viewer.id}/${file.name}`));
      if (failed || !removed.length) return { ok: false, error: describeError(failed ?? { message: "Files were not removed" }) };
    }
  }
  const { error } = await supabase.rpc("delete_my_account");
  if (error) return { ok: false, error: describeError(error) };
  await supabase.auth.signOut({ scope: "local" });
  return { ok: true };
}
