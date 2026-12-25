import { getT } from "@/lib/i18n/server";
import { Link } from "@/components/link";
import { Ban, CircleCheck, CirclePause, Flag, HandCoins, List, MessageCircle, RefreshCw, Sparkles, TimerOff, UserX, Users } from "lucide-react";
import { cleanUnusedFiles } from "@/app/actions/admin";
import { ActionButton } from "@/components/action-button";
import { DailyBars } from "@/components/daily-bars";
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

async function Meter({ label, used, limit }: { label: string; used: number; limit: number }) {
  const t = await getT();
  const share = used / limit;
  return (
    <div className="panel p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2"><span className="font-medium">{label}</span>
        <span className="text-sm text-muted">{t("{0} من {1} ميجابايت", formatNumber(Math.round(used)), formatNumber(limit))}</span></div>
      <meter min={0} max={limit} high={limit * WARN_AT} value={Math.min(used, limit)} aria-label={label} className="sr-only" />
      <div aria-hidden="true" className="mt-3 h-2 overflow-hidden rounded-full bg-tint"><div className={`h-full rounded-full ${share > WARN_AT ? "bg-danger-fill" : "bg-chart"}`} style={{ width: `${Math.max(1, Math.min(100, share * 100))}%` }} /></div>
    </div>
  );
}

