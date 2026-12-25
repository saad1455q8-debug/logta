"use client";

import { CircleAlert, CircleCheck, Info, SearchX, type LucideIcon } from "lucide-react";
import { useT } from "@/lib/i18n/client";
import { Link } from "./link";

/** Label, control, hint and error. The control must use the same id. */
export function Field({ id, label, hint, error, children }: { id: string; label: string; hint?: string; error?: string; children: React.ReactNode }) {
  const t = useT();
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block font-medium">{label}</label>
      {children}
      {hint && !error && <p className="mt-1.5 text-sm text-muted">{hint}</p>}
      {error && <p role="alert" className="mt-1.5 flex items-center gap-1.5 text-sm text-danger"><CircleAlert className="size-4 shrink-0" aria-hidden="true" />{t(error)}</p>}
    </div>
  );
}

const TONES: Record<"error" | "success" | "info", { style: string; icon: LucideIcon }> = {
  error: { style: "bg-danger-soft text-danger", icon: CircleAlert },
  success: { style: "bg-success-soft text-success", icon: CircleCheck },
  info: { style: "bg-gold-soft text-ink", icon: Info },
};

/** A single sentence is translated here, so server actions can answer in Arabic whatever the visitor's language. */
export function Notice({ tone, children }: { tone: keyof typeof TONES; children: React.ReactNode }) {
  const t = useT();
  const { style, icon: Icon } = TONES[tone];
  return (
    <div role={tone === "error" ? "alert" : "status"} className={`flex gap-2.5 rounded-xl px-4 py-3 text-sm ${style}`}>
      <Icon className="mt-0.5 size-4.5 shrink-0" aria-hidden="true" /><div className="min-w-0">{typeof children === "string" ? t(children) : children}</div>
    </div>
  );
}

export function EmptyState({ title, text, action, icon }: { title: string; text: string; action?: { href: string; label: string }; icon?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 px-4 py-14 text-center">
      <span className="viewfinder grid size-20 place-items-center text-accent [--corner:18px] [--stroke:2px] [&>svg]:size-8">{icon ?? <SearchX strokeWidth={1.5} aria-hidden="true" />}</span>
      <h2 className="mt-3 text-xl">{title}</h2>
      <p className="max-w-sm text-muted">{text}</p>
      {action && <Link href={action.href} className="btn btn-primary mt-2">{action.label}</Link>}
    </div>
  );
}

export function PageTitle({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-2xl md:text-3xl">{title}</h1>
      {children}
    </div>
  );
}
