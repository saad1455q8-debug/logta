"use client";

import Link from "next/link";
import { useState } from "react";
import type { AuthError } from "@supabase/supabase-js";
import { fullNavigate } from "@/lib/navigate";
import { createClient } from "@/lib/supabase/client";
import * as rules from "@/lib/validation";
import { Field, Notice } from "./ui";

// Auth runs in the browser on purpose: Supabase limits attempts per IP address, and from
// the server every visitor would share one address.

const AUTH_ERRORS: Record<string, string> = {
  invalid_credentials: "البريد الإلكتروني أو كلمة المرور غير صحيحة.",
  email_not_confirmed: "أكّد بريدك الإلكتروني أولاً من الرسالة التي أرسلناها لك.",
  over_request_rate_limit: "محاولات كثيرة. انتظر بضع دقائق ثم حاول مرة أخرى.",
  over_email_send_rate_limit: "أرسلنا رسائل كثيرة. انتظر قليلاً ثم حاول مرة أخرى.",
  weak_password: "كلمة المرور ضعيفة. استخدم 8 أحرف على الأقل مع أرقام.",
  same_password: "اختر كلمة مرور مختلفة عن الحالية.",
  user_already_exists: "يوجد حساب بهذا البريد. سجّل الدخول بدلاً من ذلك.",
  email_address_invalid: "تعذر استخدام هذا البريد. جرّب بريداً آخر.",
  signup_disabled: "التسجيل متوقف حالياً.",
};
export const authMessage = (error: AuthError) => AUTH_ERRORS[error.code ?? ""]
  ?? (/sending .*email/i.test(error.message) ? "تعذر إرسال الرسالة إلى بريدك الآن. حاول بعد قليل." : null) ?? "تعذر الاتصال. تحقق من الإنترنت وحاول مرة أخرى.";

const confirmUrl = (next: string) => `${window.location.origin}/auth/confirm?next=${encodeURIComponent(next)}`;

const check = (schema: { safeParse: (value: unknown) => { success: boolean; error?: unknown } }, value: unknown) => {
  const result = schema.safeParse(value);
  return result.success ? null : rules.firstIssue(result.error as Parameters<typeof rules.firstIssue>[0]);
};

function useSubmit(run: (values: Record<string, string>) => Promise<string | void>) {
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>;
    if (values.email !== undefined) {
      values.email = rules.cleanEmail(values.email);
      const invalid = check(rules.email, values.email);
      if (invalid) return setError(invalid);
    }
    setError("");
    setPending(true);
    const message = await run(values).catch(() => "تعذر الاتصال. تحقق من الإنترنت وحاول مرة أخرى.");
    if (message) setError(message);
    setPending(false);
  }
  return { error, pending, onSubmit };
}

const EmailField = () => (
  <Field id="email" label="البريد الإلكتروني"><input id="email" name="email" type="text" inputMode="email" required autoComplete="email" autoCapitalize="none" spellCheck={false} dir="ltr" className="input text-end" /></Field>
);
const PasswordField = ({ isNew, label = "كلمة المرور" }: { isNew?: boolean; label?: string }) => (
  <Field id="password" label={label} hint={isNew ? "8 أحرف على الأقل، فيها حرف إنجليزي ورقم." : undefined}>
    <input id="password" name="password" type="password" required autoComplete={isNew ? "new-password" : "current-password"} dir="ltr" className="input text-end" />
  </Field>
);

export function LoginForm({ next, expired }: { next: string; expired: boolean }) {
  const [unconfirmed, setUnconfirmed] = useState("");
  const [resent, setResent] = useState(false);
  const { error, pending, onSubmit } = useSubmit(async ({ email, password }) => {
    setUnconfirmed("");
    const { error } = await createClient().auth.signInWithPassword({ email: email, password });
    if (error?.code === "email_not_confirmed") setUnconfirmed(email);
    if (error) return authMessage(error);
    fullNavigate(next);
  });
  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <h1 className="text-3xl">تسجيل الدخول</h1>
      {expired && <Notice tone="error">انتهت صلاحية الرابط أو استُخدم من قبل. سجّل الدخول أو اطلب رابطاً جديداً.</Notice>}
      <EmailField />
      <PasswordField />
      {error && <Notice tone="error">{error}</Notice>}
      {unconfirmed && (resent
        ? <Notice tone="success">أرسلنا رسالة تأكيد جديدة إلى {unconfirmed}.</Notice>
        : <button type="button" className="link" onClick={async () => {
            const { error } = await createClient().auth.resend({ type: "signup", email: unconfirmed, options: { emailRedirectTo: confirmUrl(next) } });
            if (!error) setResent(true);
          }}>إعادة إرسال رسالة التأكيد</button>)}
      <button disabled={pending} className="btn btn-primary w-full">{pending ? "جارٍ الدخول…" : "دخول"}</button>
      <div className="flex flex-wrap justify-between gap-2 text-sm">
        <Link href="/forgot-password" className="link">نسيت كلمة المرور؟</Link>
        <Link href={`/signup?next=${encodeURIComponent(next)}`} className="link">إنشاء حساب جديد</Link>
      </div>
    </form>
  );
}

