import type { Metadata } from "next";
import { alternates, getT } from "@/lib/i18n/server";
import { SearchResults } from "@/components/search-results";
import { parseFilters, type RawParams } from "@/lib/search";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("البحث في الإعلانات"), robots: { index: false }, alternates: await alternates("/search") };
}

export default async function SearchPage({ searchParams }: { searchParams: Promise<RawParams> }) {
  const t = await getT();
  const filters = parseFilters(await searchParams);
  return <SearchResults filters={filters} title={filters.q ? t("نتائج «{0}»", filters.q) : t("كل الإعلانات")} />;
}
