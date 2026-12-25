import type { Metadata } from "next";
import { alternates, getT } from "@/lib/i18n/server";
import { Link } from "@/components/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { ChevronRight, Clock, MapPin, Pencil, ShieldAlert, Star } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { ContactSeller } from "@/components/contact-seller";
import { FavoriteButton } from "@/components/favorite-button";
import { Gallery } from "@/components/gallery";
import { Breadcrumb, Description, Facts } from "@/components/listing-parts";
import { ListingGrid } from "@/components/listing-card";
import { canRenew, ExpiryDates, RenewButton } from "@/components/listing-expiry";
import { RecordView, ShareButton } from "@/components/listing-extras";
import { ReportButton } from "@/components/report-button";
import { Notice } from "@/components/ui";
import { getViewer } from "@/lib/auth";
import { SITE_URL } from "@/lib/env";
import { getDemos } from "@/lib/demos";
import { formatNumber, imageUrl, isFeatured, listingState, thumbUrl } from "@/lib/format";
import { CONDITIONS, STATES } from "@/lib/labels";
import { getFavoriteIds, getLatest, getSettings, unwrap } from "@/lib/queries";
import { createClient } from "@/lib/supabase/server";

type Props = { params: Promise<{ id: string }> };

const getListing = cache(async (id: string) => {
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("listings")
    .select(`*, category:categories(id, slug, name_ar, name_en), area:areas!listings_area_id_governorate_id_fkey(name_ar, name_en, governorate:governorates(name_ar, name_en)),
      seller:profiles!listings_seller_id_fkey(id, username, display_name, avatar_path, created_at), images:listing_images(path, position)`)
    .eq("id", id)
    .order("position", { referencedTable: "listing_images" })
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data ?? notFound();
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getT();
  const listing = await getListing((await params).id);
  const place = t("{0}، {1}", t.label(listing.area), t.label(listing.area.governorate));
  const description = t("{0} في {1}. {2}", t.price(listing.price), place, listing.description.replace(/\s+/g, " ")).slice(0, 160);
  const images = listing.images[0] ? [imageUrl(listing.images[0].path)] : undefined;
  return {
    title: `${listing.title} - ${t.price(listing.price)}`,
    description,
    alternates: await alternates(`/listing/${listing.id}`),
    openGraph: { title: `${listing.title} - ${t.price(listing.price)}`, description, images, url: t.path(`/listing/${listing.id}`) },
  };
}

export default async function ListingPage({ params }: Props) {
  const t = await getT();
  const listing = await getListing((await params).id);
  const { seller, category, area } = listing;
  const supabase = await createClient();
  const [viewer, settings, favorites, similar, whatsapp, demos] = await Promise.all([
    getViewer(), getSettings(), getFavoriteIds(), getLatest(4, { category: category.id, exclude: listing.id }),
    supabase.rpc("listing_has_whatsapp", { p_listing: listing.id }), getDemos(),
  ]);
  const examples = demos.filter((demo) => demo.category.slug === category.slug).slice(0, Math.max(0, 4 - similar.length));
  const isOwner = viewer?.id === seller.id;
  const state = listingState(listing, settings.notice_days);
  const isLive = (state === "active" || state === "expiring") && !listing.is_hidden;
  const facts = [
    [t("القسم"), t.label(category)],
    ...(listing.condition ? [[t("الحالة"), t(CONDITIONS[listing.condition])]] : []),
    [t("المحافظة"), t.label(area.governorate)],
    [t("المنطقة"), t.label(area)],
    [t("تاريخ النشر"), t.date(listing.created_at)],
    [t("المشاهدات"), formatNumber(listing.views_count)],
  ];

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 md:py-10">
      {isLive && !isOwner && <RecordView listingId={listing.id} />}
      <Breadcrumb category={category} />
      {!isLive && (
        <div className="mb-5"><Notice tone="info">
          {t("هذا الإعلان غير ظاهر للآخرين. حالته:")} {t(STATES[state])}.{listing.removal_reason && <> {t("السبب:")} {listing.removal_reason}</>}
        </Notice></div>
      )}

      {isLive && <StructuredData listing={listing} />}
      {isOwner && (
        <div className="panel mb-6 flex flex-wrap items-center justify-between gap-3 px-5 py-3">
          <span><span className="font-medium">{t("إعلانك")}</span><ExpiryDates listing={{ ...listing, state }} /></span>
          {canRenew(state) && <RenewButton id={listing.id} className="btn btn-gold" />}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[1.45fr_1fr] lg:gap-10">
        <div className="min-w-0">
          <Gallery photos={unwrap({ data: listing.images, error: null }).map(({ path }) => ({ full: imageUrl(path), thumb: thumbUrl(path) }))} title={listing.title} />
          <div className="mt-8 space-y-6 max-lg:hidden"><Description text={listing.description} /><Facts facts={facts} /></div>
        </div>

        <div className="min-w-0 space-y-5">
          <div>
            {isFeatured(listing.featured_until) && <span className="badge mb-2 bg-gold text-navy"><Star className="size-3 fill-current" aria-hidden="true" />{t("مميز")}</span>}
            <h1 className="text-[1.4rem] break-words md:text-[1.7rem]"><bdi>{listing.title}</bdi></h1>
            <p className="mt-2 flex flex-wrap items-center gap-3">
              <span className="font-display text-3xl font-bold tracking-tight md:text-4xl">{t.price(listing.price)}</span>
              {listing.is_negotiable && <span className="badge bg-gold-soft">{t("قابل للتفاوض")}</span>}
              {listing.condition && <span className="badge bg-tint">{t(CONDITIONS[listing.condition])}</span>}
            </p>
            <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
              <span className="inline-flex items-center gap-1.5"><MapPin className="size-4" aria-hidden="true" />{t("{0}، {1}", t.label(area), t.label(area.governorate))}</span>
              <span className="inline-flex items-center gap-1.5"><Clock className="size-4" aria-hidden="true" />{t("نُشر")} {t.age(listing.created_at)}</span>
            </p>
          </div>

          <div className="flex gap-3">
            {isOwner
              ? listing.status !== "removed" && <Link href={`/dashboard/listings/${listing.id}/edit`} className="btn btn-outline flex-1"><Pencil className="size-5" aria-hidden="true" />{t("تعديل الإعلان")}</Link>
              : <FavoriteButton listingId={listing.id} initial={favorites.has(listing.id)} signedIn={!!viewer} withLabel />}
            <ShareButton title={listing.title} />
          </div>

          <div className="panel p-5">
            <Link href={`/u/${seller.username}`} className="group flex items-center gap-3.5">
              <span className="rounded-full p-0.5 ring-2 ring-gold"><Avatar name={seller.display_name} path={seller.avatar_path} size={52} /></span>
              <span className="min-w-0 flex-1"><span className="block text-xs text-muted">{t("البائع")}</span><bdi className="block truncate font-display font-semibold group-hover:underline">{seller.display_name}</bdi><span className="block text-sm text-muted">{t("عضو منذ")} {t.date(seller.created_at)}</span></span>
              <ChevronRight className="size-5 text-muted rtl:rotate-180" aria-hidden="true" />
            </Link>
            {!isOwner && isLive && <div className="mt-5 border-t border-line pt-5"><ContactSeller listingId={listing.id} signedIn={!!viewer} hasWhatsapp={whatsapp.data === true} /></div>}
          </div>

          <div className="space-y-5 lg:hidden"><Description text={listing.description} /><Facts facts={facts} /></div>

          {!isOwner && (
            <div className="text-sm">
              <p className="flex gap-2.5 text-muted"><ShieldAlert className="mt-0.5 size-5 shrink-0 text-accent" aria-hidden="true" /><span>{t("لا تحوّل أي مبلغ قبل استلام الغرض وفحصه.")} <Link href="/p/safety" className="link">{t("نصائح الأمان")}</Link></span></p>
              <div className="mt-2"><ReportButton target="listing" id={listing.id} signedIn={!!viewer} /></div>
            </div>
          )}
        </div>
      </div>

      {similar.length + examples.length > 0 && (
        <section className="mt-14">
          <h2 className="mb-5 text-xl md:text-2xl">{t("إعلانات من نفس القسم")}</h2>
          <ListingGrid listings={similar} demos={examples} favorites={favorites} signedIn={!!viewer} />
        </section>
      )}
    </div>
  );
}

/** Lets search engines show the price and photo of a live listing. */
async function StructuredData({ listing }: { listing: Awaited<ReturnType<typeof getListing>> }) {
  const t = await getT();
  const data = {
    "@context": "https://schema.org", "@type": "Product",
    name: listing.title, description: listing.description, category: t.label(listing.category),
    image: listing.images.map((image) => imageUrl(image.path)),
    offers: {
      "@type": "Offer", price: listing.price, priceCurrency: "KWD", url: `${SITE_URL}/listing/${listing.id}`,
      availability: "https://schema.org/InStock", priceValidUntil: listing.expires_at.slice(0, 10),
      itemCondition: `https://schema.org/${listing.condition === "new" ? "NewCondition" : "UsedCondition"}`,
    },
  };
  // "<" is escaped so that a description cannot close the script element.
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}
