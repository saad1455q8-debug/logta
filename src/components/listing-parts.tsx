import { Link } from "@/components/link";
import { getT } from "@/lib/i18n/server";
import type { Category } from "@/lib/types";

export async function Breadcrumb({ category }: { category: Pick<Category, "slug" | "name_ar" | "name_en"> }) {
  const t = await getT();
  return (
    <nav aria-label={t("مسار الصفحة")} className="mb-4 text-sm text-muted">
      <Link href="/" className="hover:text-ink">{t("الرئيسية")}</Link> <span aria-hidden="true">/</span>{" "}
      <Link href={`/category/${category.slug}`} className="hover:text-ink">{t.label(category)}</Link>
    </nav>
  );
}

/** Shown as the owner wrote it, in the direction of its own language. */
export async function Description({ text }: { text: string }) {
  const t = await getT();
  return <section><h2 className="text-lg md:text-xl">{t("الوصف")}</h2><p dir="auto" className="mt-2.5 leading-loose break-words whitespace-pre-line">{text}</p></section>;
}

export async function Facts({ facts }: { facts: string[][] }) {
  const t = await getT();
  return (
    <section>
      <h2 className="text-lg md:text-xl">{t("المواصفات")}</h2>
      <dl className="panel mt-3 grid grid-cols-2 gap-px overflow-hidden sm:grid-cols-3 lg:grid-cols-2 xl:grid-cols-3">
        {facts.map(([name, value]) => <div key={name} className="px-4 py-3 shadow-[0_0_0_1px_var(--line)]"><dt className="text-xs text-muted">{name}</dt><dd className="mt-0.5 font-medium">{value}</dd></div>)}
      </dl>
    </section>
  );
}
