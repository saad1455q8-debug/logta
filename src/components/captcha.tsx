"use client";

import { useEffect, useRef } from "react";
import { TURNSTILE_KEY } from "@/lib/env";

type Turnstile = {
  render: (element: HTMLElement, options: Record<string, unknown>) => string;
  remove: (id: string) => void;
};
const api = () => (window as unknown as { turnstile?: Turnstile }).turnstile;

let loading: Promise<void> | undefined;
const load = () => (loading ??= new Promise((resolve, reject) => {
  const script = document.createElement("script");
  script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
  script.onload = () => resolve();
  script.onerror = () => { loading = undefined; reject(new Error("Turnstile did not load")); };
  document.head.append(script);
}));

/** The bot check, or nothing while no site key is configured. Give it a new `key` after each use: a token works once. */
export function Captcha({ onToken }: { onToken: (token: string) => void }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!TURNSTILE_KEY) return;
    let id: string | undefined;
    let stopped = false;
    load().then(() => {
      if (stopped || !box.current) return;
      id = api()?.render(box.current, { sitekey: TURNSTILE_KEY, language: "ar", callback: onToken, "expired-callback": () => onToken("") });
    }).catch(() => {});
    return () => {
      stopped = true;
      if (id) api()?.remove(id);
    };
  }, [onToken]);
  return TURNSTILE_KEY ? <div ref={box} className="min-h-16" /> : null;
}
