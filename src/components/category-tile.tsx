import Image from "next/image";
import Link from "next/link";
import type { Category } from "@/lib/types";
import { CategoryIcon } from "./category-icon";

/** Categories with a photo in public/categories. One added later from the admin page shows its icon on navy. */
const PHOTOS = new Set(["vehicles", "electronics", "furniture", "real-estate", "fashion", "kids", "games-hobbies", "sports", "misc"]);

export function CategoryTile({ category }: { category: Pick<Category, "slug" | "name_ar" | "icon"> }) {
  return (
    <Link href={`/category/${category.slug}`} className="group relative flex aspect-[9/10] flex-col justify-end overflow-hidden rounded-[12%/11%] bg-navy text-white shadow-sm">
      {PHOTOS.has(category.slug) && (
        <Image src={`/categories/${category.slug}.webp`} alt="" width={360} height={400} className="absolute inset-0 size-full object-cover transition-transform duration-300 group-hover:scale-105 motion-reduce:transition-none" />
      )}
      <span className="relative flex flex-col items-center gap-0.5 bg-linear-to-t from-black/80 via-black/45 to-transparent px-1.5 pt-4 pb-1.5 text-center">
        <CategoryIcon name={category.icon} className="size-5 text-gold sm:size-7 lg:size-5" />
        <span className="flex min-h-[2lh] items-center text-[13px] leading-tight font-semibold sm:text-base lg:text-[13px]">{category.name_ar}</span>
      </span>
    </Link>
  );
}
