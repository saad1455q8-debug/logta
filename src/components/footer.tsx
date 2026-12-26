import { Link } from "@/components/link";
import { getT, getTheme } from "@/lib/i18n/server";
import type { Category } from "@/lib/types";
import { LogoMark } from "./logo";
import { LocaleSwitch, ThemeChoice } from "./preferences";

export async function Footer({ categories }: { categories: Category[] }) {
  const t = await getT();
  const columns = [
    { title: t("الأقسام"), links: categories.map((category) => [`/category/${category.slug}`, t.label(category)]) },
    { title: t("لُقطة"), links: [["/p/about", t("عن لُقطة")], ["/today", t("لقطات اليوم")], ["/search", t("كل الإعلانات")], ["/sell", t("أضف إعلانك مجاناً")]] },
    { title: t("المساعدة"), links: [["/p/safety", t("نصائح الأمان")], ["/p/terms", t("شروط الاستخدام")], ["/p/privacy", t("سياسة الخصوصية")], ["/feedback", t("شاركنا رأيك")], ["/credits", t("مصادر الصور")]] },
  ];
  return (
    <footer className="mt-20 bg-navy pb-20 text-ivory md:pb-0">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 md:grid-cols-[1.2fr_1.6fr_0.8fr_0.8fr]">
        <div>
          <p className="flex items-center gap-3"><LogoMark className="size-9 text-gold" /><span className="font-logo text-2xl font-semibold">لُقطة</span></p>
          <p className="mt-4 max-w-60 text-ivory/80">{t("بيعها. لقّطها. استفد منها.")}</p>
        </div>
        {columns.map(({ title, links }, index) => (
          <nav key={title} aria-label={title}>
            <p className="font-display font-semibold text-gold">{title}</p>
            <ul className={`mt-3 text-sm ${index === 0 ? "columns-2 gap-6" : ""}`}>
              {links.map(([href, label]) => <li key={href}><Link href={href} className="inline-block py-1.5 text-ivory/85 transition-colors hover:text-gold">{label}</Link></li>)}
            </ul>
          </nav>
        ))}
      </div>
      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-5">
          <ThemeChoice initial={await getTheme()} />
          <LocaleSwitch className="border-white/20 bg-transparent! hover:text-gold" />
        </div>
      </div>
    </footer>
  );
}
