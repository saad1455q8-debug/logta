"use server";

import { revalidatePath } from "next/cache";
import { redirectTo } from "@/lib/i18n/server";
import { getViewer } from "@/lib/auth";
import { describeError } from "@/lib/errors";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/lib/types";
import { firstIssue, messageBody, reportSchema } from "@/lib/validation";

const SIGNED_OUT: ActionResult = { ok: false, error: "سجّل الدخول أولاً." };

export async function setFavorite(listingId: string, saved: boolean): Promise<ActionResult> {
  const viewer = await getViewer();
  if (!viewer) return SIGNED_OUT;
  const supabase = await createClient();
  const { error } = saved
    ? await supabase.from("favorites").insert({ listing_id: listingId })
    : await supabase.from("favorites").delete().eq("user_id", viewer.id).eq("listing_id", listingId);
  // 23505: already saved in another tab, which is what the user wanted.
  if (error && error.code !== "23505") return { ok: false, error: describeError(error) };
  revalidatePath("/dashboard/favorites");
  return { ok: true };
}

export async function startConversation(listingId: string, _: ActionResult | null, form: FormData): Promise<ActionResult> {
  if (!(await getViewer())) return SIGNED_OUT;
  const body = messageBody.safeParse(form.get("body"));
  if (!body.success) return { ok: false, error: firstIssue(body.error) };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("start_conversation", { p_listing: listingId, p_body: body.data });
  if (error) return { ok: false, error: describeError(error) };
  return redirectTo(`/dashboard/messages/${data}`);
}

export async function setBlocked(userId: string, blocked: boolean): Promise<ActionResult> {
  const viewer = await getViewer();
  if (!viewer) return SIGNED_OUT;
  const supabase = await createClient();
  const { error } = blocked
    ? await supabase.from("blocks").insert({ blocked_id: userId })
    : await supabase.from("blocks").delete().eq("blocker_id", viewer.id).eq("blocked_id", userId);
  if (error && error.code !== "23505") return { ok: false, error: describeError(error) };
  revalidatePath("/dashboard/messages", "layout");
  return { ok: true };
}

export async function sendReport(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  if (!(await getViewer())) return SIGNED_OUT;
  const parsed = reportSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };
  const { target, id, reason, details } = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.from("reports").insert({
    ...(target === "listing" ? { listing_id: id } : target === "review" ? { review_id: Number(id) } : { reported_user_id: id }), reason, details,
  });
  if (error?.code === "23505") return { ok: false, error: "أرسلت بلاغاً من قبل، وهو قيد المراجعة." };
  if (error) return { ok: false, error: describeError(error) };
  return { ok: true, message: "وصلنا بلاغك وسنراجعه. شكراً لك." };
}
