import type { Metadata } from "next";
import { UserPlus } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { FollowButton } from "@/components/follow-button";
import { Link } from "@/components/link";
import { ListingGrid } from "@/components/listing-card";
import { EmptyState, PageTitle } from "@/components/ui";
import { requireViewer } from "@/lib/auth";
import { formatNumber } from "@/lib/format";
import { getT } from "@/lib/i18n/server";
import { getFavoriteIds, unwrap } from "@/lib/queries";
import { createClient } from "@/lib/supabase/server";
import type { ListingCard } from "@/lib/types";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("المتابَعة") };
}

export default async function FollowingPage() {
  const t = await getT();
  await requireViewer();
  const supabase = await createClient();
  const [rows, followers, favorites] = await Promise.all([
    supabase.from("follows").select("seller:profiles!follows_seller_id_fkey(id, username, display_name, avatar_path)").order("created_at", { ascending: false }),
    supabase.rpc("my_followers"), getFavoriteIds(),
  ]);
  const sellers = unwrap(rows).map((row) => row.seller);
  const listings = sellers.length
    ? unwrap(await supabase.from("listing_cards").select().in("seller_id", sellers.map((s) => s.id)).in("state", ["active", "expiring"]).eq("is_hidden", false)
        .order("created_at", { ascending: false }).limit(24)) as ListingCard[]
    : [];
  return (
    <>
      <PageTitle title={t("المتابَعة")} />
      {!!followers.data && <p className="-mt-3 mb-5 text-muted">{t("عدد من يتابعونك: {0}", formatNumber(followers.data))}</p>}
      {sellers.length === 0 && <EmptyState icon={<UserPlus strokeWidth={1.5} aria-hidden="true" />} title={t("لا تتابع أحداً بعد")} text={t("اضغط «متابعة البائع» في صفحة أي بائع، ونخبرك عندما ينشر إعلاناً جديداً.")} action={{ href: "/search", label: t("تصفح الإعلانات") }} />}
      {sellers.length > 0 && (
        <>
          <ul className="panel mb-8 divide-y divide-line">
            {sellers.map((seller) => (
              <li key={seller.id} className="flex items-center gap-3 p-4">
                <Link href={`/u/${seller.username}`} className="flex min-w-0 flex-1 items-center gap-3"><Avatar name={seller.display_name} path={seller.avatar_path} size={44} /><bdi className="truncate font-medium hover:underline">{seller.display_name}</bdi></Link>
                <FollowButton sellerId={seller.id} initial signedIn />
              </li>
            ))}
          </ul>
          <h2 className="mb-4 text-xl">{t("أحدث إعلاناتهم")}</h2>
          {listings.length > 0 ? <ListingGrid listings={listings} favorites={favorites} signedIn /> : <p className="text-muted">{t("لا توجد إعلانات نشطة عندهم حالياً.")}</p>}
        </>
      )}
    </>
  );
}
