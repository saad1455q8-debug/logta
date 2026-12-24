import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/env";
import { getCategories, unwrap } from "@/lib/queries";
import { createClient } from "@/lib/supabase/server";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const supabase = await createClient();
  const [categories, listings] = await Promise.all([
    getCategories(),
    supabase.from("listings").select("id, updated_at").eq("status", "active").eq("is_hidden", false).order("created_at", { ascending: false }).limit(1000),
  ]);
  return [
    ...["", "/p/about", "/p/safety", "/p/terms", "/p/privacy"].map((path) => ({ url: SITE_URL + path })),
    ...categories.map(({ slug }) => ({ url: `${SITE_URL}/category/${slug}` })),
    ...unwrap(listings).map(({ id, updated_at }) => ({ url: `${SITE_URL}/listing/${id}`, lastModified: updated_at })),
  ];
}
