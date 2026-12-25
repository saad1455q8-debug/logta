import type { Metadata } from "next";
import { getT } from "@/lib/i18n/server";
import { deleteCategory } from "@/app/actions/admin";
import { ActionButton } from "@/components/action-button";
import { CategoryForm } from "@/components/admin-forms";
import { CategoryIcon } from "@/components/category-icon";
import { PageTitle } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { unwrap } from "@/lib/queries";
import { createClient } from "@/lib/supabase/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("الأقسام") };
}

export default async function AdminCategoriesPage() {
  const t = await getT();
  await requireAdmin();
  const supabase = await createClient();
  const categories = unwrap(await supabase.from("categories").select().order("sort_order"));
  return (
    <>
      <PageTitle title={t("الأقسام")} />
      <ul className="panel divide-y divide-line">
        {categories.map((category) => (
          <li key={category.id}>
            <details className="group">
              <summary className="flex min-h-14 items-center gap-3 px-5 hover:bg-tint">
                <CategoryIcon name={category.icon} className="size-5 text-accent" /><span className="font-medium">{t.label(category)}</span>
                {!category.is_active && <span className="badge bg-canvas text-muted">{t("مخفي")}</span>}
                <span className="link ms-auto text-sm group-open:hidden">{t("تعديل")}</span>
              </summary>
              <div className="space-y-4 border-t border-line p-5">
                <CategoryForm category={category} />
                <ActionButton action={deleteCategory.bind(null, category.id)} className="btn btn-sm text-danger hover:bg-danger-soft"
                  confirm={{ title: t("حذف القسم؟"), text: t("يمكن حذف القسم الفارغ فقط. إذا كانت فيه إعلانات فأخفه بدلاً من ذلك."), button: t("حذف القسم") }}>{t("حذف القسم")}</ActionButton>
              </div>
            </details>
          </li>
        ))}
      </ul>
      <section className="panel mt-6 p-5"><h2 className="mb-4 text-xl">{t("قسم جديد")}</h2><CategoryForm /></section>
    </>
  );
}
