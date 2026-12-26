"use client";

import { useState, useTransition } from "react";
import { UserCheck, UserPlus } from "lucide-react";
import { setFollow } from "@/app/actions/market";
import { GENERIC_ERROR } from "@/lib/errors";
import { useT } from "@/lib/i18n/client";
import { showToast } from "@/lib/toast";
import type { ActionResult } from "@/lib/types";
import { LoginLink } from "./login-link";

export function FollowButton({ sellerId, initial, signedIn, className = "btn btn-outline btn-sm" }: { sellerId: string; initial: boolean; signedIn: boolean; className?: string }) {
  const t = useT();
  const [following, setFollowing] = useState(initial);
  const [pending, startTransition] = useTransition();
  if (!signedIn) return <LoginLink to="/login" className={className}><UserPlus className="size-4" aria-hidden="true" />{t("متابعة البائع")}</LoginLink>;

  function toggle() {
    const next = !following;
    setFollowing(next);
    startTransition(async () => {
      const result = await setFollow(sellerId, next).catch((): ActionResult => ({ ok: false, error: GENERIC_ERROR }));
      if (result.ok) return showToast(next ? t("تتابع هذا البائع. نخبرك عندما ينشر إعلاناً جديداً.") : t("ألغيت المتابعة."));
      setFollowing(!next);
      showToast(result.error, "error");
    });
  }
  return (
    <button type="button" onClick={toggle} disabled={pending} aria-pressed={following} className={className}>
      {following ? <><UserCheck className="size-4 text-accent" aria-hidden="true" />{t("تتابعه")}</> : <><UserPlus className="size-4" aria-hidden="true" />{t("متابعة البائع")}</>}
    </button>
  );
}
