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
  // Every page in both languages, each pointing at the other.
  const both = (path: string, lastModified?: string) => {
    const languages = { ar: SITE_URL + (path || "/"), en: `${SITE_URL}/en${path}` };
    return Object.values(languages).map((url) => ({ url, lastModified, alternates: { languages } }));
  };
  return [
    ...["", "/today", "/p/about", "/p/safety", "/p/terms", "/p/privacy"].flatMap((path) => both(path)),
    ...categories.flatMap(({ slug }) => both(`/category/${slug}`)),
    ...unwrap(listings).flatMap(({ id, updated_at }) => both(`/listing/${id}`, updated_at)),
  ];
}
