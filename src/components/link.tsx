"use client";

import NextLink from "next/link";
import { useT } from "@/lib/i18n/client";

/** Every internal link, kept in the visitor's language. */
export function Link({ href, ...props }: Omit<React.ComponentProps<typeof NextLink>, "href"> & { href: string }) {
  return <NextLink href={useT().path(href)} {...props} />;
}