export function SignupForm({ next }: { next: string }) {
  const [sentTo, setSentTo] = useState("");
  const { error, pending, onSubmit } = useSubmit(async ({ display_name, username, email, password }) => {
    const invalid = check(rules.displayName, display_name) ?? check(rules.username, username) ?? check(rules.password, password);
    if (invalid) return invalid;
    const supabase = createClient();
    const available = await supabase.rpc("username_available", { p_username: username.trim() });
    if (available.error) return "تعذر الاتصال. حاول مرة أخرى.";
    if (!available.data) return "اسم المستخدم محجوز. اختر اسماً آخر.";
    const { data, error } = await supabase.auth.signUp({
      email: email, password,
      options: { data: { username: username.trim(), display_name: display_name.trim() }, emailRedirectTo: confirmUrl(next) },
    });
    if (error) return authMessage(error);
    // With email confirmation switched off, Supabase signs the user in straight away.
    if (data.session) fullNavigate(next);
    else setSentTo(email);
  });

  if (sentTo) {
    return (
      <div className="space-y-4">
        <h1 className="text-3xl">أكّد بريدك</h1>
        <p>أرسلنا رابط التأكيد إلى <bdi className="font-medium">{sentTo}</bdi>. افتح الرسالة واضغط الزر لتفعيل حسابك.</p>
        <p className="text-sm text-muted">لم تصلك؟ راجع مجلد الرسائل غير المرغوبة. وإذا كان لديك حساب بهذا البريد فسجّل الدخول.</p>
        <Link href="/login" className="btn btn-outline w-full">صفحة الدخول</Link>
      </div>
    );
  }
  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <h1 className="text-3xl">إنشاء حساب</h1>
      <Field id="display_name" label="الاسم الظاهر"><input id="display_name" name="display_name" required maxLength={40} autoComplete="name" className="input" /></Field>
      <Field id="username" label="اسم المستخدم" hint="بحروف إنجليزية، مثل ahmad120. يظهر في رابط صفحتك.">
        <input id="username" name="username" required maxLength={20} autoComplete="username" autoCapitalize="none" spellCheck={false} dir="ltr" className="input text-end" />
      </Field>
      <EmailField />
      <PasswordField isNew />
      {error && <Notice tone="error">{error}</Notice>}
      <button disabled={pending} className="btn btn-primary w-full">{pending ? "جارٍ إنشاء الحساب…" : "إنشاء الحساب"}</button>
      <p className="text-sm text-muted">بإنشاء الحساب أنت توافق على <Link href="/p/terms" className="link">الشروط</Link> و<Link href="/p/privacy" className="link">سياسة الخصوصية</Link>.</p>
      <p className="text-sm">لديك حساب؟ <Link href={`/login?next=${encodeURIComponent(next)}`} className="link">سجّل الدخول</Link></p>
    </form>
  );
}

export function ForgotPasswordForm() {
  const [sent, setSent] = useState(false);
  const { error, pending, onSubmit } = useSubmit(async ({ email }) => {
    const { error } = await createClient().auth.resetPasswordForEmail(email, { redirectTo: confirmUrl("/reset-password") });
    if (error) return authMessage(error);
    setSent(true);
  });
  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <h1 className="text-3xl">نسيت كلمة المرور؟</h1>
      {sent ? <Notice tone="success">إذا كان البريد مسجلاً لدينا فستصلك رسالة فيها رابط تغيير كلمة المرور.</Notice> : (
        <>
          <p className="text-muted">اكتب بريدك وسنرسل لك رابطاً لاختيار كلمة مرور جديدة.</p>
          <EmailField />
          {error && <Notice tone="error">{error}</Notice>}
          <button disabled={pending} className="btn btn-primary w-full">{pending ? "جارٍ الإرسال…" : "إرسال الرابط"}</button>
        </>
      )}
      <Link href="/login" className="link inline-block text-sm">العودة لتسجيل الدخول</Link>
    </form>
  );
}

export function NewPasswordForm() {
  const { error, pending, onSubmit } = useSubmit(async ({ password }) => {
    const invalid = check(rules.password, password);
    if (invalid) return invalid;
    const supabase = createClient();
    const { error } = await supabase.auth.updateUser({ password });
    if (error) return authMessage(error);
    // Whoever knew the old password should not stay signed in elsewhere.
    await supabase.auth.signOut({ scope: "others" });
    fullNavigate("/dashboard");
  });
  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <h1 className="text-3xl">كلمة مرور جديدة</h1>
      <PasswordField isNew label="كلمة المرور الجديدة" />
      {error && <Notice tone="error">{error}</Notice>}
      <button disabled={pending} className="btn btn-primary w-full">{pending ? "جارٍ الحفظ…" : "حفظ كلمة المرور"}</button>
    </form>
  );
}
