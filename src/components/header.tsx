import { Bell, Heart, MessageCircle, Plus, Search } from "lucide-react";
import { Link } from "@/components/link";
import { getT } from "@/lib/i18n/server";
import type { Viewer } from "@/lib/types";
import { BackButton } from "./back-button";
import { Badge } from "./badges";
import { Logo } from "./logo";
import { LoginLink } from "./login-link";
import { LocaleSwitch, ThemeToggle } from "./preferences";
import { UserMenu } from "./user-menu";

export async function Header({ viewer }: { viewer: Viewer | null }) {
  const t = await getT();
  const iconLink = "relative grid size-10 place-items-center rounded-full transition-colors hover:bg-tint";
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-canvas/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-2 px-4 md:gap-3">
        <BackButton />
        <Link href="/" aria-label={t("لُقطة، الصفحة الرئيسية")} className="shrink-0"><Logo /></Link>
        <form action={t.path("/search")} role="search" className="relative ms-4 hidden max-w-sm flex-1 md:block">
          <Search className="pointer-events-none absolute start-3.5 top-1/2 size-4.5 -translate-y-1/2 text-muted" aria-hidden="true" />
          <input name="q" type="search" aria-label={t("ابحث في الإعلانات")} placeholder={t("ابحث في الإعلانات")} className="input rounded-full ps-10" />
        </form>
        <div className="ms-auto flex items-center gap-1">
          <LocaleSwitch className="me-0.5" />
          <ThemeToggle className={viewer ? "max-sm:hidden" : ""} />
          {viewer ? (
            <>
              <Link href="/dashboard/favorites" aria-label={t("المفضلة")} className={`${iconLink} max-lg:hidden`}><Heart className="size-5" /></Link>
              <Link href="/dashboard/messages" aria-label={t("المحادثات")} className={`${iconLink} max-md:hidden`}>
                <span className="relative"><MessageCircle className="size-5" /><Badge of="messages" /></span>
              </Link>
              <Link href="/dashboard/notifications" aria-label={t("الإشعارات")} className={iconLink}>
                <span className="relative"><Bell className="size-5" /><Badge of="notifications" /></span>
              </Link>
              <UserMenu viewer={viewer} />
            </>
          ) : (
            <>
              <LoginLink to="/login" className="btn rounded-full px-3 hover:bg-tint sm:px-4">{t("دخول")}</LoginLink>
              <LoginLink to="/signup" className="btn btn-outline rounded-full max-lg:hidden">{t("إنشاء حساب")}</LoginLink>
            </>
          )}
          <Link href="/sell" className="btn btn-gold ms-1 rounded-full max-md:hidden"><Plus className="size-4.5" aria-hidden="true" />{t("أضف إعلان")}</Link>
        </div>
      </div>
    </header>
  );
}
