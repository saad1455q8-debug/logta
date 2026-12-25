import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { COOKIE_OPTIONS, SUPABASE_KEY, SUPABASE_URL, TURNSTILE_KEY } from "@/lib/env";
import { LOCALE_COOKIE, localePath, stripLocale } from "@/lib/i18n/core";

function contentSecurityPolicy(nonce: string) {
  const dev = process.env.NODE_ENV === "development";
  const https = SUPABASE_URL.startsWith("https:");
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' blob: data: ${SUPABASE_URL}`,
    "font-src 'self'",
    `connect-src 'self' ${SUPABASE_URL} ${SUPABASE_URL.replace(/^http/, "ws")}${dev ? " ws:" : ""}`,
    ...(TURNSTILE_KEY ? ["frame-src https://challenges.cloudflare.com"] : []),
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(https ? ["upgrade-insecure-requests"] : []),
  ].join("; ");
}

/** Addresses without a language of their own. */
const NEUTRAL = /^\/(api|auth)(\/|$)|\/whatsapp$/;

/**
 * Refreshes the Supabase session cookie, sets a per-request Content Security Policy, and works out the language:
 * /en/... shows the same pages in English, and x-locale and x-path tell them which address was asked for.
 */
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const path = stripLocale(pathname);
  const english = path !== pathname;
  const chosen = request.cookies.get(LOCALE_COOKIE)?.value;
  // Someone who chose English and opens an address without a language gets the English page.
  if (!english && chosen === "en" && request.method === "GET" && !NEUTRAL.test(pathname) && request.headers.get("accept")?.includes("text/html")) {
    const url = request.nextUrl.clone();
    url.pathname = localePath("en", pathname);
    return NextResponse.redirect(url);
  }

  const csp = contentSecurityPolicy(btoa(crypto.randomUUID()));
  const query = new URLSearchParams(request.nextUrl.searchParams);
  query.delete("_rsc");

  const respond = () => {
    const headers = new Headers(request.headers);
    headers.set("Content-Security-Policy", csp);
    headers.set("x-locale", english ? "en" : "ar");
    headers.set("x-path", path + (query.size ? `?${query}` : ""));
    const url = request.nextUrl.clone();
    url.pathname = path;
    const response = english ? NextResponse.rewrite(url, { request: { headers } }) : NextResponse.next({ request: { headers } });
    response.headers.set("Content-Security-Policy", csp);
    // Coming in through an English link counts as choosing English, until another choice is made.
    if (english && !chosen) response.cookies.set(LOCALE_COOKIE, "en", { path: "/", sameSite: "lax", maxAge: 31_536_000, secure: COOKIE_OPTIONS.secure });
    return response;
  };

  let response = respond();
  const supabase = createServerClient(SUPABASE_URL, SUPABASE_KEY, {
    cookieOptions: COOKIE_OPTIONS,
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(list, headers) {
        for (const { name, value } of list) request.cookies.set(name, value);
        response = respond();
        for (const { name, value, options } of list) response.cookies.set(name, value, options);
        for (const [key, value] of Object.entries(headers ?? {})) response.headers.set(key, value);
      },
    },
  });
  await supabase.auth.getClaims();
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|categories/|demo/[a-z0-9-]+(?:_t)?\\.webp|favicon.ico|icon.svg|apple-icon.png|opengraph-image.png|robots.txt|sitemap.xml|manifest.webmanifest).*)"],
};
