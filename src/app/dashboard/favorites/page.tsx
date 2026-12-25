import type { Metadata } from "next";
import { getT } from "@/lib/i18n/server";
import { ListingGrid } from "@/components/listing-card";
import { EmptyState, PageTitle } from "@/components/ui";
import { requireViewer } from "@/lib/auth";
import { formatNumber } from "@/lib/format";
import { getFavoriteIds, unwrap } from "@/lib/queries";
import { createClient } from "@/lib/supabase/server";
import type { ListingCard } from "@/lib/types";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("المفضلة") };
}

export default async function FavoritesPage() {
  const t = await getT();
  await requireViewer();
  const supabase = await createClient();
  const favorites = await getFavoriteIds();
  // The newest 100 keeps the request URL within limits.
  const recent = unwrap(await supabase.from("favorites").select("listing_id").order("created_at", { ascending: false }).limit(100)).map((row) => row.listing_id);
  const rows = recent.length
    ? (unwrap(await supabase.from("listing_cards").select().in("id", recent).in("state", ["active", "expiring"]).eq("is_hidden", false)) as ListingCard[])
    : [];
  const listings = rows.sort((a, b) => recent.indexOf(a.id) - recent.indexOf(b.id));
  return (
    <>
      <PageTitle title={t("المفضلة")} />
      {rows.length > 0 && recent.length > rows.length && <p className="mb-5 text-sm text-muted">{t("إعلانات محفوظة لم تعد متاحة:")} {formatNumber(recent.length - rows.length)}.</p>}
      {listings.length > 0
        ? <ListingGrid listings={listings} favorites={favorites} signedIn />
        : <EmptyState title={t("لا توجد إعلانات محفوظة")} text={t("اضغط القلب على أي إعلان لتجده هنا. الإعلانات المباعة أو المتوقفة أو المنتهية لا تظهر.")} action={{ href: "/search", label: t("تصفح الإعلانات") }} />}
    </>
  );
}
