import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { alternates, getT } from "@/lib/i18n/server";
import { RichText } from "@/components/rich-text";
import { createClient } from "@/lib/supabase/server";

type Props = { params: Promise<{ slug: string }> };

const getPage = cache(async (slug: string) => {
  const supabase = await createClient();
  const { data, error } = await supabase.from("site_pages").select().eq("slug", slug).maybeSingle();
  if (error) throw new Error(error.message);
  return data ?? notFound();
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getT();
  const page = await getPage((await params).slug);
  return { title: t.pick(page.title, page.title_en), alternates: await alternates(`/p/${page.slug}`) };
}

export default async function ContentPage({ params }: Props) {
  const t = await getT();
  const page = await getPage((await params).slug);
  return (
    <article className="mx-auto max-w-2xl px-4 py-10 md:py-14">
      <h1 className="text-3xl md:text-4xl">{t.pick(page.title, page.title_en)}</h1>
      <p className="mt-2 text-sm text-muted">{t("آخر تحديث:")} {t.date(page.updated_at)}</p>
      <div className="mt-6"><RichText text={t.pick(page.body, page.body_en)} /></div>
    </article>
  );
}
