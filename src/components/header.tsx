import Link from "next/link";
import { Heart, MessageCircle, Plus, Search } from "lucide-react";
import type { Viewer } from "@/lib/types";
import { Logo } from "./logo";
import { UnreadBadge } from "./unread-badge";
import { UserMenu } from "./user-menu";

export function Header({ viewer, unread }: { viewer: Viewer | null; unread: number }) {
  const iconLink = "relative grid size-11 place-items-center rounded-xl hover:bg-sage-100";
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-ivory/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4">
        <Link href="/" aria-label="لُقطة، الصفحة الرئيسية"><Logo /></Link>
        <form action="/search" role="search" className="relative ms-4 hidden max-w-md flex-1 md:block">
          <Search className="pointer-events-none absolute start-3.5 top-1/2 size-4.5 -translate-y-1/2 text-muted" aria-hidden="true" />
          <input name="q" type="search" aria-label="ابحث في الإعلانات" placeholder="ابحث في الإعلانات" className="input ps-10" />
        </form>
        <div className="ms-auto flex items-center gap-1">
          {viewer ? (
            <>
              <Link href="/dashboard/favorites" aria-label="المفضلة" className={`${iconLink} max-md:hidden`}><Heart className="size-5" /></Link>
              <Link href="/dashboard/messages" aria-label="المحادثات" className={`${iconLink} max-md:hidden`}>
                <span className="relative"><MessageCircle className="size-5" /><UnreadBadge count={unread} /></span>
              </Link>
              <UserMenu viewer={viewer} />
            </>
          ) : (
            <>
              <Link href="/login" className="btn hover:bg-sage-100 max-sm:px-3">دخول</Link>
              <Link href="/signup" className="btn btn-outline max-sm:hidden">إنشاء حساب</Link>
            </>
          )}
          <Link href="/sell" className="btn btn-primary ms-2 max-md:hidden"><Plus className="size-4.5" aria-hidden="true" />أضف إعلان</Link>
        </div>
      </div>
    </header>
  );
}
