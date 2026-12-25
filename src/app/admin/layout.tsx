import type { Metadata } from "next";
import { SideNav } from "@/components/side-nav";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: { default: "إدارة الموقع", template: "%s | إدارة لُقطة" }, robots: { index: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  const supabase = await createClient();
  const { count } = await supabase.from("reports").select("id", { count: "exact", head: true }).eq("status", "open");
  const items = [
    { href: "/admin", label: "الإحصائيات" },
    { href: "/admin/reports", label: "البلاغات", count: count ?? 0 },
    { href: "/admin/listings", label: "الإعلانات" },
    { href: "/admin/users", label: "المستخدمون" },
    { href: "/admin/categories", label: "الأقسام" },
    { href: "/admin/areas", label: "المحافظات والمناطق" },
    { href: "/admin/settings", label: "المدد والتنبيهات" },
    { href: "/admin/content", label: "المحتوى" },
    { href: "/admin/log", label: "سجل الإدارة" },
  ];
  return (
    <div className="mx-auto grid max-w-6xl gap-6 px-4 py-6 lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-10 lg:py-10">
      <SideNav label="إدارة الموقع" items={items} />
      <div className="min-w-0">{children}</div>
    </div>
  );
}
