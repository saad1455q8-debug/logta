import Image from "next/image";
import Link from "next/link";
import { ImageOff, MapPin } from "lucide-react";
import { formatAge, formatPrice, thumbUrl } from "@/lib/format";
import { CONDITIONS } from "@/lib/labels";
import type { ListingCard as Listing } from "@/lib/types";
import { FavoriteButton } from "./favorite-button";

export function Cover({ path, alt, className = "" }: { path: string | null; alt: string; className?: string }) {
  if (!path) return <span className={`grid place-items-center bg-sage-100 text-sage ${className}`}><ImageOff className="size-7" aria-hidden="true" /></span>;
  return <Image src={thumbUrl(path)} alt={alt} width={480} height={360} className={`bg-sage-100 object-cover ${className}`} />;
}

export function ListingCard({ listing, favorite, signedIn }: { listing: Listing; favorite: boolean; signedIn: boolean }) {
  return (
    <article className="group relative">
      <div className="relative overflow-hidden rounded-2xl">
        <Cover path={listing.cover_path} alt="" className="aspect-[4/3] w-full transition-transform duration-300 group-hover:scale-[1.03]" />
        {listing.is_featured && <span className="badge absolute start-3 top-3 bg-gold text-navy">مميز</span>}
      </div>
      <div className="px-1 pt-3">
        <p className="text-lg font-semibold">{formatPrice(listing.price)}</p>
        <h3 className="mt-0.5 line-clamp-2 font-sans text-[0.95rem] font-medium">
          <Link href={`/listing/${listing.id}`} className="after:absolute after:inset-0 after:rounded-2xl">{listing.title}</Link>
        </h3>
        <p className="mt-1.5 flex items-center gap-1 text-sm text-muted">
          <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate">{listing.area_name}</span>
          <span className="ms-auto shrink-0">{formatAge(listing.created_at)}</span>
        </p>
        {listing.condition && <p className="mt-1 text-sm text-sage-ink">{CONDITIONS[listing.condition]}</p>}
      </div>
      <div className="absolute end-3 top-3"><FavoriteButton listingId={listing.id} initial={favorite} signedIn={signedIn} /></div>
    </article>
  );
}

export function ListingGrid({ listings, favorites, signedIn }: { listings: Listing[]; favorites: Set<string>; signedIn: boolean }) {
  return (
    <ul className="grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-3 lg:grid-cols-4 lg:gap-x-6">
      {listings.map((listing) => (
        <li key={listing.id}><ListingCard listing={listing} favorite={favorites.has(listing.id)} signedIn={signedIn} /></li>
      ))}
    </ul>
  );
}
