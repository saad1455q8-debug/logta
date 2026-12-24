import Image from "next/image";
import Link from "next/link";
import { ChevronLeft, Search } from "lucide-react";
import { CategoryIcon } from "@/components/category-icon";
import { ListingGrid } from "@/components/listing-card";
import { LogoMark } from "@/components/logo";
import { EmptyState } from "@/components/ui";
import { getViewer } from "@/lib/auth";
import { formatPrice, imageUrl } from "@/lib/format";
import { getCategories, getFavoriteIds, getLatest, getSettings } from "@/lib/queries";

export default async function HomePage() {
  const [viewer, settings, categories, featured, latest, favorites] = await Promise.all([
    getViewer(), getSettings(), getCategories(), getLatest(4, { featured: true }), getLatest(12), getFavoriteIds(),
  ]);
  const spotlight = featured[0] ?? latest[0];

  return (
    <>
      <section className="bg-navy text-ivory">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-12 md:grid-cols-[1.15fr_1fr] md:py-20">
          <div>
            <h1 className="text-4xl leading-tight md:text-5xl lg:text-6xl">{settings.hero_title}</h1>
            <p className="mt-4 max-w-lg text-lg text-ivory/80">{settings.hero_subtitle}</p>
            <form action="/search" role="search" className="mt-8 flex max-w-xl gap-2 rounded-2xl bg-white p-2">
              <label className="flex flex-1 items-center gap-2 ps-3 text-navy">
                <Search className="size-5 shrink-0 text-muted" aria-hidden="true" />
                <span className="sr-only">ابحث في الإعلانات</span>
                <input name="q" type="search" placeholder="مثال: آيفون 15، طاولة أكل" className="min-h-11 w-full min-w-0 bg-transparent outline-none" />
              </label>
              <button className="btn btn-gold">بحث</button>
            </form>
            <Link href="/sell" className="mt-5 inline-flex items-center gap-1 text-gold underline-offset-4 hover:underline">
              عندك غرض ما تستخدمه؟ أضف إعلانك مجاناً<ChevronLeft className="size-4" aria-hidden="true" />
            </Link>
          </div>

          {spotlight?.cover_path ? (
            <Link href={`/listing/${spotlight.id}`} className="viewfinder block p-4 md:p-5">
              <Image src={imageUrl(spotlight.cover_path)} alt={spotlight.title} width={640} height={480} loading="eager" fetchPriority="high" className="aspect-[4/3] w-full rounded-lg object-cover" />
              <span className="mt-4 flex items-baseline justify-between gap-4">
                <span className="truncate">{spotlight.title}</span>
                <span className="shrink-0 text-lg font-semibold text-gold">{formatPrice(spotlight.price)}</span>
              </span>
            </Link>
          ) : (
            <div className="hidden place-items-center md:grid"><LogoMark className="size-56 text-ivory" /></div>
          )}
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-4">
        <section aria-labelledby="categories" className="pt-12">
          <h2 id="categories" className="text-2xl">الأقسام</h2>
          <ul className="mt-5 grid grid-cols-3 gap-3 lg:grid-cols-9">
            {categories.map((category) => (
              <li key={category.id}>
                <Link href={`/category/${category.slug}`} className="panel flex h-full flex-col items-center gap-2.5 px-2 py-4 text-center text-sm leading-snug font-medium transition-colors hover:border-navy">
                  <CategoryIcon name={category.icon} className="size-7 text-sage-ink" />
                  {category.name_ar}
                </Link>
              </li>
            ))}
          </ul>
        </section>

        {featured.length > 0 && (
          <section aria-labelledby="featured" className="pt-14">
            <h2 id="featured" className="mb-5 text-2xl">إعلانات مميزة</h2>
            <ListingGrid listings={featured} favorites={favorites} signedIn={!!viewer} />
          </section>
        )}

        <section aria-labelledby="latest" className="pt-14">
          <div className="mb-5 flex items-center justify-between">
            <h2 id="latest" className="text-2xl">آخر الإعلانات</h2>
            {latest.length > 0 && <Link href="/search" className="link">عرض الكل</Link>}
          </div>
          {latest.length > 0
            ? <ListingGrid listings={latest} favorites={favorites} signedIn={!!viewer} />
            : <EmptyState title="كن أول من يعرض" text="لا توجد إعلانات بعد. صوّر غرضك وانشره خلال دقيقة." action={{ href: "/sell", label: "أضف إعلان" }} />}
        </section>

        <section className="mt-16 flex flex-wrap items-center justify-between gap-5 rounded-2xl bg-sage-100 px-6 py-8 md:px-10">
          <div className="max-w-xl">
            <h2 className="text-xl">قابِل البائع في مكان عام وافحص الغرض قبل الدفع</h2>
            <p className="mt-2 text-sage-ink">لُقطة لا تستلم أي مبالغ ولا تطلب بياناتك البنكية.</p>
          </div>
          <Link href="/p/safety" className="btn btn-primary">نصائح الأمان</Link>
        </section>
      </div>
    </>
  );
}
