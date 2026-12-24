import type { Metadata } from "next";
import { NewPasswordForm } from "@/components/auth-forms";
import { requireViewer } from "@/lib/auth";

export const metadata: Metadata = { title: "كلمة مرور جديدة" };

export default async function ResetPasswordPage() {
  // The emailed link signs the user in first.
  await requireViewer("/reset-password");
  return <NewPasswordForm />;
}
