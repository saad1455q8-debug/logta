import type { Metadata } from "next";
import { Info, MapPin, Plus } from "lucide-react";
import { notFound } from "next/navigation";
import { Gallery } from "@/components/gallery";
import { Link } from "@/components/link";
import { DemoMark, ListingGrid } from "@/components/listing-card";
import { Breadcrumb, Description, Facts } from "@/components/listing-parts";
import { getViewer } from "@/lib/auth";
import { getDemos, type DemoSpec } from "@/lib/demos";
import { getT } from "@/lib/i18n/server";
import { CONDITIONS } from "@/lib/labels";
import { getFavoriteIds, getLatest } from "@/lib/queries";

type Props = { params: Promise<{ key: string }> };

const findDemo = async (params: Props["params"]) => {
  const { key } = await params;
  return (await getDemos()).find((demo) => demo.key === key) ?? notFound();
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getT();
  const demo = await findDemo(params);
  return { title: `${t.pick(demo.title_ar, demo.title_en)} - ${t("إعلان تجريبي")}`, robots: { index: false, follow: true } };
}

/** An example of a listing: everything to look at, nobody to contact. */
export default async function DemoPage({ params }: Props) {
  const t = await getT();
  const demo = await findDemo(params);
  const { category, area } = demo;
  const [viewer, favorites, similar, demos] = await Promise.all([getViewer(), getFavoriteIds(), getLatest(4, { category: category.id }), getDemos()]);
  const title = t.pick(demo.title_ar, demo.title_en);
  const facts = [
    ...(demo.condition ? [[t("الحالة"), t(CONDITIONS[demo.condition])]] : []),
    ...(demo.specs as DemoSpec[]).map((spec) => spec[t.locale]),
    [t("القسم"), t.label(category)],
    ...(area ? [[t("المنطقة"), t.label(area)]] : []),
  ];
  const others = demos.filter((other) => other.category.id === category.id && other.key !== demo.key).slice(0, Math.max(0, 4 - similar.length));
  const details = <><Description text={t.pick(demo.description_ar, demo.description_en)} /><Facts facts={facts} /></>;
  return (
    <div className="mx-auto max-w-6xl px-4 py-6 md:py-10">
      <Breadcrumb category={category} />
      <div className="grid gap-6 lg:grid-cols-[1.45fr_1fr] lg:gap-10">
        <div className="min-w-0">
          <Gallery photos={Array.from({ length: demo.photos }, (_, i) => ({ full: `/demo/${demo.key}-${i + 1}.webp`, thumb: `/demo/${demo.key}-${i + 1}_t.webp` }))} title={title} />
          <div className="mt-8 space-y-6 max-lg:hidden">{details}</div>
        </div>
        <div className="min-w-0 space-y-5">
          <div>
            <DemoMark />
            <h1 className="mt-2 text-[1.4rem] md:text-[1.7rem]">{title}</h1>
            <p className="mt-2 flex flex-wrap items-center gap-3">
              <span className="font-display text-3xl font-bold tracking-tight md:text-4xl">{t.price(demo.price)}</span>
              {demo.condition && <span className="badge bg-tint">{t(CONDITIONS[demo.condition])}</span>}
            </p>
            {area && <p className="mt-3 flex items-center gap-1.5 text-sm text-muted"><MapPin className="size-4" aria-hidden="true" />{t("{0}، {1}", t.label(area), t.label(area.governorate))}</p>}
          </div>
          <div className="panel p-5">
            <p className="flex gap-3"><Info className="mt-0.5 size-5 shrink-0 text-accent" aria-hidden="true" />
              <span><span className="block font-medium">{t("هذا إعلان تجريبي، وليس معروضاً للبيع فعلياً.")}</span>
                <span className="mt-1 block text-sm text-muted">{t("وضعناه لتشاهد شكل الإعلانات في لُقطة. التواصل والتفاوض متوقفان فيه، والصورة توضيحية.")}</span></span></p>
            <Link href="/sell" className="btn btn-gold mt-5 w-full"><Plus className="size-5" aria-hidden="true" />{t("أضف إعلانك مجاناً")}</Link>
            <Link href="/credits" className="link mt-4 inline-block text-sm">{t("مصدر الصورة")}</Link>
          </div>
          <div className="space-y-5 lg:hidden">{details}</div>
        </div>
      </div>
      {similar.length + others.length > 0 && (
        <section className="mt-14">
          <h2 className="mb-5 text-xl md:text-2xl">{t("إعلانات من نفس القسم")}</h2>
          <ListingGrid listings={similar} demos={others} favorites={favorites} signedIn={!!viewer} />
        </section>
      )}
    </div>
  );
}
