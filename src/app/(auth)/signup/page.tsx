import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SignupForm } from "@/components/auth-forms";
import { getViewer } from "@/lib/auth";
import { googleEnabled } from "@/lib/google";
import { safeNext } from "@/lib/validation";

export const metadata: Metadata = { title: "إنشاء حساب" };

export default async function SignupPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNext((await searchParams).next);
  if (await getViewer()) redirect(next);
  return <SignupForm next={next} google={await googleEnabled()} />;
}
