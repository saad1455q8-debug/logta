"use client";

import { useT } from "@/lib/i18n/client";
import { Link } from "@/components/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Eye, EyeOff } from "lucide-react";
import type { AuthError } from "@supabase/supabase-js";
import { TURNSTILE_KEY } from "@/lib/env";
import { fullNavigate } from "@/lib/history";
import { createClient } from "@/lib/supabase/client";
import * as rules from "@/lib/validation";
import { confirmingEmail, recoveringEmail } from "@/lib/waiting-email";
import { Captcha } from "./captcha";
import { ConfirmCode } from "./confirm-code";
import { RecoveryCode } from "./recovery-code";
import { Field, Notice } from "./ui";

// Auth runs in the browser on purpose: Supabase limits attempts per IP address, and from
// the server every visitor would share one address.

const AUTH_ERRORS: Record<string, string> = {
  invalid_credentials: "البريد الإلكتروني أو كلمة المرور غير صحيحة.",
  over_request_rate_limit: "محاولات كثيرة. انتظر بضع دقائق ثم حاول مرة أخرى.",
  over_email_send_rate_limit: "أرسلنا رسائل كثيرة. انتظر قليلاً ثم حاول مرة أخرى.",
  weak_password: "كلمة المرور ضعيفة. استخدم 8 أحرف على الأقل مع أرقام.",
  same_password: "اختر كلمة مرور مختلفة عن الحالية.",
  user_already_exists: "يوجد حساب بهذا البريد. سجّل الدخول بدلاً من ذلك.",
  email_address_invalid: "تعذر استخدام هذا البريد. جرّب بريداً آخر.",
  captcha_failed: "أكمل خطوة التحقق ثم حاول مرة أخرى.",
  session_expired: "انتهت صلاحية الجلسة. اطلب رمزاً جديداً.",
  signup_disabled: "التسجيل متوقف حالياً.",
};
export const authMessage = (error: AuthError) => AUTH_ERRORS[error.code ?? ""]
  ?? (/sending .*email/i.test(error.message) ? "تعذر إرسال الرسالة إلى بريدك الآن. حاول بعد قليل." : null) ?? "تعذر الاتصال. تحقق من الإنترنت وحاول مرة أخرى.";

const confirmUrl = (next: string) => `${window.location.origin}/auth/confirm?next=${encodeURIComponent(next)}`;

const check = (schema: { safeParse: (value: unknown) => { success: boolean; error?: unknown } }, value: unknown) => {
  const result = schema.safeParse(value);
  return result.success ? null : rules.firstIssue(result.error as Parameters<typeof rules.firstIssue>[0]);
};

export const passwordProblem = (password: string) => check(rules.password, password);

/** Handles a form: cleans the email, passes the bot-check token, and ignores a second press while busy. */
export function useSubmit(run: (values: Record<string, string>, captchaToken: string | undefined) => Promise<string | void>, guarded = true) {
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [token, setToken] = useState("");
  const [attempt, setAttempt] = useState(0);
  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const values = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>;
    if (values.email !== undefined) {
      values.email = rules.cleanEmail(values.email);
      const invalid = check(rules.email, values.email);
      if (invalid) return setError(invalid);
    }
    if (guarded && TURNSTILE_KEY && !token) return setError(AUTH_ERRORS.captcha_failed);
    setError("");
    setPending(true);
    const message = await run(values, token || undefined).catch(() => "تعذر الاتصال. تحقق من الإنترنت وحاول مرة أخرى.");
    if (message) setError(message);
    setPending(false);
    setToken("");
    setAttempt((n) => n + 1);
  }
  return { error, pending, onSubmit, captcha: <Captcha key={attempt} onToken={setToken} /> };
}

const EmailField = () => {
  const t = useT();
  return (
    <Field id="email" label={t("البريد الإلكتروني")}><input id="email" name="email" type="text" inputMode="email" required autoComplete="email" autoCapitalize="none" spellCheck={false} dir="ltr" className="input rtl:text-end" /></Field>
  );
};

