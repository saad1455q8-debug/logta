import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SearchResults } from "@/components/search-results";
import { getCategories } from "@/lib/queries";
import { parseFilters } from "@/lib/search";

type Props = { params: Promise<{ slug: string }> };

async function findCategory(params: Props["params"]) {
  const { slug } = await params;
  return (await getCategories()).find((category) => category.slug === slug) ?? notFound();
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const category = await findCategory(params);
  const title = `${category.name_ar} للبيع في الكويت`;
  const description = `إعلانات ${category.name_ar} في الكويت من أصحابها مباشرة، بالصور والأسعار. تصفح وتواصل مع البائع مجاناً عبر لُقطة.`;
  const url = `/category/${category.slug}`;
  return { title, description, alternates: { canonical: url }, openGraph: { title, description, url, siteName: "لُقطة", locale: "ar_KW", type: "website" } };
}

export default async function CategoryPage({ params }: Props) {
  const category = await findCategory(params);
  return <SearchResults filters={parseFilters({ category: category.slug })} title={category.name_ar} />;
}
