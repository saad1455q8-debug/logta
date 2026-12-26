import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { getT } from "@/lib/i18n/server";
import { Avatar } from "@/components/avatar";
import { FollowButton } from "@/components/follow-button";
import { Link } from "@/components/link";
import { ListingGrid } from "@/components/listing-card";
import { Rating, Stars } from "@/components/rating";
import { ReportButton } from "@/components/report-button";
import { EmptyState } from "@/components/ui";
import { getViewer } from "@/lib/auth";
import { getFavoriteIds, getLatest, unwrap } from "@/lib/queries";
import { createClient } from "@/lib/supabase/server";

type Props = { params: Promise<{ username: string }> };

const getProfile = cache(async (username: string) => {
  if (!/^\w{3,20}$/.test(username)) notFound();
  const supabase = await createClient();
  const { data, error } = await supabase.from("profiles").select().eq("username", username).maybeSingle();
  if (error) throw new Error(error.message);
  return data ?? notFound();
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const profile = await getProfile((await params).username);
  return { title: profile.display_name, description: profile.bio || undefined };
}

export default async function ProfilePage({ params }: Props) {
  const t = await getT();
  const profile = await getProfile((await params).username);
  const supabase = await createClient();
  const viewer = await getViewer();
  const [favorites, listings, rating, reviewRows, follow] = await Promise.all([
    getFavoriteIds(), getLatest(100, { seller: profile.id }),
    supabase.from("seller_ratings").select("average, total").eq("seller_id", profile.id).maybeSingle(),
    supabase.from("reviews").select("id, rating, comment, created_at, reviewer:profiles!reviews_reviewer_id_fkey(id, username, display_name)")
      .eq("seller_id", profile.id).eq("is_hidden", false).eq("author_banned", false).order("created_at", { ascending: false }).limit(50),
    viewer ? supabase.from("follows").select("seller_id").eq("seller_id", profile.id).maybeSingle() : null,
  ]);
  const reviews = unwrap(reviewRows);
  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <header className="flex flex-wrap items-center gap-5 border-b border-line pb-8">
        <Avatar name={profile.display_name} path={profile.avatar_path} size={88} />
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl md:text-3xl"><bdi>{profile.display_name}</bdi></h1>
          <p className="text-muted"><bdi>@{profile.username as string}</bdi> <span aria-hidden="true">·</span> {t("عضو منذ")} {t.date(profile.created_at)}</p>
          <p className="mt-1.5"><Rating rating={rating.data} /></p>
          {profile.bio && <p className="mt-3 max-w-2xl break-words whitespace-pre-line">{profile.bio}</p>}
        </div>
        {viewer?.id !== profile.id && (
          <div className="flex flex-wrap items-center gap-2">
            <FollowButton sellerId={profile.id} initial={!!follow?.data} signedIn={!!viewer} className="btn btn-primary btn-sm [&_svg]:text-current" />
            <ReportButton target="user" id={profile.id} signedIn={!!viewer} />
          </div>
        )}
      </header>
      <h2 className="mt-8 mb-5 text-2xl">{t("الإعلانات")}</h2>
      {listings.length > 0
        ? <ListingGrid listings={listings} favorites={favorites} signedIn={!!viewer} />
        : <EmptyState title={t("لا توجد إعلانات حالياً")} text={t("لم ينشر هذا المستخدم إعلانات نشطة.")} />}
      <section aria-labelledby="reviews" className="mt-12 max-w-3xl">
        <h2 id="reviews" className="text-2xl">{t("تقييمات المشترين")}</h2>
        <p className="mt-1 mb-5 text-sm text-muted">{t("لا يكتب التقييم إلا مشترٍ أكّد هو والبائع إتمام البيع على لُقطة.")}</p>
        {reviews.length === 0 ? <p className="panel p-5 text-muted">{t("لا توجد تقييمات بعد")}</p> : (
          <ul className="panel divide-y divide-line">
            {reviews.map((review) => (
              <li key={review.id} className="p-5">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <Stars value={review.rating} /><Link href={`/u/${review.reviewer.username}`} className="font-medium hover:underline"><bdi>{review.reviewer.display_name}</bdi></Link>
                  <span className="text-sm text-muted">{t.age(review.created_at)}</span>
                  {viewer?.id !== review.reviewer.id && <span className="ms-auto"><ReportButton target="review" id={String(review.id)} signedIn={!!viewer} compact /></span>}
                </div>
                {review.comment && <p dir="auto" className="mt-2 break-words whitespace-pre-line">{review.comment}</p>}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