export default async function AdminPage() {
  const t = await getT();
  await requireAdmin();
  const supabase = await createClient();
  const [statsResult, trendsResult, categoriesResult, demosResult] = await Promise.all([
    supabase.rpc("admin_stats"), supabase.rpc("admin_trends", { p_days: 30 }), supabase.from("categories").select("name_ar, name_en"),
    supabase.from("demo_listings").select("is_visible"),
  ]);
  const stats = unwrap(statsResult) as Stats;
  const trends = unwrap(trendsResult) as { day: string; listings: number; users: number }[];
  const demos = unwrap(demosResult);
  const english = new Map(unwrap(categoriesResult).map((category) => [category.name_ar, category.name_en]));
  const day = (iso: string) => new Intl.DateTimeFormat(t.locale === "en" ? "en-GB" : "ar-u-nu-latn", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(iso));
  const most = Math.max(1, ...stats.by_category.map(({ count }) => count));
  const storage = stats.storage_bytes / 1024 / 1024;
  const database = stats.database_bytes / 1024 / 1024;
  const near = [storage > FREE_STORAGE_MB * WARN_AT && t("تخزين الصور"), database > FREE_DATABASE_MB * WARN_AT && t("قاعدة البيانات")].filter(Boolean);
  const tiles = [
    { icon: Flag, label: t("بلاغات مفتوحة"), value: stats.open_reports, href: "/admin/reports" },
    { icon: List, label: t("كل الإعلانات"), value: stats.listings, note: t("{0} جديدة هذا الأسبوع", formatNumber(stats.listings_week)), href: "/admin/listings" },
    { icon: CircleCheck, label: t("إعلانات نشطة"), value: stats.active, note: t("{0} قاربت على الانتهاء", formatNumber(stats.expiring)), href: "/admin/listings?status=active" },
    { icon: TimerOff, label: t("إعلانات منتهية"), value: stats.expired, href: "/admin/listings?status=expired" },
    { icon: RefreshCw, label: t("إعلانات مجددة"), value: stats.renewed, note: t("{0} هذا الأسبوع", formatNumber(stats.renewals_week)), href: "/admin/listings?status=renewed" },
    { icon: HandCoins, label: t("تم بيعها"), value: stats.sold, href: "/admin/listings?status=sold" },
    { icon: CirclePause, label: t("متوقفة"), value: stats.paused, href: "/admin/listings?status=paused" },
    { icon: Ban, label: t("أزالتها الإدارة"), value: stats.removed, href: "/admin/listings?status=removed" },
    { icon: Users, label: t("المستخدمون المسجلون"), value: stats.users, note: t("{0} اليوم، {1} هذا الأسبوع", formatNumber(stats.users_today), formatNumber(stats.users_week)), href: "/admin/users" },
    { icon: UserX, label: t("حسابات محظورة"), value: stats.banned, href: "/admin/users?banned=1" },
    { icon: MessageCircle, label: t("محادثات"), value: stats.conversations, note: t("العدد فقط، المحتوى خاص") },
    { icon: Sparkles, label: t("إعلانات تجريبية"), value: demos.length, note: t("{0} ظاهرة، ولا تدخل في أي رقم آخر", demos.filter((demo) => demo.is_visible).length), href: "/admin/demos" },
  ];
  const cell = "px-5 py-3 text-end tabular-nums";
  return (
    <>
      <PageTitle title={t("الإحصائيات")} />
      {near.length > 0 && <p role="alert" className="mb-4 rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">{t("تنبيه:")} {near.join(t(" و"))} {t("يقترب من حد الخطة المجانية. نظّف الملفات غير المستخدمة واحذف الإعلانات القديمة.")}</p>}
      <ul className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {tiles.map(({ label, value, note, href, icon: Icon }) => {
          const body = <><Icon className="mb-3 size-5 text-accent" strokeWidth={1.8} aria-hidden="true" /><span className="block font-display text-3xl font-semibold">{formatNumber(value)}</span><span className="block text-sm">{label}</span>{note && <span className="block text-xs text-muted">{note}</span>}</>;
          return <li key={label}>{href ? <Link href={href} className="panel block h-full p-4 transition hover:-translate-y-0.5 hover:border-gold">{body}</Link> : <div className="panel h-full p-4">{body}</div>}</li>;
        })}
      </ul>

      <h2 className="mt-10 mb-4 text-xl">{t("آخر 30 يوماً")}</h2>
      <div className="grid gap-3 md:grid-cols-2">
        <DailyBars title={t("إعلانات جديدة")} days={trends.map((row) => ({ label: day(row.day), value: row.listings }))} />
        <DailyBars title={t("مستخدمون جدد")} days={trends.map((row) => ({ label: day(row.day), value: row.users }))} />
      </div>

      <h2 className="mt-10 mb-4 text-xl">{t("المساحة المجانية")}</h2>
      <div className="grid gap-3 md:grid-cols-2">
        <Meter label={t("تخزين الصور")} used={storage} limit={FREE_STORAGE_MB} />
        <Meter label={t("قاعدة البيانات")} used={database} limit={FREE_DATABASE_MB} />
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted">
        <ActionButton action={cleanUnusedFiles}>{t("تنظيف الصور غير المستخدمة")}</ActionButton>
        <span>{t("عدد الملفات:")} {formatNumber(stats.storage_files)}{t(". فحص الصور الإلزامي:")} {stats.photo_check ? t("مفعّل") : t("غير مفعّل")}.</span>
      </div>

      <h2 className="mt-10 mb-4 text-xl">{t("الأقسام الأكثر نشاطاً")}</h2>
      <div className="panel overflow-x-auto">
        <table className="w-full border-separate border-spacing-0">
          <thead><tr className="text-sm text-muted [&>*]:border-b [&>*]:border-line [&>*]:font-normal"><th className="px-5 py-3 text-start">{t("القسم")}</th><th className={cell}>{t("النشطة")}</th><th className={cell}>{t("هذا الأسبوع")}</th><th className={cell}>{t("المشاهدات")}</th></tr></thead>
          <tbody>{stats.by_category.map(({ name, count, week, views }) => (
            <tr key={name} className="[&:not(:last-child)>*]:border-b [&>*]:border-line"><th scope="row" className="px-5 py-3 text-start font-normal">{t.pick(name, english.get(name))}<span aria-hidden="true" className="mt-1.5 block h-1.5 max-w-60 rounded-e-sm bg-chart" style={{ width: `${(count / most) * 100}%` }} /></th><td className={`${cell} font-medium`}>{formatNumber(count)}</td><td className={cell}>{formatNumber(week)}</td><td className={cell}>{formatNumber(views)}</td></tr>
          ))}</tbody>
        </table>
      </div>
    </>
  );
}
