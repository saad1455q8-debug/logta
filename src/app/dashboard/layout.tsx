import type { Metadata } from "next";
import { Bell, BellRing, HandCoins, Heart, LayoutDashboard, List, MessageCircle, Settings, UserPlus } from "lucide-react";
import { getT } from "@/lib/i18n/server";
import { SideNav } from "@/components/side-nav";
import { requireViewer } from "@/lib/auth";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: { default: t("لوحة التحكم"), template: t("%s | لُقطة") }, robots: { index: false } };
}

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const t = await getT();
  await requireViewer();
  const items = [
    { href: "/dashboard", icon: <LayoutDashboard aria-hidden="true" />, label: t("نظرة عامة") },
    { href: "/dashboard/listings", icon: <List aria-hidden="true" />, label: t("إعلاناتي") },
    { href: "/dashboard/offers", icon: <HandCoins aria-hidden="true" />, label: t("السوم والتعاملات"), badge: "offers" as const },
    { href: "/dashboard/messages", icon: <MessageCircle aria-hidden="true" />, label: t("المحادثات"), badge: "messages" as const },
    { href: "/dashboard/notifications", icon: <Bell aria-hidden="true" />, label: t("الإشعارات"), badge: "notifications" as const },
    { href: "/dashboard/favorites", icon: <Heart aria-hidden="true" />, label: t("المفضلة") },
    { href: "/dashboard/searches", icon: <BellRing aria-hidden="true" />, label: t("البحث المحفوظ") },
    { href: "/dashboard/following", icon: <UserPlus aria-hidden="true" />, label: t("المتابَعة") },
    { href: "/dashboard/settings", icon: <Settings aria-hidden="true" />, label: t("الإعدادات") },
  ];
  return (
    <div className="mx-auto grid max-w-6xl gap-6 px-4 py-6 lg:grid-cols-[14.5rem_minmax(0,1fr)] lg:gap-8 lg:py-10">
      <SideNav label={t("لوحة التحكم")} items={items} />
      <div className="min-w-0">{children}</div>
    </div>
  );
}
