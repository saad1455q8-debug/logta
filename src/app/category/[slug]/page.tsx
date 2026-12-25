import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { alternates, getT } from "@/lib/i18n/server";
import { SearchResults } from "@/components/search-results";
import { getCategories } from "@/lib/queries";
import { parseFilters } from "@/lib/search";

type Props = { params: Promise<{ slug: string }> };

async function findCategory(params: Props["params"]) {
  const { slug } = await params;
  return (await getCategories()).find((category) => category.slug === slug) ?? notFound();
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getT();
  const category = await findCategory(params);
  const title = t("{0} للبيع في الكويت", t.label(category));
  const description = t("إعلانات {0} في الكويت من أصحابها مباشرة، بالصور والأسعار. تصفح وتواصل مع البائع مجاناً عبر لُقطة.", t.label(category));
  const url = `/category/${category.slug}`;
  return { title, description, alternates: await alternates(url), openGraph: { title, description, url: t.path(url), siteName: t("لُقطة"), locale: t.locale === "en" ? "en_KW" : "ar_KW", type: "website" } };
}

export default async function CategoryPage({ params }: Props) {
  const t = await getT();
  const category = await findCategory(params);
  return <SearchResults filters={parseFilters({ category: category.slug })} title={t.label(category)} />;
}
