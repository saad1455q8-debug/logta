import type { Metadata } from "next";
import { ChevronRight, MessageSquareText, Plus, Search, ShieldCheck } from "lucide-react";
import { Suspense } from "react";
import { CategoryTile } from "@/components/category-tile";
import { Link } from "@/components/link";
import { ListingGrid } from "@/components/listing-card";
import { DemoSection } from "@/components/search-results";
import { GridSkeleton } from "@/components/skeletons";
import { EmptyState } from "@/components/ui";
import { getViewer } from "@/lib/auth";
import { getDemos } from "@/lib/demos";
import { alternates, getT } from "@/lib/i18n/server";
import { getCategories, getFavoriteIds, getLatest, getSettings, getToday } from "@/lib/queries";

export async function generateMetadata(): Promise<Metadata> {
  return { alternates: await alternates("/") };
}

const ENOUGH = 12;

export default async function HomePage() {
  const t = await getT();
  const [viewer, settings, categories] = await Promise.all([getViewer(), getSettings(), getCategories()]);
  return (
    <>
      <section className="bg-navy text-ivory">
        <div className="mx-auto max-w-6xl px-4 py-8 md:py-12">
          <div className="viewfinder mx-auto max-w-3xl px-5 py-7 text-center [--corner:26px] [--stroke:2px] sm:px-10 md:py-9">
            <h1 className="text-[1.65rem] leading-tight sm:text-4xl md:text-[2.6rem]">{t.pick(settings.hero_title, settings.hero_title_en)}</h1>
            <p className="mx-auto mt-3 max-w-xl text-ivory/80 md:text-lg">{t.pick(settings.hero_subtitle, settings.hero_subtitle_en)}</p>
            <form action={t.path("/search")} role="search" className="mx-auto mt-6 flex max-w-xl gap-1.5 rounded-full bg-white p-1.5 text-navy shadow-lift focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-gold">
              <label className="flex min-w-0 flex-1 items-center gap-2 ps-4">
                <Search className="size-5 shrink-0 text-slate-500" aria-hidden="true" />
                <span className="sr-only">{t("ابحث في الإعلانات")}</span>
                <input name="q" type="search" placeholder={t("مثال: آيفون 15، طاولة أكل")} className="min-h-11 w-full min-w-0 bg-transparent placeholder:text-slate-500 focus-visible:outline-none" />
              </label>
              <button className="btn rounded-full bg-navy px-6 text-white hover:bg-navy/90">{t("بحث")}</button>
            </form>
            <Link href="/sell" className="btn btn-gold mt-4 rounded-full px-7"><Plus className="size-5" aria-hidden="true" />{t("أضف إعلانك مجاناً")}</Link>
            {!viewer && <p className="mt-4 text-sm text-ivory/80">{t("تصفّح بدون حساب.")} <Link href="/signup?next=%2Fsell" className="font-medium text-gold underline underline-offset-4">{t("سجّل لتنشر إعلانك مجاناً")}</Link></p>}
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-6xl space-y-12 px-4 pt-8 md:space-y-16 md:pt-12">
        {settings.beta_open && (
          <section aria-labelledby="beta" className="panel flex flex-wrap items-center gap-4 border-gold p-5">
            <MessageSquareText className="size-6 shrink-0 text-accent" aria-hidden="true" />
            <div className="min-w-0 flex-1 basis-56"><h2 id="beta" className="text-lg">{t("لُقطة في مرحلة تجريبية")}</h2><p className="text-sm text-muted">{t("وجدت خطأ أو عندك اقتراح؟ دقيقة من وقتك تفرق معنا.")}</p></div>
            <Link href="/feedback" className="btn btn-primary btn-sm">{t("شاركنا رأيك")}</Link>
          </section>
        )}
        <section aria-labelledby="categories">
          <h2 id="categories" className="text-xl md:text-2xl">{t("الأقسام")}</h2>
          <ul className="mt-4 grid grid-cols-3 gap-2.5 sm:gap-3 md:grid-cols-5 lg:grid-cols-9">
            {categories.map((category) => <li key={category.id}><CategoryTile category={category} /></li>)}
          </ul>
        </section>
        <Suspense fallback={<GridSkeleton />}><Listings /></Suspense>
        <section className="panel flex flex-wrap items-center gap-x-6 gap-y-5 px-6 py-7 md:px-9">
          <span className="grid size-12 place-items-center rounded-full bg-gold-soft text-accent"><ShieldCheck className="size-6" aria-hidden="true" /></span>
          <div className="min-w-60 flex-1">
            <h2 className="text-lg md:text-xl">{t("قابِل البائع في مكان عام وافحص الغرض قبل الدفع")}</h2>
            <p className="mt-1 text-muted">{t("لُقطة لا تستلم أي مبالغ ولا تطلب بياناتك البنكية.")}</p>
          </div>
          <Link href="/p/safety" className="btn btn-outline">{t("نصائح الأمان")}</Link>
        </section>
      </div>
    </>
  );
}

async function Listings() {
  const t = await getT();
  const [viewer, featured, latest, favorites, demos, today] = await Promise.all([
    getViewer(), getLatest(4, { featured: true }), getLatest(ENOUGH + 4), getFavoriteIds(), getDemos(), getToday(4),
  ]);
  const signedIn = !!viewer;
  // The same listing is not shown twice.
  const rest = latest.filter((listing) => !today.some(({ id }) => id === listing.id)).slice(0, ENOUGH);
  return (
    <>
      {today.length > 0 && (
        <section aria-labelledby="today">
          <Heading id="today" title={t("لقطات اليوم")} more={t("عرض الكل")} href="/today" note={t("إعلانات حقيقية نُشرت خلال آخر 24 ساعة.")} />
          <ListingGrid listings={today} favorites={favorites} signedIn={signedIn} />
        </section>
      )}
      {featured.length > 0 && (
        <section aria-labelledby="featured">
          <Heading id="featured" title={t("إعلانات مميزة")} />
          <ListingGrid listings={featured} favorites={favorites} signedIn={signedIn} />
        </section>
      )}
      {(rest.length > 0 || today.length === 0) && <section aria-labelledby="latest">
        <Heading id="latest" title={t("آخر الإعلانات")} more={latest.length > 0 ? t("عرض الكل") : undefined} />
        {rest.length > 0
          ? <ListingGrid listings={rest} favorites={favorites} signedIn={signedIn} />
          : <EmptyState title={t("كن أول من يعرض")} text={t("لا توجد إعلانات بعد. صوّر غرضك وانشره خلال دقيقة.")} action={{ href: "/sell", label: t("أضف إعلان") }} />}
      </section>}
      {latest.length < ENOUGH && demos.length > 0 && <DemoSection demos={demos.slice(0, 12)} signedIn={signedIn} className="" />}
    </>
  );
}

function Heading({ id, title, more, href = "/search", note }: { id: string; title: string; more?: string; href?: string; note?: string }) {
  return (
    <div className="mb-4 flex items-center justify-between gap-4 md:mb-5">
      <div><h2 id={id} className="text-xl md:text-2xl">{title}</h2>{note && <p className="mt-0.5 text-sm text-muted">{note}</p>}</div>
      {more && <Link href={href} className="inline-flex shrink-0 items-center gap-1 text-sm font-medium text-accent hover:underline">{more}<ChevronRight className="size-4 rtl:rotate-180" aria-hidden="true" /></Link>}
    </div>
  );
}
