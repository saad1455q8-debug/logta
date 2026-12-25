import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DemoForm } from "@/components/admin-forms";
import { Link } from "@/components/link";
import { PageTitle } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { getT } from "@/lib/i18n/server";
import { getCategories, getLocations } from "@/lib/queries";
import { createClient } from "@/lib/supabase/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("تعديل إعلان تجريبي") };
}

export default async function EditDemoPage({ params }: { params: Promise<{ id: string }> }) {
  const t = await getT();
  await requireAdmin();
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id < 1) notFound();
  const supabase = await createClient();
  const [demo, categories, locations] = await Promise.all([supabase.from("demo_listings").select().eq("id", id).maybeSingle(), getCategories(), getLocations()]);
  if (!demo.data) notFound();
  return (
    <>
      <PageTitle title={t("تعديل إعلان تجريبي")}><Link href="/admin/demos" className="btn btn-outline btn-sm">{t("كل الإعلانات التجريبية")}</Link></PageTitle>
      <section className="panel p-5"><DemoForm demo={demo.data} categories={categories} {...locations} /></section>
    </>
  );
}
