"use client";

import { useState } from "react";
import type { AuthError } from "@supabase/supabase-js";
import { useT } from "@/lib/i18n/client";
import { createClient } from "@/lib/supabase/client";
import { parseCode } from "@/lib/validation";
import { authMessage, ResendButton, useSubmit } from "./auth-forms";
import { Field, Notice } from "./ui";

// Supabase counts wrong codes per IP address, not per code. Stopping here too keeps people from
// trying an old message again and again.
const MAX_WRONG = 5;

/** Takes an emailed code, which signs the person in when it is right, and offers to send another. */
export function EmailCode({ email, type, label, resend, resendNow, prepare, onVerified, children }: {
  email: string;
  type: "recovery" | "email";
  label: string;
  resend: (captchaToken: string | undefined) => Promise<AuthError | null>;
  /** No message was sent just now, so another may be asked for at once. */
  resendNow?: boolean;
  /** Checks the other fields before the code, which works only once, is spent. */
  prepare?: (values: Record<string, string>) => string | null;
  onVerified: (values: Record<string, string>) => Promise<void> | void;
  /** More fields for the same form. */
  children?: React.ReactNode;
}) {
  const t = useT();
  const [wrong, setWrong] = useState(0);
  const locked = wrong >= MAX_WRONG;
  const { error, pending, onSubmit } = useSubmit(async (values) => {
    const token = parseCode(values.code);
    if (!token) return "اكتب الرمز كما وصلك، أرقام فقط.";
    const invalid = prepare?.(values);
    if (invalid) return invalid;
    const { error } = await createClient().auth.verifyOtp({ email, token, type });
    if (!error) return onVerified(values);
    if (error.status === 429 || !error.status) return authMessage(error);
    setWrong(wrong + 1);
    return "الرمز غير صحيح أو انتهت صلاحيته.";
  }, false);

  return (
    <>
      <form onSubmit={onSubmit} noValidate className="space-y-5">
        <Field id="code" label={label} hint={t("الأرقام التي في أحدث رسالة وصلتك. لا تعطِ الرمز لأحد.")}>
          <input id="code" name="code" type="text" inputMode="numeric" autoComplete="one-time-code" required maxLength={20} disabled={locked} dir="ltr" className="input text-center text-xl tracking-[.3em] tabular-nums" />
        </Field>
        {children}
        {locked ? <Notice tone="error">{t("محاولات كثيرة خاطئة. اطلب رمزاً جديداً.")}</Notice> : error && <Notice tone="error">{error}</Notice>}
        <button disabled={pending || locked} className="btn btn-primary w-full">{pending ? t("جارٍ التحقق…") : t("متابعة")}</button>
      </form>
      <ResendButton label={t("إرسال رمز جديد")} ready={resendNow} send={async (captchaToken) => {
        const error = await resend(captchaToken);
        if (!error) setWrong(0);
        return error;
      }} />
    </>
  );
}
