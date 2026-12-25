"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { Bell, Heart, LayoutDashboard, List, LogOut, Settings, ShieldCheck, User } from "lucide-react";
import { fullNavigate } from "@/lib/navigate";
import { createClient } from "@/lib/supabase/client";
import type { Viewer } from "@/lib/types";
import { Avatar } from "./avatar";

export function UserMenu({ viewer }: { viewer: Viewer }) {
  const menu = useRef<HTMLDetailsElement>(null);
  const pathname = usePathname();

  useEffect(() => { menu.current?.removeAttribute("open"); }, [pathname]);
  useEffect(() => {
    const close = (event: MouseEvent | KeyboardEvent) => {
      if (event instanceof KeyboardEvent ? event.key === "Escape" : !menu.current?.contains(event.target as Node)) {
        menu.current?.removeAttribute("open");
      }
    };
    document.addEventListener("click", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("click", close);
      document.removeEventListener("keydown", close);
    };
  }, []);

  async function signOut() {
    await createClient().auth.signOut({ scope: "local" });
    fullNavigate("/");
  }

  const items = [
    { href: "/dashboard", label: "لوحة التحكم", icon: LayoutDashboard },
    { href: "/dashboard/listings", label: "إعلاناتي", icon: List },
    { href: "/dashboard/notifications", label: "الإشعارات", icon: Bell },
    { href: "/dashboard/favorites", label: "المفضلة", icon: Heart },
    { href: `/u/${viewer.username}`, label: "ملفي العام", icon: User },
    { href: "/dashboard/settings", label: "الإعدادات", icon: Settings },
    ...(viewer.isAdmin ? [{ href: "/admin", label: "إدارة الموقع", icon: ShieldCheck }] : []),
  ];
  const row = "flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-start hover:bg-sage-100";

  return (
    <details ref={menu} className="relative">
      <summary aria-label="قائمة الحساب" className="grid size-11 place-items-center rounded-full"><Avatar name={viewer.displayName} path={viewer.avatarPath} size={36} /></summary>
      <div className="panel absolute end-0 top-12 w-60 p-2 shadow-lg">
        <p className="truncate px-3 py-2 font-medium">{viewer.displayName}<bdi className="block truncate text-sm font-normal text-muted">@{viewer.username}</bdi></p>
        {items.map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href} className={row}><Icon className="size-4.5 text-sage-ink" aria-hidden="true" />{label}</Link>
        ))}
        <button type="button" onClick={signOut} className={`${row} text-danger`}><LogOut className="size-4.5" aria-hidden="true" />تسجيل الخروج</button>
      </div>
    </details>
  );
}
