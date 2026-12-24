import Link from "next/link";
import { LogoMark } from "./logo";

const LINKS = [["about", "عن لُقطة"], ["safety", "نصائح الأمان"], ["terms", "شروط الاستخدام"], ["privacy", "سياسة الخصوصية"]];

export function Footer() {
  return (
    <footer className="mt-16 bg-navy pb-16 text-ivory md:pb-0">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-10 gap-y-6 px-4 py-10">
        <div className="flex items-center gap-3">
          <LogoMark className="size-9 text-gold" />
          <p className="font-display text-lg">بيعها. لقّطها. استفد منها.</p>
        </div>
        <nav aria-label="روابط الموقع" className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
          {LINKS.map(([slug, label]) => <Link key={slug} href={`/p/${slug}`} className="py-1 hover:text-gold">{label}</Link>)}
        </nav>
      </div>
    </footer>
  );
}
