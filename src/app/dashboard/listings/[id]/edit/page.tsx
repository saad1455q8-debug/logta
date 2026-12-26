import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getT } from "@/lib/i18n/server";
import { ListingForm } from "@/components/listing-form";
import { PageTitle } from "@/components/ui";
import { requireViewer } from "@/lib/auth";
import { getCategories, getDetails, getLocations, unwrap } from "@/lib/queries";
import { createClient } from "@/lib/supabase/server";
import type { Attributes } from "@/lib/types";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("تعديل الإعلان") };
}

export default async function EditListingPage({ params }: { params: Promise<{ id: string }> }) {
  const t = await getT();
  const { id } = await params;
  const viewer = await requireViewer();
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await createClient();
  const [listing, categories, locations, contact, details] = await Promise.all([
    supabase.from("listings").select("*, category:categories(*), images:listing_images(path, position)").eq("id", id).eq("seller_id", viewer.id).neq("status", "removed")
      .order("position", { referencedTable: "listing_images" }).maybeSingle(),
    getCategories(), getLocations(),
    supabase.from("profile_contacts").select("whatsapp_phone").eq("user_id", viewer.id).single(),
    getDetails(),
  ]);
  if (!listing.data) notFound();
  const row = listing.data;
  // A category switched off by an admin must stay selectable for listings already in it.
  const options = categories.some((c) => c.id === row.category_id) ? categories : [...categories, row.category];
  return (
    <>
      <PageTitle title={t("تعديل الإعلان")} />
      <ListingForm userId={viewer.id} categories={options} {...details} {...locations} whatsappPhone={unwrap(contact).whatsapp_phone?.slice(3) ?? ""}
        initial={{
          id: row.id, categoryId: row.category_id, subcategoryId: row.subcategory_id, attributes: row.attributes as Attributes, title: row.title, description: row.description, price: String(row.price),
          negotiable: row.is_negotiable, condition: row.condition, governorateId: row.governorate_id, areaId: row.area_id,
          allowWhatsapp: row.allow_whatsapp, images: row.images.map((image) => image.path),
        }} />
    </>
  );
}
