import "server-only";
import { cache } from "react";
import { notFound } from "next/navigation";
import { getRequestPath, redirectTo } from "./i18n/server";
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

/** Sends visitors to sign in, and back to the address they asked for. */
export async function requireViewer(): Promise<Viewer> {
  return (await getViewer()) ?? (await redirectTo(`/login?next=${encodeURIComponent(await getRequestPath())}`));
}

/**
 * Whether this session began with an emailed code or link within the last hour. An ordinary session, on a phone left
 * open for example, is not enough to choose a new password.
 */
export async function provedEmail(): Promise<boolean> {
  const { data } = await (await createClient()).auth.getClaims();
  const methods = (data?.claims.amr ?? []) as (string | { method: string; timestamp: number })[];
  return methods.some((entry) => typeof entry === "object" && entry.method === "otp" && Date.now() / 1000 - entry.timestamp < 3600);
}

/** Answers 404 to everyone else, so the dashboard's existence is not confirmed. The database checks again. */
export async function requireAdmin(): Promise<Viewer> {
  const viewer = await getViewer();
  if (!viewer?.isAdmin) notFound();
  return viewer;
}
