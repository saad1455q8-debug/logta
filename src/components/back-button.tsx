"use client";

import { useEffect, useRef } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { goBack, leftWhileLoading, returnTo, watch } from "@/lib/history";
import { usePathname, useRouter, useT } from "@/lib/i18n/client";
import { Link } from "./link";

/** The page above this one, for visitors who arrived straight here. */
function parentOf(pathname: string) {
  if (/^\/dashboard\/listings\/./.test(pathname)) return "/dashboard/listings";
  if (/^\/dashboard\/messages\/./.test(pathname)) return "/dashboard/messages";
  if (/^\/admin\/demos\/./.test(pathname)) return "/admin/demos";
  return /^\/(dashboard|admin)\/./.exec(pathname) ? `/${pathname.split("/")[1]}` : "/";
}

const plain = (event: React.MouseEvent) => !(event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey);

/** Back to where the visitor was, filters and place on the page included. In the header of every page but the first. */
export function BackButton() {
  const t = useT();
  const router = useRouter();
  const pathname = usePathname();
  if (pathname === "/") return null;
  const parent = parentOf(pathname);
  // A listing names its category.
  const onClick = () => goBack(router, document.querySelector("[data-parent]")?.getAttribute("data-parent") ?? parent);
  return (
    // Not a link: pressed before the page is ready, a link would lead to the page above instead of the one before.
    <button type="button" onClick={onClick} aria-label={t("رجوع")} className="flex h-10 shrink-0 items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 text-sm font-medium transition-colors hover:bg-tint sm:px-3.5">
      <ArrowLeft className="size-4.5 rtl:rotate-180" aria-hidden="true" /><span className="max-sm:hidden">{t("رجوع")}</span>
    </button>
  );
}

/** A link to the page above, which goes back when that is where the visitor came from. */
export function UpLink({ href, ...props }: React.ComponentProps<typeof Link>) {
  const router = useRouter();
  return <Link {...props} href={href} onClick={(event) => { if (plain(event)) { event.preventDefault(); returnTo(router, href); } }} />;
}

/** Follows the visitor from page to page. Shows nothing. */
export function HistoryTracker() {
  const place = `${usePathname()}?${useSearchParams()}`;
  const watcher = useRef<ReturnType<typeof watch>>(null);
  useEffect(() => {
    if (leftWhileLoading()) return location.reload();
    const current = watcher.current = watch();
    return () => current.end();
  }, []);
  useEffect(() => { watcher.current?.arrived(); }, [place]);
  return null;
}
