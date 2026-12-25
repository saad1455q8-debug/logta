"use client";

import { usePathname } from "@/lib/i18n/client";
import { Link } from "@/components/link";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";

type Props = { to: "/login" | "/signup"; className?: string; children: React.ReactNode };

function WithReturn({ to, ...props }: Props) {
  const pathname = usePathname();
  const query = useSearchParams().toString();
  const here = pathname + (query && `?${query}`);
  const next = /^\/(login|signup|forgot-password|reset-password)?$/.test(pathname) ? "" : `?next=${encodeURIComponent(here)}`;
  return <Link href={to + next} {...props} />;
}

/** Leads to sign-in and back to the page the visitor was on, search filters included. */
export function LoginLink(props: Props) {
  const { to, ...rest } = props;
  return <Suspense fallback={<Link href={to} {...rest} />}><WithReturn {...props} /></Suspense>;
}
