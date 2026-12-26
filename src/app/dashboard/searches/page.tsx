import type { Metadata } from "next";
import { BellRing } from "lucide-react";
import { deleteSearch } from "@/app/actions/market";
import { ActionButton } from "@/components/action-button";
import { Link } from "@/components/link";
import { EmptyState, PageTitle } from "@/components/ui";
import { requireViewer } from "@/lib/auth";
import { getT } from "@/lib/i18n/server";
import { unwrap } from "@/lib/queries";
import { createClient } from "@/lib/supabase/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("البحث المحفوظ") };
}

export default async function SavedSearchesPage() {
  const t = await getT();
  await requireViewer();
  const supabase = await createClient();
  const searches = unwrap(await supabase.from("saved_searches").select("id, name, query, created_at").order("created_at", { ascending: false }));
  return (
    <>
      <PageTitle title={t("البحث المحفوظ")} />
      {searches.length === 0
        ? <EmptyState icon={<BellRing strokeWidth={1.5} aria-hidden="true" />} title={t("لا توجد عمليات بحث محفوظة")} text={t("ابحث عن غرضك واضغط «احفظ البحث»، ونخبرك في الإشعارات كلما نُشر إعلان يطابقه.")} action={{ href: "/search", label: t("ابدأ البحث") }} />
        : (
          <>
            <p className="-mt-3 mb-4 text-muted">{t("نبحث عنها كلما دخلت الموقع، ونخبرك في الإشعارات بالجديد.")}</p>
            <ul className="panel divide-y divide-line">
              {searches.map((search) => (
                <li key={search.id} className="flex flex-wrap items-center gap-3 p-4">
                  <Link href={`/search?${search.query}`} className="min-w-0 flex-1 basis-56"><span className="block font-medium break-words hover:underline"><bdi>{search.name}</bdi></span><span className="text-sm text-muted">{t("حُفظ")} {t.age(search.created_at)}</span></Link>
                  <Link href={`/search?${search.query}`} className="btn btn-outline btn-sm">{t("عرض النتائج")}</Link>
                  <ActionButton action={deleteSearch.bind(null, search.id)} className="btn btn-sm text-danger hover:bg-danger-soft">{t("حذف")}</ActionButton>
                </li>
              ))}
            </ul>
          </>
        )}
    </>
  );
}
