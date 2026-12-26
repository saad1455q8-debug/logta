import type { Metadata } from "next";
import { ChartColumn, FileText, Flag, History, LayoutGrid, List, MapPin, MessageSquareText, Sparkles, Timer, Users } from "lucide-react";
import { getT } from "@/lib/i18n/server";
import { SideNav } from "@/components/side-nav";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: { default: t("إدارة الموقع"), template: t("%s | إدارة لُقطة") }, robots: { index: false } };
}

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const t = await getT();
  await requireAdmin();
  const supabase = await createClient();
  const [{ count }, feedback] = await Promise.all([
    supabase.from("reports").select("id", { count: "exact", head: true }).eq("status", "open"),
    supabase.from("feedback").select("id", { count: "exact", head: true }).eq("is_done", false),
  ]);
  const items = [
    { href: "/admin", icon: <ChartColumn aria-hidden="true" />, label: t("الإحصائيات") },
    { href: "/admin/reports", icon: <Flag aria-hidden="true" />, label: t("البلاغات"), count: count ?? 0 },
    { href: "/admin/feedback", icon: <MessageSquareText aria-hidden="true" />, label: t("ملاحظات المستخدمين"), count: feedback.count ?? 0 },
    { href: "/admin/listings", icon: <List aria-hidden="true" />, label: t("الإعلانات") },
    { href: "/admin/users", icon: <Users aria-hidden="true" />, label: t("المستخدمون") },
    { href: "/admin/categories", icon: <LayoutGrid aria-hidden="true" />, label: t("الأقسام") },
    { href: "/admin/areas", icon: <MapPin aria-hidden="true" />, label: t("المحافظات والمناطق") },
    { href: "/admin/demos", icon: <Sparkles aria-hidden="true" />, label: t("الإعلانات التجريبية") },
    { href: "/admin/settings", icon: <Timer aria-hidden="true" />, label: t("المدد والتنبيهات") },
    { href: "/admin/content", icon: <FileText aria-hidden="true" />, label: t("المحتوى") },
    { href: "/admin/log", icon: <History aria-hidden="true" />, label: t("سجل الإدارة") },
  ];
  return (
    <div className="mx-auto grid max-w-6xl gap-6 px-4 py-6 lg:grid-cols-[14.5rem_minmax(0,1fr)] lg:gap-8 lg:py-10">
      <SideNav label={t("إدارة الموقع")} items={items} />
      <div className="min-w-0">{children}</div>
    </div>
  );
}