export function PasswordField({ isNew, label }: { isNew?: boolean; label?: string }) {
  const t = useT();
  const [shown, setShown] = useState(false);
  const Icon = shown ? EyeOff : Eye;
  return (
    <Field id="password" label={label ?? t("كلمة المرور")} hint={isNew ? t("8 أحرف على الأقل، فيها حرف إنجليزي ورقم.") : undefined}>
      <div className="relative">
        {/* In Arabic the button sits at the visual left, so the text keeps clear of it on that side. */}
        <input id="password" name="password" type={shown ? "text" : "password"} required autoComplete={isNew ? "new-password" : "current-password"} autoCapitalize="none" spellCheck={false} dir="ltr" className="input pr-12 rtl:pr-3.5 rtl:pl-12 rtl:text-end" />
        <button type="button" onClick={() => setShown(!shown)} aria-pressed={shown} aria-label={shown ? t("إخفاء ما كتبت") : t("إظهار ما كتبت")} className="absolute inset-y-0 end-0 grid w-11 place-items-center rounded-xl text-muted hover:text-ink"><Icon className="size-5" /></button>
      </div>
    </Field>
  );
}

const RESEND_SECONDS = 60;

/** Sends an email again, at most once a minute. Counts down from the start unless told that none was just sent. */
export function ResendButton({ label, ready, send }: { label: string; ready?: boolean; send: (captchaToken: string | undefined) => Promise<AuthError | null> }) {
  const t = useT();
  const [left, setLeft] = useState(ready ? 0 : RESEND_SECONDS);
  const [token, setToken] = useState("");
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  const waiting = left > 0;
  useEffect(() => {
    if (!waiting) return;
    const until = Date.now() + RESEND_SECONDS * 1000;
    // Measured against the clock: phones pause timers while the person is away in the mail app.
    const timer = setInterval(() => setLeft(Math.max(0, Math.ceil((until - Date.now()) / 1000))), 500);
    return () => clearInterval(timer);
  }, [waiting]);

  async function press() {
    setPending(true);
    const error = await send(token || undefined).catch(() => ({ code: "", message: "" }) as AuthError);
    setResult(error ? { ok: false, text: authMessage(error) } : { ok: true, text: t("أرسلنا رسالة جديدة. استخدم أحدث رسالة وصلتك.") });
    setPending(false);
    setToken("");
    if (!error) setLeft(RESEND_SECONDS);
  }
  return (
    <div className="space-y-3">
      {result && <Notice tone={result.ok ? "success" : "error"}>{result.text}</Notice>}
      {!waiting && <Captcha onToken={setToken} />}
      <button type="button" disabled={waiting || pending || (!!TURNSTILE_KEY && !token)} onClick={press} className="btn btn-outline w-full tabular-nums">
        {pending ? t("جارٍ الإرسال…") : waiting ? t("{0} بعد {1} ثانية", label, left) : label}
      </button>
    </div>
  );
}

/** The page to open after an emailed link, which cannot carry it. Read by /auth/confirm, in this browser only. */
const rememberNext = (next: string, seconds = 86400) => {
  document.cookie = `logta_next=${encodeURIComponent(next)}; path=/auth; max-age=${seconds}; samesite=lax${window.location.protocol === "https:" ? "; secure" : ""}`;
};
export const forgetNext = () => rememberNext("", 0);

export const resendConfirmation = (email: string, next: string) => async (captchaToken: string | undefined) =>
  (await createClient().auth.resend({ type: "signup", email, options: { emailRedirectTo: confirmUrl(next), captchaToken } })).error;

