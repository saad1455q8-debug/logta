"use client";

import { Suspense, useEffect, useState, useSyncExternalStore } from "react";
import { useSearchParams } from "next/navigation";
import { CircleAlert, CircleCheck, WifiOff, X } from "lucide-react";
import { usePathname, useT } from "@/lib/i18n/client";
import { dismissToast, toastStore } from "@/lib/toast";

const online = {
  subscribe: (listener: () => void) => {
    window.addEventListener("online", listener);
    window.addEventListener("offline", listener);
    return () => { window.removeEventListener("online", listener); window.removeEventListener("offline", listener); };
  },
  get: () => navigator.onLine,
};

/** A thin line at the top while the next page is on its way. */
function ProgressBar() {
  const t = useT();
  const here = `${usePathname()}?${useSearchParams()}`;
  const [leaving, setLeaving] = useState("");
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const link = (event.target as Element).closest?.("a");
      if (!link || event.defaultPrevented && !link.href || event.button || event.metaKey || event.ctrlKey || event.shiftKey || link.target || link.hasAttribute("download")) return;
      const url = new URL(link.href, location.href);
      if (url.origin === location.origin && url.pathname + url.search !== location.pathname + location.search) setLeaving(here);
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, [here]);
  useEffect(() => {
    if (!leaving) return;
    const timer = setTimeout(() => setLeaving(""), 12_000);
    return () => clearTimeout(timer);
  }, [leaving]);
  if (leaving !== here) return null;
  return <div role="progressbar" aria-label={t("جارٍ التحميل")} className="fixed inset-x-0 top-0 z-50 h-1 overflow-hidden bg-gold-soft"><div className="progress h-full bg-gold" /></div>;
}

export function Feedback() {
  const t = useT();
  const toasts = useSyncExternalStore(toastStore.subscribe, toastStore.get, toastStore.getOnServer);
  const isOnline = useSyncExternalStore(online.subscribe, online.get, () => true);
  return (
    <>
      <Suspense><ProgressBar /></Suspense>
      <div className="pointer-events-none fixed inset-x-0 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-50 flex flex-col items-center gap-2 px-4 md:bottom-6">
        {!isOnline && (
          <p role="status" className="flex items-center gap-2 rounded-xl bg-gold text-navy px-4 py-3 text-sm font-medium shadow-lg"><WifiOff className="size-4.5 shrink-0" aria-hidden="true" />{t("لا يوجد اتصال بالإنترنت. ما كتبته محفوظ في هذه الصفحة.")}</p>
        )}
        {toasts.map(({ id, text, tone }) => {
          const Icon = tone === "error" ? CircleAlert : CircleCheck;
          return (
            <div key={id} role={tone === "error" ? "alert" : "status"} className={`pointer-events-auto flex max-w-md items-center gap-2.5 rounded-xl py-1.5 ps-4 pe-1.5 text-sm text-white shadow-lift ${tone === "error" ? "bg-danger-fill" : "bg-navy ring-1 ring-white/15"}`}>
              <Icon className="size-4.5 shrink-0" aria-hidden="true" /><span>{t(text)}</span>
              <button type="button" onClick={() => dismissToast(id)} aria-label={t("إخفاء الرسالة")} className="grid size-9 shrink-0 place-items-center rounded-lg hover:bg-white/15"><X className="size-4" /></button>
            </div>
          );
        })}
      </div>
    </>
  );
}
