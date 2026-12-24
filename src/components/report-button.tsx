"use client";

import { useActionState, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Flag } from "lucide-react";
import { sendReport } from "@/app/actions/social";
import { REPORT_REASONS } from "@/lib/labels";
import { Notice } from "./ui";

export function ReportButton({ target, id, signedIn, compact = false }: { target: "listing" | "user"; id: string; signedIn: boolean; /** Icon only on phones. */ compact?: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [state, send, pending] = useActionState(sendReport, null);
  const pathname = usePathname();
  const text = target === "listing" ? "إبلاغ عن الإعلان" : "إبلاغ عن المستخدم";
  const className = "btn btn-sm text-muted hover:text-danger";
  const label = <><Flag className="size-4" aria-hidden="true" /><span className={compact ? "max-sm:sr-only" : ""}>{text}</span></>;

  if (!signedIn) return <Link href={`/login?next=${encodeURIComponent(pathname)}`} className={className}>{label}</Link>;
  return (
    <>
      <button type="button" onClick={() => dialog.current?.showModal()} className={className}>{label}</button>
      <dialog ref={dialog} className="m-auto w-[min(28rem,calc(100vw-2rem))] rounded-2xl bg-white p-6 text-start text-navy">
        <h2 className="text-xl">{text}</h2>
        {state?.ok ? (
          <div className="mt-4 space-y-4">
            <Notice tone="success">{state.message}</Notice>
            <button type="button" onClick={() => dialog.current?.close()} className="btn btn-primary w-full">إغلاق</button>
          </div>
        ) : (
          <form action={send} className="mt-4 space-y-4">
            <input type="hidden" name="target" value={target} />
            <input type="hidden" name="id" value={id} />
            <label className="block font-medium">السبب
              <select name="reason" required defaultValue="" className="input mt-1.5 font-normal">
                <option value="" disabled>اختر السبب</option>
                {Object.entries(REPORT_REASONS).map(([key, text]) => <option key={key} value={key}>{text}</option>)}
              </select>
            </label>
            <label className="block font-medium">التفاصيل (اختياري)
              <textarea name="details" rows={3} maxLength={1000} className="input mt-1.5 font-normal" />
            </label>
            {state && !state.ok && <Notice tone="error">{state.error}</Notice>}
            <div className="flex gap-3">
              <button disabled={pending} className="btn btn-primary flex-1">{pending ? "جارٍ الإرسال…" : "إرسال البلاغ"}</button>
              <button type="button" onClick={() => dialog.current?.close()} className="btn btn-outline flex-1">تراجع</button>
            </div>
          </form>
        )}
      </dialog>
    </>
  );
}
