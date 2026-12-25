"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useBadges, type Counts } from "./badges";

export function SideNav({ label, items }: { label: string; items: { href: string; label: string; count?: number; badge?: keyof Counts }[] }) {
  const pathname = usePathname();
  const { counts } = useBadges();
  return (
    <nav aria-label={label} className="-mx-4 overflow-x-auto px-4 lg:mx-0 lg:overflow-visible lg:px-0">
      <ul className="flex gap-1.5 pb-2 lg:sticky lg:top-24 lg:flex-col">
        {items.map((item, index) => {
          // The first item is the section's own home page.
          const current = pathname === item.href || (index > 0 && pathname.startsWith(`${item.href}/`));
          const count = item.badge ? counts[item.badge] : item.count;
          return (
            <li key={item.href}>
              <Link href={item.href} aria-current={current ? "page" : undefined} className="flex min-h-11 items-center justify-between gap-3 rounded-xl px-4 whitespace-nowrap hover:bg-sage-100 aria-[current=page]:bg-navy aria-[current=page]:text-white">
                {item.label}
                {!!count && <span className="badge bg-gold text-navy">{count}</span>}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
