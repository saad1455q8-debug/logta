"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { getT } from "@/lib/i18n/server";
import { getViewer } from "@/lib/auth";
import { describeError } from "@/lib/errors";
import { thumbPath } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/lib/types";
import { firstIssue, listingSchema, phone, type ListingInput } from "@/lib/validation";

const SIGNED_OUT = { ok: false, error: "انتهت الجلسة. سجّل الدخول مرة أخرى." } as const;

type Client = Awaited<ReturnType<typeof createClient>>;

async function imagePaths(supabase: Client, listingId: string) {
  const { data } = await supabase.from("listing_images").select("path").eq("listing_id", listingId);
  return (data ?? []).map((row) => row.path);
}

/** Leftover files only cost space, so a failure here must not undo the user's change. */
async function removeFiles(supabase: Client, paths: string[]) {
  if (!paths.length) return;
  const { error } = await supabase.storage.from("listing-images").remove(paths.flatMap((path) => [path, thumbPath(path)]));
  if (error) console.error("Could not remove listing images", error.message);
}

/** Photos left behind by uploads that never became a listing. The database decides which those are. */
function removeLeftovers(supabase: Client) {
  after(async () => {
    const { data: files } = await supabase.rpc("my_unused_files");
    for (const bucket of ["listing-images", "avatars"]) {
      const names = (files ?? []).filter((file) => file.bucket === bucket).map((file) => file.name);
      if (names.length) await supabase.storage.from(bucket).remove(names);
    }
  });
}

export async function saveListing(input: ListingInput, whatsappPhone: string): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const viewer = await getViewer();
  if (!viewer) return SIGNED_OUT;
  const parsed = listingSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };
  const listing = parsed.data;
  const supabase = await createClient();

  if (listing.allowWhatsapp) {
    const number = phone.safeParse(whatsappPhone);
    if (!number.success) return { ok: false, error: firstIssue(number.error) };
    const { error } = await supabase.from("profile_contacts")
      .update({ whatsapp_phone: number.data, share_whatsapp: true }).eq("user_id", viewer.id);
    if (error) return { ok: false, error: describeError(error) };
  }

  const before = listing.id ? await imagePaths(supabase, listing.id) : [];
  const { data: id, error } = await supabase.rpc("save_listing", {
    // The generated types do not know that these two arguments accept null.
    p_id: listing.id as string,
    p_condition: listing.condition as NonNullable<typeof listing.condition>,
    p_category: listing.categoryId,
    p_title: listing.title,
    p_description: listing.description,
    p_price: listing.price,
    p_negotiable: listing.negotiable,
    p_governorate: listing.governorateId,
    p_area: listing.areaId,
    p_whatsapp: listing.allowWhatsapp,
    p_images: listing.images,
    p_subcategory: listing.subcategoryId ?? undefined,
    p_attributes: listing.attributes,
  });
  if (error) return { ok: false, error: describeError(error) };
  await removeFiles(supabase, before.filter((path) => !listing.images.includes(path)));
  removeLeftovers(supabase);
  revalidatePath("/", "layout");
  return { ok: true, id };
}

export async function setListingStatus(id: string, status: "active" | "paused" | "sold"): Promise<ActionResult> {
  if (!["active", "paused", "sold"].includes(status)) return { ok: false, error: "حالة غير صالحة." };
  const supabase = await createClient();
  const { data, error } = await supabase.from("listings").update({ status }).eq("id", id).select("id");
  if (error) return { ok: false, error: describeError(error) };
  if (!data.length) return { ok: false, error: "لا يمكن تعديل هذا الإعلان." };
  revalidatePath("/", "layout");
  return { ok: true, message: { active: "الإعلان ظاهر للناس الآن.", paused: "أُوقف الإعلان ولم يعد يظهر للناس.", sold: "مبروك البيع! لم يعد الإعلان يظهر للناس." }[status] };
}

export async function renewListing(id: string): Promise<ActionResult> {
  const t = await getT();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("renew_listing", { p_listing: id });
  if (error) return { ok: false, error: describeError(error) };
  revalidatePath("/", "layout");
  return { ok: true, message: t("تم تجديد إعلانك حتى {0}.", t.date(data)) };
}

export async function deleteListing(id: string): Promise<ActionResult> {
  const supabase = await createClient();
  const paths = await imagePaths(supabase, id);
  const { data, error } = await supabase.from("listings").delete().eq("id", id).select("id");
  if (error) return { ok: false, error: describeError(error) };
  if (!data.length) return { ok: false, error: "لا يمكن حذف هذا الإعلان." };
  await removeFiles(supabase, paths);
  revalidatePath("/", "layout");
  return { ok: true, message: "حُذف الإعلان." };
}
