import type { Metadata } from "next";
import { getT } from "@/lib/i18n/server";
import { NewListing } from "@/components/listing-form";
import { Notice, PageTitle } from "@/components/ui";
import { requireViewer } from "@/lib/auth";
import { getCategories, getDetails, getLocations, getSettings, unwrap } from "@/lib/queries";
import { createClient } from "@/lib/supabase/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("أضف إعلان") };
}

export default async function SellPage() {
  const t = await getT();
  const viewer = await requireViewer();
  const supabase = await createClient();
  const [categories, locations, contact, settings, details] = await Promise.all([
    getCategories(), getLocations(), supabase.from("profile_contacts").select("whatsapp_phone").eq("user_id", viewer.id).single(), getSettings(), getDetails(),
  ]);
  return (
    <div className="mx-auto max-w-2xl px-4 py-8 md:py-12">
      <PageTitle title={t("أضف إعلان")} />
      {!viewer.isBanned && <p className="-mt-4 mb-7 text-muted">{t("النشر مجاني. يبقى إعلانك ظاهراً")} {t.days(settings.listing_days)}{t("، ثم تجدده مجاناً بضغطة.")}</p>}
      {viewer.isBanned
        ? <Notice tone="error">{t("حسابك موقوف، ولا يمكنك نشر إعلانات.")}</Notice>
        : <NewListing userId={viewer.id} categories={categories} {...details} {...locations} whatsappPhone={unwrap(contact).whatsapp_phone?.slice(3) ?? ""} />}
    </div>
  );
}
