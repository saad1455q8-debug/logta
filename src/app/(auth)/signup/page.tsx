import type { Metadata } from "next";
import { getT, redirectTo } from "@/lib/i18n/server";
import { SignupForm } from "@/components/auth-forms";
import { getViewer } from "@/lib/auth";
import { googleEnabled } from "@/lib/google";
import { safeNext } from "@/lib/validation";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("إنشاء حساب") };
}

export default async function SignupPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNext((await searchParams).next);
  if (await getViewer()) await redirectTo(next);
  return <SignupForm next={next} google={await googleEnabled()} />;
}
