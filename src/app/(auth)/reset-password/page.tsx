import type { Metadata } from "next";
import { getT } from "@/lib/i18n/server";
import { NewPasswordForm } from "@/components/auth-forms";
import { requireViewer } from "@/lib/auth";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("كلمة مرور جديدة") };
}

export default async function ResetPasswordPage() {
  // The emailed link signs the user in first.
  await requireViewer();
  return <NewPasswordForm />;
}
