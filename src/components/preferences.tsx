"use client";

import { Languages, Monitor, Moon, Sun } from "lucide-react";
import { useSyncExternalStore } from "react";
import { usePathname, useT } from "@/lib/i18n/client";
import { localePath, type Theme } from "@/lib/i18n/core";
import { switchLocale, switchTheme } from "@/lib/preferences";

/** Named in the language it leads to, so it can be read by whoever needs it. */
export function LocaleSwitch({ className = "" }: { className?: string }) {
  const other = useT().locale === "ar" ? "en" : "ar";
  const pathname = usePathname();
  return (
    <a href={localePath(other, pathname)} hrefLang={other} lang={other} dir={other === "ar" ? "rtl" : "ltr"} aria-label={other === "ar" ? "العربية" : "English"}
      onClick={(event) => { if (event.metaKey || event.ctrlKey || event.shiftKey) return; event.preventDefault(); switchLocale(other); }}
      className={`inline-flex min-h-10 items-center gap-1.5 rounded-full border border-line bg-surface px-3 text-sm font-medium transition-colors hover:border-gold hover:bg-tint ${className}`}>
      <Languages className="size-4 text-accent max-sm:hidden" aria-hidden="true" />
      <span className="sm:hidden">{other === "ar" ? "ع" : "EN"}</span><span className="max-sm:hidden">{other === "ar" ? "العربية" : "English"}</span>
    </a>
  );
}

/** Switches between light and dark. Until it is used, the site follows the device. */
export function ThemeToggle({ className = "" }: { className?: string }) {
  const t = useT();
  function toggle() {
    const dark = document.documentElement.dataset.theme
      ? document.documentElement.dataset.theme === "dark"
      : window.matchMedia("(prefers-color-scheme: dark)").matches;
    switchTheme(dark ? "light" : "dark");
  }
  return (
    <button type="button" onClick={toggle} aria-label={t("تبديل الوضع الليلي")} title={t("تبديل الوضع الليلي")} className={`grid size-10 place-items-center rounded-full transition-colors hover:bg-tint ${className}`}>
      <Moon className="size-5 dark:hidden" aria-hidden="true" /><Sun className="hidden size-5 dark:block" aria-hidden="true" />
    </button>
  );
}

const themeStore = {
  subscribe: (listener: () => void) => {
    const observer = new MutationObserver(listener);
    observer.observe(document.documentElement, { attributeFilter: ["data-theme"] });
    return () => observer.disconnect();
  },
  get: () => (document.documentElement.dataset.theme ?? "system") as Theme,
};

/** All three choices, for the footer. */
export function ThemeChoice({ initial }: { initial: Theme }) {
  const t = useT();
  const theme = useSyncExternalStore(themeStore.subscribe, themeStore.get, () => initial);
  const options = [["system", t("حسب الجهاز"), Monitor], ["light", t("فاتح"), Sun], ["dark", t("ليلي"), Moon]] as const;
  return (
    <div role="group" aria-label={t("المظهر")} className="inline-flex rounded-full border border-white/20 p-1">
      {options.map(([value, label, Icon]) => (
        <button key={value} type="button" onClick={() => switchTheme(value)} aria-pressed={theme === value}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 text-sm text-ivory/80 transition-colors hover:text-gold aria-pressed:bg-gold aria-pressed:text-navy">
          <Icon className="size-4" aria-hidden="true" />{label}
        </button>
      ))}
    </div>
  );
}
