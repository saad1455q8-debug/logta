import type { Metadata } from "next";
import { Camera } from "lucide-react";
import { ListingGrid } from "@/components/listing-card";
import { EmptyState, PageTitle } from "@/components/ui";
import { getViewer } from "@/lib/auth";
import { alternates, getT } from "@/lib/i18n/server";
import { getFavoriteIds, getToday } from "@/lib/queries";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("لقطات اليوم"), description: t("إعلانات حقيقية نُشرت خلال آخر 24 ساعة."), alternates: await alternates("/today") };
}

export default async function TodayPage() {
  const t = await getT();
  const [viewer, favorites, listings] = await Promise.all([getViewer(), getFavoriteIds(), getToday(48)]);
  return (
    <div className="mx-auto max-w-6xl px-4 py-6 md:py-10">
      <PageTitle title={t("لقطات اليوم")} />
      <p className="-mt-3 mb-6 text-muted">{t("إعلانات حقيقية نُشرت خلال آخر 24 ساعة، الأحدث أولاً، وبحد أقصى إعلانين لكل بائع. لا أحد يدفع ليظهر هنا.")}</p>
      {listings.length > 0
        ? <ListingGrid listings={listings} favorites={favorites} signedIn={!!viewer} />
        : <EmptyState icon={<Camera strokeWidth={1.5} aria-hidden="true" />} title={t("لا توجد لقطات جديدة اليوم")} text={t("لم يُنشر إعلان خلال آخر 24 ساعة. تصفح أحدث الإعلانات السابقة، أو كن أول من ينشر اليوم.")} action={{ href: "/search?sort=newest", label: t("أحدث الإعلانات") }} />}
    </div>
  );
}
