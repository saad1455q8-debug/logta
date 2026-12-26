import Image from "next/image";
import { ImageOff, MapPin, Star } from "lucide-react";
import { Link } from "@/components/link";
import type { DemoListing } from "@/lib/demos";
import { cardAttributes } from "@/lib/attributes";
import { thumbUrl } from "@/lib/format";
import { getT } from "@/lib/i18n/server";
import { CONDITIONS } from "@/lib/labels";
import { getDetails } from "@/lib/queries";
import type { Condition, ListingCard as Listing } from "@/lib/types";
import { FavoriteButton } from "./favorite-button";

export function Cover({ path, alt, className = "" }: { path: string | null; alt: string; className?: string }) {
  if (!path) return <span className={`grid place-items-center bg-tint text-accent ${className}`}><ImageOff className="size-7" aria-hidden="true" /></span>;
  return <Image src={path.startsWith("/") ? path : thumbUrl(path)} alt={alt} width={480} height={360} className={`bg-tint object-cover ${className}`} />;
}

type Shell = { href: string; cover: string | null; title: string; price: number; condition: Condition | null; place: string; end: string; details?: string; mark?: React.ReactNode; action?: React.ReactNode };

/** One shape for every card, whatever the photo's proportions or the title's length. */
async function Card({ href, cover, title, price, condition, place, end, details, mark, action }: Shell) {
  const t = await getT();
  return (
    <article className="panel group relative flex h-full flex-col overflow-hidden transition duration-200 hover:-translate-y-0.5 hover:shadow-lift">
      <div className="relative overflow-hidden">
        <Cover path={cover} alt="" className="aspect-[4/3] w-full transition-transform duration-500 group-hover:scale-[1.04]" />
        {mark && <div className="absolute start-2.5 top-2.5">{mark}</div>}
      </div>
      <div className="flex flex-1 flex-col p-3 sm:p-3.5">
        <p className="font-display text-[1.05rem] font-semibold sm:text-lg">{t.price(price)}</p>
        <h3 className="mt-1 line-clamp-2 min-h-[2lh] font-sans text-[0.93rem] leading-normal font-medium tracking-normal text-wrap">
          <Link href={href} className="after:absolute after:inset-0 after:rounded-2xl"><bdi>{title}</bdi></Link>
        </h3>
        <p className="mt-2 flex min-h-6 flex-wrap items-center gap-x-2 gap-y-1 text-xs">{condition && <span className="badge bg-tint text-muted">{t(CONDITIONS[condition])}</span>}{details && <span className="text-muted">{details}</span>}</p>
        <p className="mt-auto flex items-center gap-1 pt-2 text-xs text-muted">
          <MapPin className="size-3.5 shrink-0" aria-hidden="true" /><span className="truncate">{place}</span><span className="ms-auto shrink-0 ps-1">{end}</span>
        </p>
      </div>
      {action && <div className="absolute end-2.5 top-2.5">{action}</div>}
    </article>
  );
}

async function ListingCard({ listing, favorite, signedIn }: { listing: Listing; favorite: boolean; signedIn: boolean }) {
  const t = await getT();
  return (
    <Card href={`/listing/${listing.id}`} cover={listing.cover_path} title={listing.title} price={listing.price} condition={listing.condition}
      place={t.pick(listing.area_name, listing.area_name_en)} end={t.age(listing.created_at)}
      details={cardAttributes(t, (await getDetails()).fields, listing.category_id, listing.attributes)}
      mark={listing.is_featured && <span className="badge bg-gold text-navy shadow-sm"><Star className="size-3 fill-current" aria-hidden="true" />{t("مميز")}</span>}
      action={<FavoriteButton listingId={listing.id} initial={favorite} signedIn={signedIn} />} />
  );
}

async function DemoCard({ demo }: { demo: DemoListing }) {
  const t = await getT();
  return (
    <Card href={`/demo/${demo.key}`} cover={demo.photos ? `/demo/${demo.key}-1_t.webp` : null} title={t.pick(demo.title_ar, demo.title_en)} price={demo.price} condition={demo.condition}
      place={demo.area ? t.label(demo.area) : ""} end="" mark={<DemoMark />} />
  );
}

export async function DemoMark() {
  return <span className="badge bg-navy/85 text-ivory shadow-sm ring-1 ring-white/20 backdrop-blur-sm">{(await getT())("إعلان تجريبي")}</span>;
}

/** Real listings first; the demonstration ones only ever follow them. */
export function ListingGrid({ listings, demos = [], favorites, signedIn }: { listings: Listing[]; demos?: DemoListing[]; favorites: Set<string>; signedIn: boolean }) {
  return (
    <ul className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
      {listings.map((listing) => <li key={listing.id}><ListingCard listing={listing} favorite={favorites.has(listing.id)} signedIn={signedIn} /></li>)}
      {demos.map((demo) => <li key={demo.key}><DemoCard demo={demo} /></li>)}
    </ul>
  );
}