function GoogleButton({ next }: { next: string }) {
  const t = useT();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  async function start() {
    setError("");
    setPending(true);
    const { data, error } = await createClient().auth.signInWithOAuth({ provider: "google", options: { redirectTo: confirmUrl(next), skipBrowserRedirect: true } });
    // Google takes the place of the sign-in page, so "back" does not end up here once signed in.
    if (!error) return window.location.replace(data.url!);
    setError(authMessage(error));
    setPending(false);
  }
  return (
    <div className="space-y-5">
      <button type="button" disabled={pending} onClick={start} className="btn btn-outline w-full">
        <svg viewBox="0 0 48 48" className="size-5" aria-hidden="true">
          <path fill="#EA4335" d="M24 9.5c3.5 0 6.7 1.2 9.2 3.6l6.9-6.9C35.9 2.4 30.5 0 24 0 14.6 0 6.5 5.4 2.6 13.2l8 6.2C12.4 13.7 17.7 9.5 24 9.5z" />
          <path fill="#4285F4" d="M47 24.6c0-1.6-.2-3.1-.4-4.6H24v9h12.9c-.6 3-2.2 5.5-4.8 7.2l7.7 6C44.4 38 47 31.8 47 24.6z" />
          <path fill="#FBBC05" d="M10.5 28.6a14.5 14.5 0 0 1 0-9.2l-8-6.2a24 24 0 0 0 0 21.6l8-6.2z" />
          <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.7-6c-2.2 1.5-5 2.3-8.2 2.3-6.3 0-11.6-4.2-13.5-9.9l-8 6.2C6.5 42.6 14.6 48 24 48z" />
        </svg>
        {pending ? t("جارٍ التحويل إلى Google…") : t("المتابعة بحساب Google")}
      </button>
      {error && <Notice tone="error">{error}</Notice>}
      <p className="flex items-center gap-3 text-sm text-muted before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line">{t("أو بالبريد")}</p>
    </div>
  );
}

export function LoginForm({ next, problem, google }: { next: string; problem?: string; google: boolean }) {
  const t = useT();
  const [unconfirmed, setUnconfirmed] = useState("");
  const { error, pending, onSubmit, captcha } = useSubmit(async ({ email, password }, captchaToken) => {
    const { error } = await createClient().auth.signInWithPassword({ email, password, options: { captchaToken } });
    if (error?.code === "email_not_confirmed") {
      rememberNext(next);
      return setUnconfirmed(email);
    }
    if (error) return authMessage(error);
    fullNavigate(next);
  });
  if (unconfirmed) return <ConfirmCode email={unconfirmed} next={next} password={{ known: true }} onChangeEmail={() => setUnconfirmed("")} />;
  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <h1 className="text-2xl md:text-[1.7rem]">{t("تسجيل الدخول")}</h1>
      {problem === "link" && <Notice tone="error">{t("انتهت صلاحية الرابط أو استُخدم من قبل. سجّل الدخول أو اطلب رابطاً جديداً.")}</Notice>}
      {problem === "google" && <Notice tone="error">{t("لم يكتمل الدخول بحساب Google. حاول مرة أخرى.")}</Notice>}
      {google && <GoogleButton next={next} />}
      <EmailField />
      <PasswordField />
      {error && <Notice tone="error">{error}</Notice>}
      {captcha}
      <button disabled={pending} className="btn btn-primary w-full">{pending ? t("جارٍ الدخول…") : t("دخول")}</button>
      <div className="flex flex-wrap justify-between gap-2 text-sm">
        <Link replace href="/forgot-password" className="link">{t("نسيت كلمة المرور؟")}</Link>
        <Link replace href={`/signup?next=${encodeURIComponent(next)}`} className="link">{t("إنشاء حساب جديد")}</Link>
      </div>
    </form>
  );
}

