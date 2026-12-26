import "server-only";
import { cache } from "react";
import { unwrap } from "./queries";
import type { SearchFilters } from "./search";
import { matchesSearch } from "./search-words";
import { publicClient } from "./supabase/public";

export type DemoSpec = Record<"ar" | "en", [name: string, value: string]>;

/** Demonstration listings the administration has left visible. They never enter counts, the sitemap or search engines. */
export const getDemos = cache(async () =>
  unwrap(await publicClient(3600).from("demo_listings")
    .select(`key, price, condition, photos, specs, title_ar, title_en, description_ar, description_en,
      category:categories!inner(id, slug, name_ar, name_en), area:areas(id, name_ar, name_en, governorate:governorates(id, name_ar, name_en))`)
    .eq("is_visible", true).eq("category.is_active", true).order("sort_order")));
export type DemoListing = Awaited<ReturnType<typeof getDemos>>[number];

export function matchDemos(demos: DemoListing[], filters: SearchFilters) {
  // Examples carry no subcategory or details, so they cannot claim to match one.
  if (filters.sub || Object.keys(filters.fields).length) return [];
  const found = demos.filter((demo) => {
    const { area, category, price } = demo;
    if (filters.category && category.slug !== filters.category) return false;
    if (filters.governorate && area?.governorate.id !== filters.governorate) return false;
    if (filters.area && area?.id !== filters.area) return false;
    if ((filters.min !== null && price < filters.min) || (filters.max !== null && price > filters.max)) return false;
    if (filters.condition && demo.condition !== filters.condition) return false;
    return matchesSearch(filters.q, [demo.title_ar, demo.title_en, demo.description_ar, demo.description_en].join(" "),
      [category.name_ar, category.name_en, area?.name_ar, area?.name_en, area?.governorate.name_ar, area?.governorate.name_en].join(" "));
  });
  if (filters.sort === "price_asc") return found.toSorted((a, b) => a.price - b.price);
  if (filters.sort === "price_desc") return found.toSorted((a, b) => b.price - a.price);
  return found;
}
