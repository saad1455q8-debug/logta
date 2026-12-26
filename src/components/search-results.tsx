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
  const [viewer, favorites, asked, allDemos] = await Promise.all([getViewer(), getFavoriteIds(), searchListings(filters, categoryId), getDemos()]);
  const { total } = asked;
  const pages = Math.ceil(total / PAGE_SIZE);
  // An old link can point past the last page.
  const page = Math.max(1, Math.min(filters.page, pages));
  const { listings } = page === filters.page ? asked : await searchListings({ ...filters, page }, categoryId);
  const demos = matchDemos(allDemos, filters);
  if (total === 0 && demos.length === 0) {
    return <div role="status"><EmptyState title={t("لا توجد إعلانات مطابقة")} text={t("جرّب كلمة أقصر، أو وسّع نطاق السعر، أو اختر كل المحافظات.")} action={{ href: "/sell", label: t("أضف إعلانك مجاناً") }} /></div>;
  }
  return (
    <>
      <p role="status" className="mb-4 flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted">
        <span>{t("إعلانات حقيقية: {0}", formatNumber(total))}</span>
        <span>{t("إعلانات تجريبية: {0}", formatNumber(demos.length))}</span>
      </p>
      {total > 0
        ? <ListingGrid listings={listings} favorites={favorites} signedIn={!!viewer} />
        : (
          <div className="panel flex flex-wrap items-center justify-between gap-3 p-4">
            <p className="min-w-0 flex-1 basis-56 font-medium">{t("لا توجد إعلانات حقيقية حالياً، وهذه أمثلة مطابقة لبحثك")}</p>
            <Link href="/sell" className="btn btn-primary">{t("أضف إعلانك مجاناً")}</Link>
          </div>
        )}
      <Pagination page={page} pages={pages} href={(page) => searchHref({ ...filters, page })} />
      {/* After the last real listing. */}
      {demos.length > 0 && page >= pages && <DemoSection demos={demos} signedIn={!!viewer} title={t("إعلانات تجريبية مطابقة")} className="mt-8" />}
    </>
  );
}

export async function DemoSection({ demos, signedIn, title, className = "mt-12" }: { demos: Awaited<ReturnType<typeof getDemos>>; signedIn: boolean; title?: string; className?: string }) {
  const t = await getT();
  return (
    <section aria-labelledby="demos" className={className}>
      <h2 id="demos" className="text-xl md:text-2xl">{title ?? t("أمثلة على شكل الإعلانات")}</h2>
      <p className="mt-1 mb-5 text-sm text-muted">{t("إعلانات تجريبية توضح شكل الموقع، وهي غير معروضة للبيع فعلياً.")}</p>
      <ListingGrid listings={[]} demos={demos} favorites={new Set()} signedIn={signedIn} />
    </section>
  );
}
