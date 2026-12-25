import "server-only";
import { SUPABASE_KEY, SUPABASE_URL } from "@/lib/env";

/** The Google button appears by itself once the provider is switched on in Supabase, so it never leads nowhere. */
export async function googleEnabled(): Promise<boolean> {
  try {
    const response = await fetch(`${SUPABASE_URL}/auth/v1/settings`, {
      headers: { apikey: SUPABASE_KEY }, next: { revalidate: 60 }, signal: AbortSignal.timeout(3000),
    });
    if (!response.ok) return false;
    const settings = (await response.json()) as { external?: { google?: boolean } };
    return settings.external?.google === true;
  } catch {
    return false;
  }
}
