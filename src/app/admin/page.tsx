import Link from "next/link";
import { PageTitle } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { formatNumber } from "@/lib/format";
import { unwrap } from "@/lib/queries";
import { createClient } from "@/lib/supabase/server";

type Stats = Record<"users" | "users_week" | "banned" | "listings" | "active" | "listings_week" | "sold" | "removed" | "conversations" | "open_reports" | "storage_bytes", number>
  & { by_category: { name: string; count: number }[] };

const FREE_STORAGE_MB = 1024;

export default async function AdminPage() {
  await requireAdmin();
  const supabase = await createClient();
  const stats = unwrap(await supabase.rpc("admin_stats")) as Stats;
  const storage = stats.storage_bytes / 1024 / 1024;
  const tiles = [
    { label: "بلاغات مفتوحة", value: stats.open_reports, href: "/admin/reports" },
    { label: "إعلانات نشطة", value: stats.active, note: `${formatNumber(stats.listings_week)} جديدة هذا الأسبوع`, href: "/admin/listings" },
    { label: "المستخدمون", value: stats.users, note: `${formatNumber(stats.users_week)} جدد هذا الأسبوع`, href: "/admin/users" },
    { label: "محادثات", value: stats.conversations },
    { label: "تم بيعها", value: stats.sold, href: "/admin/listings?status=sold" },
    { label: "إعلانات أزيلت", value: stats.removed, href: "/admin/listings?status=removed" },
    { label: "حسابات محظورة", value: stats.banned, href: "/admin/users?banned=1" },
    { label: "التخزين (ميجابايت)", value: Math.round(storage), note: `من ${formatNumber(FREE_STORAGE_MB)} في الخطة المجانية` },
  ];
  return (
    <>
      <PageTitle title="الإحصائيات" />
      {storage > FREE_STORAGE_MB * 0.8 && <p role="alert" className="mb-4 rounded-xl bg-danger-100 px-4 py-3 text-sm text-danger">التخزين يقترب من حد الخطة المجانية. احذف الإعلانات القديمة لتوفير مساحة.</p>}
      <ul className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {tiles.map(({ label, value, note, href }) => {
          const body = <><span className="block font-display text-3xl font-semibold">{formatNumber(value)}</span><span className="block text-sm">{label}</span>{note && <span className="block text-xs text-muted">{note}</span>}</>;
          return <li key={label}>{href ? <Link href={href} className="panel block h-full p-4 hover:border-navy">{body}</Link> : <div className="panel h-full p-4">{body}</div>}</li>;
        })}
      </ul>
      <h2 className="mt-10 mb-4 text-xl">الإعلانات النشطة حسب القسم</h2>
      <table className="panel w-full border-separate border-spacing-0">
        <thead className="sr-only"><tr><th>القسم</th><th>عدد الإعلانات</th></tr></thead>
        <tbody>{stats.by_category.map(({ name, count }) => (
          <tr key={name} className="[&:not(:last-child)>*]:border-b [&>*]:border-line"><th scope="row" className="px-5 py-3 text-start font-normal">{name}</th><td className="px-5 py-3 text-end font-medium tabular-nums">{formatNumber(count)}</td></tr>
        ))}</tbody>
      </table>
    </>
  );
}
