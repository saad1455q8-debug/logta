import { createBrowserClient } from "@supabase/ssr";
import { SUPABASE_KEY, SUPABASE_URL } from "@/lib/env";
import type { Database } from "./database.types";

/** Browser client. createBrowserClient already returns one shared instance. */
export const createClient = () => createBrowserClient<Database>(SUPABASE_URL, SUPABASE_KEY);
