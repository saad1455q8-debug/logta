"use client";

import { useActionState, useState } from "react";
import { useT } from "@/lib/i18n/client";
import { deleteAccount, setAvatar, updateContact, updateProfile } from "@/app/actions/account";
import { IMAGE_TYPES, ImageError, uploadAvatar } from "@/lib/images";
import { GENERIC_ERROR } from "@/lib/errors";
import { fullNavigate } from "@/lib/navigate";
import { createClient } from "@/lib/supabase/client";
import type { ActionResult, Viewer } from "@/lib/types";
import { ActionButton } from "./action-button";
import { authMessage } from "./auth-forms";
import { Avatar } from "./avatar";
import { Field, Notice } from "./ui";

export function ResultNotice({ state }: { state: ActionResult | null }) {
  if (!state) return null;
  return state.ok ? (state.message ? <Notice tone="success">{state.message}</Notice> : null) : <Notice tone="error">{state.error}</Notice>;
}

export function AvatarForm({ viewer }: { viewer: Viewer }) {
  const t = useT();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function change(file?: File) {
    setBusy(true);
    setError("");
    try {
      const result = await setAvatar(file ? await uploadAvatar(viewer.id, file) : null);
      if (!result.ok) setError(result.error);
    } catch (reason) {
      setError(reason instanceof ImageError ? reason.message : GENERIC_ERROR);
    }
    setBusy(false);
  }
  return (
    <div className="flex flex-wrap items-center gap-4">
      <Avatar name={viewer.displayName} path={viewer.avatarPath} size={72} />
      <label className="btn btn-outline btn-sm cursor-pointer focus-within:outline-2 focus-within:outline-gold">{busy ? t("جارٍ الحفظ…") : t("تغيير الصورة")}
        <input type="file" accept={IMAGE_TYPES} disabled={busy} className="sr-only" onChange={(e) => { const file = e.target.files?.[0]; if (file) void change(file); e.target.value = ""; }} />
      </label>
      {viewer.avatarPath && <button type="button" disabled={busy} onClick={() => change()} className="btn btn-sm text-danger">{t("إزالة الصورة")}</button>}
      {error && <p role="alert" className="w-full text-sm text-danger">{t(error)}</p>}
    </div>
  );
}

export function ProfileForm({ username, displayName, bio }: { username: string; displayName: string; bio: string }) {
  const t = useT();
  const [state, save, pending] = useActionState(updateProfile, null);
  // React clears uncontrolled fields after an action, which would lose text the user must correct.
  const [values, setValues] = useState({ display_name: displayName, username, bio });
  const bind = (name: keyof typeof values) => ({ id: name, name, className: "input", value: values[name], onChange: (e: { target: { value: string } }) => setValues({ ...values, [name]: e.target.value }) });
  return (
    <form action={save} className="space-y-5">
      <Field id="display_name" label={t("الاسم الظاهر")}><input {...bind("display_name")} required maxLength={40} /></Field>
      <Field id="username" label={t("اسم المستخدم")} hint={t("تغييره يغيّر رابط صفحتك العامة.")}><input {...bind("username")} required maxLength={20} dir="ltr" className="input rtl:text-end" /></Field>
      <Field id="bio" label={t("نبذة (اختياري)")}><textarea {...bind("bio")} rows={3} maxLength={300} /></Field>
      <ResultNotice state={state} />
      <button disabled={pending} className="btn btn-primary">{pending ? t("جارٍ الحفظ…") : t("حفظ الملف")}</button>
    </form>
  );
}

export function ContactForm({ phone, share }: { phone: string; share: boolean }) {
  const t = useT();
  const [state, save, pending] = useActionState(updateContact, null);
  const [number, setNumber] = useState(phone);
  const [shared, setShared] = useState(share);
  return (
    <form action={save} className="space-y-5">
      <Field id="phone" label={t("رقم واتساب")} hint={t("رقم كويتي من 8 أرقام.")}><input id="phone" name="phone" type="tel" value={number} onChange={(e) => setNumber(e.target.value)} dir="ltr" className="input rtl:text-end sm:max-w-56" /></Field>
      <label className="flex items-start gap-3"><input type="checkbox" name="share" checked={shared} onChange={(e) => setShared(e.target.checked)} className="mt-1 size-5 shrink-0 accent-brand" />
        <span>{t("السماح بمشاركة رقمي")}<span className="block text-sm text-muted">{t("يعمل فقط في الإعلانات التي وافقت فيها على واتساب. إلغاؤه يخفي الزر من كل إعلاناتك.")}</span></span></label>
      <ResultNotice state={state} />
      <button disabled={pending} className="btn btn-primary">{pending ? t("جارٍ الحفظ…") : t("حفظ إعدادات واتساب")}</button>
    </form>
  );
}

export function PasswordReset({ email }: { email: string }) {
  const t = useT();
  const [state, setState] = useState<ActionResult | null>(null);
  const [pending, setPending] = useState(false);
  async function send() {
    setPending(true);
    const { error } = await createClient().auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/auth/confirm?next=/reset-password` });
    setState(error ? { ok: false, error: authMessage(error) } : { ok: true, message: t("أرسلنا رابط تغيير كلمة المرور إلى بريدك.") });
    setPending(false);
  }
  return (
    <div className="space-y-4">
      <p className="text-muted">{t("نرسل رابط التغيير إلى")} <bdi>{email}</bdi>.</p>
      <ResultNotice state={state} />
      <button type="button" disabled={pending} onClick={send} className="btn btn-outline">{pending ? t("جارٍ الإرسال…") : t("تغيير كلمة المرور")}</button>
    </div>
  );
}

export function DeleteAccount() {
  const t = useT();
  async function remove() {
    const result = await deleteAccount();
    if (result.ok) fullNavigate("/");
    return result;
  }
  return (
    <ActionButton action={remove} className="btn border border-danger text-danger hover:bg-danger-soft"
      confirm={{ title: t("حذف الحساب نهائياً؟"), text: t("سيُحذف ملفك وإعلاناتك وصورك ومحادثاتك. لا يمكن التراجع عن ذلك."), button: t("حذف حسابي") }}>{t("حذف الحساب")}</ActionButton>
  );
}
