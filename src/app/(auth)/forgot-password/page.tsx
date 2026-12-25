import type { Metadata } from "next";
import { getT } from "@/lib/i18n/server";
import { ForgotPasswordForm } from "@/components/auth-forms";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("نسيت كلمة المرور") };
}

export default function ForgotPasswordPage() {
  return <ForgotPasswordForm />;
}
