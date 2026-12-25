import type { Metadata } from "next";
import { getT } from "@/lib/i18n/server";
import { LimitsForm, NoticeForm } from "@/components/admin-forms";
import { PageTitle } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { unwrap } from "@/lib/queries";
import { createClient } from "@/lib/supabase/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("المدد والتنبيهات") };
}

export default async function AdminSettingsPage() {
  const t = await getT();
  await requireAdmin();
  const supabase = await createClient();
  const settings = unwrap(await supabase.from("site_settings").select().single());
  return (
    <div className="space-y-6">
      <PageTitle title={t("المدد والتنبيهات")} />
      <section className="panel p-5">
        <h2 className="text-xl">{t("مدة الإعلانات")}</h2>
        <p className="mt-1 mb-4 text-sm text-muted">{t("التغيير يطبق على الإعلانات الجديدة والتجديدات القادمة. الإعلانات الحالية تحتفظ بمواعيدها.")}</p>
        <LimitsForm settings={settings} />
      </section>
      <section className="panel p-5">
        <h2 className="text-xl">{t("إشعار من الإدارة")}</h2>
        <p className="mt-1 mb-4 text-sm text-muted">{t("يصل داخل الموقع إلى مستخدم واحد، أو إلى الجميع إذا تركت الخانة فارغة.")}</p>
        <NoticeForm />
      </section>
    </div>
  );
}