export function SignupForm({ next, google }: { next: string; google: boolean }) {
  const t = useT();
  const sentTo = useSyncExternalStore(confirmingEmail.subscribe, confirmingEmail.get, confirmingEmail.getOnServer);
  // In memory only: lost when the page reloads, and then asked for again.
  const [chosen, setChosen] = useState("");
  const { error, pending, onSubmit, captcha } = useSubmit(async ({ email, password }, captchaToken) => {
    const invalid = passwordProblem(password);
    if (invalid) return invalid;
    // The database gives the account a unique username, which its owner can change later.
    const { data, error } = await createClient().auth.signUp({ email, password, options: { emailRedirectTo: confirmUrl(next), captchaToken } });
    // Signing up again within a minute: the code sent a moment ago still works.
    const justSent = error?.code === "over_email_send_rate_limit" && /after \d+ second/.test(error.message);
    if (error && !justSent) return authMessage(error);
    // With email confirmation switched off, Supabase signs the user in straight away.
    if (data?.session) return fullNavigate(next);
    rememberNext(next);
    setChosen(password);
    confirmingEmail.set(email);
  });

  if (sentTo) {
    return (
      <div className="space-y-5">
        <ConfirmCode key={sentTo} email={sentTo} next={next} password={chosen} onChangeEmail={() => confirmingEmail.set("")} />
        <p className="text-sm text-muted">{t("إذا كان لديك حساب بهذا البريد فلن تصلك رسالة تأكيد.")} <Link replace href={`/login?next=${encodeURIComponent(next)}`} className="link">{t("سجّل الدخول")}</Link></p>
      </div>
    );
  }
  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <h1 className="text-2xl md:text-[1.7rem]">{t("إنشاء حساب")}</h1>
      {google && <GoogleButton next={next} />}
      <EmailField />
      <PasswordField isNew />
      {error && <Notice tone="error">{error}</Notice>}
      {captcha}
      <button disabled={pending} className="btn btn-primary w-full">{pending ? t("جارٍ إنشاء الحساب…") : t("إنشاء الحساب")}</button>
      <p className="text-sm text-muted">{t("بإنشاء الحساب أنت توافق على")} <Link href="/p/terms" className="link">{t("الشروط")}</Link> {t("و")}<Link href="/p/privacy" className="link">{t("سياسة الخصوصية")}</Link>.</p>
      <p className="text-sm">{t("لديك حساب؟")} <Link replace href={`/login?next=${encodeURIComponent(next)}`} className="link">{t("سجّل الدخول")}</Link></p>
    </form>
  );
}

/**
 * Asks for a recovery message. Supabase reaches the limits on sending, and mail server failures, only for addresses
 * that have an account. Telling them apart from a sent message would tell strangers who is registered.
 */
export async function requestRecovery(email: string, captchaToken?: string) {
  const { error } = await createClient().auth.resetPasswordForEmail(email, { redirectTo: confirmUrl("/reset-password"), captchaToken });
  return error && (error.code === "over_email_send_rate_limit" || (error.status ?? 0) >= 500) ? null : error;
}

export function ForgotPasswordForm() {
  const t = useT();
  const sentTo = useSyncExternalStore(recoveringEmail.subscribe, recoveringEmail.get, recoveringEmail.getOnServer);
  const { error, pending, onSubmit, captcha } = useSubmit(async ({ email }, captchaToken) => {
    const error = await requestRecovery(email, captchaToken);
    if (error) return authMessage(error);
    recoveringEmail.set(email);
  });
  return (
    <div className="space-y-5">
      <h1 className="text-2xl md:text-[1.7rem]">{t("نسيت كلمة المرور؟")}</h1>
      {sentTo ? <RecoveryCode key={sentTo} email={sentTo} onChangeEmail={() => recoveringEmail.set("")} /> : (
        <form onSubmit={onSubmit} className="space-y-5">
          <p className="text-muted">{t("اكتب بريدك وسنرسل لك رمزاً لاختيار كلمة مرور جديدة.")}</p>
          <EmailField />
          {error && <Notice tone="error">{error}</Notice>}
          {captcha}
          <button disabled={pending} className="btn btn-primary w-full">{pending ? t("جارٍ الإرسال…") : t("إرسال الرمز")}</button>
        </form>
      )}
      <Link replace href="/login" className="link inline-block text-sm">{t("العودة لتسجيل الدخول")}</Link>
    </div>
  );
}

export function NewPasswordForm() {
  const t = useT();
  const { error, pending, onSubmit } = useSubmit(async ({ password }) => {
    const invalid = passwordProblem(password);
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
      <h1 className="text-2xl md:text-[1.7rem]">{t("كلمة مرور جديدة")}</h1>
      <PasswordField isNew label={t("كلمة المرور الجديدة")} />
      {error && <Notice tone="error">{error}</Notice>}
      <button disabled={pending} className="btn btn-primary w-full">{pending ? t("جارٍ الحفظ…") : t("حفظ كلمة المرور")}</button>
    </form>
  );
}
