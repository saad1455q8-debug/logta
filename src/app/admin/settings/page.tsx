import type { Metadata } from "next";
import { LimitsForm, NoticeForm } from "@/components/admin-forms";
import { PageTitle } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { unwrap } from "@/lib/queries";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "المدد والتنبيهات" };

export default async function AdminSettingsPage() {
  await requireAdmin();
  const supabase = await createClient();
  const settings = unwrap(await supabase.from("site_settings").select().single());
  return (
    <div className="space-y-6">
      <PageTitle title="المدد والتنبيهات" />
      <section className="panel p-5">
        <h2 className="text-xl">مدة الإعلانات</h2>
        <p className="mt-1 mb-4 text-sm text-muted">التغيير يطبق على الإعلانات الجديدة والتجديدات القادمة. الإعلانات الحالية تحتفظ بمواعيدها.</p>
        <LimitsForm settings={settings} />
      </section>
      <section className="panel p-5">
        <h2 className="text-xl">إشعار من الإدارة</h2>
        <p className="mt-1 mb-4 text-sm text-muted">يصل داخل الموقع إلى مستخدم واحد، أو إلى الجميع إذا تركت الخانة فارغة.</p>
        <NoticeForm />
      </section>
    </div>
  );
}
