import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { SITE_URL } from "@/lib/env";
import { getCategories, unwrap } from "@/lib/queries";
import { publicClient } from "@/lib/supabase/public";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // Built on request, so publishing the site never depends on the database answering.
  await connection();
  const supabase = publicClient(3600);
  // Rounded to the hour so that repeat visits by search engines share one stored answer.
  const hour = new Date();
  hour.setMinutes(0, 0, 0);
  const [categories, listings] = await Promise.all([
    getCategories(),
    supabase.from("listings").select("id, updated_at").eq("status", "active").eq("is_hidden", false).gt("expires_at", hour.toISOString()).order("created_at", { ascending: false }).limit(1000),
  ]);
  return [
    ...["", "/p/about", "/p/safety", "/p/terms", "/p/privacy"].map((path) => ({ url: SITE_URL + path })),
    ...categories.map(({ slug }) => ({ url: `${SITE_URL}/category/${slug}` })),
    ...unwrap(listings).map(({ id, updated_at }) => ({ url: `${SITE_URL}/listing/${id}`, lastModified: updated_at })),
  ];
}
