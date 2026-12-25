// NEXT_PUBLIC_ values must be read by their full name so the bundler can inline them.
function required(name: string, value: string | undefined): string {
  if (!value) throw new Error(`Missing ${name}. Copy .env.example to .env.local and fill it in.`);
  return value;
}

export const SUPABASE_URL = required("NEXT_PUBLIC_SUPABASE_URL", process.env.NEXT_PUBLIC_SUPABASE_URL);
export const SUPABASE_KEY = required("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
/** Cookies carry the session, so they only travel over HTTPS wherever the site itself does. */
export const COOKIE_OPTIONS = { path: "/", sameSite: "lax" as const, secure: (process.env.NEXT_PUBLIC_SITE_URL ?? "").startsWith("https:") };
/** Optional bot check at sign-up (Cloudflare Turnstile, free). Off until a site key is set. */
export const TURNSTILE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "";
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
