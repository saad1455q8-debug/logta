import type { Metadata } from "next";
import { EmptyState, PageTitle } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { formatDate, formatTime } from "@/lib/format";
import { unwrap } from "@/lib/queries";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "سجل الإدارة" };

const ACTIONS: Record<string, string> = {
  ban_user: "حظر مستخدم", unban_user: "إلغاء حظر مستخدم", remove_listing: "إزالة إعلان", restore_listing: "استعادة إعلان",
  delete_listing: "حذف إعلان", feature_listing: "تعديل تمييز إعلان", close_report: "إغلاق بلاغ", send_notice: "إرسال إشعار", insert: "إضافة", update: "تعديل", delete: "حذف",
};
const TABLES: Record<string, string> = {
  categories: "قسم", governorates: "محافظة", areas: "منطقة", banned_terms: "عبارة ممنوعة", site_pages: "صفحة", site_settings: "إعدادات الموقع", plans: "خطة",
};

export default async function AdminLogPage() {
  await requireAdmin();
  const supabase = await createClient();
  const entries = unwrap(await supabase.from("admin_log").select("*, admin:profiles(display_name)").order("id", { ascending: false }).limit(100));
  return (
    <>
      <PageTitle title="سجل الإدارة" />
      {entries.length === 0 ? <EmptyState title="السجل فارغ" text="تظهر هنا كل الإجراءات التي ينفذها المديرون." /> : (
        <ul className="panel divide-y divide-line">
          {entries.map((entry) => {
            const details = entry.details as Record<string, string | null>;
            const subject = details.title ?? details.name_ar ?? details.term ?? details.body ?? details.reason ?? "";
            return (
              <li key={entry.id} className="flex flex-wrap justify-between gap-x-6 gap-y-1 px-5 py-3">
                <span><span className="font-medium">{ACTIONS[entry.action] ?? entry.action} {TABLES[entry.target] ?? ""}</span>{subject && <span className="text-muted">: {subject}</span>}</span>
                <span className="text-sm text-muted">{entry.admin?.display_name ?? "حساب محذوف"} <span aria-hidden="true">·</span> {formatDate(entry.created_at)} {formatTime(entry.created_at)}</span>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
