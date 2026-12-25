"use client";

import { House, MessageCircle, Plus, Search, User } from "lucide-react";
import { Link } from "@/components/link";
import { usePathname, useT } from "@/lib/i18n/client";
import { Badge } from "./badges";

const ITEMS = [
  { href: "/", label: "الرئيسية", icon: House },
  { href: "/search", label: "البحث", icon: Search },
  { href: "/sell", label: "إضافة إعلان", icon: Plus },
  { href: "/dashboard/messages", label: "المحادثات", icon: MessageCircle },
  { href: "/dashboard", label: "حسابي", icon: User },
];

export function BottomNav() {
  const t = useT();
  const pathname = usePathname();
  const matches = ITEMS.filter(({ href }) => pathname === href || (href !== "/" && pathname.startsWith(`${href}/`)));
  // The longest match wins, so the inbox does not also light up "حسابي".
  const current = matches.sort((a, b) => b.href.length - a.href.length)[0]?.href;
  return (
    <nav aria-label={t("التنقل السريع")} className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden">
      <ul className="mx-auto flex h-16 max-w-md">
        {ITEMS.map(({ href, label, icon: Icon }) => {
          const add = href === "/sell";
          return (
            <li key={href} className="flex-1">
              <Link href={href} aria-current={current === href ? "page" : undefined} className="group flex h-full flex-col items-center justify-end gap-0.5 pb-1.5 text-[0.7rem] text-muted aria-[current=page]:font-semibold aria-[current=page]:text-ink">
                <span className={add
                  ? "absolute -top-5 grid size-14 place-items-center rounded-full border-4 border-canvas bg-gold text-navy shadow-lift transition-transform group-active:scale-95"
                  : "relative grid h-8 w-12 place-items-center rounded-full transition-colors group-aria-[current=page]:bg-gold-soft"}>
                  <Icon className={add ? "size-7" : "size-5.5"} strokeWidth={1.8} aria-hidden="true" />
                  {href === "/dashboard/messages" && <span className="absolute end-1.5 top-0.5"><Badge of="messages" /></span>}
                </span>
                <span className="whitespace-nowrap">{t(label)}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
