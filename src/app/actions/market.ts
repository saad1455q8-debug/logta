"use server";

import { revalidatePath } from "next/cache";
import { getViewer } from "@/lib/auth";
import { describeFilters } from "@/lib/attributes";
import { describeError } from "@/lib/errors";
import { getT } from "@/lib/i18n/server";
import { getCategories, getDetails, getLocations, searchArgs } from "@/lib/queries";
import { parseFilters, searchHref } from "@/lib/search";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/lib/types";
import { amount, firstIssue, reviewSchema } from "@/lib/validation";

// Offers, deals, reviews, follows and saved searches. The database decides what is allowed; these only pass it on.

const SIGNED_OUT: ActionResult = { ok: false, error: "سجّل الدخول أولاً." };

function finish(error: { message: string; code?: string } | null, message?: string): ActionResult {
  if (error) return { ok: false, error: describeError(error) };
  revalidatePath("/", "layout");
  return { ok: true, message };
}

export async function makeOffer(listingId: string, value: string): Promise<ActionResult> {
  if (!(await getViewer())) return SIGNED_OUT;
  const parsed = amount.safeParse(value);
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };
  const supabase = await createClient();
  return finish((await supabase.rpc("make_offer", { p_listing: listingId, p_amount: parsed.data })).error, "وصل سومك إلى البائع. نخبرك هنا عندما يرد.");
}

const ANSWERED = {
  accept: "اتفقتما! رتّبا الاستلام من المحادثة.",
  reject: "رفضت العرض.",
  counter: "أرسلنا عرضك.",
  withdraw: "سحبت سومك.",
};

export async function answerOffer(offerId: string, answer: keyof typeof ANSWERED, value?: string): Promise<ActionResult> {
  if (!(await getViewer())) return SIGNED_OUT;
  const parsed = answer === "counter" ? amount.safeParse(value) : null;
  if (parsed && !parsed.success) return { ok: false, error: firstIssue(parsed.error) };
  const supabase = await createClient();
  return finish((await supabase.rpc("answer_offer", { p_offer: offerId, p_answer: answer, p_amount: parsed?.data })).error, ANSWERED[answer]);
}

export async function confirmDeal(dealId: string): Promise<ActionResult> {
  if (!(await getViewer())) return SIGNED_OUT;
  const supabase = await createClient();
  return finish((await supabase.rpc("confirm_deal", { p_deal: dealId })).error, "سجّلنا تأكيدك.");
}

export async function sellToBuyer(conversationId: string): Promise<ActionResult> {
  if (!(await getViewer())) return SIGNED_OUT;
  const supabase = await createClient();
  return finish((await supabase.rpc("sell_to_buyer", { p_conversation: conversationId })).error, "سجّلنا البيع، وطلبنا من المشتري تأكيد الاستلام.");
}

export async function cancelDeal(dealId: string): Promise<ActionResult> {
  if (!(await getViewer())) return SIGNED_OUT;
  const supabase = await createClient();
  return finish((await supabase.rpc("cancel_deal", { p_deal: dealId })).error, "أُلغي الاتفاق.");
}

export async function addReview(dealId: string, _: ActionResult | null, form: FormData): Promise<ActionResult> {
  if (!(await getViewer())) return SIGNED_OUT;
  const parsed = reviewSchema.safeParse({ rating: form.get("rating") ?? undefined, comment: form.get("comment") ?? "" });
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };
  const supabase = await createClient();
  return finish((await supabase.rpc("add_review", { p_deal: dealId, p_rating: parsed.data.rating, p_comment: parsed.data.comment })).error, "شكراً، نُشر تقييمك.");
}

export async function setFollow(sellerId: string, follow: boolean): Promise<ActionResult> {
  const viewer = await getViewer();
  if (!viewer) return SIGNED_OUT;
  const supabase = await createClient();
  const { error } = follow
    ? await supabase.from("follows").insert({ seller_id: sellerId })
    : await supabase.from("follows").delete().eq("follower_id", viewer.id).eq("seller_id", sellerId);
  return finish(error?.code === "23505" ? null : error);
}

/** Saves the search a page address stands for, under a name made from its filters. */
export async function saveSearch(query: string): Promise<ActionResult> {
  if (!(await getViewer())) return SIGNED_OUT;
  const filters = { ...parseFilters(Object.fromEntries(new URLSearchParams(query.slice(0, 1000)))), page: 1, sort: "best" as const };
  const href = searchHref(filters);
  if (href === "/search") return { ok: false, error: "اكتب كلمة أو اختر فلتراً أولاً." };
  const [t, args, categories, details, locations] = await Promise.all([getT(), searchArgs(filters), getCategories(), getDetails(), getLocations()]);
  const find = <R extends { id: number; name_ar: string; name_en: string }>(rows: R[], id?: number) => { const row = rows.find((r) => r.id === id); return row && t.label(row); };
  const { min, max } = filters;
  const name = [
    filters.q, find(details.subcategories, args.p_subcategory) ?? find(categories, args.p_category),
    ...describeFilters(t, details.fields.filter((f) => f.category_id === args.p_category), args.p_attributes ?? {}),
    find(locations.areas, args.p_area) ?? find(locations.governorates, args.p_governorate),
    min !== null && t("من {0}", t.price(min)), max !== null && t("حتى {0}", t.price(max)),
  ].filter(Boolean).join(t("، ")).slice(0, 80) || t("بحث محفوظ");
  const supabase = await createClient();
  const { error } = await supabase.from("saved_searches").insert({ name, query: href.slice("/search?".length), filters: args });
  if (error?.code === "23505") return { ok: true, message: "هذا البحث محفوظ من قبل." };
  return finish(error, "حُفظ البحث. نخبرك في الإشعارات عند توفر نتائج جديدة.");
}

export async function deleteSearch(id: string): Promise<ActionResult> {
  const viewer = await getViewer();
  if (!viewer) return SIGNED_OUT;
  const supabase = await createClient();
  return finish((await supabase.from("saved_searches").delete().eq("user_id", viewer.id).eq("id", id)).error, "حُذف البحث المحفوظ.");
}
