import type { Metadata } from "next";
import { getT } from "@/lib/i18n/server";
import { EmptyState, PageTitle } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { unwrap } from "@/lib/queries";
import { createClient } from "@/lib/supabase/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("سجل الإدارة") };
}

const ACTIONS: Record<string, string> = {
  ban_user: "حظر مستخدم", unban_user: "إلغاء حظر مستخدم", remove_listing: "إزالة إعلان", restore_listing: "استعادة إعلان",
  delete_listing: "حذف إعلان", feature_listing: "تعديل تمييز إعلان", close_report: "إغلاق بلاغ", send_notice: "إرسال إشعار", hide_review: "إخفاء تقييم", show_review: "إظهار تقييم", insert: "إضافة", update: "تعديل", delete: "حذف",
};
const TABLES: Record<string, string> = {
  categories: "قسم", subcategories: "قسم فرعي", governorates: "محافظة", areas: "منطقة", banned_terms: "عبارة ممنوعة", site_pages: "صفحة", site_settings: "إعدادات الموقع", plans: "خطة", demo_listings: "إعلان تجريبي",
};

export default async function AdminLogPage() {
  const t = await getT();
  await requireAdmin();
  const supabase = await createClient();
  const entries = unwrap(await supabase.from("admin_log").select("*, admin:profiles(display_name)").order("id", { ascending: false }).limit(100));
  return (
    <>
      <PageTitle title={t("سجل الإدارة")} />
      {entries.length === 0 ? <EmptyState title={t("السجل فارغ")} text={t("تظهر هنا كل الإجراءات التي ينفذها المديرون.")} /> : (
        <ul className="panel divide-y divide-line">
          {entries.map((entry) => {
            const details = entry.details as Record<string, string | null>;
            const subject = details.title ?? details.title_ar ?? details.name_ar ?? details.term ?? details.body ?? details.reason ?? "";
            return (
              <li key={entry.id} className="flex flex-wrap justify-between gap-x-6 gap-y-1 px-5 py-3">
                <span><span className="font-medium">{t(ACTIONS[entry.action] ?? entry.action)} {t(TABLES[entry.target] ?? "")}</span>{subject && <span className="text-muted">: <bdi>{subject}</bdi></span>}</span>
                <span className="text-sm text-muted"><bdi>{entry.admin?.display_name ?? t("حساب محذوف")}</bdi> <span aria-hidden="true">·</span> {t.date(entry.created_at)} {t.time(entry.created_at)}</span>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
