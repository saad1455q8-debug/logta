import type { Metadata } from "next";
import { getT } from "@/lib/i18n/server";
import { Link } from "@/components/link";
import { closeReport } from "@/app/actions/admin";
import { ActionButton } from "@/components/action-button";
import { AdminListingActions } from "@/components/admin-listing-actions";
import { BanButton } from "@/components/ban-button";
import { Pagination } from "@/components/pagination";
import { EmptyState, PageTitle } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { REPORT_REASONS, REPORT_STATUSES } from "@/lib/labels";
import { unwrap } from "@/lib/queries";
import { createClient } from "@/lib/supabase/server";
import type { ReportStatus } from "@/lib/types";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("البلاغات") };
}
const SIZE = 20;

export default async function AdminReportsPage({ searchParams }: { searchParams: Promise<{ status?: string; page?: string }> }) {
  const t = await getT();
  await requireAdmin();
  const params = await searchParams;
  const status = params.status && params.status in REPORT_STATUSES ? (params.status as ReportStatus) : "open";
  const page = Math.max(1, Math.trunc(Number(params.page)) || 1);
  const supabase = await createClient();
  const result = await supabase.from("reports").select(`*, listing:listings(id, status),
      reporter:profiles!reports_reporter_id_fkey(username, display_name), reported:profiles!reports_reported_user_id_fkey(id, username, display_name)`, { count: "exact" })
    .eq("status", status).order("created_at", { ascending: status === "open" }).range((page - 1) * SIZE, page * SIZE - 1);
  const reports = result.error?.code === "PGRST103" ? [] : unwrap(result);
  const reportedIds = reports.flatMap((r) => (r.reported ? [r.reported.id] : []));
  const accounts = reportedIds.length
    ? new Map(unwrap(await supabase.from("user_accounts").select("user_id, is_banned, role").in("user_id", reportedIds)).map((a) => [a.user_id, a]))
    : new Map();

  return (
    <>
      <PageTitle title={t("البلاغات")} />
      <nav aria-label={t("حالة البلاغ")} className="mb-5 flex flex-wrap gap-2">
        {Object.entries(REPORT_STATUSES).map(([key, label]) => (
          <Link key={key} href={`?status=${key}`} aria-current={status === key ? "page" : undefined} className="btn btn-outline btn-sm aria-[current=page]:border-ink aria-[current=page]:bg-brand aria-[current=page]:text-on-brand">{t(label)}</Link>
        ))}
      </nav>
      {reports.length === 0 ? <EmptyState title={t("لا توجد بلاغات")} text={status === "open" ? t("عالجت كل البلاغات.") : t("لا توجد بلاغات بهذه الحالة.")} /> : (
        <ul className="space-y-4">
          {reports.map((report) => {
            const account = report.reported && accounts.get(report.reported.id);
            return (
              <li key={report.id} className="panel p-5">
                <p className="flex flex-wrap items-center gap-2"><span className="badge bg-danger-soft text-danger">{t(REPORT_REASONS[report.reason])}</span><span className="text-sm text-muted">{t.age(report.created_at)}</span></p>
                <p className="mt-2 font-medium">
                  {report.listing ? <Link href={`/listing/${report.listing.id}`} className="hover:underline">{t("إعلان:")} <bdi>{report.subject}</bdi></Link> : report.subject.startsWith("@") ? <>{t("مستخدم:")} <bdi>{report.subject}</bdi></> : <>{t("إعلان محذوف:")} <bdi>{report.subject}</bdi></>}
                </p>
                {report.details && <p className="mt-2 break-words whitespace-pre-line" dir="auto">{report.details}</p>}
                <p className="mt-2 text-sm text-muted">
                  {t("المُبلَّغ عنه:")} {report.reported ? <Link href={`/admin/users?q=${report.reported.username}`} className="link"><bdi>{report.reported.display_name}</bdi></Link> : t("حساب محذوف")}
                  {" · "}{t("أرسله:")} {report.reporter ? <Link href={`/admin/users?q=${report.reporter.username}`} className="link"><bdi>{report.reporter.display_name}</bdi></Link> : t("حساب محذوف")}
                </p>
                {report.admin_note && <p className="mt-2 text-sm">{t("ملاحظة الإدارة:")} {report.admin_note}</p>}
                {status === "open" && (
                  <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-4">
                    <ActionButton action={closeReport.bind(null, report.id, "resolved")} className="btn btn-primary btn-sm">{t("تمت المعالجة")}</ActionButton>
                    <ActionButton action={closeReport.bind(null, report.id, "dismissed")}>{t("رفض البلاغ")}</ActionButton>
                    {report.listing && <AdminListingActions id={report.listing.id} status={report.listing.status} />}
                    {report.reported && account?.role !== "admin" && <BanButton userId={report.reported.id} banned={account?.is_banned ?? false} />}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <Pagination page={page} pages={Math.ceil((result.count ?? 0) / SIZE)} href={(next) => `?status=${status}&page=${next}`} />
    </>
  );
}
