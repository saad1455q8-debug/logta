import { ChevronLeft, ChevronRight } from "lucide-react";
import { Link } from "@/components/link";
import { getT } from "@/lib/i18n/server";

export async function Pagination({ page, pages, href }: { page: number; pages: number; href: (page: number) => string }) {
  const t = await getT();
  if (pages <= 1) return null;
  return (
    <nav aria-label={t("الصفحات")} className="mt-10 flex items-center justify-center gap-4">
      {page > 1 && <Link href={href(page - 1)} rel="prev" className="btn btn-outline"><ChevronLeft className="size-4 rtl:rotate-180" aria-hidden="true" />{t("السابق")}</Link>}
      <span className="text-sm text-muted tabular-nums">{t("صفحة {0} من {1}", page, pages)}</span>
      {page < pages && <Link href={href(page + 1)} rel="next" className="btn btn-outline">{t("التالي")}<ChevronRight className="size-4 rtl:rotate-180" aria-hidden="true" /></Link>}
    </nav>
  );
}
