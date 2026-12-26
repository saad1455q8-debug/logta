import type { Metadata } from "next";
import { FeedbackForm } from "@/components/feedback-form";
import { PageTitle } from "@/components/ui";
import { alternates, getT } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("شاركنا رأيك"), alternates: await alternates("/feedback") };
}

export default async function FeedbackPage() {
  const t = await getT();
  return (
    <div className="mx-auto max-w-2xl px-4 py-8 md:py-12">
      <PageTitle title={t("شاركنا رأيك")} />
      <p className="-mt-3 mb-6 text-muted">{t("أربعة أسئلة، ودقيقة من وقتك. رأيك يحدد ما نصلحه أولاً.")}</p>
      <FeedbackForm />
    </div>
  );
}
