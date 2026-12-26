import type { Metadata } from "next";
import { X } from "lucide-react";
import { getT } from "@/lib/i18n/server";
import { deleteBannedTerm } from "@/app/actions/admin";
import { ActionButton } from "@/components/action-button";
import { BannedTermForm, PageForm, SettingsForm } from "@/components/admin-forms";
import { PageTitle } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { getSettings, unwrap } from "@/lib/queries";
import { createClient } from "@/lib/supabase/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("المحتوى") };
}

export default async function AdminContentPage() {
  const t = await getT();
  await requireAdmin();
  const supabase = await createClient();
  const [settings, pages, terms] = await Promise.all([
    getSettings(), supabase.from("site_pages").select().order("slug"), supabase.from("banned_terms").select("id, term").order("term"),
  ]);
  return (
    <div className="space-y-6">
      <PageTitle title={t("المحتوى")} />
      <section className="panel p-5"><h2 className="mb-4 text-xl">{t("نصوص الموقع")}</h2><SettingsForm settings={settings} /></section>
      <section className="panel p-5">
        <h2 className="mb-2 text-xl">{t("الصفحات")}</h2>
        {unwrap(pages).map((page) => (
          <details key={page.slug} className="border-b border-line last:border-0"><summary className="flex min-h-12 items-center justify-between"><span>{t.pick(page.title, page.title_en)}</span><span className="link text-sm">{t("تعديل")}</span></summary><div className="pb-6"><PageForm page={page} /></div></details>
        ))}
      </section>
      <section className="panel p-5">
        <h2 className="text-xl">{t("العبارات الممنوعة")}</h2>
        <p className="mt-1 mb-4 text-sm text-muted">{t("يرفض الموقع أي إعلان أو رسالة تحتوي على إحداها، حتى داخل كلمة أطول.")}</p>
        <ul className="mb-5 flex flex-wrap gap-2">
          {unwrap(terms).map(({ id, term }) => (
            <li key={id} className="flex items-center rounded-lg bg-tint ps-3"><bdi>{term}</bdi>
              <ActionButton action={deleteBannedTerm.bind(null, id)} className="grid size-9 place-items-center text-muted hover:text-danger"><X className="size-4" aria-hidden="true" /><span className="sr-only">{t("حذف")} <bdi>{term}</bdi></span></ActionButton></li>
          ))}
        </ul>
        <BannedTermForm />
      </section>
    </div>
  );
}
