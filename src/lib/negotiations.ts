import "server-only";
import { unwrap } from "./queries";
import { createClient } from "./supabase/server";
import type { Deal, Offer } from "./types";

type Person = { id: string; username: string; display_name: string; avatar_path: string | null };
/** Everything between one buyer and one seller about one listing. */
export type Negotiation = {
  key: string;
  listing: { id: string; title: string; price: number; cover: string | null } | null;
  title: string;
  buyer: Person;
  seller: Person;
  offers: Offer[];
  deal: Deal | null;
  reviewed: boolean;
  chatId: string | null;
  updatedAt: string;
};

const PEOPLE = "id, username, display_name, avatar_path";
const REVIEW_DAYS = 60;

/** The viewer's own negotiations, newest first. The database returns only those they are part of. */
export async function getNegotiations(viewerId: string, listingId?: string): Promise<Negotiation[]> {
  const supabase = await createClient();
  let offers = supabase.from("offers").select(`*, listing:listings(id, title, price, images:listing_images(path, position)),
    buyer:profiles!offers_buyer_id_fkey(${PEOPLE}), seller:profiles!offers_seller_id_fkey(${PEOPLE})`).order("created_at", { ascending: false }).limit(200);
  let deals = supabase.from("deals").select(`*, listing:listings(id, title, price, images:listing_images(path, position)), reviews(id),
    buyer:profiles!deals_buyer_id_fkey(${PEOPLE}), seller:profiles!deals_seller_id_fkey(${PEOPLE})`).order("created_at", { ascending: false }).limit(100);
  let chats = supabase.from("conversations").select("id, listing_id, buyer_id").limit(500);
  if (listingId) {
    offers = offers.eq("listing_id", listingId);
    deals = deals.eq("listing_id", listingId);
    chats = chats.eq("listing_id", listingId);
  }
  const [offerRows, dealRows, chatRows] = await Promise.all([offers, deals, chats].map(async (query) => unwrap(await query))) as
    [Awaited<typeof offers>["data"] & object, Awaited<typeof deals>["data"] & object, Awaited<typeof chats>["data"] & object];

  const groups = new Map<string, Negotiation>();
  const cover = (listing: { id: string; title: string; price: number; images: { path: string; position: number }[] } | null) => listing && {
    id: listing.id, title: listing.title, price: listing.price, cover: listing.images.toSorted((a, b) => a.position - b.position)[0]?.path ?? null,
  };
  for (const { listing, buyer, seller, reviews, ...deal } of dealRows) {
    const key = deal.listing_id ? `${deal.listing_id}:${deal.buyer_id}` : deal.id;
    // The newest one speaks for the pair; an older one was cancelled.
    if (groups.has(key)) continue;
    groups.set(key, { key, listing: cover(listing), title: deal.listing_title, buyer, seller, offers: [], deal, chatId: null,
      reviewed: [reviews].flat().some(Boolean), updatedAt: deal.completed_at ?? deal.cancelled_at ?? deal.created_at });
  }
  for (const { listing, buyer, seller, ...offer } of offerRows) {
    const key = `${offer.listing_id}:${offer.buyer_id}`;
    const group = groups.get(key) ?? { key, listing: cover(listing), title: listing?.title ?? "", buyer, seller, offers: [], deal: null, chatId: null, reviewed: false, updatedAt: offer.created_at };
    // The database marks an offer as expired the next time someone touches the listing; here it is already over.
    group.offers.unshift(offer.status === "pending" && Date.parse(offer.expires_at) <= Date.now() ? { ...offer, status: "expired" } : offer);
    if (offer.created_at > group.updatedAt) group.updatedAt = offer.created_at;
    // A new round after a cancelled agreement.
    if (group.deal?.cancelled_at && offer.created_at > group.deal.cancelled_at) group.deal = null;
    groups.set(key, group);
  }
  for (const chat of chatRows) {
    const group = groups.get(`${chat.listing_id}:${chat.buyer_id}`);
    if (group) group.chatId = chat.id;
  }
  return [...groups.values()].filter((g) => viewerId === g.buyer.id || viewerId === g.seller.id).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export const pendingOffer = ({ offers }: Negotiation) => offers.findLast((o) => o.status === "pending");
export const canReview = ({ deal, buyer, reviewed }: Negotiation, viewerId: string) =>
  !!deal?.completed_at && buyer.id === viewerId && !reviewed && Date.now() - Date.parse(deal.completed_at) < REVIEW_DAYS * 86_400_000;

/** "you": waits for this person. "them": waits for the other. "done": nothing left to do. */
export function turnOf(negotiation: Negotiation, viewerId: string): "you" | "them" | "done" {
  const { deal, seller } = negotiation;
  const isSeller = seller.id === viewerId;
  if (deal && !deal.cancelled_at) {
    if (deal.completed_at) return canReview(negotiation, viewerId) ? "you" : "done";
    return (isSeller ? deal.seller_confirmed_at : deal.buyer_confirmed_at) ? "them" : "you";
  }
  const offer = pendingOffer(negotiation);
  return offer ? (offer.by_seller === isSeller ? "them" : "you") : "done";
}
