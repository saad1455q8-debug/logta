import Image from "next/image";
import { Link } from "@/components/link";
import { getT } from "@/lib/i18n/server";
import type { Category } from "@/lib/types";
import { CategoryIcon } from "./category-icon";

/** Categories with a photo in public/categories. One added later from the admin page shows its icon on navy. */
const PHOTOS = new Set(["vehicles", "electronics", "furniture", "real-estate", "fashion", "kids", "games-hobbies", "sports", "misc"]);

export async function CategoryTile({ category }: { category: Pick<Category, "slug" | "name_ar" | "name_en" | "icon"> }) {
  const t = await getT();
  return (
    <Link href={`/category/${category.slug}`} className="group relative flex aspect-[4/5] flex-col justify-end overflow-hidden rounded-2xl bg-navy text-white shadow-card transition duration-200 hover:-translate-y-0.5 hover:shadow-lift">
      {PHOTOS.has(category.slug) && (
        <Image src={`/categories/${category.slug}.webp`} alt="" width={360} height={450} className="absolute inset-0 size-full object-cover transition-transform duration-500 group-hover:scale-105" />
      )}
      <span className="absolute inset-0 bg-linear-to-t from-navy from-15% via-navy/45 via-40% to-transparent to-65%" />
      <span className="relative flex flex-col items-start gap-1.5 p-2.5">
        <span className="grid size-7 place-items-center rounded-full bg-gold text-navy"><CategoryIcon name={category.icon} className="size-4" /></span>
        <span className="flex min-h-[2lh] items-start text-[0.8rem] leading-snug font-semibold sm:text-sm">{t.label(category)}</span>
      </span>
    </Link>
  );
}
