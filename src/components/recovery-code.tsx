"use client";

import { fullNavigate } from "@/lib/history";
import { useT } from "@/lib/i18n/client";
import { recoveringEmail } from "@/lib/waiting-email";
import { requestRecovery } from "./auth-forms";
import { EmailCode } from "./email-code";
import { Notice } from "./ui";

/**
 * Takes the emailed code and opens the page for a new password. Says the same whether or not the address has an
 * account. Messages sent with the older template carry a link instead, which /auth/confirm still accepts.
 */
export function RecoveryCode({ email, onChangeEmail }: { email: string; onChangeEmail?: () => void }) {
  const t = useT();
  return (
    <div className="space-y-5">
      <Notice tone="info">
        {onChangeEmail
          ? <>{t("إذا كان")} <bdi className="font-medium">{email}</bdi> {t("مسجلاً لدينا فستصلك رسالة فيها رمز.")}</>
          : <>{t("طلبنا إرسال رمز إلى")} <bdi className="font-medium">{email}</bdi>.</>}
        {" "}{t("إن وصلك رابط بدل الرمز فافتحه. راجع مجلد الرسائل غير المرغوبة أيضاً.")}
      </Notice>
      <EmailCode email={email} type="recovery" label={t("رمز الاستعادة")} resend={(captchaToken) => requestRecovery(email, captchaToken)} onVerified={() => {
        recoveringEmail.set("");
        fullNavigate("/reset-password");
      }} />
      {onChangeEmail && <button type="button" onClick={onChangeEmail} className="link text-sm">{t("تغيير البريد")}</button>}
    </div>
  );
}
