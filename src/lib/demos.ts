import "server-only";
import { cache } from "react";
import { unwrap } from "./queries";
import type { SearchFilters } from "./search";
import { publicClient } from "./supabase/public";
import { toLatinDigits } from "./validation";

export type DemoSpec = Record<"ar" | "en", [name: string, value: string]>;

/** Demonstration listings the administration has left visible. They never enter counts, the sitemap or search engines. */
export const getDemos = cache(async () =>
  unwrap(await publicClient(3600).from("demo_listings")
    .select(`key, price, condition, photos, specs, title_ar, title_en, description_ar, description_en,
      category:categories!inner(id, slug, name_ar, name_en), area:areas(id, name_ar, name_en, governorate:governorates(id, name_ar, name_en))`)
    .eq("is_visible", true).eq("category.is_active", true).order("sort_order")));
export type DemoListing = Awaited<ReturnType<typeof getDemos>>[number];

/** The same spelling rules as normalize_ar in the database. */
export const normalize = (text: string) => toLatinDigits(text).toLowerCase()
  .replace(/[\u064B-\u065F\u0670\u0640]/g, "").replace(/[أإآٱ]/g, "ا").replace(/ة/g, "ه").replace(/[ىئ]/g, "ي").replace(/ؤ/g, "و");

export function matchDemos(demos: DemoListing[], filters: SearchFilters) {
  const words = normalize(filters.q).split(/\s+/).filter(Boolean).map((word) => (word.length > 4 ? word.replace(/^ال/, "") : word));
  const found = demos.filter((demo) => {
    const { area, category, price } = demo;
    if (filters.category && category.slug !== filters.category) return false;
    if (filters.governorate && area?.governorate.id !== filters.governorate) return false;
    if (filters.area && area?.id !== filters.area) return false;
    if ((filters.min !== null && price < filters.min) || (filters.max !== null && price > filters.max)) return false;
    if (filters.condition && demo.condition !== filters.condition) return false;
    const text = normalize([demo.title_ar, demo.title_en, demo.description_ar, demo.description_en, category.name_ar, category.name_en,
      area?.name_ar, area?.name_en, area?.governorate.name_ar, area?.governorate.name_en].join(" "));
    return words.every((word) => text.includes(word));
  });
  if (filters.sort === "price_asc") return found.toSorted((a, b) => a.price - b.price);
  if (filters.sort === "price_desc") return found.toSorted((a, b) => b.price - a.price);
  return found;
}
