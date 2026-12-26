"use client";

import { useRef, useState, useTransition } from "react";
import { useT } from "@/lib/i18n/client";
import { GENERIC_ERROR } from "@/lib/errors";
import { showToast } from "@/lib/toast";
import type { ActionResult } from "@/lib/types";

type Props = {
  /** A bound Server Action. Receives the typed reason when `reasonLabel` is set. */
  action: (reason: string) => Promise<ActionResult>;
  children: React.ReactNode;
  className?: string;
  /** Asks for confirmation first when given. */
  confirm?: { title: string; text: string; button: string; reasonLabel?: string; /** For a step that is not destructive. */ tone?: "primary" };
};

export function ActionButton({ action, children, className = "btn btn-outline btn-sm", confirm }: Props) {
  const t = useT();
  const dialog = useRef<HTMLDialogElement>(null);
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  const run = () =>
    startTransition(async () => {
      setError("");
      const result = await action(reason).catch((): ActionResult => ({ ok: false, error: GENERIC_ERROR }));
      if (result.ok) {
        dialog.current?.close();
        if (result.message) showToast(result.message);
      } else setError(result.error);
    });

  return (
    <>
      <button type="button" disabled={pending} aria-busy={pending} className={className} onClick={() => (confirm ? dialog.current?.showModal() : run())}>{children}</button>
      {error && !confirm && <span role="alert" className="text-sm text-danger">{t(error)}</span>}
      {confirm && (
        <dialog ref={dialog} className="m-auto w-[min(26rem,calc(100vw-2rem))] rounded-3xl bg-surface p-6 shadow-lift text-start text-ink">
          <h2 className="text-xl">{confirm.title}</h2>
          <p className="mt-2 text-muted">{confirm.text}</p>
          {confirm.reasonLabel && (
            <label className="mt-4 block text-sm font-medium">
              {confirm.reasonLabel}
              <input value={reason} onChange={(event) => setReason(event.target.value)} maxLength={200} className="input mt-1.5 font-normal" />
            </label>
          )}
          {error && <p role="alert" className="mt-3 text-sm text-danger">{t(error)}</p>}
          <div className="mt-6 flex gap-3">
            <button type="button" disabled={pending} onClick={run} className={`btn flex-1 ${confirm.tone === "primary" ? "btn-primary" : "btn-danger"}`}>{pending ? t("جارٍ التنفيذ…") : confirm.button}</button>
            <button type="button" onClick={() => dialog.current?.close()} className="btn btn-outline flex-1">{t("تراجع")}</button>
          </div>
        </dialog>
      )}
    </>
  );
}
