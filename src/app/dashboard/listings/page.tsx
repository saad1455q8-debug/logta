import type { Metadata } from "next";
import { getT } from "@/lib/i18n/server";
import { Link } from "@/components/link";
import { Plus } from "lucide-react";
import { canRenew } from "@/components/listing-expiry";
import { MyListingRow } from "@/components/my-listing-row";
import { EmptyState, PageTitle } from "@/components/ui";
import { requireViewer } from "@/lib/auth";
import { STATES } from "@/lib/labels";
import { unwrap } from "@/lib/queries";
import { createClient } from "@/lib/supabase/server";
import type { ListingCard, ListingState } from "@/lib/types";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("إعلاناتي") };
}

export default async function MyListingsPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const t = await getT();
  const viewer = await requireViewer();
  const { status } = await searchParams;
  const supabase = await createClient();
  const all = unwrap(await supabase.from("listing_cards").select().eq("seller_id", viewer.id).order("created_at", { ascending: false })) as ListingCard[];
  const selected = status === "renewable" || (status && Object.hasOwn(STATES, status)) ? status : null;
  const matches = (l: ListingCard, key: string) => (key === "renewable" ? canRenew(l.state) : l.state === key);
  const shown = selected ? all.filter((l) => matches(l, selected)) : all;
  const tabs = [{ key: null, label: t("الكل"), count: all.length },
    ...(Object.keys(STATES) as ListingState[]).map((key) => ({ key, label: t(STATES[key]), count: all.filter((l) => l.state === key).length })).filter((tab) => tab.count)];
  return (
    <>
      <PageTitle title={t("إعلاناتي")}><Link href="/sell" className="btn btn-primary"><Plus className="size-4.5" aria-hidden="true" />{t("أضف إعلان")}</Link></PageTitle>
      {all.length > 0 && (
        <nav aria-label={t("حالة الإعلان")} className="mb-4 flex flex-wrap gap-2">
          {tabs.map(({ key, label, count }) => (
            <Link key={label} href={key ? `?status=${key}` : "/dashboard/listings"} aria-current={selected === key ? "page" : undefined}
              className="btn btn-outline btn-sm aria-[current=page]:border-ink aria-[current=page]:bg-brand aria-[current=page]:text-on-brand">{label} ({count})</Link>
          ))}
        </nav>
      )}
      {shown.length > 0
        ? <ul className="panel divide-y divide-line">{shown.map((l) => <MyListingRow key={l.id} listing={l} />)}</ul>
        : <EmptyState title={t("لا توجد إعلانات هنا")} text={t("إعلاناتك تظهر في هذه الصفحة لتعديلها أو إيقافها.")} action={{ href: "/sell", label: t("أضف إعلان") }} />}
    </>
  );
}
