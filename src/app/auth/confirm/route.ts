import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { safeNext } from "@/lib/validation";

/** Finishes links sent by email: our own templates (token_hash) and Supabase's default ones (code). */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const supabase = await createClient();
  const tokenHash = params.get("token_hash");
  const code = params.get("code");
  let ok = false;
  if (tokenHash) ok = !(await supabase.auth.verifyOtp({ token_hash: tokenHash, type: params.get("type") as EmailOtpType })).error;
  else if (code) ok = !(await supabase.auth.exchangeCodeForSession(code)).error;
  redirect(ok ? safeNext(params.get("next")) : "/login?error=link");
}
