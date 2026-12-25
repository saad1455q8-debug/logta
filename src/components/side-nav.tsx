"use client";

import { usePathname } from "@/lib/i18n/client";
import { Link } from "@/components/link";
import { useBadges, type Counts } from "./badges";

export function SideNav({ label, items }: { label: string; items: { href: string; label: string; icon: React.ReactNode; count?: number; badge?: keyof Counts }[] }) {
  const pathname = usePathname();
  const { counts } = useBadges();
  return (
    <nav aria-label={label} className="-mx-4 overflow-x-auto px-4 lg:mx-0 lg:overflow-visible lg:px-0">
      <ul className="flex gap-1.5 pb-2 lg:panel lg:sticky lg:top-24 lg:flex-col lg:p-2">
        {items.map((item, index) => {
          // The first item is the section's own home page.
          const current = pathname === item.href || (index > 0 && pathname.startsWith(`${item.href}/`));
          const count = item.badge ? counts[item.badge] : item.count;
          return (
            <li key={item.href}>
              <Link href={item.href} aria-current={current ? "page" : undefined} className="flex min-h-11 items-center justify-between gap-3 rounded-xl px-3.5 text-[0.95rem] whitespace-nowrap transition-colors hover:bg-tint max-lg:border max-lg:border-line max-lg:bg-surface aria-[current=page]:font-medium [&_svg]:size-4.5 aria-[current=page]:bg-brand aria-[current=page]:text-on-brand">
                <span className="flex items-center gap-2.5">{item.icon}{item.label}</span>
                {!!count && <span className="badge bg-gold text-navy">{count}</span>}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
