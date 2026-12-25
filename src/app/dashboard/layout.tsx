import type { Metadata } from "next";
import { SideNav } from "@/components/side-nav";
import { requireViewer } from "@/lib/auth";

export const metadata: Metadata = { title: { default: "لوحة التحكم", template: "%s | لُقطة" }, robots: { index: false } };

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  await requireViewer("/dashboard");
  const items = [
    { href: "/dashboard", label: "نظرة عامة" },
    { href: "/dashboard/listings", label: "إعلاناتي" },
    { href: "/dashboard/messages", label: "المحادثات", badge: "messages" as const },
    { href: "/dashboard/notifications", label: "الإشعارات", badge: "notifications" as const },
    { href: "/dashboard/favorites", label: "المفضلة" },
    { href: "/dashboard/settings", label: "الإعدادات" },
  ];
  return (
    <div className="mx-auto grid max-w-6xl gap-6 px-4 py-6 lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-10 lg:py-10">
      <SideNav label="لوحة التحكم" items={items} />
      <div className="min-w-0">{children}</div>
    </div>
  );
}
