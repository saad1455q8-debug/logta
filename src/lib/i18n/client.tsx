"use client";

import { createContext, useContext, useMemo } from "react";
import { usePathname as useNextPathname, useRouter as useNextRouter } from "next/navigation";
import { createT, stripLocale, type Dictionary, type Locale, type T } from "./core";

const Context = createContext<T>(createT("ar", {}));

/** The dictionary comes from the server, so Arabic visitors never download the English one. */
export function I18nProvider({ locale, dictionary, children }: { locale: Locale; dictionary: Dictionary; children: React.ReactNode }) {
  const t = useMemo(() => createT(locale, dictionary), [locale, dictionary]);
  return <Context value={t}>{children}</Context>;
}

export const useT = () => useContext(Context);

/** The current path without the language prefix. */
export const usePathname = () => stripLocale(useNextPathname());

/** The router, keeping the visitor in their language. */
export function useRouter() {
  const router = useNextRouter();
  const t = useT();
  return useMemo(() => ({ ...router, push: (path: string) => router.push(t.path(path)), replace: (path: string) => router.replace(t.path(path)), refresh: () => router.refresh() }), [router, t]);
}
