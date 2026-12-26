"use client";

import { Copy } from "lucide-react";
import { useT } from "@/lib/i18n/client";
import { showToast } from "@/lib/toast";

export function CopyButton({ text, children }: { text: string; children: React.ReactNode }) {
  const t = useT();
  const copy = () => navigator.clipboard.writeText(text).then(() => showToast(t("نُسخ النص.")), () => showToast(t("تعذر النسخ. حدد النص وانسخه يدوياً."), "error"));
  return <button type="button" onClick={() => void copy()} className="btn btn-outline btn-sm"><Copy className="size-4" aria-hidden="true" />{children}</button>;
}
