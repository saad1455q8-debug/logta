import type { Metadata } from "next";
import { SearchResults } from "@/components/search-results";
import { parseFilters, type RawParams } from "@/lib/search";

export const metadata: Metadata = { title: "البحث في الإعلانات", robots: { index: false } };

export default async function SearchPage({ searchParams }: { searchParams: Promise<RawParams> }) {
  const filters = parseFilters(await searchParams);
  return <SearchResults filters={filters} title={filters.q ? `نتائج «${filters.q}»` : "كل الإعلانات"} />;
}
