import { redirect as go } from "next/navigation";
import type { NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { LOCALE_COOKIE, localePath } from "@/lib/i18n/core";
import { createClient } from "@/lib/supabase/server";
import { safeNext } from "@/lib/validation";

/** Finishes email links, our own templates (token_hash) and Supabase's default ones (code), and Google sign-in (code). */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  // This address has no language of its own, so the saved choice decides.
  const redirect = (path: string) => go(localePath(request.cookies.get(LOCALE_COOKIE)?.value === "en" ? "en" : "ar", path));
  const supabase = await createClient();
  const tokenHash = params.get("token_hash");
  const code = params.get("code");
  // Google returns here without a code when the visitor cancels.
  if (!tokenHash && !code && params.get("error") === "access_denied" && !params.get("error_code")) redirect("/login?error=google");
  // Set at sign-up, because the emailed link always points at the dashboard.
  const remembered = request.cookies.get("logta_next")?.value;
  let ok = false;
  if (tokenHash) ok = !(await supabase.auth.verifyOtp({ token_hash: tokenHash, type: params.get("type") as EmailOtpType })).error;
  else if (code) ok = !(await supabase.auth.exchangeCodeForSession(code)).error;
  if (!ok) redirect("/login?error=link");
  const next = safeNext(params.get("next"));
  redirect(remembered && next === "/dashboard" ? safeNext(remembered) : next);
}
