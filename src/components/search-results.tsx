import { Suspense } from "react";
import { Link } from "@/components/link";
import { fieldsFor } from "@/lib/attributes";
import { getViewer } from "@/lib/auth";
import { getDemos, matchDemos } from "@/lib/demos";
import { formatNumber } from "@/lib/format";
import { getT } from "@/lib/i18n/server";
import { getCategories, getDetails, getFavoriteIds, getLocations, searchListings } from "@/lib/queries";
import { PAGE_SIZE, searchHref, type SearchFilters } from "@/lib/search";
import { Filters } from "./filters";
import { ListingGrid } from "./listing-card";
import { Pagination } from "./pagination";
import { SaveSearch } from "./save-search";
import { GridSkeleton } from "./skeletons";
import { EmptyState } from "./ui";

export async function SearchResults({ filters, title }: { filters: SearchFilters; title: string }) {
  const t = await getT();
  const [categories, locations, details] = await Promise.all([getCategories(), getLocations(), getDetails()]);
  const category = categories.find((c) => c.slug === filters.category);
  const subs = details.subcategories.filter((s) => s.category_id === category?.id);
  const sub = subs.find((s) => s.slug === filters.sub);
  // Links keep only what exists.
  const allowed = new Set(category ? fieldsFor(details.fields, category.id, sub?.slug).map((field) => field.key) : []);
  const known = {
    ...filters, category: category?.slug ?? "", sub: sub?.slug ?? "",
    fields: Object.fromEntries(Object.entries(filters.fields).filter(([field]) => allowed.has(field))),
  };
  const key = searchHref(known);

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 md:py-10">
      <h1 className="mb-5 text-2xl md:mb-7 md:text-3xl">{title}</h1>
      {subs.length > 0 && (
        <nav aria-label={t("الأقسام الفرعية")} className="-mx-4 mb-5 overflow-x-auto px-4 md:mb-7">
          <ul className="flex gap-2 pb-1">
            {[{ slug: "", label: t("الكل") }, ...subs.map((s) => ({ slug: s.slug, label: t.label(s) }))].map((item) => (
              <li key={item.slug}><Link href={searchHref({ ...known, sub: item.slug, fields: {}, page: 1 })} aria-current={known.sub === item.slug ? "page" : undefined}
                className="btn btn-outline btn-sm whitespace-nowrap aria-[current=page]:border-ink aria-[current=page]:bg-brand aria-[current=page]:text-on-brand">{item.label}</Link></li>
            ))}
          </ul>
        </nav>
      )}
      <div className="grid gap-6 lg:grid-cols-[15.5rem_1fr] lg:gap-8">
        <aside aria-label={t("فلاتر البحث")}>
          <div className="lg:panel lg:sticky lg:top-20 lg:p-5">
            <Filters key={key} filters={known} categories={categories} {...details} {...locations} />
            {key !== "/search" && <Link href="/search" className="link mt-4 inline-block text-sm">{t("مسح كل الفلاتر")}</Link>}
          </div>
        </aside>
        <div className="min-w-0"><Suspense key={key} fallback={<GridSkeleton count={9} />}><Results filters={known} /></Suspense></div>
      </div>
    </div>
  );
}

async function Results({ filters }: { filters: SearchFilters }) {
  const t = await getT();
  const [viewer, favorites, asked, allDemos] = await Promise.all([getViewer(), getFavoriteIds(), searchListings(filters), getDemos()]);
  const { total } = asked;
  const pages = Math.ceil(total / PAGE_SIZE);
  // An old link can point past the last page.
  const page = Math.max(1, Math.min(filters.page, pages));
  const { listings } = page === filters.page ? asked : await searchListings({ ...filters, page });
  const demos = matchDemos(allDemos, filters);
  const query = searchHref({ ...filters, page: 1, sort: "best" }).split("?")[1];
  const save = query && <div className="mb-4 flex justify-end empty:hidden"><SaveSearch key={query} query={query} signedIn={!!viewer} /></div>;
  if (total === 0 && demos.length === 0) {
    return <div role="status">{save}<EmptyState title={t("لا توجد إعلانات مطابقة")} text={t("جرّب كلمة أقصر، أو وسّع نطاق السعر، أو اختر كل المحافظات.")} action={{ href: "/sell", label: t("أضف إعلانك مجاناً") }} /></div>;
  }
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 [&>div]:mb-0">
      <p role="status" className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted">
        <span>{t("إعلانات حقيقية: {0}", formatNumber(total))}</span>
        <span>{t("إعلانات تجريبية: {0}", formatNumber(demos.length))}</span>
      </p>{save}
      </div>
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
