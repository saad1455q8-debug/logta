"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useT } from "@/lib/i18n/client";
import { createClient } from "@/lib/supabase/client";
import { UnreadBadge } from "./unread-badge";

export type Counts = { messages: number; notifications: number; offers: number };
const Context = createContext<{ counts: Counts; refresh: (force?: boolean) => void }>({ counts: { messages: 0, notifications: 0, offers: 0 }, refresh: () => {} });
export const useBadges = () => useContext(Context);

const MIN_GAP_MS = 45_000;

/**
 * Keeps the unread counts fresh without polling: they are asked for again when the person moves to another
 * page or comes back to the tab, at most every 45 seconds. Pages drawn by the server bring newer ones along.
 */
export function BadgesProvider({ signedIn, initial, children }: { signedIn: boolean; initial: Counts; children: React.ReactNode }) {
  const pathname = usePathname();
  const [fetched, setFetched] = useState<{ base: Counts; counts: Counts } | null>(null);
  const asked = useRef(0);
  const counts = fetched?.base === initial ? fetched.counts : initial;

  const refresh = useCallback((force = false) => {
    if (!signedIn || (!force && Date.now() - asked.current < MIN_GAP_MS)) return;
    asked.current = Date.now();
    void createClient().rpc("my_status").then(({ data }) => { if (data) setFetched({ base: initial, counts: data as Counts }); });
  }, [signedIn, initial]);

  useEffect(() => { asked.current = Date.now(); }, [initial]);
  useEffect(() => { refresh(); }, [pathname, refresh]);
  useEffect(() => {
    const onVisible = () => { if (document.visibilityState === "visible") refresh(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [refresh]);

  const value = useMemo(() => ({ counts, refresh }), [counts, refresh]);
  return <Context value={value}>{children}</Context>;
}

export function Badge({ of }: { of: "messages" | "notifications" }) {
  const t = useT();
  return <UnreadBadge count={useBadges().counts[of]} label={of === "messages" ? t("محادثات غير مقروءة") : t("إشعارات غير مقروءة")} />;
}
