import type { Metadata } from "next";
import { NewListing } from "@/components/listing-form";
import { Notice, PageTitle } from "@/components/ui";
import { requireViewer } from "@/lib/auth";
import { formatDays } from "@/lib/format";
import { getCategories, getLocations, getSettings, unwrap } from "@/lib/queries";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "أضف إعلان" };

export default async function SellPage() {
  const viewer = await requireViewer("/sell");
  const supabase = await createClient();
  const [categories, locations, contact, settings] = await Promise.all([
    getCategories(), getLocations(), supabase.from("profile_contacts").select("whatsapp_phone").eq("user_id", viewer.id).single(), getSettings(),
  ]);
  return (
    <div className="mx-auto max-w-2xl px-4 py-8 md:py-12">
      <PageTitle title="أضف إعلان" />
      {!viewer.isBanned && <p className="-mt-4 mb-7 text-muted">النشر مجاني. يبقى إعلانك ظاهراً {formatDays(settings.listing_days)}، ثم تجدده مجاناً بضغطة.</p>}
      {viewer.isBanned
        ? <Notice tone="error">حسابك موقوف، ولا يمكنك نشر إعلانات.</Notice>
        : <NewListing userId={viewer.id} categories={categories} {...locations} whatsappPhone={unwrap(contact).whatsapp_phone?.slice(3) ?? ""} />}
    </div>
  );
}
