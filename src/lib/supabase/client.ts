import { createBrowserClient } from "@supabase/ssr";
import { COOKIE_OPTIONS, SUPABASE_KEY, SUPABASE_URL } from "@/lib/env";
import type { Database } from "./database.types";

/** Browser client. createBrowserClient already returns one shared instance. */
export const createClient = () => createBrowserClient<Database>(SUPABASE_URL, SUPABASE_KEY, { cookieOptions: COOKIE_OPTIONS });
