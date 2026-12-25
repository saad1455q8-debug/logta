"use client";

import { useRef, useState, useTransition } from "react";
import { GENERIC_ERROR } from "@/lib/errors";
import { showToast } from "@/lib/toast";
import type { ActionResult } from "@/lib/types";

type Props = {
  /** A bound Server Action. Receives the typed reason when `reasonLabel` is set. */
  action: (reason: string) => Promise<ActionResult>;
  children: React.ReactNode;
  className?: string;
  /** Asks for confirmation first when given. */
  confirm?: { title: string; text: string; button: string; reasonLabel?: string };
};

export function ActionButton({ action, children, className = "btn btn-outline btn-sm", confirm }: Props) {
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
      {error && !confirm && <span role="alert" className="text-sm text-danger">{error}</span>}
      {confirm && (
        <dialog ref={dialog} className="m-auto w-[min(26rem,calc(100vw-2rem))] rounded-2xl bg-white p-6 text-start text-navy">
          <h2 className="text-xl">{confirm.title}</h2>
          <p className="mt-2 text-muted">{confirm.text}</p>
          {confirm.reasonLabel && (
            <label className="mt-4 block text-sm font-medium">
              {confirm.reasonLabel}
              <input value={reason} onChange={(event) => setReason(event.target.value)} maxLength={200} className="input mt-1.5 font-normal" />
            </label>
          )}
          {error && <p role="alert" className="mt-3 text-sm text-danger">{error}</p>}
          <div className="mt-6 flex gap-3">
            <button type="button" disabled={pending} onClick={run} className="btn btn-danger flex-1">{pending ? "جارٍ التنفيذ…" : confirm.button}</button>
            <button type="button" onClick={() => dialog.current?.close()} className="btn btn-outline flex-1">تراجع</button>
          </div>
        </dialog>
      )}
    </>
  );
}
