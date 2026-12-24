"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { House, MessageCircle, Plus, Search, User } from "lucide-react";
import { UnreadBadge } from "./unread-badge";

const ITEMS = [
  { href: "/", label: "الرئيسية", icon: House },
  { href: "/search", label: "البحث", icon: Search },
  { href: "/sell", label: "أضف إعلان", icon: Plus },
  { href: "/dashboard/messages", label: "المحادثات", icon: MessageCircle },
  { href: "/dashboard", label: "حسابي", icon: User },
];

export function BottomNav({ unread }: { unread: number }) {
  const pathname = usePathname();
  const matches = ITEMS.filter(({ href }) => pathname === href || (href !== "/" && pathname.startsWith(`${href}/`)));
  // The longest match wins, so the inbox does not also light up "حسابي".
  const current = matches.sort((a, b) => b.href.length - a.href.length)[0]?.href;
  return (
    <nav aria-label="التنقل السريع" className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] md:hidden">
      <ul className="mx-auto flex h-16 max-w-md">
        {ITEMS.map(({ href, label, icon: Icon }) => (
          <li key={href} className="flex-1">
            <Link href={href} aria-current={current === href ? "page" : undefined} className="flex h-full flex-col items-center justify-center gap-1 text-[0.7rem] text-muted aria-[current=page]:font-semibold aria-[current=page]:text-navy">
              <span className={href === "/sell" ? "relative rounded-lg bg-gold p-1 text-navy" : "relative"}>
                <Icon className="size-5.5" strokeWidth={1.8} aria-hidden="true" />
                {href === "/dashboard/messages" && <UnreadBadge count={unread} />}
              </span>
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
