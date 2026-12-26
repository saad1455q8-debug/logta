"use client";

import { fullNavigate } from "@/lib/history";
import { useT } from "@/lib/i18n/client";
import { createClient } from "@/lib/supabase/client";
import { confirmingEmail } from "@/lib/waiting-email";
import { forgetNext, PasswordField, passwordProblem, resendConfirmation } from "./auth-forms";
import { EmailCode } from "./email-code";
import { Notice } from "./ui";

/**
 * Takes the code that confirms a new account and signs the person in. Messages sent with the older template carry a
 * link instead, which /auth/confirm still accepts.
 *
 * `password` is the one typed at sign-up, "known" when Supabase just accepted it at sign-in, and empty when the page
 * was reloaded since. When an address signs up twice Supabase keeps the first password, which may be a stranger's,
 * so whoever proves to own the address gets the password they chose themselves.
 */
export function ConfirmCode({ email, next, password, onChangeEmail }: { email: string; next: string; password: string | { known: true }; onChangeEmail: () => void }) {
  const t = useT();
  const known = typeof password === "object";
  async function finish(values: Record<string, string>) {
    forgetNext();
    const leave = (path: string) => {
      confirmingEmail.set("");
      fullNavigate(path);
    };
    if (known) return leave(next);
    const { auth } = createClient();
    const { error } = await auth.updateUser({ password: password || values.password });
    // The code is spent by now, so another page takes over if the password could not be saved.
    if (error && error.code !== "same_password") return leave("/reset-password");
    if (!error) await auth.signOut({ scope: "others" });
    leave(next);
  }
  return (
    <div className="space-y-5">
      <h1 className="text-2xl md:text-[1.7rem]">{t("أكّد بريدك")}</h1>
      <p>{known ? t("حسابك ينتظر التفعيل. اكتب رمز التفعيل المرسل إلى") : t("أرسلنا رمز التفعيل إلى")} <bdi className="font-medium">{email}</bdi>.{known && <> {t("إذا انتهى الرمز فاطلب رمزاً جديداً.")}</>}</p>
      <Notice tone="info">{t("إن وصلك رابط بدل الرمز فافتحه. راجع مجلد الرسائل غير المرغوبة أيضاً.")}</Notice>
      <EmailCode email={email} type="email" label={t("رمز التفعيل")} resend={resendConfirmation(email, next)} resendNow={known}
        prepare={password ? undefined : (values) => passwordProblem(values.password)} onVerified={finish}>
        {!password && <PasswordField isNew label={t("كلمة المرور لحسابك")} />}
      </EmailCode>
      <button type="button" onClick={onChangeEmail} className="link text-sm">{t("تغيير البريد")}</button>
    </div>
  );
}
