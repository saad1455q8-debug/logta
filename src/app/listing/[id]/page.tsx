import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { MapPin, Pencil, ShieldAlert } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { ContactSeller } from "@/components/contact-seller";
import { FavoriteButton } from "@/components/favorite-button";
import { Gallery } from "@/components/gallery";
import { ListingGrid } from "@/components/listing-card";
import { RecordView, ShareButton } from "@/components/listing-extras";
import { ReportButton } from "@/components/report-button";
import { Notice } from "@/components/ui";
import { getViewer } from "@/lib/auth";
import { formatAge, formatDate, formatNumber, formatPrice, imageUrl } from "@/lib/format";
import { CONDITIONS, STATUSES } from "@/lib/labels";
import { getFavoriteIds, getLatest, unwrap } from "@/lib/queries";
import { createClient } from "@/lib/supabase/server";

type Props = { params: Promise<{ id: string }> };

const getListing = cache(async (id: string) => {
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("listings")
    .select(`*, category:categories(id, slug, name_ar), area:areas!listings_area_id_governorate_id_fkey(name_ar, governorate:governorates(name_ar)),
      seller:profiles!listings_seller_id_fkey(id, username, display_name, avatar_path, created_at), images:listing_images(path, position)`)
    .eq("id", id)
    .order("position", { referencedTable: "listing_images" })
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data ?? notFound();
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const listing = await getListing((await params).id);
  const description = listing.description.slice(0, 160);
  const images = listing.images[0] ? [imageUrl(listing.images[0].path)] : undefined;
  return {
    title: `${listing.title} - ${formatPrice(listing.price)}`,
    description,
    alternates: { canonical: `/listing/${listing.id}` },
    openGraph: { title: listing.title, description, images },
  };
}

export default async function ListingPage({ params }: Props) {
  const listing = await getListing((await params).id);
  const { seller, category, area } = listing;
  const supabase = await createClient();
  const [viewer, favorites, similar, whatsapp] = await Promise.all([
    getViewer(), getFavoriteIds(), getLatest(4, { category: category.id, exclude: listing.id }),
    supabase.rpc("listing_has_whatsapp", { p_listing: listing.id }),
  ]);
  const isOwner = viewer?.id === seller.id;
  const isLive = listing.status === "active" && !listing.is_hidden;
  const facts = [
    ["القسم", category.name_ar],
    ...(listing.condition ? [["الحالة", CONDITIONS[listing.condition]]] : []),
    ["المحافظة", area.governorate.name_ar],
    ["المنطقة", area.name_ar],
    ["تاريخ النشر", formatDate(listing.created_at)],
    ["المشاهدات", formatNumber(listing.views_count)],
  ];

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 md:py-10">
      {isLive && !isOwner && <RecordView listingId={listing.id} />}
      <nav aria-label="مسار الصفحة" className="mb-5 text-sm text-muted">
        <Link href="/" className="hover:text-navy">الرئيسية</Link> <span aria-hidden="true">/</span>{" "}
        <Link href={`/category/${category.slug}`} className="hover:text-navy">{category.name_ar}</Link>
      </nav>
      {!isLive && (
        <div className="mb-5"><Notice tone="info">
          هذا الإعلان غير ظاهر للآخرين. حالته: {STATUSES[listing.status]}.{listing.removal_reason && ` السبب: ${listing.removal_reason}`}
        </Notice></div>
      )}

      <div className="grid gap-8 lg:grid-cols-[1.5fr_1fr] lg:gap-10">
        <div className="min-w-0">
          <Gallery paths={unwrap({ data: listing.images, error: null }).map((image) => image.path)} title={listing.title} />
          <section className="mt-8 max-lg:hidden"><Description text={listing.description} /></section>
        </div>

        <div className="min-w-0 space-y-6">
          <div>
            <h1 className="text-2xl md:text-[1.75rem]">{listing.title}</h1>
            <p className="mt-3 flex flex-wrap items-center gap-3">
              <span className="text-3xl font-semibold">{formatPrice(listing.price)}</span>
              {listing.is_negotiable && <span className="badge bg-gold-300">قابل للتفاوض</span>}
            </p>
            <p className="mt-2 flex items-center gap-1.5 text-muted"><MapPin className="size-4" aria-hidden="true" />{area.name_ar}، {area.governorate.name_ar} <span aria-hidden="true">·</span> {formatAge(listing.created_at)}</p>
          </div>

          <div className="flex gap-3">
            {isOwner
              ? listing.status !== "removed" && <Link href={`/dashboard/listings/${listing.id}/edit`} className="btn btn-outline flex-1"><Pencil className="size-5" aria-hidden="true" />تعديل الإعلان</Link>
              : <FavoriteButton listingId={listing.id} initial={favorites.has(listing.id)} signedIn={!!viewer} withLabel />}
            <ShareButton title={listing.title} />
          </div>

          <div className="panel p-5">
            <Link href={`/u/${seller.username}`} className="flex items-center gap-3">
              <Avatar name={seller.display_name} path={seller.avatar_path} size={48} />
              <span><span className="block font-medium">{seller.display_name}</span><span className="text-sm text-muted">عضو منذ {formatDate(seller.created_at)}</span></span>
            </Link>
            {!isOwner && isLive && <div className="mt-5"><ContactSeller listingId={listing.id} signedIn={!!viewer} hasWhatsapp={whatsapp.data === true} /></div>}
          </div>

          <section className="lg:hidden"><Description text={listing.description} /></section>

          <dl className="panel divide-y divide-line px-5">
            {facts.map(([name, value]) => <div key={name} className="flex justify-between gap-4 py-3"><dt className="text-muted">{name}</dt><dd className="font-medium">{value}</dd></div>)}
          </dl>

          {!isOwner && (
            <div className="text-sm">
              <p className="flex gap-2.5 text-muted"><ShieldAlert className="mt-0.5 size-5 shrink-0 text-sage" aria-hidden="true" /><span>لا تحوّل أي مبلغ قبل استلام الغرض وفحصه. <Link href="/p/safety" className="link">نصائح الأمان</Link></span></p>
              <div className="mt-2"><ReportButton target="listing" id={listing.id} signedIn={!!viewer} /></div>
            </div>
          )}
        </div>
      </div>

      {similar.length > 0 && (
        <section className="mt-16">
          <h2 className="mb-5 text-2xl">إعلانات من نفس القسم</h2>
          <ListingGrid listings={similar} favorites={favorites} signedIn={!!viewer} />
        </section>
      )}
    </div>
  );
}

function Description({ text }: { text: string }) {
  return <><h2 className="text-xl">الوصف</h2><p className="mt-3 break-words whitespace-pre-line">{text}</p></>;
}
