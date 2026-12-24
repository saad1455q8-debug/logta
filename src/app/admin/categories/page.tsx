import type { Metadata } from "next";
import { deleteCategory } from "@/app/actions/admin";
import { ActionButton } from "@/components/action-button";
import { CategoryForm } from "@/components/admin-forms";
import { CategoryIcon } from "@/components/category-icon";
import { PageTitle } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { unwrap } from "@/lib/queries";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "الأقسام" };

export default async function AdminCategoriesPage() {
  await requireAdmin();
  const supabase = await createClient();
  const categories = unwrap(await supabase.from("categories").select().order("sort_order"));
  return (
    <>
      <PageTitle title="الأقسام" />
      <ul className="panel divide-y divide-line">
        {categories.map((category) => (
          <li key={category.id}>
            <details className="group">
              <summary className="flex min-h-14 items-center gap-3 px-5 hover:bg-sage-100">
                <CategoryIcon name={category.icon} className="size-5 text-sage-ink" /><span className="font-medium">{category.name_ar}</span>
                {!category.is_active && <span className="badge bg-ivory text-muted">مخفي</span>}
                <span className="link ms-auto text-sm group-open:hidden">تعديل</span>
              </summary>
              <div className="space-y-4 border-t border-line p-5">
                <CategoryForm category={category} />
                <ActionButton action={deleteCategory.bind(null, category.id)} className="btn btn-sm text-danger hover:bg-danger-100"
                  confirm={{ title: "حذف القسم؟", text: "يمكن حذف القسم الفارغ فقط. إذا كانت فيه إعلانات فأخفه بدلاً من ذلك.", button: "حذف القسم" }}>حذف القسم</ActionButton>
              </div>
            </details>
          </li>
        ))}
      </ul>
      <section className="panel mt-6 p-5"><h2 className="mb-4 text-xl">قسم جديد</h2><CategoryForm /></section>
    </>
  );
}
