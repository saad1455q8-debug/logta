import { getT } from "@/lib/i18n/server";
import { Link } from "@/components/link";
import { Clock, Eye, Heart, List, MessageCircle, Plus } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { canRenew } from "@/components/listing-expiry";
import { MyListingRow } from "@/components/my-listing-row";
import { EmptyState } from "@/components/ui";
import { requireViewer } from "@/lib/auth";
import { formatNumber } from "@/lib/format";
import { getBadges, getFavoriteIds, unwrap } from "@/lib/queries";
import { createClient } from "@/lib/supabase/server";
import type { ListingCard } from "@/lib/types";

export default async function DashboardPage() {
  const t = await getT();
  const viewer = await requireViewer();
  const supabase = await createClient();
  const [result, badges, favorites] = await Promise.all([
    supabase.from("listing_cards").select().eq("seller_id", viewer.id).order("created_at", { ascending: false }),
    getBadges(), getFavoriteIds(),
  ]);
  const listings = unwrap(result) as ListingCard[];
  const renewable = listings.filter((l) => canRenew(l.state)).length;
  const stats = [
    { label: t("إعلانات نشطة"), value: listings.filter((l) => l.state === "active" || l.state === "expiring").length, icon: List, href: "/dashboard/listings" },
    { label: t("تحتاج تجديداً"), value: renewable, icon: Clock, href: "/dashboard/listings?status=renewable" },
    { label: t("مشاهدات إعلاناتك"), value: listings.reduce((sum, l) => sum + l.views_count, 0), icon: Eye, href: "/dashboard/listings" },
    { label: t("محادثات غير مقروءة"), value: badges.messages, icon: MessageCircle, href: "/dashboard/messages" },
    { label: t("في المفضلة"), value: favorites.size, icon: Heart, href: "/dashboard/favorites" },
  ];
  return (
    <>
      <header className="mb-6 flex flex-wrap items-center gap-4 rounded-3xl bg-navy px-5 py-6 text-ivory md:px-7">
        <span className="rounded-full p-0.5 ring-2 ring-gold"><Avatar name={viewer.displayName} path={viewer.avatarPath} size={60} /></span>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-xl md:text-2xl">{t("أهلاً {0}", viewer.displayName)}</h1>
          <Link href={`/u/${viewer.username}`} className="text-sm text-ivory/75 hover:text-gold"><bdi>@{viewer.username}</bdi></Link>
        </div>
        <Link href="/sell" className="btn btn-gold max-sm:w-full"><Plus className="size-4.5" aria-hidden="true" />{t("أضف إعلان")}</Link>
      </header>
      {/* New accounts start with a generated name, so a real name is never made public without asking. */}
      {viewer.needsName && (
        <p className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-tint px-4 py-3">
          {t("اختر الاسم الذي يظهر للناس في إعلاناتك.")}<Link href="/dashboard/settings" className="btn btn-sm btn-primary">{t("اختيار الاسم")}</Link>
        </p>
      )}
      {renewable > 0 && (
        <p className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-gold-soft px-4 py-3">
          {t("لديك إعلانات انتهت مدتها أو قاربت على الانتهاء، وعددها")} {formatNumber(renewable)}.<Link href="/dashboard/listings?status=renewable" className="btn btn-sm btn-primary">{t("تجديدها مجاناً")}</Link>
        </p>
      )}
      <ul className="grid grid-cols-2 gap-3 md:grid-cols-5">
        {stats.map(({ label, value, href, icon: Icon }) => (
          <li key={label} className="last:max-md:col-span-2"><Link href={href} className="panel block h-full p-4 transition hover:-translate-y-0.5 hover:border-gold">
            <Icon className="mb-3 size-5 text-accent" strokeWidth={1.8} aria-hidden="true" /><span className="block font-display text-3xl font-semibold">{formatNumber(value)}</span><span className="text-sm text-muted">{label}</span>
          </Link></li>
        ))}
      </ul>
      <h2 className="mt-10 mb-4 text-xl">{t("آخر إعلاناتك")}</h2>
      {listings.length > 0
        ? <ul className="panel divide-y divide-line">{listings.slice(0, 3).map((l) => <MyListingRow key={l.id} listing={l} />)}</ul>
        : <EmptyState title={t("لا توجد لديك إعلانات")} text={t("صوّر غرضك واكتب سعره، وسيظهر للمشترين مباشرة.")} action={{ href: "/sell", label: t("أضف إعلان") }} />}
    </>
  );
}
