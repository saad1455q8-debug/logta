import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { getT } from "@/lib/i18n/server";
import { Avatar } from "@/components/avatar";
import { ListingGrid } from "@/components/listing-card";
import { ReportButton } from "@/components/report-button";
import { EmptyState } from "@/components/ui";
import { getViewer } from "@/lib/auth";
import { getFavoriteIds, getLatest } from "@/lib/queries";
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
  const [viewer, favorites, listings] = await Promise.all([getViewer(), getFavoriteIds(), getLatest(100, { seller: profile.id })]);
  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <header className="flex flex-wrap items-center gap-5 border-b border-line pb-8">
        <Avatar name={profile.display_name} path={profile.avatar_path} size={88} />
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl md:text-3xl"><bdi>{profile.display_name}</bdi></h1>
          <p className="text-muted"><bdi>@{profile.username as string}</bdi> <span aria-hidden="true">·</span> {t("عضو منذ")} {t.date(profile.created_at)}</p>
          {profile.bio && <p className="mt-3 max-w-2xl break-words whitespace-pre-line">{profile.bio}</p>}
        </div>
        {viewer?.id !== profile.id && <ReportButton target="user" id={profile.id} signedIn={!!viewer} />}
      </header>
      <h2 className="mt-8 mb-5 text-2xl">{t("الإعلانات")}</h2>
      {listings.length > 0
        ? <ListingGrid listings={listings} favorites={favorites} signedIn={!!viewer} />
        : <EmptyState title={t("لا توجد إعلانات حالياً")} text={t("لم ينشر هذا المستخدم إعلانات نشطة.")} />}
    </div>
  );
}
