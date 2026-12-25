import "server-only";
import { createClient } from "@supabase/supabase-js";
import { SUPABASE_KEY, SUPABASE_URL } from "@/lib/env";
import type { Database } from "./database.types";

/**
 * Reads as a visitor, never as the signed-in user, so its answers hold nothing private and can be kept
 * and shared. Every action that changes the site calls revalidatePath("/", "layout"), which drops them early.
 */
export const publicClient = (seconds: number) =>
  createClient<Database>(SUPABASE_URL, SUPABASE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: (input, init) => fetch(input, { ...init, next: { revalidate: seconds } }) },
  });
