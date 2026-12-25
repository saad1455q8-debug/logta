import { formatAge, formatDate, formatDays, formatPrice, formatRemaining, formatTime } from "../format";

export const LOCALES = ["ar", "en"] as const;
export type Locale = (typeof LOCALES)[number];
export const LOCALE_COOKIE = "locale";
export const THEME_COOKIE = "theme";
export type Theme = "light" | "dark" | "system";
export type Dictionary = Readonly<Record<string, string>>;

/** English pages live under /en. Arabic, the default, has no prefix. */
export const localePath = (locale: Locale, path: string) =>
  locale === "en" && path.startsWith("/") && !/^\/en(\/|$|\?)/.test(path) ? `/en${path === "/" ? "" : path.replace(/^\/(?=\?)/, "")}` : path;
export const stripLocale = (path: string) => path.replace(/^\/en(?=\/|$|\?)/, "").replace(/^(?=\?|$)/, "/");

type Named = { name_ar: string; name_en?: string | null };

/**
 * Translates interface text. The Arabic sentence itself is the key, so Arabic pages need no dictionary and
 * a missing translation shows Arabic, never a code. {0} and {1} stand for values. tests/unit/i18n.test.ts
 * fails when any Arabic sentence in the code has no English.
 */
export function createT(locale: Locale, dictionary: Dictionary) {
  const t = (text: string, ...values: (string | number)[]) =>
    (locale === "ar" ? text : (dictionary[text] ?? text)).replace(/\{(\d)\}/g, (_, i) => String(values[Number(i)] ?? ""));
  return Object.assign(t, {
    locale,
    path: (path: string) => localePath(locale, path),
    /** Chooses between two stored versions of a text; Arabic when the English one is missing. */
    pick: (arabic: string, english: string | null | undefined) => (locale === "en" && english) || arabic,
    label: (row: Named) => (locale === "en" && row.name_en) || row.name_ar,
    price: (value: number) => formatPrice(value, locale),
    date: (iso: string) => formatDate(iso, locale),
    time: (iso: string) => formatTime(iso, locale),
    age: (iso: string) => formatAge(iso, undefined, locale),
    days: (count: number) => formatDays(count, locale),
    remaining: (iso: string) => formatRemaining(iso, undefined, locale),
  });
}
export type T = ReturnType<typeof createT>;
