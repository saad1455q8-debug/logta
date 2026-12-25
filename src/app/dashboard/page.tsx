import Link from "next/link";
import { Plus } from "lucide-react";
import { canRenew } from "@/components/listing-expiry";
import { MyListingRow } from "@/components/my-listing-row";
import { EmptyState, PageTitle } from "@/components/ui";
import { requireViewer } from "@/lib/auth";
import { formatNumber } from "@/lib/format";
import { getBadges, getFavoriteIds, unwrap } from "@/lib/queries";
import { createClient } from "@/lib/supabase/server";
import type { ListingCard } from "@/lib/types";

export default async function DashboardPage() {
  const viewer = await requireViewer("/dashboard");
  const supabase = await createClient();
  const [result, badges, favorites] = await Promise.all([
    supabase.from("listing_cards").select().eq("seller_id", viewer.id).order("created_at", { ascending: false }),
    getBadges(), getFavoriteIds(),
  ]);
  const listings = unwrap(result) as ListingCard[];
  const renewable = listings.filter((l) => canRenew(l.state)).length;
  const stats = [
    { label: "إعلانات نشطة", value: listings.filter((l) => l.state === "active" || l.state === "expiring").length, href: "/dashboard/listings" },
    { label: "مشاهدات إعلاناتك", value: listings.reduce((sum, l) => sum + l.views_count, 0), href: "/dashboard/listings" },
    { label: "محادثات غير مقروءة", value: badges.messages, href: "/dashboard/messages" },
    { label: "في المفضلة", value: favorites.size, href: "/dashboard/favorites" },
  ];
  return (
    <>
      <PageTitle title={`أهلاً ${viewer.displayName}`}><Link href="/sell" className="btn btn-primary"><Plus className="size-4.5" aria-hidden="true" />أضف إعلان</Link></PageTitle>
      {/* New accounts start with a generated name, so a real name is never made public without asking. */}
      {viewer.needsName && (
        <p className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-sage-100 px-4 py-3">
          اختر الاسم الذي يظهر للناس في إعلاناتك.<Link href="/dashboard/settings" className="btn btn-sm btn-primary">اختيار الاسم</Link>
        </p>
      )}
      {renewable > 0 && (
        <p className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-gold-300 px-4 py-3">
          لديك إعلانات انتهت مدتها أو قاربت على الانتهاء، وعددها {formatNumber(renewable)}.<Link href="/dashboard/listings?status=renewable" className="btn btn-sm btn-primary">تجديدها مجاناً</Link>
        </p>
      )}
      <ul className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {stats.map(({ label, value, href }) => (
          <li key={label}><Link href={href} className="panel block h-full p-4 hover:border-navy">
            <span className="block font-display text-3xl font-semibold">{formatNumber(value)}</span><span className="text-sm text-muted">{label}</span>
          </Link></li>
        ))}
      </ul>
      <h2 className="mt-10 mb-4 text-xl">آخر إعلاناتك</h2>
      {listings.length > 0
        ? <ul className="panel divide-y divide-line">{listings.slice(0, 3).map((l) => <MyListingRow key={l.id} listing={l} />)}</ul>
        : <EmptyState title="لا توجد لديك إعلانات" text="صوّر غرضك واكتب سعره، وسيظهر للمشترين مباشرة." action={{ href: "/sell", label: "أضف إعلان" }} />}
    </>
  );
}
