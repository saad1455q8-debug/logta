"use client";

import { useState } from "react";
import { fullNavigate } from "@/lib/history";
import { useT } from "@/lib/i18n/client";
import { recoveringEmail } from "@/lib/recovery";
import { createClient } from "@/lib/supabase/client";
import { parseCode } from "@/lib/validation";
import { authMessage, requestRecovery, ResendButton, useSubmit } from "./auth-forms";
import { Field, Notice } from "./ui";

// Supabase counts wrong codes per IP address, not per code. Stopping here too keeps people from
// trying an old message again and again.
const MAX_WRONG = 5;

/**
 * Takes the emailed code and opens the page for a new password. Says the same whether or not the address has an
 * account. Messages sent with the older template carry a link instead, which /auth/confirm still accepts.
 */
export function RecoveryCode({ email, onChangeEmail }: { email: string; onChangeEmail?: () => void }) {
  const t = useT();
  const [wrong, setWrong] = useState(0);
  const locked = wrong >= MAX_WRONG;
  const { error, pending, onSubmit } = useSubmit(async ({ code }) => {
    const token = parseCode(code);
    if (!token) return "اكتب الرمز كما وصلك، أرقام فقط.";
    const { error } = await createClient().auth.verifyOtp({ email, token, type: "recovery" });
    if (!error) {
      recoveringEmail.set("");
      return fullNavigate("/reset-password");
    }
    if (error.status === 429 || !error.status) return authMessage(error);
    setWrong(wrong + 1);
    return "الرمز غير صحيح أو انتهت صلاحيته.";
  }, false);

  return (
    <div className="space-y-5">
      <Notice tone="info">
        {onChangeEmail
          ? <>{t("إذا كان")} <bdi className="font-medium">{email}</bdi> {t("مسجلاً لدينا فستصلك رسالة فيها رمز.")}</>
          : <>{t("طلبنا إرسال رمز إلى")} <bdi className="font-medium">{email}</bdi>.</>}
        {" "}{t("إن وصلك رابط بدل الرمز فافتحه. راجع مجلد الرسائل غير المرغوبة أيضاً.")}
      </Notice>
      <form onSubmit={onSubmit} noValidate className="space-y-5">
        <Field id="code" label={t("رمز الاستعادة")} hint={t("الأرقام التي في أحدث رسالة وصلتك. لا تعطِ الرمز لأحد.")}>
          <input id="code" name="code" type="text" inputMode="numeric" autoComplete="one-time-code" required maxLength={20} disabled={locked} dir="ltr" className="input text-center text-xl tracking-[.3em] tabular-nums" />
        </Field>
        {locked ? <Notice tone="error">{t("محاولات كثيرة خاطئة. اطلب رمزاً جديداً.")}</Notice> : error && <Notice tone="error">{error}</Notice>}
        <button disabled={pending || locked} className="btn btn-primary w-full">{pending ? t("جارٍ التحقق…") : t("متابعة")}</button>
      </form>
      <ResendButton label={t("إرسال رمز جديد")} send={async (captchaToken) => {
        const error = await requestRecovery(email, captchaToken);
        if (!error) setWrong(0);
        return error;
      }} />
      {onChangeEmail && <button type="button" onClick={onChangeEmail} className="link text-sm">{t("تغيير البريد")}</button>}
    </div>
  );
}
