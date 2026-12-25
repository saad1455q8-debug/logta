import "server-only";
import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { createClient } from "./supabase/server";
import type { Viewer } from "./types";

/** The signed-in user, or null. Read once per request. */
export const getViewer = cache(async (): Promise<Viewer | null> => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data) return null;
  const id = data.claims.sub;
  const [profile, account] = await Promise.all([
    supabase.from("profiles").select("username, display_name, avatar_path").eq("id", id).maybeSingle(),
    supabase.from("user_accounts").select("role, is_banned, ban_reason").eq("user_id", id).maybeSingle(),
  ]);
  if (!profile.data || !account.data) return null;
  return {
    id,
    email: data.claims.email ?? "",
    username: profile.data.username as string,
    displayName: profile.data.display_name,
    avatarPath: profile.data.avatar_path,
    needsName: /^(user_[0-9a-f]{10}|مستخدم \d{4})$/.test(profile.data.display_name),
    isAdmin: account.data.role === "admin" && !account.data.is_banned,
    isBanned: account.data.is_banned,
    banReason: account.data.ban_reason,
  };
});

export async function requireViewer(next: string): Promise<Viewer> {
  return (await getViewer()) ?? redirect(`/login?next=${encodeURIComponent(next)}`);
}

/** Answers 404 to everyone else, so the dashboard's existence is not confirmed. The database checks again. */
export async function requireAdmin(): Promise<Viewer> {
  const viewer = await getViewer();
  if (!viewer?.isAdmin) notFound();
  return viewer;
}
