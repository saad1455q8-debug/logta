import type { Metadata } from "next";
import { getT, redirectTo } from "@/lib/i18n/server";
import { NewPasswordForm } from "@/components/auth-forms";
import { provedEmail, requireViewer } from "@/lib/auth";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("كلمة مرور جديدة") };
}

export default async function ResetPasswordPage() {
  // The emailed code or link signs the user in first.
  await requireViewer();
  if (!(await provedEmail())) await redirectTo("/forgot-password");
  return <NewPasswordForm />;
}
