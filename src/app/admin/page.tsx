import Link from "next/link";
import { cleanUnusedFiles } from "@/app/actions/admin";
import { ActionButton } from "@/components/action-button";
import { PageTitle } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { formatNumber } from "@/lib/format";
import { unwrap } from "@/lib/queries";
import { createClient } from "@/lib/supabase/server";

type Stats = Record<"users" | "users_today" | "users_week" | "banned" | "listings" | "active" | "expiring" | "expired" | "renewed" | "renewals_week"
  | "listings_week" | "paused" | "sold" | "removed" | "conversations" | "open_reports" | "storage_bytes" | "storage_files" | "database_bytes", number>
  & { photo_check: boolean; by_category: { name: string; count: number; week: number; views: number }[] };

// Supabase's free plan, checked in December 2026: https://supabase.com/pricing
const FREE_STORAGE_MB = 1024;
const FREE_DATABASE_MB = 500;
const WARN_AT = 0.75;

function Meter({ label, used, limit }: { label: string; used: number; limit: number }) {
  const share = used / limit;
  return (
    <div className="panel p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2"><span className="font-medium">{label}</span>
        <span className="text-sm text-muted">{formatNumber(Math.round(used))} من {formatNumber(limit)} ميجابايت</span></div>
      <meter min={0} max={limit} high={limit * WARN_AT} value={Math.min(used, limit)} aria-label={label} className="sr-only" />
      <div aria-hidden="true" className="mt-3 h-2 overflow-hidden rounded-full bg-sage-100"><div className={`h-full rounded-full ${share > WARN_AT ? "bg-danger" : "bg-sage"}`} style={{ width: `${Math.max(1, Math.min(100, share * 100))}%` }} /></div>
    </div>
  );
}

export default async function AdminPage() {
  await requireAdmin();
  const supabase = await createClient();
  const stats = unwrap(await supabase.rpc("admin_stats")) as Stats;
  const storage = stats.storage_bytes / 1024 / 1024;
  const database = stats.database_bytes / 1024 / 1024;
  const near = [storage > FREE_STORAGE_MB * WARN_AT && "تخزين الصور", database > FREE_DATABASE_MB * WARN_AT && "قاعدة البيانات"].filter(Boolean);
  const tiles = [
    { label: "بلاغات مفتوحة", value: stats.open_reports, href: "/admin/reports" },
    { label: "كل الإعلانات", value: stats.listings, note: `${formatNumber(stats.listings_week)} جديدة هذا الأسبوع`, href: "/admin/listings" },
    { label: "إعلانات نشطة", value: stats.active, note: `${formatNumber(stats.expiring)} قاربت على الانتهاء`, href: "/admin/listings?status=active" },
    { label: "إعلانات منتهية", value: stats.expired, href: "/admin/listings?status=expired" },
    { label: "إعلانات مجددة", value: stats.renewed, note: `${formatNumber(stats.renewals_week)} هذا الأسبوع`, href: "/admin/listings?status=renewed" },
    { label: "تم بيعها", value: stats.sold, href: "/admin/listings?status=sold" },
    { label: "متوقفة", value: stats.paused, href: "/admin/listings?status=paused" },
    { label: "أزالتها الإدارة", value: stats.removed, href: "/admin/listings?status=removed" },
    { label: "المستخدمون المسجلون", value: stats.users, note: `${formatNumber(stats.users_today)} اليوم، ${formatNumber(stats.users_week)} هذا الأسبوع`, href: "/admin/users" },
    { label: "حسابات محظورة", value: stats.banned, href: "/admin/users?banned=1" },
    { label: "محادثات", value: stats.conversations, note: "العدد فقط، المحتوى خاص" },
  ];
  const cell = "px-5 py-3 text-end tabular-nums";
  return (
    <>
      <PageTitle title="الإحصائيات" />
      {near.length > 0 && <p role="alert" className="mb-4 rounded-xl bg-danger-100 px-4 py-3 text-sm text-danger">تنبيه: {near.join(" و")} يقترب من حد الخطة المجانية. نظّف الملفات غير المستخدمة واحذف الإعلانات القديمة.</p>}
      <ul className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {tiles.map(({ label, value, note, href }) => {
          const body = <><span className="block font-display text-3xl font-semibold">{formatNumber(value)}</span><span className="block text-sm">{label}</span>{note && <span className="block text-xs text-muted">{note}</span>}</>;
          return <li key={label}>{href ? <Link href={href} className="panel block h-full p-4 hover:border-navy">{body}</Link> : <div className="panel h-full p-4">{body}</div>}</li>;
        })}
      </ul>

      <h2 className="mt-10 mb-4 text-xl">المساحة المجانية</h2>
      <div className="grid gap-3 md:grid-cols-2">
        <Meter label="تخزين الصور" used={storage} limit={FREE_STORAGE_MB} />
        <Meter label="قاعدة البيانات" used={database} limit={FREE_DATABASE_MB} />
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted">
        <ActionButton action={cleanUnusedFiles}>تنظيف الصور غير المستخدمة</ActionButton>
        <span>عدد الملفات: {formatNumber(stats.storage_files)}. فحص الصور الإلزامي: {stats.photo_check ? "مفعّل" : "غير مفعّل"}.</span>
      </div>

      <h2 className="mt-10 mb-4 text-xl">الأقسام الأكثر نشاطاً</h2>
      <div className="panel overflow-x-auto">
        <table className="w-full border-separate border-spacing-0">
          <thead><tr className="text-sm text-muted [&>*]:border-b [&>*]:border-line [&>*]:font-normal"><th className="px-5 py-3 text-start">القسم</th><th className={cell}>النشطة</th><th className={cell}>هذا الأسبوع</th><th className={cell}>المشاهدات</th></tr></thead>
          <tbody>{stats.by_category.map(({ name, count, week, views }) => (
            <tr key={name} className="[&:not(:last-child)>*]:border-b [&>*]:border-line"><th scope="row" className="px-5 py-3 text-start font-normal">{name}</th><td className={`${cell} font-medium`}>{formatNumber(count)}</td><td className={cell}>{formatNumber(week)}</td><td className={cell}>{formatNumber(views)}</td></tr>
          ))}</tbody>
        </table>
      </div>
    </>
  );
}
