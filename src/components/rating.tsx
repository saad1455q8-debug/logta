import { Star } from "lucide-react";
import { getT } from "@/lib/i18n/server";

/** Always with how many people it comes from. */
export async function Rating({ rating, className = "" }: { rating: { average: number | null; total: number | null } | null; className?: string }) {
  const t = await getT();
  if (!rating?.total) return <span className={`text-sm text-muted ${className}`}>{t("لا توجد تقييمات بعد")}</span>;
  return (
    <span className={`inline-flex items-center gap-1 text-sm ${className}`}>
      <Star className="size-4 fill-gold text-gold" aria-hidden="true" /><span className="font-semibold">{t("{0} من 5", String(rating.average))}</span>
      <span className="text-muted">({t("عدد التقييمات: {0}", rating.total)})</span>
    </span>
  );
}

export async function Stars({ value }: { value: number }) {
  const t = await getT();
  return (
    <span role="img" aria-label={t("{0} من 5", value)} className="inline-flex">
      {[1, 2, 3, 4, 5].map((n) => <Star key={n} className={`size-4 ${n <= value ? "fill-gold text-gold" : "text-line"}`} aria-hidden="true" />)}
    </span>
  );
}
