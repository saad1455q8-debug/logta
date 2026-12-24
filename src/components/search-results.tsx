import Link from "next/link";
import { getViewer } from "@/lib/auth";
import { formatNumber } from "@/lib/format";
import { getCategories, getFavoriteIds, getLocations, searchListings } from "@/lib/queries";
import { PAGE_SIZE, searchHref, type SearchFilters } from "@/lib/search";
import { Filters } from "./filters";
import { ListingGrid } from "./listing-card";
import { EmptyState, Pagination } from "./ui";

export async function SearchResults({ filters, title }: { filters: SearchFilters; title: string }) {
  const [viewer, categories, locations, favorites] = await Promise.all([getViewer(), getCategories(), getLocations(), getFavoriteIds()]);
  const category = categories.find((c) => c.slug === filters.category);
  const known = { ...filters, category: category ? filters.category : "" };
  const { listings, total } = await searchListings(known, category?.id ?? null);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 md:py-10">
      <div className="mb-6 flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <h1 className="text-2xl md:text-3xl">{title}</h1>
        <p role="status" className="text-muted">{total === 0 ? "لا نتائج" : `عدد الإعلانات: ${formatNumber(total)}`}</p>
      </div>
      <div className="grid gap-8 lg:grid-cols-[15rem_1fr] lg:gap-10">
        <aside aria-label="فلاتر البحث">
          <Filters key={searchHref(known)} filters={known} categories={categories} {...locations} />
          {searchHref(known) !== "/search" && <Link href="/search" className="link mt-4 inline-block text-sm">مسح كل الفلاتر</Link>}
        </aside>
        <div>
          {listings.length > 0
            ? <ListingGrid listings={listings} favorites={favorites} signedIn={!!viewer} />
            : <EmptyState title="لا توجد إعلانات مطابقة" text="جرّب كلمة أقصر، أو وسّع نطاق السعر، أو اختر كل المحافظات." />}
          <Pagination page={filters.page} pages={Math.ceil(total / PAGE_SIZE)} href={(page) => searchHref({ ...known, page })} />
        </div>
      </div>
    </div>
  );
}
