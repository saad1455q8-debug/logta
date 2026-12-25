import "server-only";
import { cache } from "react";
import { getViewer } from "./auth";
import { PAGE_SIZE, type SearchFilters } from "./search";
import { publicClient } from "./supabase/public";
import { createClient } from "./supabase/server";
import type { ListingCard } from "./types";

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

export type Badges = { messages: number; notifications: number };

/** Unread counts. The database also writes any due expiry notices at this point. */
export const getBadges = cache(async (): Promise<Badges> => {
  if (!(await getViewer())) return { messages: 0, notifications: 0 };
  const supabase = await createClient();
  return ((await supabase.rpc("my_badges")).data as Badges | null) ?? { messages: 0, notifications: 0 };
});

export async function searchListings(filters: SearchFilters, categoryId: number | null) {
  const supabase = await createClient();
  return unwrap(await supabase.rpc("search_page", {
    p_query: filters.q || undefined,
    p_category: categoryId ?? undefined,
    p_governorate: filters.governorate ?? undefined,
    p_area: filters.area ?? undefined,
    p_min: filters.min ?? undefined,
    p_max: filters.max ?? undefined,
    p_condition: filters.condition ?? undefined,
    p_sort: filters.sort,
    p_limit: PAGE_SIZE,
    p_offset: (filters.page - 1) * PAGE_SIZE,
  })) as unknown as { total: number; listings: ListingCard[] };
}

/** Live listings as any visitor sees them. Kept for a minute, which spares the database on busy pages. */
export async function getLatest(limit: number, options: { category?: number; seller?: string; exclude?: string; featured?: boolean } = {}) {
  let query = publicClient(60).from("listing_cards").select().in("state", ["active", "expiring"]).eq("is_hidden", false);
  if (options.category) query = query.eq("category_id", options.category);
  if (options.seller) query = query.eq("seller_id", options.seller);
  if (options.exclude) query = query.neq("id", options.exclude);
  if (options.featured) query = query.eq("is_featured", true);
  const listings = unwrap(await query.order("created_at", { ascending: false }).limit(limit)) as ListingCard[];
  // A kept answer can outlive a listing in it.
  return listings.filter((listing) => Date.parse(listing.expires_at) > Date.now());
}

export const getFavoriteIds = cache(async () => {
  if (!(await getViewer())) return new Set<string>();
  const supabase = await createClient();
  return new Set(unwrap(await supabase.from("favorites").select("listing_id")).map((row) => row.listing_id));
});
