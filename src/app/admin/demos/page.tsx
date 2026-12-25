import type { Metadata } from "next";
import { Eye, EyeOff, Pencil, Trash2 } from "lucide-react";
import { deleteDemos, setDemosVisible } from "@/app/actions/admin";
import { ActionButton } from "@/components/action-button";
import { Link } from "@/components/link";
import { Cover } from "@/components/listing-card";
import { EmptyState, PageTitle } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { getT } from "@/lib/i18n/server";
import { unwrap } from "@/lib/queries";
import { createClient } from "@/lib/supabase/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("الإعلانات التجريبية") };
}

export default async function AdminDemosPage() {
  const t = await getT();
  await requireAdmin();
  const supabase = await createClient();
  const demos = unwrap(await supabase.from("demo_listings")
    .select("id, key, title_ar, title_en, price, is_visible, category:categories!inner(id, name_ar, name_en, sort_order), area:areas(name_ar, name_en)").order("sort_order"));
  const visible = demos.filter((demo) => demo.is_visible).length;
  const groups = [...Map.groupBy(demos, (demo) => demo.category.id).values()].sort((a, b) => a[0].category.sort_order - b[0].category.sort_order);
  const stats = [[t("كل الإعلانات التجريبية"), demos.length], [t("ظاهرة للزوار"), visible], [t("مخفية"), demos.length - visible]] as const;
  return (
    <>
      <PageTitle title={t("الإعلانات التجريبية")} />
      <p className="-mt-3 mb-6 max-w-2xl text-muted">{t("أمثلة محفوظة في جدول منفصل. تظهر بعد الإعلانات الحقيقية، ولا تدخل في الإحصائيات ولا في محركات البحث، والتحكم هنا لا يمس أي إعلان حقيقي.")}</p>
      {demos.length === 0 ? <EmptyState title={t("لا توجد إعلانات تجريبية")} text={t("حُذفت كل الإعلانات التجريبية.")} /> : (
        <>
          <ul className="grid grid-cols-3 gap-3">
            {stats.map(([label, value]) => <li key={label} className="panel p-4"><span className="block font-display text-3xl font-semibold">{value}</span><span className="text-sm text-muted">{label}</span></li>)}
          </ul>
          <div className="mt-4 mb-8 flex flex-wrap gap-2">
            {visible < demos.length && <ActionButton action={setDemosVisible.bind(null, {}, true)} className="btn btn-primary"><Eye className="size-4.5" aria-hidden="true" />{t("إظهار الكل")}</ActionButton>}
            {visible > 0 && <ActionButton action={setDemosVisible.bind(null, {}, false)} className="btn btn-outline"><EyeOff className="size-4.5" aria-hidden="true" />{t("إخفاء الكل")}</ActionButton>}
            <ActionButton action={deleteDemos.bind(null, null)} className="btn text-danger hover:bg-danger-soft"
              confirm={{ title: t("حذف كل الإعلانات التجريبية؟"), text: t("تُحذف الإعلانات التجريبية فقط ولا يمكن استعادتها من هنا. إعلانات المستخدمين الحقيقية لا تتأثر. للإخفاء المؤقت اختر «إخفاء الكل»."), button: t("حذف التجريبية فقط") }}><Trash2 className="size-4.5" aria-hidden="true" />{t("حذف الكل")}</ActionButton>
          </div>
          <div className="space-y-4">
            {groups.map((group) => {
              const { category } = group[0];
              const shown = group.some((demo) => demo.is_visible);
              return (
                <section key={category.id} className="panel overflow-hidden">
                  <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-tint/60 px-4 py-2.5">
                    <h2 className="text-base">{t.label(category)}</h2>
                    <ActionButton action={setDemosVisible.bind(null, { category: category.id }, !shown)}>{shown ? t("إخفاء القسم") : t("إظهار القسم")}</ActionButton>
                  </header>
                  <ul className="divide-y divide-line">
                    {group.map((demo) => (
                      <li key={demo.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 p-3.5">
                        <Cover path={`/demo/${demo.key}-1_t.webp`} alt="" className={`size-14 shrink-0 rounded-xl ${demo.is_visible ? "" : "opacity-45"}`} />
                        <div className="min-w-40 flex-1">
                          <p className="font-medium">{t.pick(demo.title_ar, demo.title_en)}</p>
                          <p className="flex flex-wrap items-center gap-x-3 text-sm text-muted">{t.price(demo.price)}{demo.area && <span>{t.label(demo.area)}</span>}{!demo.is_visible && <span className="badge bg-tint">{t("مخفي")}</span>}</p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <ActionButton action={setDemosVisible.bind(null, { id: demo.id }, !demo.is_visible)}>{demo.is_visible ? t("إخفاء") : t("إظهار")}</ActionButton>
                          <Link href={`/admin/demos/${demo.id}`} className="btn btn-outline btn-sm"><Pencil className="size-3.5" aria-hidden="true" />{t("تعديل")}</Link>
                          <ActionButton action={deleteDemos.bind(null, demo.id)} className="btn btn-sm text-danger hover:bg-danger-soft"
                            confirm={{ title: t("حذف الإعلان التجريبي؟"), text: t("يُحذف هذا المثال فقط، ولا يمكن استعادته من هنا."), button: t("حذف") }}>{t("حذف")}</ActionButton>
                        </div>
                      </li>
                    ))}
                  </ul>
                </section>
              );
            })}
          </div>
        </>
      )}
    </>
  );
}
