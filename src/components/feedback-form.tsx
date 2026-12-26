"use client";

import { useState } from "react";
import { describeError, GENERIC_ERROR } from "@/lib/errors";
import { useT } from "@/lib/i18n/client";
import { createClient } from "@/lib/supabase/client";
import { Link } from "./link";
import { StarPicker } from "./review-form";
import { Notice } from "./ui";

const EASE = ["صعب جداً", "صعب", "عادي", "سهل", "سهل جداً"];

/** "iPhone · Safari": enough to find a fault, and no more. */
function device() {
  const agent = navigator.userAgent;
  const pick = (names: [RegExp, string][]) => names.find(([pattern]) => pattern.test(agent))?.[1] ?? "?";
  return `${pick([[/iPhone/, "iPhone"], [/iPad/, "iPad"], [/Android/, "Android"], [/Windows/, "Windows"], [/Mac/, "Mac"]])} · ${pick([[/Edg/, "Edge"], [/SamsungBrowser/, "Samsung"], [/CriOS|Chrome/, "Chrome"], [/Firefox|FxiOS/, "Firefox"], [/Safari/, "Safari"]])}`;
}

export function FeedbackForm() {
  const t = useT();
  const [state, setState] = useState<"writing" | "sending" | "sent">("writing");
  const [error, setError] = useState("");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const text = (name: string) => String(values.get(name) ?? "").trim();
    setError("");
    if (!values.has("ease")) return setError("اختر عدد النجوم");
    setState("sending");
    // Straight from the browser, so that the limit on repeated sending counts this visitor and not the web server.
    const { error: problem } = await createClient().rpc("send_feedback", { p_ease: Number(text("ease")), p_liked: text("liked"), p_problem: text("problem"), p_idea: text("idea"), p_device: device() })
      .then((result) => result, () => ({ error: { message: GENERIC_ERROR } }));
    if (!problem) return setState("sent");
    setError(describeError(problem));
    setState("writing");
  }

  if (state === "sent") {
    return <div className="space-y-4"><Notice tone="success">{t("وصلتنا ملاحظتك. شكراً لوقتك!")}</Notice><Link href="/" className="btn btn-primary">{t("العودة للرئيسية")}</Link></div>;
  }
  const area = (name: string, label: string, hint: string) => (
    <label className="block font-medium">{label}<textarea name={name} rows={3} maxLength={1000} placeholder={hint} className="input mt-1.5 font-normal" /></label>
  );
  return (
    <form onSubmit={submit} className="panel space-y-6 p-5 md:p-6">
      <StarPicker name="ease" legend={t("ما مدى سهولة استخدام لُقطة؟")} words={EASE} />
      {area("problem", t("هل واجهتك مشكلة؟ (اختياري)"), t("ماذا كنت تفعل؟ وماذا حدث؟"))}
      {area("liked", t("ما الذي أعجبك؟ (اختياري)"), "")}
      {area("idea", t("ماذا تتمنى أن نضيف؟ (اختياري)"), "")}
      <p className="text-sm text-muted">{t("تصل الملاحظة إلى إدارة لُقطة فقط، مع اسم حسابك إن كنت مسجلاً ونوع جهازك. لا تكتب كلمة مرور أو بيانات بنكية.")}</p>
      {error && <Notice tone="error">{error}</Notice>}
      <button disabled={state === "sending"} className="btn btn-primary">{state === "sending" ? t("جارٍ الإرسال…") : t("إرسال الملاحظة")}</button>
    </form>
  );
}
