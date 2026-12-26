import { replacePage } from "./history";
import { LOCALE_COOKIE, localePath, stripLocale, THEME_COOKIE, type Locale, type Theme } from "./i18n/core";

const YEAR = 31_536_000;
const remember = (name: string, value: string, age = YEAR) => {
  document.cookie = `${name}=${value}; path=/; max-age=${age}; samesite=lax${location.protocol === "https:" ? "; secure" : ""}`;
};

/** Loads the same page in place of this one, so "back" does not lead to the language just left. Loads it from scratch, because the frame around every page changes direction too. */
export function switchLocale(locale: Locale) {
  remember(LOCALE_COOKIE, locale);
  replacePage(localePath(locale, stripLocale(location.pathname + location.search)));
}

export function switchTheme(theme: Theme) {
  remember(THEME_COOKIE, theme, theme === "system" ? 0 : YEAR);
  if (theme === "system") delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = theme;
}
