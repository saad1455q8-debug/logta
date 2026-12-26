import "server-only";
import { cache } from "react";
import { getViewer } from "./auth";
import { fieldsFor } from "./attributes";
import { PAGE_SIZE, type SearchFilters } from "./search";
import { publicClient } from "./supabase/public";
import { createClient } from "./supabase/server";
import type { CategoryField, ListingCard } from "./types";

/** Unwraps a query result; a failed read goes to the error page instead of looking like "no results". */
export function unwrap<T>(result: { data: T; error: { message: string } | null }): NonNullable<T> {
  if (result.error || result.data === null || result.data === undefined) {
    throw new Error(result.error?.message ?? "Query returned nothing");
  }
  return result.data;
}

const HOUR = 3600;

export const getCategories = cache(async () =>
  unwrap(await publicClient(HOUR).from("categories").select().eq("is_active", true).order("sort_order")));

/** Subcategories and the details each category asks for. */
export const getDetails = cache(async () => {
  const supabase = publicClient(HOUR);
  const [subcategories, fields] = await Promise.all([
    supabase.from("subcategories").select().eq("is_active", true).order("sort_order"),
    supabase.from("category_fields").select().order("sort_order"),
  ]);
  return { subcategories: unwrap(subcategories), fields: unwrap(fields) as unknown as CategoryField[] };
});

export const getLocations = cache(async () => {
  const supabase = publicClient(HOUR);
  const [governorates, areas] = await Promise.all([
    supabase.from("governorates").select().eq("is_active", true).order("sort_order"),
    supabase.from("areas").select().eq("is_active", true).order("name_ar"),
  ]);
  return { governorates: unwrap(governorates), areas: unwrap(areas) };
});

export const getSettings = cache(async () =>
  unwrap(await publicClient(HOUR).from("site_settings").select().single()));

export type Badges = { messages: number; notifications: number; offers: number };
const NO_BADGES: Badges = { messages: 0, notifications: 0, offers: 0 };

/** What waits for the person. The database also writes any due notices at this point: expiry, saved searches, prices, sellers followed. */
export const getBadges = cache(async (): Promise<Badges> => {
  if (!(await getViewer())) return NO_BADGES;
  const supabase = await createClient();
  return ((await supabase.rpc("my_status")).data as Badges | null) ?? NO_BADGES;
});

/** The filters as the database takes them. Category, subcategory and details that do not exist are left out. */
export async function searchArgs(filters: SearchFilters) {
  const [categories, { subcategories, fields }] = await Promise.all([getCategories(), getDetails()]);
  const category = categories.find((c) => c.slug === filters.category);
  const sub = category && subcategories.find((s) => s.category_id === category.id && s.slug === filters.sub);
  const known = category ? fieldsFor(fields, category.id, sub?.slug) : [];
  const wanted = Object.fromEntries(Object.entries(filters.fields).filter(([key, value]) =>
    known.some((field) => field.key === key && (field.kind === "number") === (typeof value === "object"))));
  return {
    p_query: filters.q || undefined,
    p_category: category?.id,
    p_subcategory: sub?.id,
    p_attributes: Object.keys(wanted).length ? wanted : undefined,
    p_governorate: filters.governorate ?? undefined,
    p_area: filters.area ?? undefined,
    p_min: filters.min ?? undefined,
    p_max: filters.max ?? undefined,
    p_condition: filters.condition ?? undefined,
  };
}

export async function searchListings(filters: SearchFilters) {
  const supabase = await createClient();
  return unwrap(await supabase.rpc("search_page", {
    ...(await searchArgs(filters)),
    p_sort: filters.sort,
    p_limit: PAGE_SIZE,
    p_offset: (filters.page - 1) * PAGE_SIZE,
  })) as unknown as { total: number; listings: ListingCard[] };
}

/** Live listings as any visitor sees them. Kept for a minute, which spares the database on busy pages. */
export async function getLatest(limit: number, options: { category?: number; seller?: string; exclude?: string; featured?: boolean; since?: string } = {}) {
  let query = publicClient(60).from("listing_cards").select().in("state", ["active", "expiring"]).eq("is_hidden", false);
  if (options.category) query = query.eq("category_id", options.category);
  if (options.seller) query = query.eq("seller_id", options.seller);
  if (options.exclude) query = query.neq("id", options.exclude);
  if (options.featured) query = query.eq("is_featured", true);
  if (options.since) query = query.gte("created_at", options.since);
  const listings = unwrap(await query.order("created_at", { ascending: false }).limit(limit)) as ListingCard[];
  // A kept answer can outlive a listing in it.
  return listings.filter((listing) => Date.parse(listing.expires_at) > Date.now());
}

/**
 * «لقطات اليوم»: real listings first published in the last 24 hours, newest first, and at most two from one
 * seller so that nobody fills the section. Renewing or republishing a listing does not bring it back here.
 */
export async function getToday(limit: number) {
  // Rounded to five minutes so that visitors share one stored answer.
  const since = new Date(Math.floor((Date.now() - 86_400_000) / 300_000) * 300_000).toISOString();
  const perSeller = new Map<string, number>();
  return (await getLatest(100, { since })).filter(({ seller_id, created_at }) => {
    if (Date.now() - Date.parse(created_at) > 86_400_000) return false;
    const count = (perSeller.get(seller_id) ?? 0) + 1;
    perSeller.set(seller_id, count);
    return count <= 2;
  }).slice(0, limit);
}

export const getFavoriteIds = cache(async () => {
  if (!(await getViewer())) return new Set<string>();
  const supabase = await createClient();
  return new Set(unwrap(await supabase.from("favorites").select("listing_id")).map((row) => row.listing_id));
});
