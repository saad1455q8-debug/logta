import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { RichText } from "@/components/rich-text";
import { formatDate } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

type Props = { params: Promise<{ slug: string }> };

const getPage = cache(async (slug: string) => {
  const supabase = await createClient();
  const { data, error } = await supabase.from("site_pages").select().eq("slug", slug).maybeSingle();
  if (error) throw new Error(error.message);
  return data ?? notFound();
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: (await getPage((await params).slug)).title };
}

export default async function ContentPage({ params }: Props) {
  const page = await getPage((await params).slug);
  return (
    <article className="mx-auto max-w-2xl px-4 py-10 md:py-14">
      <h1 className="text-3xl md:text-4xl">{page.title}</h1>
      <p className="mt-2 text-sm text-muted">آخر تحديث: {formatDate(page.updated_at)}</p>
      <div className="mt-6"><RichText text={page.body} /></div>
    </article>
  );
}
