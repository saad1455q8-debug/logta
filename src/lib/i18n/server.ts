import "server-only";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { createT, THEME_COOKIE, type Dictionary, type Locale, type Theme } from "./core";

/** proxy.ts works out the language from the address and passes it on. */
export const getLocale = cache(async (): Promise<Locale> => ((await headers()).get("x-locale") === "en" ? "en" : "ar"));

export const getDictionary = async (locale: Locale): Promise<Dictionary> => (locale === "en" ? (await import("./en")).default : {});

export const getT = cache(async () => {
  const locale = await getLocale();
  return createT(locale, await getDictionary(locale));
});

export const getTheme = async (): Promise<Theme> => {
  const value = (await cookies()).get(THEME_COOKIE)?.value;
  return value === "dark" || value === "light" ? value : "system";
};

/** The address of the current request without the language prefix, for coming back after sign-in. */
export const getRequestPath = async () => (await headers()).get("x-path") ?? "/";

export async function redirectTo(path: string): Promise<never> {
  redirect((await getT()).path(path));
}

/** Canonical address and both language versions, for search engines. */
export async function alternates(path: string) {
  const t = await getT();
  return { canonical: t.path(path), languages: { ar: path, en: `/en${path === "/" ? "" : path}`, "x-default": path } };
}
