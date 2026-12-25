import type { Metadata } from "next";
import { getT, redirectTo } from "@/lib/i18n/server";
import { LoginForm } from "@/components/auth-forms";
import { getViewer } from "@/lib/auth";
import { googleEnabled } from "@/lib/google";
import { safeNext } from "@/lib/validation";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("تسجيل الدخول") };
}

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const params = await searchParams;
  const next = safeNext(params.next);
  if (await getViewer()) await redirectTo(next);
  return <LoginForm next={next} problem={params.error} google={await googleEnabled()} />;
}
