import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { LogoMark } from "./logo";

/** Label, control, hint and error. The control must use the same id. */
export function Field({ id, label, hint, error, children }: { id: string; label: string; hint?: string; error?: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block font-medium">{label}</label>
      {children}
      {hint && !error && <p className="mt-1.5 text-sm text-muted">{hint}</p>}
      {error && <p role="alert" className="mt-1.5 text-sm text-danger">{error}</p>}
    </div>
  );
}

export function Notice({ tone, children }: { tone: "error" | "success" | "info"; children: React.ReactNode }) {
  const style = { error: "bg-danger-100 text-danger", success: "bg-sage-100 text-sage-ink", info: "bg-gold-300 text-navy" }[tone];
  return <div role={tone === "error" ? "alert" : "status"} className={`rounded-xl px-4 py-3 text-sm ${style}`}>{children}</div>;
}

export function EmptyState({ title, text, action }: { title: string; text: string; action?: { href: string; label: string } }) {
  return (
    <div className="flex flex-col items-center gap-3 px-4 py-16 text-center">
      <LogoMark className="size-14 text-sage" />
      <h2 className="mt-2 text-xl">{title}</h2>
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

export function Pagination({ page, pages, href }: { page: number; pages: number; href: (page: number) => string }) {
  if (pages <= 1) return null;
  return (
    <nav aria-label="الصفحات" className="mt-10 flex items-center justify-center gap-4">
      {page > 1 && <Link href={href(page - 1)} rel="prev" className="btn btn-outline"><ChevronRight className="size-4" aria-hidden="true" />السابق</Link>}
      <span className="text-sm text-muted">صفحة {page} من {pages}</span>
      {page < pages && <Link href={href(page + 1)} rel="next" className="btn btn-outline">التالي<ChevronLeft className="size-4" aria-hidden="true" /></Link>}
    </nav>
  );
}
