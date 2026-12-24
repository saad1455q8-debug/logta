import "server-only";
import { cache } from "react";
import { getViewer } from "./auth";
import { PAGE_SIZE, type SearchFilters } from "./search";
import { createClient } from "./supabase/server";
import type { ListingCard } from "./types";

/** Unwraps a query result; a failed read goes to the error page instead of looking like "no results". */
export function unwrap<T>(result: { data: T; error: { message: string } | null }): NonNullable<T> {
  if (result.error || result.data === null || result.data === undefined) {
    throw new Error(result.error?.message ?? "Query returned nothing");
  }
  return result.data;
}

export const getCategories = cache(async () => {
  const supabase = await createClient();
  return unwrap(await supabase.from("categories").select().eq("is_active", true).order("sort_order"));
});

export const getLocations = cache(async () => {
  const supabase = await createClient();
  const [governorates, areas] = await Promise.all([
    supabase.from("governorates").select().eq("is_active", true).order("sort_order"),
    supabase.from("areas").select().eq("is_active", true).order("name_ar"),
  ]);
  return { governorates: unwrap(governorates), areas: unwrap(areas) };
});

export const getSettings = cache(async () => {
  const supabase = await createClient();
  return unwrap(await supabase.from("site_settings").select("announcement, hero_title, hero_subtitle").single());
});

export const getUnreadCount = cache(async () => {
  if (!(await getViewer())) return 0;
  const supabase = await createClient();
  return (await supabase.rpc("unread_conversations")).data ?? 0;
});

export async function searchListings(filters: SearchFilters, categoryId: number | null) {
  const supabase = await createClient();
  const from = (filters.page - 1) * PAGE_SIZE;
  let query = supabase
    .rpc(
      "search_listings",
      {
        p_query: filters.q || undefined,
        p_category: categoryId ?? undefined,
        p_governorate: filters.governorate ?? undefined,
        p_area: filters.area ?? undefined,
        p_min: filters.min ?? undefined,
        p_max: filters.max ?? undefined,
        p_condition: filters.condition ?? undefined,
      },
      { count: "exact" },
    )
    .select();
  if (filters.sort === "newest") query = query.order("is_featured", { ascending: false });
  else query = query.order("price", { ascending: filters.sort === "price_asc" });
  const result = await query.order("created_at", { ascending: false }).order("id").range(from, from + PAGE_SIZE - 1);
  // PostgREST answers 416 when the page is past the end; that is an empty page, not a failure.
  if (result.error?.code === "PGRST103") return { listings: [], total: 0 };
  return { listings: unwrap(result) as ListingCard[], total: result.count ?? 0 };
}

export async function getLatest(limit: number, options: { category?: number; seller?: string; exclude?: string; featured?: boolean } = {}) {
  const supabase = await createClient();
  let query = supabase.from("listing_cards").select().eq("status", "active").eq("is_hidden", false);
  if (options.category) query = query.eq("category_id", options.category);
  if (options.seller) query = query.eq("seller_id", options.seller);
  if (options.exclude) query = query.neq("id", options.exclude);
  if (options.featured) query = query.eq("is_featured", true);
  return unwrap(await query.order("created_at", { ascending: false }).limit(limit)) as ListingCard[];
}

export const getFavoriteIds = cache(async () => {
  if (!(await getViewer())) return new Set<string>();
  const supabase = await createClient();
  return new Set(unwrap(await supabase.from("favorites").select("listing_id")).map((row) => row.listing_id));
});
