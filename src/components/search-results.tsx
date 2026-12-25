import { Suspense } from "react";
import { Link } from "@/components/link";
import { getViewer } from "@/lib/auth";
import { getDemos, matchDemos } from "@/lib/demos";
import { formatNumber } from "@/lib/format";
import { getT } from "@/lib/i18n/server";
import { getCategories, getFavoriteIds, getLocations, searchListings } from "@/lib/queries";
import { PAGE_SIZE, searchHref, type SearchFilters } from "@/lib/search";
import { Filters } from "./filters";
import { ListingGrid } from "./listing-card";
import { Pagination } from "./pagination";
import { GridSkeleton } from "./skeletons";
import { EmptyState } from "./ui";

export async function SearchResults({ filters, title }: { filters: SearchFilters; title: string }) {
  const t = await getT();
  const [categories, locations] = await Promise.all([getCategories(), getLocations()]);
  const category = categories.find((c) => c.slug === filters.category);
  const known = { ...filters, category: category ? filters.category : "" };
  const key = searchHref(known);

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 md:py-10">
      <h1 className="mb-5 text-2xl md:mb-7 md:text-3xl">{title}</h1>
      <div className="grid gap-6 lg:grid-cols-[15.5rem_1fr] lg:gap-8">
        <aside aria-label={t("فلاتر البحث")}>
          <div className="lg:panel lg:sticky lg:top-20 lg:p-5">
            <Filters key={key} filters={known} categories={categories} {...locations} />
            {key !== "/search" && <Link href="/search" className="link mt-4 inline-block text-sm">{t("مسح كل الفلاتر")}</Link>}
          </div>
        </aside>
        <div className="min-w-0"><Suspense key={key} fallback={<GridSkeleton count={9} />}><Results filters={known} categoryId={category?.id ?? null} /></Suspense></div>
      </div>
    </div>
  );
}

async function Results({ filters, categoryId }: { filters: SearchFilters; categoryId: number | null }) {
  const t = await getT();
  const [viewer, favorites, { listings, total }, allDemos] = await Promise.all([getViewer(), getFavoriteIds(), searchListings(filters, categoryId), getDemos()]);
  const pages = Math.ceil(total / PAGE_SIZE);
  // After every real result, and never counted among them.
  const demos = filters.page >= pages ? matchDemos(allDemos, filters) : [];
  return (
    <>
      <p role="status" className="mb-4 text-sm text-muted">{total === 0 ? t("لا نتائج") : t("عدد الإعلانات: {0}", formatNumber(total))}</p>
      {listings.length > 0
        ? <ListingGrid listings={listings} favorites={favorites} signedIn={!!viewer} />
        : <EmptyState title={t("لا توجد إعلانات مطابقة")} text={t("جرّب كلمة أقصر، أو وسّع نطاق السعر، أو اختر كل المحافظات.")} action={{ href: "/sell", label: t("أضف إعلانك مجاناً") }} />}
      <Pagination page={filters.page} pages={pages} href={(page) => searchHref({ ...filters, page })} />
      {demos.length > 0 && <DemoSection demos={demos} signedIn={!!viewer} />}
    </>
  );
}

export async function DemoSection({ demos, signedIn, className = "mt-12" }: { demos: Awaited<ReturnType<typeof getDemos>>; signedIn: boolean; className?: string }) {
  const t = await getT();
  return (
    <section aria-labelledby="demos" className={className}>
      <h2 id="demos" className="text-xl md:text-2xl">{t("أمثلة على شكل الإعلانات")}</h2>
      <p className="mt-1 mb-5 text-sm text-muted">{t("إعلانات تجريبية توضح شكل الموقع، وهي غير معروضة للبيع فعلياً.")}</p>
      <ListingGrid listings={[]} demos={demos} favorites={new Set()} signedIn={signedIn} />
    </section>
  );
}
