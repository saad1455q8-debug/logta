"use client";

import { BellRing } from "lucide-react";
import { saveSearch } from "@/app/actions/market";
import { useT } from "@/lib/i18n/client";
import { ActionButton } from "./action-button";
import { LoginLink } from "./login-link";

export function SaveSearch({ query, signedIn }: { query: string; signedIn: boolean }) {
  const t = useT();
  const label = <><BellRing className="size-4" aria-hidden="true" />{t("احفظ البحث")}</>;
  if (!signedIn) return <LoginLink to="/login" className="btn btn-outline btn-sm">{label}</LoginLink>;
  return <ActionButton action={() => saveSearch(query)}>{label}</ActionButton>;
}
